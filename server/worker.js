// BOLTS game server (Cloudflare Worker + D1): public rooms, friends' online status, cloud saves, accounts.
// The fights themselves run between the players' devices and never pass through here.
//   GET    /api/rooms               -> { rooms: [...] }  (rooms seen in the last minute)
//   POST   /api/rooms               { code, host, mode, players, max }
//   DELETE /api/rooms?code=XXXXX
//   GET    /api/presence?codes=A,B  -> { friends: { A: {name, level, room, online} | null } }
//   POST   /api/presence            { code, name, room, level }
//   GET    /api/save/:id            -> { save }
//   PUT    /api/save/:id            body: the save object
//   POST   /api/account/salt        { user }                   -> { salt }
//   POST   /api/account/register    { user, salt, key, save? } -> { token, user }
//   POST   /api/account/login       { user, key }              -> { token, user, save, t }
//   GET    /api/account/save        (Bearer token)             -> { user, save, t }
//   PUT    /api/account/save        (Bearer token) body: the save object
//   POST   /api/account/logout      (Bearer token)
//
// key = scrypt(password, salt), made in the player's browser (BR.passwordKey in src/js/20-ui.js). The free plan allows
// 10 ms of work per request, far less than a safe password hash needs. The server keeps only SHA-256(key).

const ROOM_TTL = 60_000 // hosts re-list every 20 s
const ONLINE_TTL = 100_000 // players send a heartbeat every 45 s
const SESSION_TTL = 180 * 24 * 3600 * 1000
const MAX_SAVE_BYTES = 256 * 1024
const LOCK_FAILS = 8
const LOCK_MS = 15 * 60 * 1000

const ROOM_RE = /^[A-Z0-9]{4,8}$/
const FRIEND_RE = /^[A-Z0-9]{6,8}$/
const SAVE_RE = /^[A-Za-z0-9_-]{20,40}$/
const USER_RE = /^[A-Za-z0-9_ء-ي٠-٩]{3,16}$/
const SALT_RE = /^[a-f0-9]{32}$/
const KEY_RE = /^[a-f0-9]{128}$/

const json = (data, status = 200) =>
  new Response(typeof data === "string" ? data : JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  })
const clean = (v, max) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max)
const int = (v, lo, hi, d) => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("")
const sha256 = async (s) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))
const userId = (u) => encodeURIComponent(u.toLowerCase())
const okSave = (d) => !!d && typeof d === "object" && !Array.isArray(d) && Array.isArray(d.owned)

async function body(req) {
  const text = await req.text()
  if (text.length > MAX_SAVE_BYTES) return null
  try {
    const b = JSON.parse(text)
    return b && typeof b === "object" && !Array.isArray(b) ? b : null
  } catch {
    return null
  }
}

