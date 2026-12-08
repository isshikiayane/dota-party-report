'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { createWebUpstream } = require('../server/web-upstream');
const { serveWeb } = require('../server/web-files');

test('finishing a query refreshes the performance panel instead of leaving a stale analyzing label', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../heybox-miniprogram/src/main.js'), 'utf8').match(/function busy\(value\) \{[\s\S]*?(?=function inputRow)/)[0];
  let renders = 0;
  const state = { data: {}, busy: true };
  const context = { state, $: () => ({ setAttribute() {}, textContent: '' }), document: { querySelectorAll: () => [] }, renderBoard: () => { renders++; } };
  vm.runInNewContext(source + 'busy(false);', context);
  assert.equal(state.busy, false); assert.equal(renders, 1);
});

async function invoke(handler, value, method = 'GET') {
  const url = new URL(value, 'http://localhost');
  let status, body;
  const handled = await handler({ method, url: value }, { writeHead(code) { status = code; }, end(value) { body = value; } }, url);
  return { handled, status, data: body && JSON.parse(body) };
}

test('browser proxy restricts routes, methods and query values before accessing upstream', async () => {
  let calls = 0;
  const handler = createWebUpstream({ fetchImpl: async () => { calls++; throw new Error(); } });
  for (const url of ['/api/opendota/../../secret', '/api/opendota/heroes', '/api/opendota/players/4294967296', '/api/opendota/players/1/matches?limit=10000', '/api/opendota/players/1?api_key=bad', '/api/opendota/players/1?url=http://private/', '/api/steam/friends?steamId=76561197960265728']) {
    const result = await invoke(handler, url);
    assert.ok(result.status === 400 || result.handled === false);
  }
  assert.equal((await invoke(handler, '/api/opendota/players/1', 'POST')).status, 405);
  assert.equal(calls, 0);
});

test('OpenDota forwarding fixes the host and history limit, deduplicates and expires its bounded cache', async () => {
  let time = 0, calls = 0;
  const handler = createWebUpstream({ now: () => time, fetchImpl: async url => {
    calls++; assert.equal(url.origin, 'https://api.opendota.com');
    assert.equal(url.pathname, '/api/players/123/matches');
    assert.equal(url.searchParams.get('limit'), '5000');
    return { status: 200, json: async () => [{ match_id: calls }] };
  } });
  const [a, b] = await Promise.all([invoke(handler, '/api/opendota/players/123/matches'), invoke(handler, '/api/opendota/players/123/matches')]);
  assert.equal(calls, 1); assert.deepEqual(a.data, b.data);
  assert.equal((await invoke(handler, '/api/opendota/players/123/matches')).status, 200); assert.equal(calls, 1);
  time = 12 * 60 * 60 * 1000 + 1;
  await invoke(handler, '/api/opendota/players/123/matches'); assert.equal(calls, 2);
});

test('Steam requests use only the existing local service and propagate private-list errors', async () => {
  const handler = createWebUpstream({ fetchImpl: async url => {
    assert.equal(url.origin, 'http://127.0.0.1:5182');
    return { status: 403, json: async () => ({ message: '好友列表未公开' }) };
  } });
  const response = await invoke(handler, '/api/steam/friends?steamId=76561197960265729');
  assert.equal(response.status, 403); assert.match(response.data.message, /未公开/);
});

test('upstream failures are visible and cannot poison cache or leak internal details', async () => {
  const handler = createWebUpstream({ fetchImpl: async () => { throw new Error('internal-secret'); } });
  const response = await invoke(handler, '/api/opendota/matches/123');
  assert.equal(response.status, 502); assert.ok(!JSON.stringify(response).includes('internal-secret'));
});

test('static site serves the same app for home and existing report links, blocks traversal and supports HEAD', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dota-web-parity-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'index.html'), '<title>遗迹数计</title>');
  fs.mkdirSync(path.join(root, 'assets')); fs.writeFileSync(path.join(root, 'assets', 'app.js'), 'export default 1');
  async function read(value, method = 'GET') {
    let status, headers, body;
    await serveWeb({ method }, { writeHead(code, values) { status = code; headers = values; }, end(value) { body = value; } }, new URL(value, 'http://localhost'), root);
    return { status, headers, body: body?.toString() };
  }
  const home = await read('/');
  assert.equal(home.status, 200); assert.equal((await read('/report?ids=1,2')).body, home.body);
  assert.equal((await read('/assets/app.js')).headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal((await read('/assets/app.js', 'HEAD')).body, undefined);
  assert.equal((await read('/assets/%2e%2e%2f%2e%2e%2fsecret')).status, 404);
});

