import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sources = {
  account: 'shared/account-id.js', data: 'shared/report-data.js',
  report: 'wechat-miniprogram/miniprogram/utils/report.js', power: 'wechat-miniprogram/miniprogram/utils/power.js',
  sample: 'tests/fixtures/sample-data.js',
  analysis: 'wechat-miniprogram/cloudfunctions/dotaReport/match-analysis.js',
  blame: 'wechat-miniprogram/cloudfunctions/dotaReport/blame-analysis.js',
};
const check = process.argv.includes('--check');
function write(relative, text) {
  const target = path.join(root, relative);
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) throw new Error('需要同步：' + relative);
  } else { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, text); }
}
for (const [name, source] of Object.entries(sources)) {
  const adapted = fs.readFileSync(path.join(root, '..', source), 'utf8').replace(/\r\n/g, '\n')
    .replace('var config = require("../config");', "import config from '../config.js';")
    .replace('module.exports =', 'export default');
  if (adapted.includes('require(') || adapted.includes('module.exports')) throw new Error('未支持的 CommonJS 依赖：' + source);
  write((name === 'sample' ? 'tests/fixtures/' : 'src/generated/') + name + '.js', '// Generated from ' + source + '; edit the original source.\n' + adapted);
}
for (const name of ['od_heroes.json', 'official_hero_names.json']) write('src/generated/' + name, fs.readFileSync(path.join(root, '../work', name), 'utf8'));
if (!check) {
  for (const folder of ['heroes']) fs.cpSync(path.join(root, '../wechat-miniprogram/miniprogram/assets', folder), path.join(root, 'public/assets', folder), { recursive: true });
  fs.copyFileSync(path.join(root, '../data/dotaconstants/LICENSE'), path.join(root, 'public/dotaconstants-license.txt'));
}
console.log(check ? '共享源码一致。' : '已同步既有算法、本地图片与测试夹具。');