async function rooms(req, url, db) {
  const now = Date.now()
  if (req.method === "GET") {
    const { results } = await db.prepare("SELECT code, host, mode, players, max, t FROM rooms WHERE t > ? ORDER BY t DESC LIMIT 30").bind(now - ROOM_TTL).all()
    return json({ rooms: results })
  }
  if (req.method === "POST") {
    const b = await body(req)
    const code = String(b?.code ?? "")
    if (!ROOM_RE.test(code)) return json({ error: "bad code" }, 400)
    await db.batch([
      db.prepare("INSERT OR REPLACE INTO rooms (code, host, mode, players, max, t) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(code, clean(b.host, 16) || "Player", clean(b.mode, 12) || "any", int(b.players, 1, 4, 1), int(b.max, 2, 4, 4), now),
      db.prepare("DELETE FROM rooms WHERE t <= ?").bind(now - ROOM_TTL),
    ])
    return json({ ok: true })
  }
  if (req.method === "DELETE") {
    const code = url.searchParams.get("code") || ""
    if (!ROOM_RE.test(code)) return json({ error: "bad code" }, 400)
    await db.prepare("DELETE FROM rooms WHERE code = ?").bind(code).run()
    return json({ ok: true })
  }
  return json({ error: "method not allowed" }, 405)
}

async function presence(req, url, db) {
  const now = Date.now()
  if (req.method === "GET") {
    const codes = (url.searchParams.get("codes") || "").split(",").map((c) => c.trim()).filter((c) => FRIEND_RE.test(c)).slice(0, 50)
    const friends = Object.fromEntries(codes.map((c) => [c, null]))
    if (codes.length) {
      const { results } = await db.prepare(`SELECT code, name, level, room, t FROM presence WHERE code IN (${codes.map(() => "?").join(",")})`).bind(...codes).all()
      for (const p of results) {
        const online = now - p.t < ONLINE_TTL
        friends[p.code] = { name: p.name, level: p.level, room: online ? p.room : null, online }
      }
    }
    return json({ friends })
  }
  if (req.method === "POST") {
    const b = await body(req)
    const code = String(b?.code ?? "")
    if (!FRIEND_RE.test(code)) return json({ error: "bad code" }, 400)
    const room = typeof b.room === "string" && ROOM_RE.test(b.room) ? b.room : null
    await db.prepare("INSERT OR REPLACE INTO presence (code, name, level, room, t) VALUES (?, ?, ?, ?, ?)")
      .bind(code, clean(b.name, 16) || "Player", int(b.level, 1, 9999, 1), room, now).run()
    return json({ ok: true })
  }
  return json({ error: "method not allowed" }, 405)
}

// the saved text goes back out as it came in, without parsing it again
const saveReply = (row, extra = "") => json(`{${extra}"save":${row ? row.data : "null"},"t":${row ? row.t : 0}}`)

async function readSave(req) {
  const text = await req.text()
  if (text.length > MAX_SAVE_BYTES) return { error: json({ error: "too big" }, 413) }
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    /* answered below */
  }
  return okSave(data) ? { text } : { error: json({ error: "bad save" }, 400) }
}

async function cloudSave(req, id, db) {
  if (!SAVE_RE.test(id)) return json({ error: "bad id" }, 400)
  if (req.method === "GET") {
    const row = await db.prepare("SELECT data, t FROM saves WHERE id = ?").bind(id).first()
    return row ? saveReply(row) : json({ error: "not found" }, 404)
  }
  if (req.method === "PUT") {
    const s = await readSave(req)
    if (s.error) return s.error
    await db.prepare("INSERT OR REPLACE INTO saves (id, data, t) VALUES (?, ?, ?)").bind(id, s.text, Date.now()).run()
    return json({ ok: true })
  }
  return json({ error: "method not allowed" }, 405)
}

const bearer = (req) => /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get("authorization") || "")?.[1]
async function session(req, db) {
  const token = bearer(req)
  if (!token) return null
  return db.prepare("SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.t > ?").bind(await sha256(token), Date.now() - SESSION_TTL).first()
}
async function newSession(id, db) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const now = Date.now()
  await db.batch([
    db.prepare("INSERT INTO sessions (token, user, t) VALUES (?, ?, ?)").bind(await sha256(token), id, now),
    db.prepare("DELETE FROM sessions WHERE user = ? AND t <= ?").bind(id, now - SESSION_TTL),
  ])
  return token
}
const putAccountSave = (id, text, t, db) => db.prepare("INSERT OR REPLACE INTO account_saves (user, data, t) VALUES (?, ?, ?)").bind(id, text, t).run()

