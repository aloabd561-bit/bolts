// Checks a running server. Use a local one, it creates players and wrong logins:
//   cd server && npx wrangler d1 execute bolts --local --file schema.sql && npx wrangler dev --local
//   node test.mjs http://127.0.0.1:8787
import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"

const base = process.argv[2] || "http://127.0.0.1:8787"
const ORIGIN = "https://aloabd561-bit.github.io"
const rnd = (n) => randomBytes(n).toString("hex")
const call = async (method, path, data, headers = {}) => {
  const r = await fetch(base + "/api" + path, { method, headers: { origin: ORIGIN, ...headers }, body: data === undefined ? undefined : typeof data === "string" ? data : JSON.stringify(data) })
  return { s: r.status, h: r.headers, j: await r.json().catch(() => null) }
}
const code = rnd(3).toUpperCase()

// other sites
const pre = await call("OPTIONS", "/rooms")
assert.equal(pre.s, 204)
assert.equal(pre.h.get("access-control-allow-origin"), ORIGIN)
assert.equal((await call("OPTIONS", "/rooms", undefined, { origin: "https://evil.example" })).s, 403)
assert.equal((await call("POST", "/rooms", { code }, { origin: "https://evil.example" })).s, 403)
assert.equal((await call("GET", "/rooms", undefined, { origin: "https://evil.example" })).h.get("access-control-allow-origin"), null)

// rooms
assert.equal((await call("POST", "/rooms", { code, host: "<b>Ali</b>", players: 99, max: 4 })).s, 200)
const room = (await call("GET", "/rooms")).j.rooms.find((r) => r.code === code)
assert.deepEqual([room.host, room.players, room.max, room.mode], ["bAli/b", 4, 4, "any"])
assert.equal((await call("POST", "/rooms", { code: "'; DROP" })).s, 400)
assert.equal((await call("POST", "/rooms", "not json")).s, 400)
await call("DELETE", "/rooms?code=" + code)
assert.equal((await call("GET", "/rooms")).j.rooms.some((r) => r.code === code), false)

// friends
assert.equal((await call("POST", "/presence", { code, name: "سعد", level: 7, room: "ABCDE" })).s, 200)
const fr = (await call("GET", `/presence?codes=${code},ZZZZZZ9,bad!`)).j.friends
assert.deepEqual(fr, { [code]: { name: "سعد", level: 7, room: "ABCDE", online: true }, ZZZZZZ9: null })

// cloud saves
const id = rnd(12), sv = { owned: ["a"], coins: 5, t: 'نص "مقتبس"' }
assert.equal((await call("GET", "/save/" + id)).s, 404)
assert.equal((await call("PUT", "/save/" + id, sv)).s, 200)
assert.deepEqual((await call("GET", "/save/" + id)).j.save, sv)
assert.equal((await call("PUT", "/save/" + id, { coins: 5 })).s, 400)
assert.equal((await call("PUT", "/save/" + id, { owned: ["x".repeat(300_000)] })).s, 413)

// accounts
const user = "لاعب_" + rnd(3), salt = rnd(16), key = rnd(64)
assert.equal((await call("POST", "/account/salt", { user })).s, 401)
assert.equal((await call("POST", "/account/register", { user, salt, key: "1234" })).s, 400)
const reg = await call("POST", "/account/register", { user, salt, key, save: sv })
assert.equal(reg.s, 200)
assert.equal((await call("POST", "/account/register", { user: user.toUpperCase(), salt, key })).s, 409)
assert.equal((await call("POST", "/account/salt", { user })).j.salt, salt)
const inn = await call("POST", "/account/login", { user, key })
assert.deepEqual([inn.s, inn.j.user, inn.j.save], [200, user, sv])
const auth = { authorization: "Bearer " + inn.j.token }
assert.equal((await call("GET", "/account/save")).s, 401)
assert.equal((await call("PUT", "/account/save", { owned: [], coins: 9 }, auth)).s, 200)
assert.equal((await call("GET", "/account/save", undefined, { authorization: "Bearer " + reg.j.token })).j.save.coins, 9)
await call("POST", "/account/logout", undefined, auth)
assert.equal((await call("GET", "/account/save", undefined, auth)).s, 401)

// eight wrong tries at once lock the account, also for the right key
await Promise.all(Array.from({ length: 8 }, () => call("POST", "/account/login", { user, key: rnd(64) })))
const locked = await call("POST", "/account/login", { user, key })
assert.deepEqual([locked.s, locked.j.error], [429, "locked"])

// too many account calls from one address
let slow = 0
for (let i = 0; i < 25 && !slow; i++) if ((await call("POST", "/account/salt", { user: "nobody" })).j?.error === "slow down") slow = i + 1
assert.ok(slow, "the rate limit never answered")
console.log("all server checks pass")
