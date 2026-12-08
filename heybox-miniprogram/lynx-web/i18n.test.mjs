import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { translate, translateHero, translateMessage } from './src/i18n.js';
import sample from '../../tests/fixtures/sample-data.js';
import report from '../src/generated/report.js';
import analysis from '../src/generated/analysis.js';
import power from '../src/generated/power.js';
const han = /\p{Script=Han}/u;

test('页面中所有明确翻译的文案及栏目均有英文', () => {
  const source = fs.readFileSync(new URL('./src/App.jsx', import.meta.url), 'utf8');
  const strings = [...source.matchAll(/t\("([^"\n]+)"\)/g)].map(match => match[1]);
  strings.push('开黑概览', '最近表现', '对局记录', '常用英雄', '单场复盘', '分享档案');
  for (const text of strings) assert.equal(han.test(translate(text, 'en')), false, text);
});
test('动态状态保留数量、HTTP 状态码和样本分母', () => {
  assert.equal(translate('已读取 169 位好友。', 'en'), 'Loaded 169 friends.');
  assert.equal(translate('正在分析 2 / 5 场…', 'en'), 'Analyzing match 2 / 5…');
  assert.equal(translate('赢局 3 场 · 有效 2 场', 'en'), 'Wins: 3 · Valid: 2');
  assert.equal(translate('OpenDota 请求失败（HTTP 503），请稍后重试。', 'en'), 'OpenDota request failed (HTTP 503). Please try again later.');
  assert.equal(translate('36m 35s / 局', 'en'), '36m 35s / match');
  assert.equal(translate('1 场', 'en'), '1 match');
  assert.equal(translate('3 胜 / 1 负', 'en'), '3 wins / 1 loss');
});
test('复用统计、评分与复盘产生的状态可在原数据不变时翻译', () => {
  const before = JSON.stringify(sample), ids = sample.meta.default_selected;
  const stats = report.buildStats(sample, ids), window = power.buildWindow(sample, ids, 5);
  const reviews = window.records.map(m => analysis.buildMatchReview(sample.matchDetails[m.match_id], ids, sample.heroes));
  const board = power.buildBoard({ data: sample, selectedIds: ids, window, reviews });
  const texts = [stats.averageText, board.rangeText, board.progressText, ...board.rows.flatMap(row => [row.contributionDenominatorText, row.pressureDenominatorText, row.stabilityText]), ...reviews.flatMap(r => [r.selected.text, r.quality.text, r.winnerText, ...r.teams.map(team => team.sideText)])];
  for (const text of texts) assert.equal(han.test(translate(text, 'en')), false, text);
  assert.equal(JSON.stringify(sample), before);
  assert.equal(stats.winrateText, '75.0%');
});
test('中文保持原文，英雄英文来自现有官方数据，不改写昵称', () => {
  assert.equal(translate('开黑概览', 'zh'), '开黑概览');
  assert.equal(translate('队友自定义昵称', 'en'), '队友自定义昵称');
  assert.equal(translateHero('敌法师', 'en'), 'Anti-Mage');
  assert.equal(translateHero('帕吉', 'en'), 'Pudge');
  assert.equal(translateHero('帕吉', 'zh'), '帕吉');
  assert.equal(translate(null, 'en'), null);
});
test('已知错误有具体英文，未知服务端中文错误有英文降级', () => {
  assert.equal(translateMessage('请先确认公开数据查询说明。', 'en'), 'Confirm the public-data query notice first.');
  assert.match(translateMessage('未知的服务端错误', 'en'), /^Unable to load public data/);
  assert.equal(translateMessage('未知的服务端错误', 'zh'), '未知的服务端错误');
});
