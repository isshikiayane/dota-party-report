import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataService } from './src/data.js';
import sample from '../../tests/fixtures/sample-data.js';
import report from '../src/generated/report.js';
import analysis from '../src/generated/analysis.js';
import power from '../src/generated/power.js';

test('Lynx 数据适配复用公开战绩 API 和 5000 场上限', async () => {
  const original = globalThis.fetch, calls = [];
  globalThis.fetch = async url => {
    calls.push(new URL(url));
    return new Response(JSON.stringify(url.includes('/matches') ? [] : { profile: {} }), { headers: { 'content-type': 'application/json' } });
  };
  try {
    const data = await createDataService('http://localhost:5190').report(['1', '2']);
    assert.equal(calls.length, 4);
    assert.ok(calls.every(url => url.origin === 'http://localhost:5190' && url.pathname.startsWith('/api/opendota/players/')));
    assert.equal(calls[1].searchParams.get('limit'), '5000');
    assert.equal(calls[1].searchParams.get('significant'), '0');
    assert.equal(report.buildStats(data, data.ids).games, 0);
  } finally { globalThis.fetch = original; }
});
test('好友适配保留账号转换、去重和资料校验', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async url => {
    assert.equal(new URL(url).pathname, '/api/auth/steam/friends');
    assert.equal(new URL(url).search, '');
    return Response.json({ ownerSteamId: '76561197960265729', friends: [{ steamId: '76561197960265730', name: '队友' }, { steamId: '76561197960265730', name: '队友' }] });
  };
  try { assert.equal((await createDataService('http://localhost:5190').friends('1')).friends.length, 1); }
  finally { globalThis.fetch = original; }
});
test('非 JSON 响应不能当作空战绩', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html>错误</html>', { headers: { 'content-type': 'text/html' } });
  try { await assert.rejects(createDataService('http://localhost:5190').report(['1','2']), /查询服务暂不可用/); }
  finally { globalThis.fetch = original; }
});
test('示例口径、成员组合和最近表现沿用原模块', () => {
  const ids = sample.meta.default_selected;
  assert.equal(report.buildStats(sample, ids).games, 4);
  assert.equal(report.buildStats(sample, ids).winrateText, '75.0%');
  assert.equal(report.buildStats(sample, sample.ids).games, 2);
  const window = power.buildWindow(sample, ids, 5);
  const reviews = window.records.map(m => analysis.buildMatchReview(sample.matchDetails[m.match_id], ids, sample.heroes));
  const board = power.buildBoard({ data: sample, selectedIds: ids, window, reviews });
  assert.equal(board.rows.length, 2);
  assert.ok(board.rows.every(row => row.contribution >= 0 && row.contribution <= 100 && row.pressure >= 0 && row.pressure <= 100));
});
