'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { syncShared, targets } = require('../scripts/sync-shared.cjs');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dota-shared-'));
try {
  for (const source of Object.keys(targets)) {
    const destination = path.join(temp, source);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(root, source), destination);
  }
  assert.equal(syncShared(temp, true).length, Object.values(targets).flat().length);
  syncShared(temp);
  assert.deepEqual(syncShared(temp, true), []);
  fs.appendFileSync(path.join(temp, targets['shared/account-id.js'][0]), '\n// drift');
  assert.deepEqual(syncShared(temp, true), [targets['shared/account-id.js'][0]]);
  assert.deepEqual(syncShared(root, true), []);
  console.log(JSON.stringify({ passed: 1, failed: 0, results: [{ name: 'Missing copies and edited generated files detected without repairing check mode', status: 'PASS' }] }));
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
