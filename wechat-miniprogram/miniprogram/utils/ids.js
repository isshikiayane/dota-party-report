var toAccountId = require("./account-id").toAccountId;

function cleanInput(value) {
  return String(value == null ? "" : value).trim();
}

function validateInputs(values) {
  var raw = (values || []).map(cleanInput).filter(Boolean);
  if (raw.length < 2) return { ok: false, message: "至少输入 2 个 Dota 账号 ID。" };
  if (raw.length > 5) return { ok: false, message: "最多同时查询 5 个账号。" };

  var normalized;
  try {
    normalized = raw.map(toAccountId);
  } catch (error) {
    return { ok: false, message: error.message };
  }
  if (Array.from(new Set(normalized)).length !== normalized.length) {
    return { ok: false, message: "账号不能重复。" };
  }
  return { ok: true, values: normalized };
}

module.exports = {
  toAccountId: toAccountId,
  cleanInput: cleanInput,
  validateInputs: validateInputs
};
