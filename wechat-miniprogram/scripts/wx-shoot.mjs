/**
 * 微信小程序截图基线：由自动化包自行拉起开发者工具。
 * 用法：node scripts/wx-shoot.mjs [tag]
 * 产物：output/wx-baseline-<tag>/<page>.png
 */
import fs from 'node:fs';
import path from 'node:path';
import automator from 'miniprogram-automator';

const tag = process.argv[2] || 'light';
const cliPath = String.raw`C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat`;
const projectPath = String.raw`D:\Dota2开黑档案-Windows-x64\wechat-miniprogram`;
const outDir = path.resolve(process.cwd(), '..', 'output', `wx-baseline-${tag}`);
fs.mkdirSync(outDir, { recursive: true });

console.log('拉起开发者工具…');
const miniProgram = await automator.launch({ cliPath, projectPath, port: 9432, timeout: 90000 });

const errors = [];
try {
  miniProgram.on('exception', (e) => errors.push(e && e.message ? e.message : String(e)));
} catch { /* 部分版本无此事件 */ }

async function shot(name) {
  const file = path.join(outDir, `${name}.png`);
  await miniProgram.screenshot({ path: file });
  console.log('已截图', path.relative(process.cwd(), file));
}

await miniProgram.reLaunch('/pages/index/index');
await new Promise((r) => setTimeout(r, 1500));
await shot('index');

const page = await miniProgram.currentPage();
console.log('当前页面', page && page.path);

const info = await miniProgram.systemInfo();
console.log('SDKVersion', info.SDKVersion, 'theme', info.theme);

await miniProgram.navigateTo('/pages/report/report');
await new Promise((r) => setTimeout(r, 1800));
await shot('report');

if (errors.length) console.log('异常', errors.slice(0, 3).join(' | '));
await miniProgram.disconnect();
console.log('完成');
