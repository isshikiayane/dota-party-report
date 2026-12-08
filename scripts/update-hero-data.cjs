'use strict';
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const root = path.resolve(__dirname, '..');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function validateHeroes(bytes) {
  const heroes = JSON.parse(bytes.toString('utf8'));
  if (!heroes || Array.isArray(heroes) || typeof heroes !== 'object' || Object.keys(heroes).length === 0) throw new Error('Empty or invalid hero dictionary');
  const names = new Set();
  for (const [id, hero] of Object.entries(heroes)) {
    if (!/^\d+$/.test(id) || !hero || !Number.isSafeInteger(hero.id) || hero.id <= 0 || String(hero.id) !== id ||
        typeof hero.name !== 'string' || !/^npc_dota_hero_[a-z0-9_]+$/.test(hero.name) || names.has(hero.name) ||
        typeof hero.localized_name !== 'string' || !hero.localized_name.trim() ||
        !Array.isArray(hero.roles) || !hero.roles.every(role => typeof role === 'string') ||
        typeof hero.icon !== 'string' || !hero.icon.startsWith('/apps/dota2/images/') ||
        typeof hero.img !== 'string' || !hero.img.startsWith('/apps/dota2/images/')) throw new Error('Invalid required hero fields: ' + id);
    names.add(hero.name);
  }
  return heroes;
}

function changes(before, after) {
  const added = Object.keys(after).filter(id => !before[id]);
  const removed = Object.keys(before).filter(id => !after[id]);
  const changed = [];
  for (const id of Object.keys(after)) {
    if (!before[id]) continue;
    const fields = [...new Set([...Object.keys(before[id]), ...Object.keys(after[id])])]
      .filter(key => JSON.stringify(before[id][key]) !== JSON.stringify(after[id][key]));
    if (fields.length) changed.push({ id, name: after[id].name, fields: fields.map(field => ({ field, before: before[id][field] ?? null, after: after[id][field] ?? null })) });
  }
  return { added, removed, changed };
}

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error('Download failed: HTTP ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw new Error('Invalid download size');
  return bytes;
}

// Stage every file before replacing any destination; roll back local write failures.
function replaceFiles(files) {
  const backups = new Map();
  const staged = [];
  try {
    for (const [file, bytes] of files) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      backups.set(file, fs.existsSync(file) ? fs.readFileSync(file) : null);
      const temp = file + '.update-' + process.pid;
      if (fs.existsSync(temp)) throw new Error('Staging file already exists: ' + temp);
      staged.push([file, temp]);
      fs.writeFileSync(temp, bytes, { flag: 'wx' });
    }
    for (const [file, temp] of staged) fs.renameSync(temp, file);
  } catch (error) {
    for (const [file, temp] of staged) {
      if (!fs.existsSync(temp)) {
        const previous = backups.get(file);
        if (previous === null) fs.rmSync(file, { force: true });
        else fs.writeFileSync(file, previous);
      }
    }
    throw error;
  } finally {
    for (const [, temp] of staged) if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

async function updateHeroData(base, commit, fetchBytes = download) {
  if (!/^[a-f0-9]{40}$/.test(commit || '')) throw new Error('A full lowercase commit SHA is required');
  const prefix = 'https://raw.githubusercontent.com/odota/dotaconstants/' + commit + '/';
  const [heroBytes, licenseBytes] = await Promise.all([fetchBytes(prefix + 'build/heroes.json'), fetchBytes(prefix + 'LICENSE')]);
  const after = validateHeroes(heroBytes);
  if (!licenseBytes.toString('utf8').includes('MIT License') || !licenseBytes.toString('utf8').includes('The OpenDota Project')) throw new Error('Unexpected upstream license');
  const before = JSON.parse(fs.readFileSync(path.join(base, 'work/od_heroes.json'), 'utf8'));
  const diff = changes(before, after);
  const source = { repository: 'https://github.com/odota/dotaconstants', commit,
    heroSource: prefix + 'build/heroes.json', sha256: sha256(heroBytes),
    license: 'MIT', licenseSource: prefix + 'LICENSE', licenseSha256: sha256(licenseBytes),
    fetchedAt: new Date().toISOString(), heroCount: Object.keys(after).length };
  const files = new Map();
  for (const [name, bytes, destinations] of [
    ['heroes.json', heroBytes, ['work/od_heroes.json', 'wechat-miniprogram/cloudfunctions/dotaReport/od_heroes.json']],
    ['source.json', Buffer.from(JSON.stringify(source, null, 2) + '\n'), ['work/hero-data-source.json', 'wechat-miniprogram/cloudfunctions/dotaReport/hero-data-source.json']],
    ['LICENSE', licenseBytes, ['work/DOTACONSTANTS_LICENSE', 'wechat-miniprogram/cloudfunctions/dotaReport/DOTACONSTANTS_LICENSE']]
  ]) {
    files.set(path.join(base, 'data/dotaconstants', name), bytes);
    for (const destination of destinations) files.set(path.join(base, destination), bytes);
  }
  files.set(path.join(base, 'data/dotaconstants/changes.json'), Buffer.from(JSON.stringify({ commit, ...diff }, null, 2) + '\n'));
  replaceFiles(files);
  return { source, added: diff.added, removed: diff.removed, changedHeroes: diff.changed.length };
}

function verifyHeroData(base = root) {
  const directory = path.join(base, 'data/dotaconstants');
  const source = JSON.parse(fs.readFileSync(path.join(directory, 'source.json'), 'utf8'));
  const bytes = fs.readFileSync(path.join(directory, 'heroes.json'));
  const heroes = validateHeroes(bytes);
  const prefix = 'https://raw.githubusercontent.com/odota/dotaconstants/' + source.commit + '/';
  if (!/^[a-f0-9]{40}$/.test(source.commit) || source.repository !== 'https://github.com/odota/dotaconstants' ||
      source.heroSource !== prefix + 'build/heroes.json' || source.licenseSource !== prefix + 'LICENSE' || source.license !== 'MIT' ||
      source.sha256 !== sha256(bytes) || source.heroCount !== Object.keys(heroes).length ||
      source.licenseSha256 !== sha256(fs.readFileSync(path.join(directory, 'LICENSE')))) throw new Error('Hero snapshot provenance/hash mismatch');
  return source;
}

if (require.main === module) {
  const run = process.argv.includes('--check') ? Promise.resolve().then(() => verifyHeroData()) :
    updateHeroData(root, process.argv[process.argv.indexOf('--commit') + 1]);
  run.then(result => console.log(JSON.stringify({ status: 'PASS', ...result }, null, 2)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { updateHeroData, verifyHeroData, validateHeroes, changes };
