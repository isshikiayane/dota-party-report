'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const targets = {
  'shared/account-id.js': ['wechat-miniprogram/miniprogram/utils/account-id.js', 'wechat-miniprogram/cloudfunctions/dotaReport/account-id.js'],
  'shared/report-data.js': ['wechat-miniprogram/cloudfunctions/dotaReport/report-data.js'],
  'data/dotaconstants/heroes.json': ['work/od_heroes.json', 'wechat-miniprogram/cloudfunctions/dotaReport/od_heroes.json'],
  'data/dotaconstants/source.json': ['work/hero-data-source.json', 'wechat-miniprogram/cloudfunctions/dotaReport/hero-data-source.json'],
  'data/dotaconstants/LICENSE': ['work/DOTACONSTANTS_LICENSE', 'wechat-miniprogram/cloudfunctions/dotaReport/DOTACONSTANTS_LICENSE'],
  'work/official_hero_names.json': ['wechat-miniprogram/cloudfunctions/dotaReport/official_hero_names.json']
};

function syncShared(base = root, check = false) {
  const mismatches = [];
  for (const [source, destinations] of Object.entries(targets)) {
    const bytes = fs.readFileSync(path.join(base, source));
    const expected = source.endsWith('.js') ? Buffer.concat([Buffer.from('// Generated from ' + source + '; run runtime/node.exe scripts/sync-shared.cjs. Do not edit.\n'), bytes]) : bytes;
    for (const target of destinations) {
      const file = path.join(base, target);
      if (check) {
        if (!fs.existsSync(file) || !fs.readFileSync(file).equals(expected)) mismatches.push(target);
      } else {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, expected);
      }
    }
  }
  return mismatches;
}

if (require.main === module) {
  require('./update-hero-data.cjs').verifyHeroData(root);
  const mismatches = syncShared(root, process.argv.includes('--check'));
  console.log(JSON.stringify({ status: mismatches.length ? 'FAIL' : 'PASS', mismatches }));
  if (mismatches.length) process.exitCode = 1;
}
module.exports = { syncShared, targets };
