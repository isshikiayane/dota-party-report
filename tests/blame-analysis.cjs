'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const blame = require('../wechat-miniprogram/cloudfunctions/dotaReport/blame-analysis');
const reportUtils = require('../wechat-miniprogram/miniprogram/utils/report');
const sample = require('./fixtures/sample-data');

const results = [];
const pending = [];

function test(name, fn) {
  pending.push(Promise.resolve().then(fn).then(() => {
    results.push({ name, status: 'PASS' });
  }, error => {
    results.push({ name, status: 'FAIL', error: error.message });
  }));
}

function player(id, slot, stats) {
  return Object.assign({
    account_id: id == null ? undefined : String(id),
    personaname: id == null ? '' : 'P' + id,
    player_slot: slot,
    hero_id: slot < 128 ? slot + 1 : slot - 123,
    kills: 4,
    deaths: 5,
    assists: 10,
    net_worth: 10000,
    last_hits: 100,
    gold_per_min: 350,
    xp_per_min: 420,
    hero_damage: 18000,
    tower_damage: 900
  }, stats || {});
}

function losingDetail(matchId) {
  const dire = [
    player('1', 128, { kills: 1, deaths: 16, assists: 4, net_worth: 13000, hero_damage: 7000 }),
    player('2', 129, { kills: 8, deaths: 3, assists: 12, net_worth: 11000, hero_damage: 28000 }),
    player(null, 130, { deaths: 7 }),
    player(null, 131, { deaths: 6 }),
    player(null, 132, { deaths: 5 })
  ];
  const radiant = [0, 1, 2, 3, 4].map(index => player(null, index, { kills: 8, deaths: 3 }));
  return {
    match_id: String(matchId),
    start_time: 1700000000 + Number(matchId),
    duration: 2100,
    radiant_win: true,
    radiant_score: 40,
    dire_score: 22,
    players: radiant.concat(dire),
    od_data: { has_parsed: true }
  };
}

test('common-loss selector returns only same-team losses and respects the limit', () => {
  const ids = sample.meta.default_selected.map(String);
  const selected = reportUtils.selectBlameMatchIds(sample, ids, 5);
  assert.deepEqual(selected, ['sample-002']);
  assert.deepEqual(reportUtils.selectBlameMatchIds(sample, ids, 1), ['sample-002']);
});

test('losing-team rows are normalized, ranked, and include anonymous players', () => {
  const report = blame.buildBlameReport({
    selectedIds: ['1', '2'],
    details: [losingDetail(201)],
    heroes: {}
  });
  assert.equal(report.available, true);
  assert.equal(report.analyzed, 1);
  assert.equal(report.matches[0].rows.length, 5);
  assert.deepEqual(report.matches[0].rows.map(row => row.rank), [1, 2, 3, 4, 5]);
  const total = report.matches[0].rows.reduce((sum, row) => sum + row.blamePct, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.ok(report.matches[0].rows.some(row => !row.accountId && row.name === '匿名玩家'));
  const highDeaths = report.matches[0].rows.find(row => row.accountId === '1');
  const lowDeaths = report.matches[0].rows.find(row => row.accountId === '2');
  assert.ok(highDeaths.blamePct > lowDeaths.blamePct);
  assert.match(report.matches[0].selectedVerdict, /本组相对主锅|责任接近/);
});

test('partial detail failures remain visible without discarding successful matches', () => {
  const report = blame.buildBlameReport({
    selectedIds: ['1', '2'],
    details: [losingDetail(202), { match_id: '203', players: [] }],
    failures: [{ matchId: '204', message: 'timeout' }],
    requestedCount: 3,
    heroes: {}
  });
  assert.equal(report.available, true);
  assert.equal(report.analyzed, 1);
  assert.equal(report.failed, 2);
  assert.equal(report.failures.length, 2);
  assert.match(report.status, /2 场比赛详情未能读取/);
});

test('no usable losing-team detail produces an explicit unavailable report', () => {
  const report = blame.buildBlameReport({
    selectedIds: ['1', '2'],
    details: [{ match_id: '205', players: [] }],
    requestedCount: 1,
    heroes: {}
  });
  assert.equal(report.available, false);
  assert.equal(report.analyzed, 0);
  assert.equal(report.failed, 1);
  assert.equal(report.summary.players.length, 0);
});

test('cloud blame mode returns a report and rejects more than five match IDs', async () => {
  const cloudFile = path.resolve(__dirname, '../wechat-miniprogram/cloudfunctions/dotaReport/index.js');
  const localRequire = require('module').createRequire(cloudFile);
  const context = {
    AbortController,
    URL,
    clearTimeout,
    console,
    fetch: async url => {
      const matchId = new URL(String(url)).pathname.split('/').pop();
      return { ok: true, status: 200, json: async () => losingDetail(matchId) };
    },
    process: { env: {} },
    setTimeout,
    __dirname: path.dirname(cloudFile),
    exports: {},
    require: name => name === 'wx-server-sdk' ? { init() {}, DYNAMIC_CURRENT_ENV: 'test' } : localRequire(name)
  };
  vm.runInNewContext(fs.readFileSync(cloudFile, 'utf8'), context, { filename: cloudFile });
  const success = await context.exports.main({ mode: 'blame', accountIds: ['1', '2'], matchIds: ['301'] });
  assert.equal(success.code, 0);
  assert.equal(success.data.blame.analyzed, 1);
  const overflow = await context.exports.main({
    mode: 'blame',
    accountIds: ['1', '2'],
    matchIds: ['1', '2', '3', '4', '5', '6']
  });
  assert.equal(overflow.code, -1);
  assert.match(overflow.message, /最多分析 5/);
});

Promise.all(pending).then(() => {
  const summary = {
    environment: process.version + ' ' + process.platform,
    scope: 'local pure functions and mocked cloud-function VM; no deployment, live cloud call, DevTools, or device evidence',
    results,
    passed: results.filter(result => result.status === 'PASS').length,
    failed: results.filter(result => result.status === 'FAIL').length
  };
  fs.writeFileSync(path.join(__dirname, 'blame-analysis-results.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  process.exitCode = summary.failed ? 1 : 0;
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
