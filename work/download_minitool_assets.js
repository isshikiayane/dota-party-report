'use strict';

const fs = require('fs');
const https = require('https');
const path = require('path');

const WORKSPACE = path.resolve(__dirname, '..');
const HEROES_FILE = path.join(__dirname, 'od_heroes.json');
const ACCOUNT_ROOT = path.join(WORKSPACE, '.cache', 'accounts');
const OUTPUT_ROOT = path.join(__dirname, 'minitool-assets');

function download(url, destination, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(destination) && fs.statSync(destination).size > 0) {
      resolve({ destination, cached: true });
      return;
    }
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    const request = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 minitool-builder' } }, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location && redirects < 5) {
        response.resume();
        download(new URL(response.headers.location, url).toString(), destination, redirects + 1).then(resolve, reject);
        return;
      }
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error('HTTP ' + response.statusCode + ' for ' + url));
        return;
      }
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const body = Buffer.concat(chunks);
        if (!body.length) {
          reject(new Error('Empty response for ' + url));
          return;
        }
        fs.writeFileSync(destination, body);
        resolve({ destination, cached: false, bytes: body.length });
      });
    });
    request.on('error', reject);
    request.setTimeout(20000, () => request.destroy(new Error('Timeout for ' + url)));
  });
}

async function run() {
  const jobs = [];
  const heroes = JSON.parse(fs.readFileSync(HEROES_FILE, 'utf8'));
  Object.values(heroes).forEach((hero) => {
    const slug = String(hero.name || '').replace(/^npc_dota_hero_/, '');
    if (!slug) return;
    const relative = String(hero.icon || '').replace(/\?.*$/, '');
    jobs.push(download('https://cdn.cloudflare.steamstatic.com' + relative, path.join(OUTPUT_ROOT, 'heroes', slug + '.png')));
  });

  fs.readdirSync(ACCOUNT_ROOT).filter((name) => /^\d+\.json$/.test(name)).forEach((name) => {
    const id = name.slice(0, -5);
    const entry = JSON.parse(fs.readFileSync(path.join(ACCOUNT_ROOT, name), 'utf8'));
    const profile = entry.bundle && entry.bundle.profile && entry.bundle.profile.profile;
    const avatar = profile && (profile.avatarfull || profile.avatarmedium || profile.avatar);
    if (avatar) jobs.push(download(avatar, path.join(OUTPUT_ROOT, 'avatars', id + '.jpg')));
  });

  const results = [];
  for (let index = 0; index < jobs.length; index += 8) {
    results.push(...await Promise.all(jobs.slice(index, index + 8)));
  }
  console.log(JSON.stringify({ files: results.length, downloaded: results.filter((item) => !item.cached).length }, null, 2));
}

run().catch((error) => {
  console.error(error.stack || error.message || error);
  process.exitCode = 1;
});
