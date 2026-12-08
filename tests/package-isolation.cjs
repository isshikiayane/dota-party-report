'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const { createRequire } = require('module');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dota-isolation-'));
const ids = ['101', '102'];
const bundles = { 101: { profile: {}, matches: [] }, 102: { profile: {}, matches: [] } };
(async () => {
  const cloud = path.join(temp, 'cloud');
  fs.mkdirSync(cloud);
  for (const name of fs.readdirSync(path.join(root, 'wechat-miniprogram/cloudfunctions/dotaReport'))) {
    const source = path.join(root, 'wechat-miniprogram/cloudfunctions/dotaReport', name);
    if (fs.statSync(source).isFile()) fs.copyFileSync(source, path.join(cloud, name));
  }
  const cloudFile = path.join(cloud, 'index.js'), localRequire = createRequire(cloudFile);
  const context = { require: name => name === 'wx-server-sdk' ? { init() {}, DYNAMIC_CURRENT_ENV: 'test' } : localRequire(name),
    exports: {}, __dirname: cloud, process, URL, console: { log() {}, error() {} }, setTimeout, clearTimeout };
  vm.runInNewContext(fs.readFileSync(cloudFile, 'utf8'), context);
  const invalid = await context.exports.main({ accountIds: [] });
  assert.notEqual(invalid.code, 0);
  assert.deepEqual(localRequire('./build-data').buildData({ ids, bundles }).ids, ids);
  const client = path.join(temp, 'client');
  fs.cpSync(path.join(root, 'wechat-miniprogram/miniprogram/utils'), path.join(client, 'utils'), { recursive: true });
  fs.copyFileSync(path.join(root, 'wechat-miniprogram/miniprogram/config.js'), path.join(client, 'config.js'));
  const clientRequire = createRequire(path.join(client, 'app.js'));
  assert.deepEqual(clientRequire('./utils/ids').validateInputs(ids), { ok: true, values: ids });
  assert.equal(fs.existsSync(path.join(client, 'utils/sample-data.js')), false);
  assert.equal(clientRequire('./utils/report').buildStats({ ids, players: {}, heroes: {}, matches: [], meta: {} }, ids).games, 0);
  for (const file of ['account-id.js', 'report-data.js']) {
    const source = fs.readFileSync(path.join(root, 'shared', file), 'utf8');
    assert.ok(!/require\(|\bBuffer\b|\bprocess\b/.test(source));
    const sandbox = { module: { exports: {} } };
    vm.runInNewContext(source, sandbox);
    assert.ok(Object.keys(sandbox.module.exports).length);
  }
  console.log(JSON.stringify({ passed: 1, failed: 0, results: [{ name: 'Cloud/client packages run without workspace shared imports; pure modules need no Node APIs', status: 'PASS' }] }));
})().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => fs.rmSync(temp, { recursive: true, force: true }));
