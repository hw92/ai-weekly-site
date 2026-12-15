// Publishes Night Wraps (daily/<date>/) and Morning Briefs (daily/morning/<date>/) from the newsletter project to daily/ in this site (served at daily.aifund.cc,
// a second Vercel project on this repo with Root Directory "daily").
// Usage: node tools/publish-daily.mjs      (then commit and push)
// Copies index.html and index.zh.html of every ready wrap to daily/<date>/ and rebuilds daily/index.html.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.NEWSLETTER_SRC ?? path.resolve(SITE, "../ai-inv-weekly");
const OUT = path.join(SITE, "daily");
const PAGES = ["index.html", "index.zh.html"];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const run = (cmd, args) => execFileSync(cmd, args, { cwd: SRC, encoding: "utf8" }).trim();

function ready(kind, date) {
  const dir = path.join(SRC, kind, date);
  for (const f of [...PAGES, "items.json"]) if (!fs.existsSync(path.join(dir, f))) return `missing ${f}`;
  let out;
  try { out = run("node", ["scripts/check-daily.mjs", `${kind}/${date}`]); } catch (e) { return `checker failed: ${(e.stdout || e.message).trim().split("\n").pop()}`; }
  if (!/^OK\b/m.test(out)) return `checker did not print OK`;
  if (run("git", ["status", "--short", `${kind}/${date}`])) return "uncommitted changes";
  return null;
}

const fmt = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
const wraps = [];
for (const kind of ["daily", "morning"]) {
  const srcDir = path.join(SRC, kind);
  for (const date of (fs.existsSync(srcDir) ? fs.readdirSync(srcDir) : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()) {
    const why = ready(kind, date);
    if (why) { console.log(`skip   ${kind}/${date}: ${why}`); continue; }
    const rel = kind === "daily" ? date : `morning/${date}`;
    fs.mkdirSync(path.join(OUT, rel), { recursive: true });
    for (const f of PAGES) fs.copyFileSync(path.join(srcDir, date, f), path.join(OUT, rel, f));
    const meta = JSON.parse(fs.readFileSync(path.join(srcDir, date, "items.json"), "utf8"));
    wraps.push({ date, kind, rel, top: meta.items.filter((i) => i.section === "top") });
    console.log(`${kind.padEnd(7)} daily/${rel}/`);
  }
}
if (!wraps.length) { console.error("No ready wrap; daily front page left as is."); process.exit(1); }
wraps.sort((x, y) => y.date.localeCompare(x.date) || (x.kind === "daily" ? -1 : 1)); // newest first; on one date the wrap came after the brief

const card = (w, n) => `
    <article class="issue">
      <div class="meta"><span>${w.kind === "daily" ? "Night Wrap" : "Morning Brief"} · ${fmt(w.date)}</span>${n === 0 ? `<span class="latest">Latest</span>` : ""}</div>
      <ol>${w.top.map((t) => `<li>${esc(t.headline)}</li>`).join("")}</ol>
      <p class="links"><a href="${w.rel}/">Read</a><a href="${w.rel}/index.zh.html" lang="zh-Hans">中文版</a></p>
    </article>`;

fs.writeFileSync(path.join(OUT, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI Sector Daily</title>
<meta name="description" content="AI stocks each trading day: a Morning Brief before the open and a Night Wrap after the close.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
  :root { --bg: #f5f6f8; --surface: #fff; --ink: #111827; --muted: #586174; --faint: #dfe3ea; --accent: #2447b3; --accent-soft: #e8edfb;
    --display: "IBM Plex Sans Condensed", "Arial Narrow", system-ui, sans-serif; --body: "IBM Plex Sans", system-ui, sans-serif; --mono: "IBM Plex Mono", ui-monospace, monospace; }
  @media (prefers-color-scheme: dark) { :root { color-scheme: dark; --bg: #0e1117; --surface: #161b24; --ink: #e6e9ef; --muted: #9aa3b4; --faint: #2a3140; --accent: #93a9ff; --accent-soft: #1d2640; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 16px; line-height: 1.55; padding: 32px 16px 56px; }
  .page { max-width: 760px; margin: 0 auto; display: grid; gap: 28px; }
  a { color: var(--accent); text-underline-offset: 2px; } p { margin: 0; }
  header { display: grid; gap: 10px; }
  h1 { font-family: var(--display); font-weight: 700; font-size: clamp(30px, 6vw, 42px); line-height: 1.05; margin: 0; }
  .deck { color: var(--muted); max-width: 62ch; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-family: var(--mono); font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
  .latest { background: var(--accent-soft); color: var(--accent); padding: 1px 8px; border-radius: 999px; font-weight: 600; }
  main { display: grid; gap: 14px; }
  .issue { background: var(--surface); border: 1px solid var(--faint); border-radius: 10px; padding: 18px 22px; display: grid; gap: 10px; }
  ol { margin: 0; padding-left: 1.3em; display: grid; gap: 4px; } li { font-weight: 500; }
  .links { display: flex; flex-wrap: wrap; gap: 8px 20px; font-weight: 600; }
  footer { font-family: var(--mono); font-size: 12.5px; color: var(--muted); }
</style>
</head>
<body>
<div class="page">
  <header>
    <h1>AI Sector Daily</h1>
    <p class="deck">Each US trading day, twice: the Morning Brief at 7:30am ET (overnight, premarket, today's calendar) and the Night Wrap at 7pm ET (what moved, why, which debates it touched, what comes tomorrow). Three minutes each. The week's view is in <a href="https://weekly.aifund.cc/">AI Sector Weekly</a>.</p>
  </header>
  <main>${wraps.map(card).join("")}
  </main>
  <footer>${wraps.length} page${wraps.length === 1 ? "" : "s"} · Morning Brief around 7:45am ET, Night Wrap around 7:30pm ET</footer>
</div>
</body>
</html>
`);
console.log(`front  daily/index.html (${wraps.length})`);