test('browser adapter routes requests locally, rejects unrelated hosts and does not invent a logged-in identity', async t => {
  const previous = global.location;
  global.location = { origin: 'http://127.0.0.1:5300' };
  t.after(() => { global.location = previous; });
  const adapter = await import(pathToFileURL(path.resolve(__dirname, '../heybox-miniprogram/web/browser.js')));
  assert.equal(adapter.requestUrl({ url: 'https://api.opendota.com/api/players/1/matches', params: { limit: 5000 } }).href, 'http://127.0.0.1:5300/api/opendota/players/1/matches?limit=5000');
  assert.throws(() => adapter.requestUrl({ url: 'https://evil.example/api/players/1' }));
  await assert.rejects(adapter.default.user.getInfo(), /填写自己的 Steam/);
});

test('browser adapter reports HTML and malformed JSON as readable errors', async t => {
  const previousFetch = global.fetch, previousLocation = global.location;
  global.location = { origin: 'http://127.0.0.1:5318' };
  t.after(() => { global.fetch = previousFetch; global.location = previousLocation; });
  const { default: adapter } = await import(pathToFileURL(path.resolve(__dirname, '../heybox-miniprogram/web/browser.js')));
  const config = { url: 'https://api.opendota.com/api/players/1' };
  global.fetch = async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  await assert.rejects(adapter.network.request(config), /查询服务暂不可用/);
  global.fetch = async () => new Response('<!doctype html>', { headers: { 'content-type': 'application/json' } });
  await assert.rejects(adapter.network.request(config), /数据格式异常/);
  global.fetch = async () => Response.json({ profile: {} });
  assert.deepEqual((await adapter.network.request(config)).data, { profile: {} });
});

test('Vite development and preview serve API JSON instead of falling back to HTML', async t => {
  const previousFetch = global.fetch;
  global.fetch = async () => Response.json({ profile: { personaname: 'Fixture' } });
  t.after(() => { global.fetch = previousFetch; });
  const { default: config } = await import(pathToFileURL(path.resolve(__dirname, '../heybox-miniprogram/web/vite.config.js')));
  for (const hook of ['configureServer', 'configurePreviewServer']) {
    let middleware;
    config.plugins[0][hook]({ middlewares: { use(fn) { middleware = fn; } } });
    for (const [url, expected] of [['/api/opendota/players/1', 200], ['/api/opendota/players/0', 400], ['/api/missing', 404]]) {
      let status, headers, body;
      await middleware({ method: 'GET', url }, { writeHead(code, values) { status = code; headers = values; }, end(value) { body = value; } }, () => assert.fail('API fell through to the HTML server'));
      assert.equal(status, expected);
      assert.match(headers['content-type'], /application\/json/);
      assert.ok(JSON.parse(body));
    }
  }
});

test('release bundles and native pages exclude demo entries, fixtures and fixture avatars', () => {
  const root = path.resolve(__dirname, '..');
  for (const folder of ['heybox-miniprogram/dist-web', 'heybox-miniprogram/dist']) {
    const full = path.join(root, folder);
    assert.equal(fs.existsSync(path.join(full, 'assets/avatars')), false);
    const html = fs.readFileSync(path.join(full, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /id="demo"|先看示例|先看实例/);
    for (const file of fs.readdirSync(path.join(full, 'assets')).filter(file => file.endsWith('.js'))) {
      assert.doesNotMatch(fs.readFileSync(path.join(full, 'assets', file), 'utf8'), /息息壤壤我们的武陵|内置演示数据|内置样例|当前为内置示例/);
    }
  }
  assert.equal(fs.existsSync(path.join(root, 'wechat-miniprogram/miniprogram/utils/sample-data.js')), false);
  assert.equal(fs.existsSync(path.join(root, 'wechat-miniprogram/miniprogram/assets/avatars')), false);
  assert.equal(fs.existsSync(path.join(root, 'heybox-miniprogram/src/generated/sample.js')), false);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'wechat-miniprogram/miniprogram/pages/index/index.wxml'), 'utf8'), /loadSample|先看示例/);
});

test('web build preserves original Heybox stylesheet, fonts, assets and main entry', () => {
  const root = path.resolve(__dirname, '../heybox-miniprogram');
  const html = fs.readFileSync(path.join(root, 'dist-web/index.html'), 'utf8');
  for (const label of ['遗迹数计', '档案概览', '最近表现', '对局记录', '评分如何计算']) assert.ok(html.includes(label));
  assert.ok(fs.existsSync(path.join(root, 'dist-web/fonts/noto-sans-sc-heading.ttf')));
  assert.ok(fs.existsSync(path.join(root, 'dist-web/html-to-image-license.txt')));
  assert.ok(fs.readdirSync(path.join(root, 'dist-web/assets')).some(name => /^index-.*\.css$/.test(name)));
});
