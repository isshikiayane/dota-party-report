'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { updateHeroData, verifyHeroData } = require('../scripts/update-hero-data.cjs');
const { syncShared } = require('../scripts/sync-shared.cjs');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dota-heroes-'));
const commit = 'a'.repeat(40);
const license = Buffer.from('MIT License\nCopyright (c) The OpenDota Project\n');
const current = fs.readFileSync(path.join(root, 'data/dotaconstants/heroes.json'));
const first = JSON.parse(current)['1'];
const heroes = Buffer.from(JSON.stringify({ 1: first }));
const result = [];
async function test(name, run) {
  await run(); result.push({ name, status: 'PASS' });
}
function snapshot(directory) {
  const files = {};
  function walk(dir) { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else files[path.relative(directory, file)] = fs.readFileSync(file).toString('base64');
  } }
  walk(directory); return files;
}
const fetchBytes = async url => url.endsWith('/LICENSE') ? license : heroes;
(async () => {
  fs.mkdirSync(path.join(temp, 'work'), { recursive: true });
  fs.writeFileSync(path.join(temp, 'work/od_heroes.json'), current);
  await test('Successful pinned update distributes identical data and records field changes', async () => {
    const updated = await updateHeroData(temp, commit, fetchBytes);
    assert.equal(updated.source.heroCount, 1);
    assert.equal(updated.removed.length, 126);
    assert.deepEqual(fs.readFileSync(path.join(temp, 'work/od_heroes.json')), heroes);
    assert.deepEqual(fs.readFileSync(path.join(temp, 'wechat-miniprogram/cloudfunctions/dotaReport/od_heroes.json')), heroes);
    assert.equal(verifyHeroData(temp).commit, commit);
  });
  for (const [name, fetcher] of [
    ['Network failure preserves every previous file', async () => { throw new Error('offline'); }],
    ['Malformed JSON preserves every previous file', async url => url.endsWith('/LICENSE') ? license : Buffer.from('{')],
    ['Missing required fields preserves every previous file', async url => url.endsWith('/LICENSE') ? license : Buffer.from('{"1":{"id":1}}')],
    ['Unexpected license preserves every previous file', async url => url.endsWith('/LICENSE') ? Buffer.from('unknown') : heroes]
  ]) await test(name, async () => {
    const before = snapshot(temp);
    await assert.rejects(updateHeroData(temp, commit, fetcher));
    assert.deepEqual(snapshot(temp), before);
  });
  await test('Partial replacement failure rolls back files and removes staging files', async () => {
    const before = snapshot(temp), rename = fs.renameSync;
    let calls = 0;
    fs.renameSync = (...args) => { if (++calls === 3) throw new Error('simulated write failure'); return rename(...args); };
    try { await assert.rejects(updateHeroData(temp, commit, fetchBytes), /simulated write failure/); }
    finally { fs.renameSync = rename; }
    assert.deepEqual(snapshot(temp), before);
  });
  await test('Mutable refs rejected before fetching and tampered provenance rejected', async () => {
    await assert.rejects(updateHeroData(temp, 'master', () => { throw new Error('must not fetch'); }), /commit SHA/);
    const file = path.join(temp, 'data/dotaconstants/heroes.json');
    fs.appendFileSync(file, '\n');
    assert.throws(() => verifyHeroData(temp), /mismatch/);
  });
  await test('Checked-in snapshot hashes, generated copies and Chinese names agree', () => {
    assert.equal(verifyHeroData(root).heroCount, Object.keys(JSON.parse(current)).length);
    assert.deepEqual(syncShared(root, true), []);
  });
  console.log(JSON.stringify({ passed: result.length, failed: 0, results: result }));
})().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => fs.rmSync(temp, { recursive: true, force: true }));
