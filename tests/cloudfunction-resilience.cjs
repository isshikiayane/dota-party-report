'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const cloudFile = path.resolve(__dirname, '../wechat-miniprogram/cloudfunctions/dotaReport/index.js');
const localRequire = require('module').createRequire(cloudFile);
const requested = [];

const context = {
  AbortController,
  URL,
  clearTimeout,
  console,
  fetch: async url => {
    requested.push(String(url));
    if (!url.pathname.endsWith('/matches')) throw new TypeError('profile network unavailable');
    return { ok: true, status: 200, json: async () => [] };
  },
  process: { env: {} },
  setTimeout,
  __dirname: path.dirname(cloudFile),
  exports: {},
  require: name => name === 'wx-server-sdk'
    ? { init() {}, DYNAMIC_CURRENT_ENV: 'test' }
    : localRequire(name)
};

vm.runInNewContext(fs.readFileSync(cloudFile, 'utf8'), context, { filename: cloudFile });

(async () => {
  const result = await context.exports.main({ accountIds: ['123456', '234567'] });
  assert.equal(result.code, 0);
  assert.equal(result.data.meta.match_limit, 5000);
  assert.equal(result.data.meta.profile_verified, 0);
  assert.equal(result.data.players['123456'].name, 'Account 123456');

  const matchUrls = requested.filter(value => new URL(value).pathname.endsWith('/matches'));
  assert.equal(matchUrls.length, 2);
  for (const value of matchUrls) assert.equal(new URL(value).searchParams.get('limit'), '5000');
  assert.equal(requested.filter(value => !new URL(value).pathname.endsWith('/matches')).length, 2);
  console.log(JSON.stringify({ passed: 1, failed: 0, test: 'profile failure fallback' }, null, 2));
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
