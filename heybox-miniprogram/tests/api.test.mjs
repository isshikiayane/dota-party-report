import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApi, normalizeIds, errorText } from '../src/api.js';
import sample from './fixtures/sample.js';
import report from '../src/generated/report.js';
import power from '../src/generated/power.js';
import analysis from '../src/generated/analysis.js';
const require = createRequire(import.meta.url);
const originalReport = require('../../wechat-miniprogram/miniprogram/utils/report.js');
const ids = sample.ids.slice(0, 2);
const matches = [
  { match_id: 123, start_time: 1700000000, duration: 2000, radiant_win: true, player_slot: 0, hero_id: 14, kills: 3, deaths: 2, assists: 5 },
  { match_id: 124, start_time: 1700002000, duration: 2100, radiant_win: false, player_slot: 0, hero_id: 1 },
  { match_id: 125, player_slot: 0 },
];
function fixture() {
  let time = 1700000000000;
  const calls = [];
  const api = createApi(async (config) => {
    calls.push(config);
    assert.ok(config.url.startsWith('https://api.opendota.com/api/'));
    assert.equal(config.timeout, 9000);
    if (config.url.includes('/matches/')) return { status: 200, data: { match_id: '123', players: [] } };
    return { status: 200, data: config.url.endsWith('/matches') ? structuredClone(matches) : { profile: { personaname: '<script>untrusted</script>' } } };
  }, () => time);
  return { api, calls, advance: (ms) => { time += ms; } };
}
test('账号规范化覆盖 Steam64、链接、重复与边界', () => {
  assert.deepEqual(normalizeIds(['185716598', '76561198207622376']), ids);
  assert.throws(() => normalizeIds(['185716598', '76561198145982326']), /重复/);
  for (const input of [[], ['1'], ['0', '2'], ['x', '2'], Array(6).fill('1')]) assert.throws(() => normalizeIds(input));
  assert.deepEqual(normalizeIds(['https://steamcommunity.com/profiles/76561198145982326', ids[1]]), ids);
});
test('查询复用既有统计，排除缺字段记录，保留未转义昵称供 UI 安全呈现', async () => {
  const { api, calls } = fixture();
  const data = await api.report(ids);
  assert.equal(calls.length, 4);
  assert.equal(data.meta.invalid_rows_excluded, 2);
  assert.equal(data.matches.length, 2);
  assert.equal(report.buildStats(data, ids).wins, 1);
  assert.equal(data.players[ids[0]].name, '<script>untrusted</script>');
  assert.equal(calls[1].params.limit, 5000);
});
test('账号缓存、强制刷新和 12 小时失效', async () => {
  const { api, calls, advance } = fixture();
  await api.report(ids);
  assert.equal((await api.report(ids)).meta.cache_hits, 2);
  assert.equal(calls.length, 4);
  await api.report(ids, true); assert.equal(calls.length, 8);
  advance(12 * 3600 * 1000); await api.report(ids); assert.equal(calls.length, 12);
});
test('五人共同记录完整归并', async () => {
  const { api } = fixture();
  const selected = ['1', '2', '3', '4', '5'];
  const data = await api.report(selected);
  assert.equal(data.ids.length, 5);
  assert.equal(report.buildStats(data, selected).games, 2);
  assert.equal(Object.keys(data.matches[0].players).length, 5);
});
test('昵称失败降级，比赛失败不能伪造空报告', async () => {
  const api = createApi(async (c) => {
    if (!c.url.endsWith('/matches')) throw { status: 404 };
    return { status: 200, data: matches };
  });
  const data = await api.report(ids);
  assert.equal(data.meta.profile_failures.length, 2);
  assert.equal(data.matches.length, 2);
  const broken = createApi(async () => ({ status: 200, data: {} }));
  await assert.rejects(broken.report(ids), /比赛历史格式/);
});
test('网络拒绝立即终止并提示权限问题', async () => {
  let calls = 0;
  const api = createApi(async () => { calls++; throw { code: 'PERMISSION_DENIED' }; });
  await assert.rejects(api.report(ids), (e) => e.code === 'PERMISSION_DENIED');
  assert.equal(calls, 1);
  assert.match(errorText({ code: 'PERMISSION_DENIED' }), /网络权限/);
  assert.match(errorText({ status: 429 }), /次数/);
});
test('比赛详情校验 ID 与响应，缓存不重复请求', async () => {
  const { api, calls } = fixture();
  await api.match('123'); await api.match('123'); assert.equal(calls.length, 1);
  await assert.rejects(api.match('../evil'), /无效/);
  await assert.rejects(api.match('124'), /格式异常/);
});
test('转译后的统计与现有微信算法输出完全一致', () => {
  assert.deepEqual(report.buildStats(sample, ids), originalReport.buildStats(sample, ids));
  for (const target of [5, 20, 50]) {
    const window = power.buildWindow(sample, ids, target);
    const reviews = window.records.map((r) => analysis.buildMatchReview(power.detailFor(sample, r.match_id), ids, sample.heroes));
    assert.ok(reviews.every((review) => review.teams.every((team) => team.players.every((row) => !row.pressureNotesText.includes('undefined')))));
    const board = power.buildBoard({ data: sample, selectedIds: ids, window, reviews });
    assert.equal(board.pending, 0);
    assert.equal(board.analyzed, window.candidateCount);
    assert.equal(board.rows.length, 2);
  }
});
