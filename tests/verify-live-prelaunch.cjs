'use strict';
// Verifies already captured live responses; performs no network requests.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const output = path.resolve(__dirname, 'release-preflight-20260930');
const stats = require('../wechat-miniprogram/miniprogram/utils/report');
const power = require('../wechat-miniprogram/miniprogram/utils/power');
function read(name) {
  let value = JSON.parse(fs.readFileSync(path.join(output, name + '-response.json'), 'utf8'));
  for (let index = 0; index < 6; index++) {
    if (typeof value === 'string') value = JSON.parse(value);
    else if (value && value.code === undefined) {
      const key = ['FunctionResult', 'RetMsg', 'result', 'Response', 'data'].find(key => key in value);
      if (!key) break;
      value = value[key];
    } else break;
  }
  assert.equal(value.code, 0, name);
  return value.data;
}
const results = [];
function test(name, callback) {
  try { results.push({ name, status: 'PASS', ...callback() }); }
  catch (error) { results.push({ name, status: 'FAIL', reason: error.message }); }
}
const pair = read('live-report-two'), five = read('live-report-five');
test('two-member report', () => {
  const report = stats.buildStats(pair, pair.ids); assert.equal(pair.ids.length, 2); assert.ok(report.games > 0); assert.equal(pair.meta.stale_ids.length, 0);
  return { games: report.games, stale: false };
});
test('five-member shared history', () => {
  const report = stats.buildStats(five, five.ids); assert.equal(five.ids.length, 5); assert.ok(report.games > 0); assert.equal(five.meta.stale_ids.length, 0);
  return { members: five.ids.length, games: report.games, returnedCanonicalRecords: five.matches.length, stale: false };
});
test('single-match review', () => {
  const review = read('live-single-review').review;
  assert.equal(review.analysisVersion, 'party-power-v1'); assert.equal(review.teams.length, 2); assert.equal(review.quality.completeTeams, true); assert.equal(review.eligible, true);
  return { matchId: review.matchId, quality: review.quality.status };
});
test('losing-match blame', () => {
  const report = read('live-blame').blame;
  assert.equal(report.available, true); assert.equal(report.requested, 5); assert.equal(report.analyzed, 5); assert.equal(report.failed, 0);
  return { requested: report.requested, analyzed: report.analyzed, failed: report.failed };
});
const reviews = [], failures = [];
for (let batch = 1; batch <= 10; batch++) {
  const data = read('live-analysis-' + batch), report = data.analysis;
  assert.equal(data.analysisVersion, 'party-power-v1'); assert.equal(data.batchLimit, 5);
  reviews.push(...report.matches); failures.push(...report.failures);
}
for (const target of [5, 20, 50]) test('power window ' + target, () => {
  const board = power.buildBoard({ data: pair, selectedIds: pair.ids, target, reviews, failures, loading: false });
  assert.equal(board.candidateCount, target); assert.equal(board.analyzed, target); assert.equal(board.insufficient, 0); assert.equal(board.failed, 0); assert.equal(board.pending, 0); assert.equal(board.complete, true); assert.equal(board.rows.length, 2);
  return { requested: target, analyzed: board.analyzed, insufficient: board.insufficient, failed: board.failed, wins: board.wins, losses: board.losses, rows: board.rows.length };
});
const summary = { checkedAt: new Date().toISOString(), status: results.every(item => item.status === 'PASS') ? 'PASS' : 'FAIL',
  scope: 'Actual deployed CloudBase function responses via administrator CLI; local report/board computation over captured real responses. Does not verify Mini Program caller permission, current UI or real devices.', results };
fs.writeFileSync(path.join(output, 'live-verification.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2)); process.exitCode = summary.status === 'PASS' ? 0 : 1;
