#!/usr/bin/env node
/**
 * 硬编码色值门禁：样式层新增颜色必须走令牌，例外须登记到 hardcoded-allowlist.json。
 * 用法：node design/check-hardcoded.cjs [--list]
 * 说明：`var(--x, #fallback)` 中的兜底值不计入硬编码，它是旧客户端降级路径。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const ALLOW = path.join(__dirname, 'hardcoded-allowlist.json');
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const RADIUS_LITERAL = /border-radius:\s*[0-9.]+(?:px|rpx)/g;

const TARGETS = [
  'heybox-miniprogram/src/styles.css',
  'heybox-miniprogram/src/overlays.css',
  'heybox-miniprogram/src/responsive.css',
  'heybox-miniprogram/index.html',
  'wechat-miniprogram/miniprogram/app.wxss',
  'wechat-miniprogram/miniprogram/pages/index/index.wxss',
  'wechat-miniprogram/miniprogram/pages/report/report.wxss',
  'wechat-miniprogram/miniprogram/pages/index/index.wxml',
  'wechat-miniprogram/miniprogram/pages/report/report.wxml',
  'wechat-miniprogram/miniprogram/pages/report/report.js',
  'heybox-miniprogram/lynx-web/src/style.css',
  'heybox-miniprogram/lynx-web/host.css',
  'heybox-miniprogram/lynx-web/host-motion.css',
  'public/index.html',
  'work/build_dota_report.js',
];

const allow = JSON.parse(fs.readFileSync(ALLOW, 'utf8')).files;
const showList = process.argv.includes('--list');

function stripFallbacks(text) {
  // 移除 var(...) 整体，避免把兜底色误判为硬编码
  let prev;
  let out = text;
  do {
    prev = out;
    out = out.replace(/var\([^()]*\)/g, 'var()');
  } while (out !== prev);
  return out;
}

const offenders = [];
const radiusOffenders = [];
const summary = [];
let scanned = 0;

for (const rel of TARGETS) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  let raw = fs.readFileSync(abs, 'utf8');
  if (rel === 'public/index.html' || rel === 'work/build_dota_report.js') {
    raw = (raw.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
    raw = raw.replace(/\/\* DESIGN-TOKENS-BEGIN \*\/[\s\S]*?\/\* DESIGN-TOKENS-END \*\//, '');
  }
  scanned += 1;
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '');
  const cleaned = rel === 'wechat-miniprogram/miniprogram/pages/report/report.js' ? code : stripFallbacks(code);
  const found = cleaned.match(HEX) || [];

  const counts = new Map();
  for (const hexRaw of found) {
    const hex = hexRaw.toLowerCase();
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }

  const allowed = allow[rel] || {};
  const wildcard = allowed['*'];
  for (const [hex, n] of [...counts.entries()].sort()) {
    if (wildcard) continue;
    if (!allowed[hex]) offenders.push({ rel, hex, n });
  }
  if (found.length) summary.push({ rel, total: found.length, distinct: counts.size, wildcard: Boolean(wildcard) });

  if (!rel.endsWith('.js') || rel === 'work/build_dota_report.js') {
    const radii = raw.match(RADIUS_LITERAL) || [];
    if (radii.length) radiusOffenders.push({ rel, count: radii.length, sample: radii.slice(0, 3).join(', ') });
  }
}

if (showList) {
  for (const s of summary) {
    console.log(`${s.rel}: ${s.total} 处 / ${s.distinct} 色${s.wildcard ? '（整文件豁免）' : ''}`);
  }
}

if (offenders.length) {
  console.error('发现未登记的硬编码色值：');
  for (const o of offenders) console.error(`  ${o.rel}  ${o.hex} ×${o.n}`);
  console.error('\n请改用 design/tokens.json 中的令牌；确属品牌装饰或主题不变区，再登记到 design/hardcoded-allowlist.json 并写明用途。');
  process.exit(1);
}

if (radiusOffenders.length) {
  console.error('发现字面圆角，应改用 --radius-thumb/control/report/dialog：');
  for (const r of radiusOffenders) console.error(`  ${r.rel}  ${r.count} 处（如 ${r.sample}）`);
  process.exit(1);
}

console.log(`硬编码色值检查通过：扫描 ${scanned} 个文件，${summary.length} 个含色值且均在登记范围内；圆角字面值 0。`);
