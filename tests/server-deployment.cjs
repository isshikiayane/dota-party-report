'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const vm = require('node:vm');
const { once } = require('node:events');
const config = require('../wechat-miniprogram/miniprogram/config');
const createApi = require('../wechat-miniprogram/miniprogram/utils/api');
const { createReportHandler } = require('../server/http-api');

test('web report labels real data correctly and downloads its PNG without the mini-tool bridge', async () => {
  const data = structuredClone(require('./fixtures/sample-data'));
  data.meta.server_generated = true;
  const html = require('../work/build_dota_report').renderReport(data);
  assert.ok(html.includes('<title>Dota 2 开黑档案 · 公开战绩报告</title>'));
  assert.ok(html.includes('从本次查询的玩家中至少选择 2 人'));
  const source = html.match(/async function saveShareCard\(\) \{[\s\S]*?(?=      function render\(\))/)[0];
  const elements = { shareStatus: {}, shareHint: {}, saveShare: {} };
  let clicked = false, removed = false, appended = false;
  const link = { click() { clicked = true; }, remove() { removed = true; } };
  await vm.runInNewContext('(' + source + ')()', {
    window: {}, shareDataUrl: 'data:image/png;base64,test',
    document: { getElementById: id => elements[id], createElement: tag => { assert.equal(tag, 'a'); return link; }, body: { appendChild: () => { appended = true; } } }
  });
  assert.equal(link.download, 'dota-party-card.png');
  assert.equal(link.href, 'data:image/png;base64,test');
  assert.ok(clicked && removed && appended);
  assert.equal(elements.shareStatus.textContent, '已发起分享卡下载。');
});

async function serve(t, handler) {
  const server = http.createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return 'http://127.0.0.1:' + server.address().port;
}

test('release keeps cloud calls while develop can use the SSH tunnel', async t => {
  const original = { ...config };
  t.after(() => Object.assign(config, original));
  config.serverBaseUrl = '';
  config.developmentServerBaseUrl = 'http://127.0.0.1:5300';
  let cloudCalls = 0, requests = 0, env = 'release';
  const api = createApi({
    getAccountInfoSync: () => ({ miniProgram: { envVersion: env } }),
    cloud: { callFunction: async () => { cloudCalls++; return { result: { code: 0 } }; } },
    request: options => { requests++; assert.equal(options.url, 'http://127.0.0.1:5300/api/dota-report'); options.success({ statusCode: 200, data: { code: 0 } }); }
  }, () => ({ globalData: { cloudReady: true } }));
  for (env of ['release', 'trial']) { assert.equal(api.isReady(), true); await api.callFunction({ data: {} }); }
  env = 'develop';
  assert.equal(api.isReady(), true);
  await api.callFunction({ data: {} });
  assert.equal(cloudCalls, 2); assert.equal(requests, 1);
});

test('HTTP transport propagates server and network errors and rejects public plaintext', async t => {
  const original = { ...config };
  t.after(() => Object.assign(config, original));
  config.serverBaseUrl = 'https://api.example.com';
  let fail = false;
  const api = createApi({ request: options => {
    if (fail) return options.fail({ errMsg: 'request:fail timeout' });
    options.success({ statusCode: 429, data: { message: '请求较多' } });
  } }, () => ({}));
  await assert.rejects(api.callFunction({ data: {} }), /请求较多/);
  fail = true;
  await assert.rejects(api.callFunction({ data: {} }), /timeout/);
  config.serverBaseUrl = 'http://api.example.com';
  assert.throws(() => api.isReady(), /HTTPS/);
});

test('HTTP boundary rejects malformed, oversized and unsupported requests before invocation', async t => {
  let calls = 0;
  const base = await serve(t, createReportHandler(async () => { calls++; return { code: 0 }; }));
  const post = body => fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  assert.equal((await fetch(base)).status, 405);
  assert.equal((await fetch(base, { method: 'POST', body: '{}' })).status, 415);
  for (const body of ['{', 'null', '[]', '{}', '{"mode":"delete","accountIds":["1","2"]}', '{"accountIds":{}}', '{"accountIds":[{},"2"]}']) assert.equal((await post(body)).status, 400);
  assert.equal((await post('x'.repeat(8193))).status, 413);
  assert.equal(calls, 0);
});

test('HTTP adapter preserves all four existing report contracts', async t => {
  const base = await serve(t, createReportHandler(async event => ({ code: 0, data: event })));
  for (const mode of ['report', 'match', 'analysis', 'blame']) {
    const event = { mode, accountIds: ['123456', '234567'], matchIds: ['123'], matchId: '123' };
    const response = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(event) });
    assert.equal(response.status, 200); assert.deepEqual((await response.json()).data, event);
  }
});

test('HTTP adapter bounds simultaneous upstream work', async t => {
  let release, started = 0;
  const pending = new Promise(resolve => { release = resolve; });
  const base = await serve(t, createReportHandler(async () => { started++; await pending; return { code: 0 }; }));
  const post = () => fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"accountIds":["1","2"]}' });
  const requests = [post(), post(), post(), post()];
  for (let i = 0; started < 4 && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 10));
  try { assert.equal(started, 4); assert.equal((await post()).status, 429); }
  finally { release(); await Promise.all(requests); }
});

test('real service runs without CloudBase SDK and a mini program request reaches its report logic', async t => {
  const originalFetch = global.fetch, original = { ...config };
  t.after(() => { global.fetch = originalFetch; Object.assign(config, original); });
  global.fetch = async url => {
    const parsed = new URL(url);
    if (parsed.hostname !== 'api.opendota.com') return originalFetch(url);
    return { ok: true, status: 200, json: async () => parsed.pathname.endsWith('/matches') ? [] : { profile: { personaname: 'Deployment test' } } };
  };
  const server = require('../server/index').createServer();
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  config.serverBaseUrl = 'http://127.0.0.1:' + server.address().port;
  const api = createApi({ request: options => originalFetch(options.url, {
    method: options.method, headers: options.header, body: JSON.stringify(options.data)
  }).then(async response => options.success({ statusCode: response.status, data: await response.json() })).catch(options.fail) }, () => ({}));
  const response = await api.callFunction({ data: { accountIds: ['123456', '234567'] } });
  assert.equal(response.result.code, 0);
  assert.equal(response.result.data.players['123456'].name, 'Deployment test');
  assert.equal(response.result.data.meta.match_limit, 5000);
  assert.equal(require.cache[require.resolve('../wechat-miniprogram/cloudfunctions/dotaReport')].exports.main instanceof Function, true);
});
