/**
 * 运行态对比度扫描：在真实渲染下遍历可见文字，计算与合成后背景的对比度。
 * 用法：node scripts/check-contrast.mjs
 * 前置：dist-web 已构建。
 * 规则：正文 ≥ 4.5:1；大字（≥24px 或 ≥18.66px 且 700 以上字重）≥ 3:1。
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
const PORT = 4182;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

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
  for (let n = 0; n < 20; n++) {
    const d = structuredClone(sample.matchDetails[n % 2 ? 'sample-001' : 'sample-002']);
    Object.assign(d, { match_id: String(9000000000 + n), start_time: Math.floor(Date.UTC(2020, 0, 1 + n) / 1000), radiant_win: n % 2 === 1 });
    d.players.slice(0, 5).forEach((p, i) => { p.account_id = ids[i]; p.personaname = '玩家' + i; p.player_slot = i; });
    d.players.slice(5).forEach((p, i) => { p.account_id = String(333333330 + i); p.personaname = '公开' + i; p.player_slot = 128 + i; });
    details[d.match_id] = d;
    ids.forEach((id, i) => histories[id].push({ ...d.players[i], match_id: d.match_id, start_time: d.start_time, duration: d.duration, radiant_win: d.radiant_win }));
  }
  const friends = {
    ownerSteamId: String(BigInt(ids[0]) + 76561197960265728n),
    friends: ids.slice(1).map((id, i) => ({ steamId: String(BigInt(id) + 76561197960265728n), name: '好友' + i, avatar: `/assets/avatars/${id}.jpg` })),
  };
  return { ids, profiles, histories, details, friends };
}

const SCAN = () => {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const over = (fg, bg) => fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3])).concat(1);
  const lum = (rgb) => {
    const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); };

  const bgOf = (el) => {
    const chain = [];
    for (let n = el; n; n = n.parentElement) chain.push(n);
    const base = parse(getComputedStyle(document.documentElement).backgroundColor) || [255, 255, 255, 1];
    let acc = base[3] === 0 ? [255, 255, 255, 1] : base;
    for (const n of chain.reverse()) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c[3] > 0) acc = over(c, acc);
    }
    return acc;
  };

  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!text) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
    if (el.closest('[hidden]')) continue;
    const fg = parse(s.color);
    if (!fg) continue;
    const bg = bgOf(el);
    const fgOnBg = fg[3] < 1 ? over(fg, bg) : fg;
    const r = ratio(fgOnBg, bg);
    const size = parseFloat(s.fontSize);
    const bold = Number(s.fontWeight) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const min = large ? 3 : 4.5;
    if (r < min) {
      out.push({
        text: text.slice(0, 24),
        cls: el.className && typeof el.className === 'string' ? el.className.slice(0, 40) : el.tagName,
        color: s.color, bg: `rgb(${bg.slice(0, 3).map(Math.round).join(',')})`,
        size, ratio: Number(r.toFixed(2)), min,
      });
    }
  }
  return out;
};

const all = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

for (const scheme of ['light', 'dark']) {
  const fixture = buildFixture();
  const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.route('**/api/**', async (route) => {
    const url = route.request().url().split('?')[0];
    const pr = url.match(/\/players\/(\d+)$/), h = url.match(/\/players\/(\d+)\/matches$/), m = url.match(/\/matches\/(\d+)$/);
    const body = url.endsWith('/steam/friends') ? fixture.friends : pr ? fixture.profiles[pr[1]] : h ? fixture.histories[h[1]] : m ? fixture.details[m[1]] : null;
    await route.fulfill({ status: body ? 200 : 404, json: body || {} });
  });
  await page.goto(`http://127.0.0.1:${PORT}/`);
  for (const v of await page.evaluate(SCAN)) all.push({ scheme, state: 'home', ...v });

  await page.locator('#owner-account').fill(fixture.ids[0]);
  await page.locator('#generate').click();
  await page.locator('#friend-results').waitFor({ state: 'visible' });
  await page.locator('[data-friend]').nth(0).check();
  await page.locator('[data-friend]').nth(1).check();
  await page.locator('#consent').check();
  await page.locator('#generate').click();
  await page.locator('#result').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  for (const tab of ['overview', 'analysis', 'history']) {
    await page.locator(`#tab-${tab}`).click();
    await page.waitForTimeout(250);
    for (const v of await page.evaluate(SCAN)) all.push({ scheme, state: `report-${tab}`, ...v });
  }
  await page.locator('#tab-overview').click();
  await page.locator('#card').click();
  await page.locator('#card-dialog').waitFor({ state: 'visible' });
  for (const v of await page.evaluate(SCAN)) all.push({ scheme, state: 'card', ...v });

  await ctx.close();
}

await browser.close();
server.close();

if (!all.length) {
  console.log('对比度扫描通过：所有可见文字均达标。');
} else {
  console.error(`发现 ${all.length} 处对比度不足：`);
  for (const v of all) console.error(`  [${v.scheme}/${v.state}] ${v.ratio}:1 (需 ${v.min}) ${v.color} on ${v.bg} · ${v.size}px · ${v.cls} · “${v.text}”`);
  process.exitCode = 1;
}
