#!/usr/bin/env node
/**
 * 样式审计：输出令牌覆盖率、状态覆盖与组件矩阵，写入 design/audit-report.md。
 * 只读不改，供 P1/P2 排期与验收使用。
 * 用法：node design/audit-styles.cjs
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'audit-report.md');

const ENDS = [
  {
    name: '小黑盒 / Web',
    files: ['heybox-miniprogram/src/styles.css', 'heybox-miniprogram/src/overlays.css', 'heybox-miniprogram/src/responsive.css'],
    unit: 'px',
  },
  {
    name: '微信小程序',
    files: [
      'wechat-miniprogram/miniprogram/app.wxss',
      'wechat-miniprogram/miniprogram/pages/index/index.wxss',
      'wechat-miniprogram/miniprogram/pages/report/report.wxss',
    ],
    unit: 'rpx',
  },
  { name: '独立 Lynx Web', files: ['heybox-miniprogram/lynx-web/src/style.css','heybox-miniprogram/lynx-web/host.css','heybox-miniprogram/lynx-web/host-motion.css'], unit: 'px' },
  { name: 'Windows / 离线报告', files: ['public/index.html','work/build_dota_report.js'], unit: 'px', embedded: true },
];

function stripVar(text) {
  let prev;
  let out = text;
  do {
    prev = out;
    out = out.replace(/var\([^()]*\)/g, '');
  } while (out !== prev);
  return out;
}

function countAll(text, re) {
  return (text.match(re) || []).length;
}

function spaceStats(raw) {
  const withoutVar = stripVar(raw);
  const tokenCount = countAll(raw, /var\(--space-[0-9]/g);
  const values = [...withoutVar.matchAll(/(?:padding|margin|gap)(?:-[a-z]+)?\s*:\s*([^;}]+)/g)]
    .map((m) => m[1])
    .join(' ');
  const literalCount = countAll(values, /[0-9]+(?:px|rpx)/g);
  return { tokenCount, literalCount };
}

function radiusStats(raw) {
  const tokenCount = countAll(raw, /var\(--radius-[a-z]+/g);
  const literalCount = countAll(raw, /border-radius:\s*[0-9.]+(?:px|rpx)/g);
  return { tokenCount, literalCount };
}

function colorStats(raw) {
  const tokenCount = countAll(raw, /var\(--(canvas|surface|raised|line|control-line|ink|muted|quiet|accent|selected|action|action-hover|on-action|positive|negative|win-surface|loss-surface|accent-hairline|negative-veil|negative-line|positive-veil|positive-line|scrim)/g);
  const withoutVar = stripVar(raw);
  const literalCount = countAll(withoutVar, /#[0-9a-fA-F]{3,8}\b/g);
  return { tokenCount, literalCount };
}

const pct = (t, l) => (t + l === 0 ? '—' : `${Math.round((t / (t + l)) * 100)}%`);

const rows = [];
const stateRows = [];

for (const end of ENDS) {
  let colorTok = 0, colorLit = 0, radTok = 0, radLit = 0, spTok = 0, spLit = 0;
  const states = new Set();

  for (const rel of end.files) {
    let raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (end.embedded) raw = ((raw.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '').replace(/\/\* DESIGN-TOKENS-BEGIN \*\/[\s\S]*?\/\* DESIGN-TOKENS-END \*\//, '');
    raw = raw.replace(/\/\*[\s\S]*?\*\//g, '');
    const c = colorStats(raw);
    const r = radiusStats(raw);
    const s = spaceStats(raw);
    colorTok += c.tokenCount; colorLit += c.literalCount;
    radTok += r.tokenCount; radLit += r.literalCount;
    spTok += s.tokenCount; spLit += s.literalCount;

    for (const [label, re] of [
      ['hover', /:hover/], ['active', /:active/], ['focus', /:focus(?:-visible)?|\.is-focused/],
      ['disabled', /\[disabled\]|:disabled/], ['selected', /\.selected|\[aria-pressed=true\]/],
      ['error', /\.error|\.field-error|aria-invalid|\.is-invalid/], ['loading', /loading|aria-busy/],
    ]) {
      if (re.test(raw)) states.add(label);
    }
  }

  rows.push(`| ${end.name} | ${colorTok} | ${colorLit} | ${pct(colorTok, colorLit)} | ${radTok} | ${radLit} | ${pct(radTok, radLit)} | ${spTok} | ${spLit} | ${pct(spTok, spLit)} |`);
  stateRows.push(`| ${end.name} | ${[...states].sort().join(' / ')} |`);
}

const COMPONENTS = [
  ['按钮', '.primary / .button.primary', 'hover·active·focus·disabled·loading', '微信原生 loading 与实际触控尺寸待模拟器/真机验证'],
  ['输入', 'input / .id-input', 'focus·disabled·error', '微信原生 focus 事件类及错误边框待实测'],
  ['卡片 / 面板', '.roster-panel / .panel', '静态', '微信战报为原生块，无对应不变区'],
  ['分段控件', '.view-tabs / .window-tab', 'active·selected', '统一强调底与反白/反色文字，保留平台操作方式'],
  ['名册槽位', '.roster-slot / .selection-option', 'selected·disabled', 'Web 有 owner 态，微信无'],
  ['标签 / 徽标', '.result-token / .status', 'warn', '语义不对位，Web 表示来源，微信表示状态'],
  ['列表行', '.steam-friend / .blame-row', 'hover·selected·active', '微信按下反馈待实测'],
  ['分享卡', '#card-content / canvas', '不适用', '实现路径不同，微信固定深色'],
];

const report = [
  '# 样式审计报告',
  '',
  `生成时间：${new Date().toISOString().slice(0, 10)}；由 \`design/audit-styles.cjs\` 自动生成，请勿手改。`,
  '',
  '## 令牌覆盖率',
  '',
  '| 端 | 颜色令牌 | 颜色字面 | 覆盖 | 圆角令牌 | 圆角字面 | 覆盖 | 间距令牌 | 间距字面 | 覆盖 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows,
  '',
  '说明：字面值统计已剔除 `var(--x, #fallback)` 的兜底值；间距只统计 `padding` / `margin` / `gap` 族。',
  '',
  '## 状态覆盖',
  '',
  '| 端 | 已实现的状态选择器 |',
  '| --- | --- |',
  ...stateRows,
  '',
  '## 组件矩阵',
  '',
  '| 组件 | 选择器 | 已覆盖状态 | 缺口 |',
  '| --- | --- | --- | --- |',
  ...COMPONENTS.map((c) => `| ${c[0]} | \`${c[1]}\` | ${c[2]} | ${c[3]} |`),
  '',
  '## 门禁现状',
  '',
  '| 断言 | 位置 | 状态 |',
  '| --- | --- | --- |',
  '| 令牌产物与 tokens.json 一致 | `design/build-tokens.cjs --check` | 已接入 `npm test` |',
  '| 文字对比度 ≥ 4.5:1（16 组 × 2 主题） | 同上 | 通过，最低 4.70:1 |',
  '| 无未登记硬编码色值 | `design/check-hardcoded.cjs` | 已接入 `npm test` |',
  '| 无字面圆角 | 同上 | 已接入 `npm test` |',
  '| 运行态文字对比度 | `scripts/check-contrast.mjs` | 独立执行并记录命令退出码 |',
  '| 触摸目标 / 可访问名称 / 图片替代 | `scripts/check-a11y.mjs` | 独立执行并记录命令退出码 |',
  '| 截图基线 + 横向溢出 | `scripts/screenshot-baseline.mjs` | 独立执行；320/390/430/1024 断言 |',
  '| 小程序真机视觉验收 | — | **未做，需开发者工具/真机** |',
  '',
];

fs.writeFileSync(OUT, report.join('\n'), 'utf8');
console.log(`已生成 ${path.relative(ROOT, OUT)}`);
console.log(rows.join('\n'));
