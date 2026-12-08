/**
 * Web 端截图基线：本地静态服务 + 夹具拦截 + 深浅双主题多宽度截图。
 * 用法：node scripts/screenshot-baseline.mjs [--tag 名称]
 * 前置：先构建 dist-web（npx vite build --config web/vite.config.js --configLoader native）
 * 产物：output/playwright-baseline-<日期>/<light|dark>/<状态>-<宽度>.png
 */
import http from 'node:http';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '..');
const DIST = path.join(ROOT, 'dist-web');
const AVATARS = path.join(REPO, 'tests', 'fixtures', 'avatars');
const sample = require(path.join(REPO, 'tests', 'fixtures', 'sample-data.js'));

const tagArg = process.argv.indexOf('--tag');
const TAG = tagArg > -1 ? process.argv[tagArg + 1] : new Date().toISOString().slice(0, 10).replace(/-/g, '');
const OUT = path.join(REPO, 'output', `playwright-baseline-${TAG}`);
const PORT = 4180;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

function serveFile(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"message":"夹具未覆盖"}'); return; }
    if (url.pathname.startsWith('/assets/avatars/')) return serveFile(res, path.join(AVATARS, path.basename(url.pathname)));
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    serveFile(res, path.join(DIST, rel));
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function buildFixture() {
  const ids = [...sample.ids, '111111111', '222222222'];
  const names = ['小舟', '今晚打到赢 NightShift', '绿色英雄享受者', '中路有眼', '超长昵称 LongName一起守高地'];
  const profiles = Object.fromEntries(ids.map((id, i) => [id, { profile: { personaname: names[i], avatarfull: `/assets/avatars/${id}.jpg` } }]));
  const histories = Object.fromEntries(ids.map((id) => [id, []]));
  const details = {};
  for (let n = 0; n < 65; n++) {
    const detail = structuredClone(sample.matchDetails[n % 2 ? 'sample-001' : 'sample-002']);
    Object.assign(detail, { match_id: String(9000000000 + n), start_time: Math.floor(Date.UTC(2017 + Math.floor(n / 7), n % 7, 1, 20) / 1000), radiant_win: n % 2 === 1 });
    detail.players.slice(0, 5).forEach((p, i) => { p.account_id = ids[i]; p.personaname = names[i]; p.player_slot = i; });
    detail.players.slice(5).forEach((p, i) => { p.account_id = String(333333330 + i); p.personaname = '公开玩家 ' + (i + 1); p.player_slot = 128 + i; });
    details[detail.match_id] = detail;
    ids.forEach((id, i) => {
      if (i > 1 && n % 3 === 0) return;
      const p = detail.players[i];
      histories[id].push({ ...p, match_id: detail.match_id, start_time: detail.start_time, duration: detail.duration, radiant_win: detail.radiant_win });
    });
  }
  const owner = String(BigInt(ids[0]) + 76561197960265728n);
  const friends = ids.slice(1).map((id, i) => ({ steamId: String(BigInt(id) + 76561197960265728n), name: names[i + 1], avatar: profiles[id].profile.avatarfull }));
  return { ids, profiles, histories, details, friends: { ownerSteamId: owner, friends } };
}

async function routeApi(page, fixture) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url().split('?')[0];
    const profile = url.match(/\/players\/(\d+)$/);
    const history = url.match(/\/players\/(\d+)\/matches$/);
    const match = url.match(/\/matches\/(\d+)$/);
    const body = url.endsWith('/steam/friends') ? fixture.friends : profile ? fixture.profiles[profile[1]] : history ? fixture.histories[history[1]] : match ? fixture.details[match[1]] : null;
    await route.fulfill({ status: body ? 200 : 404, json: body || { message: '夹具未覆盖' } });
  });
  await page.route('https://**', (route) => route.abort());
}

const stats = { shots: 0, overflow: [], errors: [] };

async function shoot(page, dir, name) {
  const file = path.join(OUT, dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  stats.shots += 1;
}

async function run() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('缺少 dist-web，请先构建');
  const server = await startServer();
  const fixture = buildFixture();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const scheme of ['light', 'dark']) {
    fs.mkdirSync(path.join(OUT, scheme), { recursive: true });
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => stats.errors.push(`${scheme}: ${e.message}`));
    await routeApi(page, fixture);
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

    for (const width of [320, 390, 430, 1024]) {
      await page.setViewportSize({ width, height: width === 1024 ? 900 : 844 });
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) stats.overflow.push(`${scheme} home ${width}`);
      await shoot(page, scheme, `home-${width}`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#owner-account').fill(fixture.ids[0]);
    await page.locator('#generate').click();
    await page.locator('#friend-results').waitFor({ state: 'visible' });
    await page.locator('[data-friend]').nth(0).check();
    await page.locator('[data-friend]').nth(1).check();

    const search = page.locator('#friend-search');
    const clearSearch = page.locator('#clear-friend-search');
    await search.fill('no-matching-friend');
    assert.equal(await page.locator('[data-friend]').count(), 0);
    await clearSearch.click();
    assert.equal(await search.inputValue(), '');
    assert.equal(await search.evaluate((input) => input === document.activeElement), true);
    assert.equal(await page.locator('[data-friend]:checked').count(), 2);

    const queryAction = page.locator('.query-action');
    await page.setViewportSize({ width: 390, height: 550 });
    assert.equal(await queryAction.evaluate((element) => getComputedStyle(element).position), 'static');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.query-action')).position === 'sticky');
    await shoot(page, scheme, 'selected-390');

    await page.locator('#consent').check();
    await page.locator('#generate').click();
    await page.locator('#result').waitFor({ state: 'visible' });
    await page.waitForTimeout(400);
    await shoot(page, scheme, 'report-overview-390');

    await page.locator('#tab-analysis').click();
    await shoot(page, scheme, 'report-analysis-390');
    await page.locator('#tab-history').click();
    await shoot(page, scheme, 'report-history-390');

    const row = page.locator('button.match-row').first();
    if (await row.count()) {
      await row.click();
      await page.locator('#review-dialog').waitFor({ state: 'visible' });
      await shoot(page, scheme, 'review-390');
      await page.locator('#close-review').click();
    }

    await page.locator('#tab-overview').click();

    await page.locator('#card').click();
    await page.locator('#card-dialog').waitFor({ state: 'visible' });
    await shoot(page, scheme, 'card-390');

    await ctx.close();
  }

  await browser.close();
  server.close();

  const lines = [
    `截图 ${stats.shots} 张 → ${path.relative(REPO, OUT)}`,
    `横向溢出：${stats.overflow.length ? stats.overflow.join('、') : '无'}`,
    `页面报错：${stats.errors.length ? stats.errors.join('；') : '无'}`,
    '好友筛选清空、选中保留、焦点恢复及短屏操作区：双主题通过',
  ];
  console.log(lines.join('\n'));
  if (stats.overflow.length || stats.errors.length) process.exitCode = 1;
}

run().catch((error) => { console.error(error); process.exit(1); });
