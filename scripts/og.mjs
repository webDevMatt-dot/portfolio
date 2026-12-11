// Share images (1200x630) for every case study, in English and Portuguese.
// Run:  PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/og.mjs [feed.json]
// The feed is godjitech.com/api/portfolio (or a saved copy). Uses the installed Chrome.
// Writes assets/og/<slug>.jpg and assets/og/<slug>-pt.jpg.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const feed = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], 'utf8'))
  : await (await fetch('https://godjitech.com/api/portfolio')).json();

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const file = (u) => pathToFileURL(resolve(root, u)).href;
const full = (u) => u.replace('assets/shots/card/', 'assets/shots/');

function html(p, pt) {
  const title = (pt && p.title_pt) || p.title;
  const [name, sub] = title.split(/\s+—\s+/);
  const type = (pt && p.type_label_pt) || p.type_label || '';
  const metric = (pt && p.metric_pt) || p.metric || '';
  let art;
  if (p.video) art = `<div class="art wide"><img src="${file(p.video.replace(/\.(mp4|webm)$/, '.webp'))}"></div>`;
  else if (p.phones) art = `<div class="art phones">${p.shots.slice(0, 3).map((s) => `<img src="${file(full(s))}">`).join('')}</div>`;
  else art = `<div class="art shot"><img src="${file(full(p.shots[0]))}"></div>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;background:#08090c;color:#e6e9ef;font-family:Inter,sans-serif;position:relative}
body:before{content:'';position:absolute;inset:0;background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px);background-size:48px 48px}
.orb{position:absolute;width:620px;height:620px;border-radius:50%;filter:blur(90px);opacity:.35;background:radial-gradient(circle,#3b4a6b,transparent 70%);right:-160px;top:-200px}
.l{position:absolute;left:64px;top:62px;bottom:58px;width:520px;display:flex;flex-direction:column}
.eye{font-family:'JetBrains Mono',monospace;font-size:15px;letter-spacing:.14em;text-transform:uppercase;color:#9aa3b1}
h1{font-size:${name.length > 16 ? 58 : 70}px;line-height:1.02;letter-spacing:-.035em;font-weight:800;margin-top:26px}
.sub{font-size:27px;line-height:1.25;color:#c9ced8;margin-top:16px;font-weight:600;letter-spacing:-.01em}
.metric{margin-top:auto;font-family:'JetBrains Mono',monospace;font-size:16px;color:#e6e9ef;display:flex;gap:12px;align-items:center}
.metric:before{content:'';width:22px;height:1px;background:#9aa3b1;flex:none}
.by{margin-top:22px;display:flex;align-items:center;gap:14px;font-size:17px;color:#9aa3b1}
.by img{height:22px}
.art{position:absolute;right:0;top:0;bottom:0;width:560px;display:flex;align-items:center;justify-content:center}
.art.shot img{width:620px;height:420px;object-fit:cover;object-position:top left;border-radius:16px;border:1px solid #2a3242;position:absolute;left:24px;top:105px;box-shadow:0 30px 80px #0009}
.art.wide img{width:560px;height:280px;object-fit:cover;border-radius:16px;border:1px solid #2a3242;box-shadow:0 30px 80px #0009;margin-right:30px}
.art.phones{gap:16px;align-items:flex-start;padding-top:70px}
.art.phones img{width:160px;border-radius:18px;border:1px solid #2a3242;box-shadow:0 24px 60px #0009}
.art.phones img:nth-child(2){margin-top:40px}
</style></head><body><div class="orb"></div>
<div class="l"><div class="eye">${pt ? 'Estudo de caso' : 'Case study'} · ${esc(type)}</div><h1>${esc(name)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}
<div class="metric">${esc(metric)}</div>
<div class="by"><img src="${file('assets/brand/wdm-mark.png')}"> Matthew Gift Luis · Godji Tech</div></div>
${art}</body></html>`;
}

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const tmp = resolve(tmpdir(), 'portfolio-og.html');
for (const p of feed.projects) {
  if (!p.case_study_url || !(p.shots || []).length) continue;
  for (const pt of [false, true]) {
    // A file page, so it may load the local screenshots.
    writeFileSync(tmp, html(p, pt));
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const out = resolve(root, `assets/og/${p.slug}${pt ? '-pt' : ''}.jpg`);
    await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
    console.log(out.replace(root + '/', ''));
  }
}
await browser.close();
rmSync(tmp, { force: true });
