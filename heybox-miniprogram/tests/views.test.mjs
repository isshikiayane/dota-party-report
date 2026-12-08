import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryMarkup, escapeHtml } from '../src/views.js';
import report from '../src/generated/report.js';
import sample from './fixtures/sample.js';

test('战报视图使用既有统计，不改变胜负、时长与日期口径', () => {
  const stats = report.buildStats(sample, sample.ids);
  assert.ok(stats.games > 0);
  const html = summaryMarkup(stats);
  assert.ok(html.includes(stats.games.toLocaleString()));
  assert.ok(html.includes(`${stats.wins.toLocaleString()} 胜 / ${stats.losses.toLocaleString()} 负`));
  assert.ok(html.includes(escapeHtml(stats.firstText)));
  assert.ok(html.includes(escapeHtml(stats.latestText)));
  assert.ok(html.includes(`width:${stats.wins / stats.games * 100}%`));
});

test('无共同记录时提供恢复入口，不生成虚假的零胜率战报', () => {
  const html = summaryMarkup({ games: 0 });
  assert.ok(html.includes('adjust-combination'));
  assert.ok(!html.includes('record-balance'));
  assert.ok(!html.includes('胜率'));
});

test('公共视图对外部文字转义，保留零和未知值的差别', () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">&\''), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;');
  assert.equal(escapeHtml(0), '0');
  assert.equal(escapeHtml(null), '');
  const stats = report.buildStats(sample, sample.ids);
  const html = summaryMarkup({ ...stats, firstText: '<script>alert(1)</script>' });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});
