'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const analysis = require('../wechat-miniprogram/cloudfunctions/dotaReport/match-analysis');
const power = require('../wechat-miniprogram/miniprogram/utils/power');
const sample = require('./fixtures/sample-data');

const results = [];
const pendingTests = [];
function test(name, fn) {
  pendingTests.push(Promise.resolve().then(fn).then(() => {
    results.push({ name, status: 'PASS' });
  }, error => {
    results.push({ name, status: 'FAIL', error: error.message });
  }));
}

function player(id, slot, hero, stats) {
  return Object.assign({
    account_id: id == null ? undefined : String(id),
    player_slot: slot,
    hero_id: hero,
    kills: 4,
    deaths: 4,
    assists: 12,
    net_worth: 10000,
    last_hits: 120,
    gold_per_min: 360,
    xp_per_min: 420,
    hero_damage: 20000,
    tower_damage: 1000,
    hero_healing: 1000,
    stuns: 10,
    obs_placed: 2,
    sentry_placed: 2,
    personaname: id == null ? '匿名玩家' : 'P' + id
  }, stats || {});
}

function detail(id, radiantWin, selectedSide, overrides) {
  const players = [];
  for (let i = 0; i < 5; i += 1) {
    const account = i < 2 ? String(i + 1) : null;
    const stats = account === '1' && overrides && overrides.highDeaths
      ? { deaths: 16, kills: 1, assists: 5, hero_damage: 9000 }
      : account === '2' && overrides && overrides.lowDeaths
        ? { deaths: 1, kills: 8, assists: 18, hero_damage: 30000 }
        : {};
    players.push(player(account, selectedSide ? i : 128 + i, i + 1, stats));
  }
  for (let i = 0; i < 5; i += 1) players.push(player(null, selectedSide ? 128 + i : i, i + 6, {}));
  return {
    match_id: String(id),
    start_time: 1700000000 + Number(id),
    duration: 1800,
    radiant_win: radiantWin,
    radiant_score: 30,
    dire_score: 20,
    players,
    od_data: { has_parsed: true }
  };
}

test('win review keeps contribution separate from pressure and exposes rankable rows', () => {
  const review = analysis.buildMatchReview(detail(101, true, true), ['1', '2'], {});
  assert.equal(review.eligible, true);
  assert.equal(review.outcome, 'win');
  assert.equal(review.teams.length, 2);
  assert.equal(review.selectedScoreSummary.length, 2);
  assert.equal(review.teams[0].players.length, 5);
  assert.match(review.teams[0].players[0].role, /按经济估计/);
});

test('death percentile direction is pressure-positive, not inverted blame', () => {
  const d = detail(102, false, false, { highDeaths: true, lowDeaths: true });
  d.players[0].benchmarks = { deaths_per_min: { pct: 0.95 } };
  d.players[1].benchmarks = { deaths_per_min: { pct: 0.05 } };
  const review = analysis.buildMatchReview(d, ['1', '2'], {});
  const rows = review.selectedScoreSummary;
  const high = rows.find(row => row.accountId === '1');
  const low = rows.find(row => row.accountId === '2');
  assert.ok(high.pressureScore > low.pressureScore, `expected high death pressure ${high.pressureScore} > ${low.pressureScore}`);
});

test('pct_bracket-only benchmark is not presented as verified same-bracket evidence', () => {
  assert.equal(analysis.benchmarkPct({ benchmarks: { gold_per_min: { pct_bracket: 0.95 } } }, 'gold_per_min'), null);
});

test('incomplete team and cross-team selected members are excluded from board eligibility', () => {
  const incomplete = detail(103, true, true);
  incomplete.players = incomplete.players.slice(0, 9);
  assert.equal(analysis.buildMatchReview(incomplete, ['1', '2'], {}).eligible, false);
  const crossTeam = detail(104, true, true);
  crossTeam.players[5].account_id = '6';
  assert.equal(analysis.buildMatchReview(crossTeam, ['1', '6'], {}).eligible, false);
});

test('missing base K/D/A data is incomplete rather than a zero-valued board sample', () => {
  const missing = detail(1051, true, true);
  delete missing.players[0].hero_damage;
  delete missing.players[0].kills;
  const review = analysis.buildMatchReview(missing, ['1', '2'], {});
  assert.equal(review.eligible, false);
  assert.match(review.quality.gaps.join('；'), /基础英雄或 K\/D\/A/);
});

test('anonymous players remain visible in single review without entering selected-member scores', () => {
  const review = analysis.buildMatchReview(detail(105, true, true), ['1', '2'], {});
  const anonymous = review.teams[0].players.concat(review.teams[1].players).find(row => !row.accountId);
  assert.ok(anonymous);
  assert.equal(anonymous.known, false);
  assert.equal(review.selectedScoreSummary.some(row => !row.accountId), false);
});

test('analysis report separates successful, insufficient and request-failed items', () => {
  const report = analysis.buildAnalysisReport({
    selectedIds: ['1', '2'],
    details: [{ detail: detail(106, true, true) }, { detail: detail(107, true, true) }],
    failures: [{ matchId: '108', message: 'timeout' }],
    requestedCount: 3,
    heroes: {}
  });
  assert.equal(report.analyzed, 2);
  assert.equal(report.insufficient, 0);
  assert.equal(report.failed, 1);
  assert.equal(report.matches.length, 2);
});

