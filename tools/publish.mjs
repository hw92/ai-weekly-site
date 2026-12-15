// Publishes AI Sector Weekly issues from the newsletter project to this site.
// Usage: node tools/publish.mjs      (then commit and push; Vercel deploys on push)
// Copies index.html and index.zh.html of every ready issue, unchanged, to <issue-date>/,
// and rebuilds the front page from each issue's items.json. Never writes to the source project.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.NEWSLETTER_SRC ?? path.resolve(SITE, "../ai-inv-weekly"); // sibling checkout, on the Mac and on the EC2 box
const PAGES = ["index.html", "index.zh.html"];

const cfg = JSON.parse(fs.readFileSync(path.join(SRC, "newsletter.config.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const run = (cmd, args) => execFileSync(cmd, args, { cwd: SRC, encoding: "utf8" }).trim();

// An issue is ready when it has all three files, the checker prints OK, and the folder is committed.
function ready(date) {
  const dir = path.join(SRC, "weekly", date);
  for (const f of [...PAGES, "items.json"]) if (!fs.existsSync(path.join(dir, f))) return `missing ${f}`;
  let out;
  try { out = run("node", ["scripts/check-issue.mjs", `weekly/${date}`]); } catch (e) { return `checker failed: ${(e.stdout || e.message).trim().split("\n").pop()}`; }
  if (!/^OK\b/m.test(out)) return `checker did not print OK: ${out.split("\n").pop()}`;
  if (run("git", ["status", "--short", `weekly/${date}`])) return "uncommitted changes";
  return null;
}

const fmt = (iso, opts) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

const issues = [];
for (const date of fs.readdirSync(path.join(SRC, "weekly")).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()) {
  const why = ready(date);
  if (why) { console.log(`skip   ${date}: ${why}`); continue; }
  fs.mkdirSync(path.join(SITE, date), { recursive: true });
  for (const f of PAGES) fs.copyFileSync(path.join(SRC, "weekly", date, f), path.join(SITE, date, f));
  const meta = JSON.parse(fs.readFileSync(path.join(SRC, "weekly", date, "items.json"), "utf8"));
  issues.push({ date, week: meta.week, window: meta.window, top: meta.items.filter((i) => i.section === "top") });
  console.log(`issue  ${date}/ (W${meta.week})`);
}
if (!issues.length) { console.error("No ready issue; front page left as is."); process.exit(1); }
issues.reverse();

const card = (i, n) => `
    <article class="issue">
      <div class="meta">
        <span>W${i.week} · ${fmt(i.window.from, { month: "short", day: "numeric" })} – ${fmt(i.window.to, { month: "short", day: "numeric", year: "numeric" })}</span>
        ${n === 0 ? `<span class="latest">Latest</span>` : ""}
      </div>
      <ol>${i.top.map((t) => `
        <li>${esc(t.headline)}</li>`).join("")}
      </ol>
      <p class="links"><a href="${i.date}/">Read the issue</a><a href="${i.date}/index.zh.html" lang="zh-Hans">中文版</a></p>
    </article>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cfg.name)}</title>
<meta name="description" content="${esc(cfg.tagline)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
  :root {
    --bg: #f5f6f8; --surface: #ffffff; --ink: #111827; --muted: #586174; --faint: #dfe3ea;
    --accent: #2447b3; --accent-soft: #e8edfb;
    --display: "IBM Plex Sans Condensed", "Arial Narrow", system-ui, sans-serif;
    --body: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
    --mono: "IBM Plex Mono", ui-monospace, "Cascadia Mono", Consolas, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #0e1117; --surface: #161b24; --ink: #e6e9ef; --muted: #9aa3b4; --faint: #2a3140;
      --accent: #93a9ff; --accent-soft: #1d2640;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 16px; line-height: 1.55; padding: 32px 16px 56px; }
  .page { max-width: 760px; margin: 0 auto; display: grid; gap: 32px; }
  a { color: var(--accent); text-underline-offset: 2px; }
  a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 2px; }
  p { margin: 0; }
  header { display: grid; gap: 12px; }
  h1 { font-family: var(--display); font-weight: 700; font-size: clamp(30px, 6vw, 42px); line-height: 1.05; margin: 0; }
  .deck { color: var(--muted); max-width: 62ch; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-family: var(--mono); font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
  .latest { background: var(--accent-soft); color: var(--accent); padding: 1px 8px; border-radius: 999px; font-weight: 600; }
  main { display: grid; gap: 16px; }
  .issue { background: var(--surface); border: 1px solid var(--faint); border-radius: 10px; padding: 20px 22px; display: grid; gap: 12px; }
  ol { margin: 0; padding-left: 1.3em; display: grid; gap: 6px; }
  li { font-weight: 500; text-wrap: pretty; }
  li::marker { font-family: var(--mono); font-size: 13px; color: var(--muted); font-weight: 400; }
  .links { display: flex; flex-wrap: wrap; gap: 8px 20px; font-weight: 600; }
  footer { font-family: var(--mono); font-size: 12.5px; color: var(--muted); }
</style>
</head>
<body>
<div class="page">
  <header>
    <h1>${esc(cfg.name)}</h1>
    <p class="deck">${esc(cfg.tagline)}</p>
  </header>
  <main>${issues.map(card).join("")}
  </main>
  <footer>${issues.length} issue${issues.length === 1 ? "" : "s"} · a new one each Monday</footer>
</div>
</body>
</html>
`;
fs.writeFileSync(path.join(SITE, "index.html"), html);
console.log(`front  index.html (${issues.length} issue${issues.length === 1 ? "" : "s"})`);
