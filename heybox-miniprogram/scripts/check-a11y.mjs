/**
 * 可访问性检查：触摸目标尺寸、可访问名称、图片替代文本。
 * 用法：node scripts/check-a11y.mjs
 * 规则：交互元素高度 ≥ 44px；按钮/输入必须有可访问名称；img 必须有 alt 或 aria-hidden。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const REPO = path.resolve(ROOT, '..');
const DIST = path.join(ROOT, 'dist-web');
const AVATARS = path.join(REPO, 'tests', 'fixtures', 'avatars');
const sample = require(path.join(REPO, 'tests', 'fixtures', 'sample-data.js'));
const PORT = 4183;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) { res.writeHead(404); return res.end('{}'); }
  if (url.pathname.startsWith('/assets/avatars/')) {
    const f = path.join(AVATARS, path.basename(url.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return fs.createReadStream(f).pipe(res); }
    res.writeHead(404); return res.end();
  }
  const f = path.join(DIST, url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

function buildFixture() {
  const ids = [...sample.ids, '111111111'];
  const profiles = Object.fromEntries(ids.map((id, i) => [id, { profile: { personaname: '玩家' + i, avatarfull: `/assets/avatars/${id}.jpg` } }]));
  const histories = Object.fromEntries(ids.map((id) => [id, []]));
  const details = {};
  for (let n = 0; n < 12; n++) {
    const d = structuredClone(sample.matchDetails[n % 2 ? 'sample-001' : 'sample-002']);
    Object.assign(d, { match_id: String(9000000000 + n), start_time: Math.floor(Date.UTC(2020, 0, 1 + n) / 1000), radiant_win: n % 2 === 1 });
    d.players.slice(0, 5).forEach((p, i) => { p.account_id = ids[i]; p.personaname = '玩家' + i; p.player_slot = i; });
    details[d.match_id] = d;
    ids.forEach((id, i) => histories[id].push({ ...d.players[i], match_id: d.match_id, start_time: d.start_time, duration: d.duration, radiant_win: d.radiant_win }));
  }
  return { ids, profiles, histories, details, friends: { ownerSteamId: String(BigInt(ids[0]) + 76561197960265728n), friends: ids.slice(1).map((id, i) => ({ steamId: String(BigInt(id) + 76561197960265728n), name: '好友' + i, avatar: `/assets/avatars/${id}.jpg` })) } };
}

const SCAN = () => {
  const out = [];
  const labelText = (el) => {
    const wrap = el.closest('label');
    if (wrap) return (wrap.textContent || '').trim();
    if (el.labels && el.labels.length) return [...el.labels].map((l) => l.textContent.trim()).join(' ');
    return '';
  };
  const name = (el) => (el.getAttribute('aria-label') || labelText(el) || el.textContent || '').trim() || (el.getAttribute('placeholder') || '').trim();
  for (const el of document.querySelectorAll('button, a, input, [role=button], summary')) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') continue;
    if (el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue; // 视觉隐藏控件由外层标签承担交互
    const tag = el.tagName.toLowerCase();
    const box = el.closest('label') && /checkbox|radio/.test(el.type || '') ? el.closest('label').getBoundingClientRect() : r;
    if (box.height < 44) out.push({ type: 'touch', el: tag, cls: String(el.className).slice(0, 36), text: name(el).slice(0, 20), value: `${Math.round(box.height)}px` });
    if (!name(el)) out.push({ type: 'name', el: tag, cls: String(el.className).slice(0, 36), text: '', value: '缺可访问名称' });
  }
  for (const img of document.querySelectorAll('img')) {
    if (!img.hasAttribute('alt') && img.getAttribute('aria-hidden') !== 'true') {
      out.push({ type: 'img', el: 'img', cls: String(img.className).slice(0, 36), text: (img.getAttribute('src') || '').slice(-24), value: '缺 alt' });
    }
  }
  return out;
};

const findings = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const fixture = buildFixture();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
await page.route('**/api/**', async (route) => {
  const url = route.request().url().split('?')[0];
  const pr = url.match(/\/players\/(\d+)$/), h = url.match(/\/players\/(\d+)\/matches$/), m = url.match(/\/matches\/(\d+)$/);
  const body = url.endsWith('/steam/friends') ? fixture.friends : pr ? fixture.profiles[pr[1]] : h ? fixture.histories[h[1]] : m ? fixture.details[m[1]] : null;
  await route.fulfill({ status: body ? 200 : 404, json: body || {} });
});
await page.goto(`http://127.0.0.1:${PORT}/`);
for (const v of await page.evaluate(SCAN)) findings.push({ state: 'home', ...v });

await page.locator('#owner-account').fill(fixture.ids[0]);
await page.locator('#generate').click();
await page.locator('#friend-results').waitFor({ state: 'visible' });
for (const v of await page.evaluate(SCAN)) findings.push({ state: 'friends', ...v });

await page.locator('[data-friend]').nth(0).check();
await page.locator('[data-friend]').nth(1).check();
await page.locator('#consent').check();
await page.locator('#generate').click();
await page.locator('#result').waitFor({ state: 'visible' });
await page.waitForTimeout(300);
for (const tab of ['overview', 'analysis', 'history']) {
  await page.locator(`#tab-${tab}`).click();
  await page.waitForTimeout(200);
  for (const v of await page.evaluate(SCAN)) findings.push({ state: `report-${tab}`, ...v });
}

await browser.close();
server.close();

if (!findings.length) {
  console.log('可访问性检查通过：触摸目标、可访问名称、图片替代文本均达标。');
} else {
  const byType = findings.reduce((m, f) => ((m[f.type] = (m[f.type] || 0) + 1), m), {});
  console.error(`发现 ${findings.length} 处问题（${Object.entries(byType).map(([k, v]) => `${k}:${v}`).join(' ')}）：`);
  for (const f of findings.slice(0, 20)) console.error(`  [${f.state}] ${f.type} <${f.el}> ${f.cls} ${f.value} ${f.text}`);
  process.exitCode = 1;
}
