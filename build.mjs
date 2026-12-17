// Joins src/ into one page: public/index.html
// The files in src/js run in the order of their numbers.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs"

const root = new URL(".", import.meta.url)
const read = (p) => readFileSync(new URL(p, root), "utf8").replace(/\r\n/g, "\n")
const scripts = readdirSync(new URL("src/js/", root)).filter((f) => f.endsWith(".js")).sort()

const page = read("src/index.html")
  .replace("/*{{STYLE}}*/", () => read("src/style.css"))
  .replace("/*{{SCRIPTS}}*/", () => scripts.map((f) => read("src/js/" + f)).join(""))

mkdirSync(new URL("public/", root), { recursive: true })
writeFileSync(new URL("public/index.html", root), page)
console.log(`public/index.html: ${scripts.length} files, ${Math.round(page.length / 1024)} KB`)
