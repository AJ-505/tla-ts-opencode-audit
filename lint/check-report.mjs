#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const target = process.argv[2]
if (!target) {
  console.error("usage: check-report.mjs /home/abasiono/code/artifacts/report-<slug>.html")
  process.exit(2)
}

const html = fs.readFileSync(target, "utf8")
const fails = []
const need = (ok, msg) => { if (!ok) fails.push(msg) }

need(/<!doctype html>/i.test(html), "missing doctype")
need(/<html[^>]+lang=/i.test(html), "html element needs a lang attribute")
need(/<meta[^>]+charset=/i.test(html), "missing charset meta")
need(/<meta[^>]+name="viewport"/i.test(html), "missing viewport meta")

need(!/<script[^>]+src=/i.test(html), "external script src, the report must be one self contained file")
need(!/<link[^>]+rel="stylesheet"/i.test(html), "external stylesheet, the report must be one self contained file")
need(/<style[\s>]/.test(html), "missing inline style block")

need(/oklch\(\s*0\.168\s+0\.011\s+70\s*\)/.test(html), "missing the LifeOS dark background token")
need(/--signal:\s*oklch/.test(html), "missing the signal token")

need(/<h1[\s>]/.test(html), "missing H1 title")
need(/<nav[\s>]/.test(html), "missing navbar")
need(/<footer[\s>]/.test(html), "missing footer")

const navBlocks = [...html.matchAll(/<nav\b[\s\S]*?<\/nav>/gi)].map((m) => m[0])
need(!navBlocks.some((n) => /class="mark"/i.test(n)), "banned: no brand mark pill in the nav, section links only")
need(!/nav\s+\.mark/.test(html), "banned: nav .mark styles are not part of the template")

