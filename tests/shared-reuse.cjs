'use strict';
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRequire } = require('module');
const { createHash } = require('crypto');
const root = path.resolve(__dirname, '..');
const baseline = path.join(__dirname, 'fixtures/shared-reuse-baseline.json');
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}

function capture() {
  const cloudFile = path.join(root, 'wechat-miniprogram/cloudfunctions/dotaReport/index.js');
  const localRequire = createRequire(cloudFile);
  const context = { require: name => name === 'wx-server-sdk' ? { init() {}, DYNAMIC_CURRENT_ENV: 'test' } : localRequire(name),
    exports: {}, __dirname: path.dirname(cloudFile), process, URL, console, setTimeout, clearTimeout };
  vm.runInNewContext(fs.readFileSync(cloudFile, 'utf8') + '\nexports.parseAccount = toAccountId; exports.normalize = normalizeAccountIds;', context);
  const desktop = require('../server/accounts');
  const client = require('../wechat-miniprogram/miniprogram/utils/ids');
  const values = ['1', '0001', '4294967295', '76561197960265729', '76561202255233023',
    ' https://www.opendota.com/players/123456?x=1 ', 'https://steamcommunity.com/profiles/76561197960389184',
    '0', '-123456', '4294967296', '76561197960265728', '76561202255233024', 'abc123456xyz', '100000000000000000000123456', null];
  const outcome = fn => { try { return { value: fn() }; } catch (error) { return { error: error.message }; } };
  const parsers = [desktop.toAccountId, client.toAccountId, context.exports.parseAccount];
  const ids = ['101', '102'];
  const row = (n, slot) => ({ match_id: n, player_slot: slot, hero_id: 1, start_time: 1700000000 + n,
    duration: 1800, radiant_win: n % 2 === 0, kills: 3, deaths: 2, assists: 8, party_size: 2 });
  const fixture = count => ({ ids, fetchedAt: '2026-10-17T00:00:00.000Z', defaultSelection: ['102', 'bad'],
    matchLimit: 10000, cacheHits: 1, staleIds: ['101'],
    heroesRaw: { 1: { id: 1, name: 'npc_dota_hero_antimage', localized_name: 'Anti-Mage', roles: ['Carry'] } },
    officialHeroNames: { antimage: '敌法师' }, bundles: {
      101: { profile: { profile: { personaname: 'Alpha', steamid: '76561197960265829', profileurl: 'https://example.test/profile' } },
        matches: Array.from({ length: count }, (_, n) => row(n + 1, 0)).concat([{ match_id: 9 }, { ...row(10, 0), duration: 0 }]) },
      102: { profile: {}, matches: Array.from({ length: count }, (_, n) => row(n + 1, n === 2 ? 128 : 1)) }
    } });
  const builders = [require('../work/build_dota_report').buildData, require('../wechat-miniprogram/cloudfunctions/dotaReport/build-data').buildData];
  return { parsers: parsers.map(parse => values.map(value => outcome(() => parse(value)))),
    entrypoints: [outcome(() => desktop.normalizeAccountIds(['101', '101'])),
      outcome(() => context.exports.normalize(['101', '101'])), client.validateInputs(['101', '000101']),
      client.validateInputs(['101', '102'])],
    reports: builders.map(build => [build(fixture(4)), build(fixture(0)),
      createHash('sha256').update(JSON.stringify(canonical(build(fixture(5000))))).digest('hex')]) };
}

if (process.argv.includes('--capture')) {
  assert.ok(!fs.existsSync(baseline), 'Never overwrite the pre-refactor baseline');
  fs.mkdirSync(path.dirname(baseline), { recursive: true });
  fs.writeFileSync(baseline, JSON.stringify(capture()));
  console.log('Captured original entrypoint outputs and per-platform report baselines');
} else {
  assert.deepEqual(JSON.parse(JSON.stringify(capture())), JSON.parse(fs.readFileSync(baseline, 'utf8')));
  console.log(JSON.stringify({ passed: 1, failed: 0, results: [{ name: 'Original outputs preserved across parsers, entrypoints and report adapters (including truncation)', status: 'PASS' }] }));
}
