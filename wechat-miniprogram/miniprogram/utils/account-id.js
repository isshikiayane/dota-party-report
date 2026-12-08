// Generated from shared/account-id.js; run runtime/node.exe scripts/sync-shared.cjs. Do not edit.
"use strict";

// Decimal string subtraction avoids precision loss and does not require BigInt in WeChat.
function toAccountId(input) {
  var raw = String(input == null ? "" : input).trim();
  var match = raw.match(/^(?:https?:\/\/)?(?:www\.)?(?:steamcommunity\.com\/profiles|opendota\.com\/players)\/(\d{1,20})\/?(?:[?#]\S*)?$/i);
  var numeric = match ? match[1] : raw;
  if (!/^\d{1,20}$/.test(numeric)) throw new Error("无法识别账号：" + raw);
  numeric = numeric.replace(/^0+/, "") || "0";
  var maximum = "4294967295";
  if (numeric.length > maximum.length || (numeric.length === maximum.length && numeric > maximum)) {
    var base = "76561197960265728";
    var upper = "76561202255233023";
    if (numeric.length !== base.length || numeric <= base || numeric > upper) {
      throw new Error("账号 ID 超出有效范围");
    }
    var result = "";
    var borrow = 0;
    for (var i = base.length - 1; i >= 0; i -= 1) {
      var digit = Number(numeric[i]) - Number(base[i]) - borrow;
      borrow = digit < 0 ? 1 : 0;
      result = String(digit < 0 ? digit + 10 : digit) + result;
    }
    numeric = result.replace(/^0+/, "") || "0";
  }
  if (numeric === "0") throw new Error("账号 ID 超出有效范围");
  return numeric;
}

module.exports = { toAccountId: toAccountId };