async function account(req, action, db) {
  if (action === "salt" && req.method === "POST") {
    const user = String((await body(req))?.user ?? "").trim()
    const rec = USER_RE.test(user) ? await db.prepare("SELECT salt FROM users WHERE id = ?").bind(userId(user)).first() : null
    return rec ? json({ salt: rec.salt }) : json({ error: "wrong" }, 401)
  }
  if (action === "register" && req.method === "POST") {
    const b = await body(req)
    const user = String(b?.user ?? "").trim()
    if (!USER_RE.test(user)) return json({ error: "bad user" }, 400)
    if (!SALT_RE.test(b.salt) || !KEY_RE.test(b.key)) return json({ error: "bad pass" }, 400)
    const id = userId(user)
    const w = await db.prepare("INSERT OR IGNORE INTO users (id, name, salt, verifier, created) VALUES (?, ?, ?, ?, ?)").bind(id, user, b.salt, await sha256(b.key), Date.now()).run()
    if (!w.meta.changes) return json({ error: "taken" }, 409)
    if (okSave(b.save)) await putAccountSave(id, JSON.stringify(b.save), Date.now(), db)
    return json({ token: await newSession(id, db), user })
  }
  if (action === "login" && req.method === "POST") {
    const b = await body(req)
    const user = String(b?.user ?? "").trim()
    if (!USER_RE.test(user) || !KEY_RE.test(b.key)) return json({ error: "wrong" }, 401)
    const id = userId(user)
    const rec = await db.prepare("SELECT name, verifier, fails, fail_t FROM users WHERE id = ?").bind(id).first()
    if (!rec) return json({ error: "wrong" }, 401)
    const now = Date.now()
    if (rec.fails >= LOCK_FAILS && now - rec.fail_t < LOCK_MS) return json({ error: "locked" }, 429)
    if ((await sha256(b.key)) !== rec.verifier) {
      // counted inside the database, so wrong tries sent at the same moment all count
      await db.prepare("UPDATE users SET fails = CASE WHEN ? - fail_t < ? THEN fails + 1 ELSE 1 END, fail_t = ? WHERE id = ?").bind(now, LOCK_MS, now, id).run()
      return json({ error: "wrong" }, 401)
    }
    if (rec.fails) await db.prepare("UPDATE users SET fails = 0, fail_t = 0 WHERE id = ?").bind(id).run()
    const row = await db.prepare("SELECT data, t FROM account_saves WHERE user = ?").bind(id).first()
    return saveReply(row, `"token":"${await newSession(id, db)}","user":${JSON.stringify(rec.name)},`)
  }
  if (action === "save") {
    const who = await session(req, db)
    if (!who) return json({ error: "login" }, 401)
    if (req.method === "GET") {
      const row = await db.prepare("SELECT data, t FROM account_saves WHERE user = ?").bind(who.id).first()
      return saveReply(row, `"user":${JSON.stringify(who.name)},`)
    }
    if (req.method === "PUT") {
      const s = await readSave(req)
      if (s.error) return s.error
      const t = Date.now()
      await putAccountSave(who.id, s.text, t, db)
      return json({ ok: true, t })
    }
    return json({ error: "method not allowed" }, 405)
  }
  if (action === "logout" && req.method === "POST") {
    const token = bearer(req)
    if (token) await db.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha256(token)).run()
    return json({ ok: true })
  }
  return json({ error: "not found" }, 404)
}

async function handle(req, env, allowed) {
  const url = new URL(req.url)
  if (req.headers.get("origin") && !allowed && req.method !== "GET") return json({ error: "forbidden" }, 403)
  const ip = req.headers.get("cf-connecting-ip") || "local"
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean)
  const auth = parts[0] === "account" && parts[1] !== "save"
  if (!(await env.LIMIT_ALL.limit({ key: ip })).success || (auth && !(await env.LIMIT_AUTH.limit({ key: ip })).success)) return json({ error: "slow down" }, 429)
  try {
    if (parts[0] === "rooms" && parts.length === 1) return await rooms(req, url, env.DB)
    if (parts[0] === "presence" && parts.length === 1) return await presence(req, url, env.DB)
    if (parts[0] === "save" && parts.length === 2) return await cloudSave(req, parts[1], env.DB)
    if (parts[0] === "account" && parts.length === 2) return await account(req, parts[1], env.DB)
    return json({ error: "not found" }, 404)
  } catch (err) {
    console.error(err)
    return json({ error: "server error" }, 500)
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("origin")
    const allowed = !!origin && env.ALLOWED_ORIGINS.split(",").includes(origin)
    const res = allowed && req.method === "OPTIONS" ? new Response(null, { status: 204 }) : await handle(req, env, allowed)
    res.headers.set("vary", "Origin")
    if (allowed) {
      res.headers.set("access-control-allow-origin", origin)
      res.headers.set("access-control-allow-methods", "GET, POST, PUT, DELETE")
      res.headers.set("access-control-allow-headers", "content-type, authorization")
      res.headers.set("access-control-max-age", "86400")
    }
    return res
  },
}