const hero = html.match(/<header\b[^>]*class="hero"[^>]*>([\s\S]*?)<\/header>/i)
need(Boolean(hero), "missing header.hero")
need(!hero || /^\s*<h1[\s>]/.test(hero[1]), "banned: the hero opens with the H1, no kicker or label above it")
need(!/\.kicker\s*\{/.test(html), "banned: hero .kicker styles are not part of the template")

const sections = [...html.matchAll(/<section\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/gi)]
need(sections.length >= 3, `needs at least 3 sections, found ${sections.length}`)

const sectionIds = sections.map((m) => m[1])
const navTargets = [...html.matchAll(/<nav\b[\s\S]*?<\/nav>/gi)]
  .flatMap((m) => [...m[0].matchAll(/href="#([^"]+)"/g)].map((x) => x[1]))
need(navTargets.length > 0, "navbar has no section links")
for (const t of navTargets) {
  need(sectionIds.includes(t), `navbar link #${t} has no matching section id`)
}

sections.forEach((m, i) => {
  const h2 = m[2].match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)
  need(Boolean(h2), `section #${m[1]} has no H2 heading`)
  if (!h2) return
  need(/<span class="num">\d+<\/span>/.test(h2[1]), `section #${m[1]} H2 is missing the numbered span`)
  const expected = String(i + 1).padStart(2, "0")
  const got = h2[1].match(/class="num">(\d+)</)
  need(Boolean(got) && got[1].padStart(2, "0") === expected,
    `section #${m[1]} is numbered ${got ? got[1] : "?"}, expected ${expected}`)
})

const linksToMissing = [...html.matchAll(/<a href="#([^"]+)"/g)].map((m) => m[1])
for (const t of linksToMissing) {
  need(sectionIds.includes(t), `in body link to #${t} has no matching section id`)
}

need(!/[\u2014\u2013]/.test(html), "banned dash, replace em and en dashes with a plain hyphen -")
need(!/<h[12][^>]*>[^<]*\bbranch(es)?\b/i.test(html), "banned heading word: branch")

need(/\.codeblock/.test(html) || !/<pre[\s>]/.test(html),
  "code block found without the .codeblock wrapper, so it loses its copy button")

const count = (re) => (html.match(re) || []).length
for (const tag of ["style", "script", "section", "div", "nav", "header", "footer", "main", "pre", "table", "details"]) {
  const open = count(new RegExp(`<${tag}[\\s>]`, "gi"))
  const close = count(new RegExp(`</${tag}>`, "gi"))
  need(open === close, `unbalanced <${tag}>: ${open} open, ${close} closed`)
}
need(/<\/html>\s*$/i.test(html), "content after </html>, or </html> is missing")

const visible = html
  .replace(/<style[\s\S]*?<\/style>/gi, "")
  .replace(/<script[\s\S]*?<\/script>/gi, "")
  .replace(/<pre[\s\S]*?<\/pre>/gi, "")
  .replace(/<code[\s\S]*?<\/code>/gi, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<[^>]+>/g, " ")
const leakedCss = visible.match(/[\w.#:\-\]\[)(>*, ]+\{\s*[\w-]+\s*:[^}]*;[^}]*\}/)
need(!leakedCss, `CSS printed as page text, outside <style>: "${leakedCss ? leakedCss[0].trim().slice(0, 80) : ""}"`)
need(!/(^|\s)(--[\w-]+|color|background|margin|padding|font-[\w]+|display)\s*:\s*[^;<\n]{1,60};/m.test(visible),
  "a CSS declaration is printed as page text, outside <style>")

const textOf = (block, cls) => {
  const m = block.match(new RegExp(`class="${cls}"[^>]*>([\\s\\S]*?)<\\/span>`))
  return m ? m[1].replace(/<[^>]+>/g, "").trim() : ""
}
const shots = [...html.matchAll(/<figure\b[^>]*class="(?:[^"]*\s)?shot(?:\s[^"]*)?"[^>]*>[\s\S]*?<\/figure>/gi)].map((m) => m[0])
shots.forEach((shot, i) => {
  const n = i + 1
  const img = shot.match(/<img\b[^>]*>/i)
  need(Boolean(img), `screenshot ${n} has no <img>`)
  need(!/\bdata-sample\b/.test(shot), `screenshot ${n} is still a template sample, replace it with a real screenshot or delete it`)
  need(textOf(shot, "shot-title").length > 0, `screenshot ${n} needs a <span class="shot-title"> that names what it shows`)
  need(textOf(shot, "shot-desc").length > 0, `screenshot ${n} needs a <span class="shot-desc"> that says what it proves`)
  const verdict = shot.match(/data-verdict="([^"]*)"/)
  need(!verdict || ["pass", "fail", "skip"].includes(verdict[1]), `screenshot ${n} data-verdict must be pass, fail, or skip`)
  if (!img) return
  const alt = img[0].match(/\balt="([^"]*)"/)
  need(Boolean(alt) && alt[1].trim().length > 0, `screenshot ${n} <img> needs a non empty alt`)
  const src = (img[0].match(/\bsrc="([^"]*)"/) || [])[1] || ""
  need(src.length > 0, `screenshot ${n} <img> has no src`)
  need(!/^(https?:)?\/\//i.test(src), `screenshot ${n} loads from the network, embed it as a data: URI or a file next to the report`)
  if (src && !/^(data:|https?:|\/\/)/i.test(src)) {
    const file = path.resolve(path.dirname(target), decodeURIComponent(src.split(/[?#]/)[0]))
    need(fs.existsSync(file), `screenshot ${n} points at a missing file: ${src}`)
  }
})

const title = html.match(/<title>([\s\S]*?)<\/title>/i)
need(Boolean(title) && title[1].trim().length > 0, "missing or empty <title>")
need(Boolean(title) && !/REPORT TITLE/i.test(title[1]), "title still holds the template placeholder")

if (fails.length) {
  console.log("FAIL " + target)
  for (const f of fails) if (f) console.log(" - " + f)
  process.exit(1)
}
console.log("PASS " + target + " (" + sections.length + " sections)")