#!/usr/bin/env node
/**
 * 由 design/tokens.json 生成两端主题产物，并执行对比度门禁。
 * 用法：node design/build-tokens.cjs [--check]
 * --check 只校验不写盘（用于 CI / 提交前）。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(__dirname, 'tokens.json');
const OUT = {
  web: path.join(ROOT, 'heybox-miniprogram', 'src', 'tokens.generated.css'),
  wxss: path.join(ROOT, 'wechat-miniprogram', 'miniprogram', 'styles', 'tokens.wxss'),
  theme: path.join(ROOT, 'wechat-miniprogram', 'miniprogram', 'theme.json'),
  report: path.join(__dirname, 'contrast-report.md'),
};

const checkOnly = process.argv.includes('--check');
const tokens = JSON.parse(fs.readFileSync(SRC, 'utf8'));

const THEMES = ['light', 'dark'];
const MIN_CONTRAST = 4.5;

function assertComplete() {
  const problems = [];
  for (const [name, def] of Object.entries(tokens.color)) {
    for (const theme of THEMES) {
      if (!def[theme] || !/^(#[0-9a-fA-F]{3,8}|rgba?\([^()]*\))$/.test(def[theme])) {
        problems.push(`${name}.${theme} 缺失或非法：${def[theme]}`);
      }
    }
  }
  if (problems.length) {
    console.error('令牌定义不完整：\n  ' + problems.join('\n  '));
    process.exit(1);
  }
}

/** 解析 #rgb / #rrggbb / #rrggbbaa，返回 [r,g,b,a]（a 为 0-1）。 */
function parseHex(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return [r, g, b, a];
}

/** 将带透明度的前景色合成到底色上。 */
function flatten(fg, bg) {
  const [r, g, b, a] = parseHex(fg);
  const [br, bgc, bb] = parseHex(bg);
  return [r * a + br * (1 - a), g * a + bgc * (1 - a), b * a + bb * (1 - a)];
}

function luminance([r, g, b]) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(fgHex, bgHex) {
  const bg = parseHex(bgHex);
  const fg = fgHex.length === 9 || fgHex.length === 5 ? flatten(fgHex, bgHex) : parseHex(fgHex).slice(0, 3);
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function buildContrastReport() {
  const rows = [];
  const failures = [];
  for (const theme of THEMES) {
    for (const [fgName, bgName] of tokens.contrastPairs) {
      const fg = tokens.color[fgName][theme];
      const bg = tokens.color[bgName][theme];
      const ratio = contrast(fg, bg);
      const pass = ratio >= MIN_CONTRAST;
      if (!pass) failures.push(`${theme} ${fgName} on ${bgName} = ${ratio.toFixed(2)}:1`);
      rows.push({ theme, fgName, fg, bgName, bg, ratio, pass });
    }
  }
  return { rows, failures };
}

function cssBlock(selector, theme, indent = '', extra = []) {
  const lines = Object.entries(tokens.color).map(
    ([name, def]) => `${indent}  ${name}: ${def[theme]};`
  ).concat(extra);
  return `${indent}${selector} {\n${lines.join('\n')}\n${indent}}`;
}

function buildWebCss() {
  const statics = Object.entries(tokens.static).map(([k, v]) => `  ${k}: ${v};`);
  return [
    '/* 由 design/build-tokens.cjs 生成，请勿手改。源：design/tokens.json */',
    ':root {',
    '  color-scheme: light dark;',
    ...statics,
    '',
    '  /* 颜色（浅色） */',
    ...Object.entries(tokens.color).map(([k, v]) => `  ${k}: ${v.light};`),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '  :root {',
    ...Object.entries(tokens.color).map(([k, v]) => `    ${k}: ${v.dark};`),
    '  }',
    '}',
    '',
  ].join('\n');
}

function buildWxss() {
  const extra = Object.entries(tokens.wechatStatic || {}).map(([k, v]) => `  ${k}: ${v};`);
  return [
    '/* 由 design/build-tokens.cjs 生成，请勿手改。源：design/tokens.json */',
    '/* 微信端 WXSS 的 prefers-color-scheme 不受 app.json darkmode 开关影响，客户端支持即生效。 */',
    cssBlock('page', 'light', '', extra),
    '',
    '@media (prefers-color-scheme: dark) {',
    cssBlock('page', 'dark', '  '),
    '}',
    '',
  ].join('\n');
}

function buildThemeJson() {
  return JSON.stringify(tokens.wechatNav, null, 2) + '\n';
}

function writeOrDiff(file, content) {
  const exists = fs.existsSync(file);
  const current = exists ? fs.readFileSync(file, 'utf8') : null;
  if (current === content) return 'unchanged';
  if (checkOnly) return exists ? 'stale' : 'missing';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  return exists ? 'updated' : 'created';
}

function main() {
  assertComplete();
  const { rows, failures } = buildContrastReport();

  const results = {
    web: writeOrDiff(OUT.web, buildWebCss()),
    wxss: writeOrDiff(OUT.wxss, buildWxss()),
    theme: writeOrDiff(OUT.theme, buildThemeJson()),
  };
  // The Windows fallback and exported standalone HTML must work without a network
  // or a companion stylesheet. Keep their embedded token blocks synchronized.
  for (const [key, rel] of [['legacy', 'public/index.html'], ['export', 'work/build_dota_report.js']]) {
    const file = path.join(ROOT, rel);
    const raw = fs.readFileSync(file, 'utf8');
    const marker = /\/\* DESIGN-TOKENS-BEGIN \*\/[\s\S]*?\/\* DESIGN-TOKENS-END \*\//;
    if (!marker.test(raw)) { console.error(`Missing token markers: ${rel}`); process.exit(1); }
    results[key] = writeOrDiff(file, raw.replace(marker, `/* DESIGN-TOKENS-BEGIN */\n${buildWebCss()}/* DESIGN-TOKENS-END */`));
  }

  const report = [
    '# 令牌对比度校验',
    '',
    `源：\`design/tokens.json\`；阈值：WCAG 2.2 AA，普通文字 ${MIN_CONTRAST}:1。`,
    '',
    '| 主题 | 前景 | 背景 | 比值 | 结果 |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map(
      (r) => `| ${r.theme} | \`${r.fgName}\` ${r.fg} | \`${r.bgName}\` ${r.bg} | ${r.ratio.toFixed(2)}:1 | ${r.pass ? '通过' : '**未达标**'} |`
    ),
    '',
    failures.length ? `未达标项：${failures.length}` : '全部通过。',
    '',
  ].join('\n');
  if (!checkOnly) {
    fs.writeFileSync(OUT.report, report, 'utf8');
  }

  console.log('生成结果：');
  for (const [k, v] of Object.entries(results)) console.log(`  ${k.padEnd(6)} ${v}`);
  console.log(`对比度：${rows.length - failures.length}/${rows.length} 通过`);

  if (failures.length) {
    console.error('对比度未达标：\n  ' + failures.join('\n  '));
    process.exit(1);
  }
  if (checkOnly && Object.values(results).some((v) => v !== 'unchanged')) {
    console.error('产物与 tokens.json 不一致，请运行 node design/build-tokens.cjs');
    process.exit(1);
  }
}

main();
