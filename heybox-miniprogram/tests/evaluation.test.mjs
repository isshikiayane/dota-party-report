import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSquadEvaluation, evaluationMarkup, formatBoardTitle, formatStabilityText, buildMemberFormSummary, shareCardMarkup } from '../src/evaluation.js';
import report from '../src/generated/report.js';
import sample from './fixtures/sample.js';

function makeSyntheticData(count, { winEvery = 2, duration = 2200, hourUtc = 15, heroA = 1, heroB = 2 } = {}) {
  const ids = ['1001', '1002'];
  const matches = [];
  for (let i = 0; i < count; i++) {
    const start = Math.floor(Date.UTC(2025, 0, 1 + i, hourUtc, 0) / 1000);
    const won = winEvery > 0 ? i % winEvery === 0 : false;
    matches.push({
      match_id: String(800000 + i),
      start_time: start,
      duration,
      radiant_win: won,
      players: {
        1001: { radiant: true, hero_id: heroA, kills: 10, deaths: 3, assists: 8 },
        1002: { radiant: true, hero_id: heroB, kills: 3, deaths: 6, assists: 16 },
      },
    });
  }
  return {
    ids,
    players: {
      1001: { id: '1001', name: '主力核心<script>' },
      1002: { id: '1002', name: '先手辅助' },
    },
    heroes: {
      1: { id: 1, name: '敌法师', slug: 'antimage', roles: ['Carry'] },
      2: { id: 2, name: '水晶室女', slug: 'crystal_maiden', roles: ['Support'] },
    },
    matches,
    meta: { source: 'test' },
  };
}

test('零共同对局不生成虚假队伍评价', () => {
  const empty = { ids: ['1', '2'], players: {}, heroes: {}, matches: [], meta: {} };
  const stats = report.buildStats(empty, ['1', '2']);
  const result = buildSquadEvaluation(empty, ['1', '2'], stats);
  assert.equal(result.empty, true);
  assert.equal(evaluationMarkup(result), '');
});

test('小样本明确边界，高胜率膀胱局生成实证标签并安全转义昵称', () => {
  const smallData = makeSyntheticData(6, { winEvery: 1 });
  const smallEval = buildSquadEvaluation(smallData, smallData.ids, report.buildStats(smallData, smallData.ids));
  assert.equal(smallEval.empty, false);
  assert.match(smallEval.verdict.title, /样本/);

  const lateWinData = makeSyntheticData(30, { winEvery: 1, duration: 3000 });
  const lateEval = buildSquadEvaluation(lateWinData, lateWinData.ids, report.buildStats(lateWinData, lateWinData.ids));
  assert.equal(lateEval.verdict.tone, 'positive');
  assert.ok(lateEval.traits.some((t) => t.label === '膀胱局专家'));
  assert.equal(lateEval.division.killLead.name, '主力核心<script>');
  assert.equal(lateEval.division.assistLead.name, '先手辅助');

  const html = evaluationMarkup(lateEval);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('非官方评级'));
});

test('样例数据生成完整队伍评析结构且近期称号格式化自然', () => {
  const stats = report.buildStats(sample, sample.ids);
  const evalData = buildSquadEvaluation(sample, sample.ids, stats);
  assert.equal(evalData.empty, false);
  assert.equal(evalData.pace.buckets.reduce((s, b) => s + b.games, 0), stats.games);
  assert.match(formatBoardTitle('这车大腿 · 小舟', 'contribution'), /^领跑 · 小舟$/);
  assert.match(formatBoardTitle('失分最多 · 小舟', 'pressure'), /^重点关注 · 小舟$/);
  assert.equal(formatStabilityText({ available: true, score: 86 }), '86/100');
  assert.equal(formatStabilityText({ available: false, score: null }), '样本不足');

  const fakeReviews = Array.from({ length: 50 }, () => ({
    eligible: true,
    teams: [{ players: [{ accountId: '1001', roleKind: 'core', participation: 0.68, damageShare: 0.31, towerShare: 0.27, gpm: 610 }] }],
  }));
  const form = buildMemberFormSummary(fakeReviews, '1001', { winStability: { available: true, score: 88 } });
  assert.equal(form.pills.length, 4);
  assert.ok(form.pills.includes('常打核心'));
  assert.ok(form.pills.includes('场均参战 68%'));
  assert.ok(form.takeaway.length < 30);

  const cardHtml = shareCardMarkup(stats, evalData, () => '<span class="avatar">A</span>');
  assert.ok(cardHtml.includes('card-kpi-panel'));
  assert.ok(cardHtml.includes('card-balance'));
  assert.ok(cardHtml.includes('watermark-space'));
  for (const id of sample.ids) assert.ok(!cardHtml.includes(id));
});
