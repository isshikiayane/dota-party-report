'use strict';

const fs = require('fs');
const path = require('path');
const { buildData, renderReport } = require('./build_dota_report');

const WORKSPACE = path.resolve(__dirname, '..');
const CACHE_ROOT = path.join(WORKSPACE, '.cache', 'accounts');
const OUTPUT_ROOT = path.join(WORKSPACE, 'work', 'minitool-dist');
const LOCAL_ASSET_ROOT = path.join(WORKSPACE, 'work', 'minitool-assets');

function readSnapshot(id) {
  const file = path.join(CACHE_ROOT, id + '.json');
  const entry = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!entry.bundle || !entry.bundle.profile || !Array.isArray(entry.bundle.matches)) {
    throw new Error('缓存快照格式异常：' + id);
  }
  return entry;
}

function selectIds() {
  const fromEnv = String(process.env.DEMO_IDS || '').split(',').map((id) => id.trim()).filter(Boolean);
  const ids = fromEnv.length ? fromEnv : fs.readdirSync(CACHE_ROOT)
    .filter((name) => /^\d+\.json$/.test(name))
    .map((name) => name.slice(0, -5))
    .sort();
  if (ids.length < 2 || ids.length > 5) {
    throw new Error('需要 2–5 个缓存账号快照；当前找到 ' + ids.length + ' 个');
  }
  return ids;
}

function normalizeFetchedAt(entries) {
  const values = entries.map((entry) => entry.fetchedAt).filter(Boolean);
  const timestamps = values.map((value) => Date.parse(value)).filter(Number.isFinite);
  return timestamps.length ? new Date(Math.max(...timestamps)).toISOString() : new Date().toISOString();
}

function buildPackage() {
  const ids = selectIds();
  const entries = ids.map(readSnapshot);
  const bundles = Object.fromEntries(ids.map((id, index) => [id, entries[index].bundle]));
  const data = buildData({
    ids,
    bundles,
    heroesRaw: JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'work', 'od_heroes.json'), 'utf8')),
    officialHeroNames: JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'work', 'official_hero_names.json'), 'utf8')),
    fetchedAt: normalizeFetchedAt(entries),
    defaultSelection: ids.slice(0, 2)
  });

  // Keep the public demo payload offline: point at packaged images and remove
  // remote profile fields plus the unused Steam64 identifier.
  Object.values(data.players).forEach((player) => {
    const avatarFile = path.join(LOCAL_ASSET_ROOT, 'avatars', player.id + '.jpg');
    player.avatar = fs.existsSync(avatarFile) ? './assets/avatars/' + player.id + '.jpg' : '';
    delete player.steamid;
    delete player.profileurl;
    delete player.sourceName;
  });
  Object.values(data.heroes).forEach((hero) => {
    const heroFile = path.join(LOCAL_ASSET_ROOT, 'heroes', hero.slug + '.png');
    hero.image = fs.existsSync(heroFile) ? './assets/heroes/' + hero.slug + '.png' : '';
  });

  const rendered = renderReport(data);
  const scripts = [...rendered.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  if (scripts.length !== 2) throw new Error('报告脚本块数量异常：' + scripts.length);

  const mainJs = scripts.map((match) => match[1].trim()).join('\n\n') + '\n';
  let scriptIndex = 0;
  const indexHtml = rendered.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, () => {
    scriptIndex += 1;
    return scriptIndex === 1 ? '  <script src="./assets/main.js"></script>' : '';
  });

  fs.mkdirSync(path.join(OUTPUT_ROOT, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_ROOT, 'index.html'), indexHtml, 'utf8');
  fs.writeFileSync(path.join(OUTPUT_ROOT, 'assets', 'main.js'), mainJs, 'utf8');
  fs.cpSync(path.join(LOCAL_ASSET_ROOT, 'avatars'), path.join(OUTPUT_ROOT, 'assets', 'avatars'), { recursive: true, force: true });
  fs.cpSync(path.join(LOCAL_ASSET_ROOT, 'heroes'), path.join(OUTPUT_ROOT, 'assets', 'heroes'), { recursive: true, force: true });

  const assetBytes = fs.readdirSync(path.join(OUTPUT_ROOT, 'assets', 'avatars'))
    .map((name) => fs.statSync(path.join(OUTPUT_ROOT, 'assets', 'avatars', name)).size)
    .concat(fs.readdirSync(path.join(OUTPUT_ROOT, 'assets', 'heroes'))
      .map((name) => fs.statSync(path.join(OUTPUT_ROOT, 'assets', 'heroes', name)).size))
    .reduce((sum, size) => sum + size, 0);

  return {
    outputRoot: OUTPUT_ROOT,
    ids,
    files: ['index.html', 'assets/main.js', 'assets/avatars/*', 'assets/heroes/*'],
    bytes: Buffer.byteLength(indexHtml) + Buffer.byteLength(mainJs) + assetBytes,
    canonicalMatches: data.meta.canonical_matches,
    sharedRecords: data.meta.shared_records,
    invalidRowsExcluded: data.meta.invalid_rows_excluded,
    profileVerified: data.meta.profile_verified,
    fetchedAt: data.meta.fetched_at
  };
}

if (require.main === module) {
  console.log(JSON.stringify(buildPackage(), null, 2));
}

module.exports = { buildPackage };
