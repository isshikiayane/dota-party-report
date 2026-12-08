'use strict';

var toAccountId = require("../shared/account-id").toAccountId;

function normalizeAccountIds(inputs) {
  const ids = Array.from(new Set((inputs || []).map(toAccountId)));
  if (ids.length < 2 || ids.length > 5) throw new Error('请输入2–5个不同的Dota账号ID');
  return ids;
}

module.exports = { normalizeAccountIds, toAccountId };
