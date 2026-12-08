/**
 * 微信小程序截图基线（需先启动开发者工具自动化）。
 * 用法：node scripts/shoot.mjs <wsEndpoint> [tag]
 * 例：node scripts/shoot.mjs ws://127.0.0.1:9420 light
 * 说明：深色模式需在开发者工具模拟器顶部手动切换后再跑一次（tag 用 dark）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const automator = require('miniprogram-automator');

const endpoint = process.argv[2];
const tag = process.argv[3] || 'light';
if (!endpoint) {
  console.error('缺少 wsEndpoint，例如 ws://127.0.0.1:9420');
  process.exit(1);
}

const OUT = path.resolve(process.cwd(), '..', 'output', `wx-baseline-${tag}`);
fs.mkdirSync(OUT, { recursive: true });

const miniProgram = await automator.connect({ wsEndpoint: endpoint });
const errors = [];
miniProgram.on('console', (msg) => { if (msg.type === 'error') errors.push(msg.args.join(' ')); });
miniProgram.on('exception', (e) => errors.push(e.message || String(e)));

async function shot(name) {
  const file = path.join(OUT, `${name}.png`);
  await miniProgram.screenshot({ path: file });
  console.log('已截图', path.relative(process.cwd(), file));
}

await miniProgram.reLaunch('/pages/index/index');
await new Promise((r) => setTimeout(r, 1200));
await shot('index');

await miniProgram.navigateTo('/pages/report/report');
await new Promise((r) => setTimeout(r, 1500));
const page = await miniProgram.currentPage();
console.log('当前页面：', page && page.path);
await shot('report');

const info = await miniProgram.systemInfo();
console.log('SDK', info.SDKVersion, 'theme', info.theme || '(未声明 darkmode 时为 undefined)');
if (errors.length) console.log('页面错误：', errors.slice(0, 5).join(' | '));

miniProgram.disconnect();