test('sample supports mixed result windows, actual-count fallback, and local review', () => {
  const ids = sample.meta.default_selected.map(String);
  const five = power.buildWindow(sample, ids, 5);
  assert.equal(five.candidateCount, 4);
  assert.equal(five.wins, 3);
  assert.equal(five.losses, 1);
  const reviews = power.localReviewsForWindow(sample, ids, five.records);
  const board = power.buildBoard({ data: sample, selectedIds: ids, target: 20, reviews, failures: [], loading: false });
  assert.equal(board.candidateCount, 4);
  assert.equal(board.wins, 3);
  assert.equal(board.losses, 1);
  assert.equal(board.analyzed, 4);
  assert.match(board.statusText, /只找到 4 场/);
  assert.equal(board.rows.length, 2);
  assert.ok(board.rows.every(row => row.contributionSamples > 0));
  assert.ok(board.rows.every(row => row.evidenceMatches.length > 0));
  assert.ok(power.detailFor(sample, 'sample-001'));
});

test('no losses show no-sample text instead of zero pressure', () => {
  const ids = sample.meta.default_selected.map(String);
  const window = power.buildWindow(sample, ids, 5);
  const reviews = power.localReviewsForWindow(sample, ids, window.records).filter(review => review.outcome === 'win');
  const board = power.buildBoard({ data: sample, selectedIds: ids, target: 5, reviews, failures: [], loading: false });
  assert.equal(board.rows[0].pressure, null);
  assert.equal(board.rows[0].pressureText, '输局数据不够');
});

test('match ID validation and 50-window selection are bounded', () => {
  assert.equal(power.normalizeMatchId('7654321098'), '7654321098');
  assert.equal(power.normalizeMatchId('abc'), '');
  assert.equal(power.normalizeMatchId('0'), '');
  const ids = sample.meta.default_selected.map(String);
  const window = power.buildWindow(sample, ids, 50);
  assert.equal(window.target, 50);
  assert.equal(window.matchIds.length, 4);
  assert.equal(power.BATCH_SIZE, 5);
});

test('cloud function supports independent match mode and caps analysis batches at five', async () => {
  const cloudFile = path.resolve(__dirname, '../wechat-miniprogram/cloudfunctions/dotaReport/index.js');
  const localRequire = require('module').createRequire(cloudFile);
  const requested = [];
  const context = {
    AbortController,
    URL,
    clearTimeout,
    console,
    fetch: async url => {
      requested.push(String(url));
      const pathname = new URL(String(url)).pathname;
      if (pathname.includes('/matches/')) return { ok: true, status: 200, json: async () => detail(109, true, true) };
      return { ok: true, status: 200, json: async () => ({}) };
    },
    process: { env: {} },
    setTimeout,
    __dirname: path.dirname(cloudFile),
    exports: {},
    require: name => name === 'wx-server-sdk' ? { init() {}, DYNAMIC_CURRENT_ENV: 'test' } : localRequire(name)
  };
  vm.runInNewContext(fs.readFileSync(cloudFile, 'utf8'), context, { filename: cloudFile });
  const single = await context.exports.main({ mode: 'match', matchId: '109' });
  assert.equal(single.code, 0);
  assert.equal(single.data.review.matchId, '109');
  const singleWithOneAccount = await context.exports.main({ mode: 'match', matchId: '109', accountIds: ['1'] });
  assert.equal(singleWithOneAccount.code, 0);
  assert.equal(singleWithOneAccount.data.review.selected.state, 'same_team');
  const result = await context.exports.main({ mode: 'analysis', accountIds: ['1', '2'], matchIds: ['1', '2', '3', '4', '5', '6'] });
  assert.equal(result.code, -1);
  assert.match(result.message, /最多分析 5/);
  assert.ok(requested.some(url => url.includes('/matches/109')));
});

test('review explanations show actual ratios instead of normalized scoring components', () => {
  const rows = analysis.scoreTeam(detail('110', true, true).players.slice(0, 5), {});
  assert.ok(rows[0].highlights.includes('参与本队 80% 的击杀'));
  assert.ok(rows[0].highlights.includes('助攻次数占本队总助攻的 20%'));
  assert.ok(rows[0].pressureNotes.includes('按本次可用数据，未发现明显短板。'));
  assert.ok(rows.every(row => !/同英雄基准 \d+%|死亡压力 \d+%|参战 100%/.test(row.highlights.concat(row.pressureNotes).join('；'))));
});

Promise.all(pendingTests).then(() => {
  const summary = {
    environment: process.version + ' ' + process.platform,
    scope: 'local pure functions and mocked cloud-function VM; no deployment, live cloud call, DevTools, or device evidence',
    results,
    passed: results.filter(result => result.status === 'PASS').length,
    failed: results.filter(result => result.status === 'FAIL').length
  };
  fs.writeFileSync(path.join(__dirname, 'party-power-results.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  process.exitCode = summary.failed ? 1 : 0;
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
