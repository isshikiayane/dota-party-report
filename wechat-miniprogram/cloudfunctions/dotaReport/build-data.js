"use strict";

var ACCENTS = ["red", "gold", "green", "blue", "rose"];
// Cloud Functions reject responses above 1 MiB. Leave headroom for the
// platform envelope while retaining the newest shared records used by the UI.
var MAX_SERIALIZED_BYTES = 850 * 1024;

function serializedBytes(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

function fitResponseBudget(data) {
  var allMatches = data.matches;
  var originalCount = allMatches.length;
  if (serializedBytes(data) <= MAX_SERIALIZED_BYTES) return data;

  var low = 0;
  var high = originalCount;
  var best = 0;
  while (low <= high) {
    var middle = Math.floor((low + high) / 2);
    data.matches = middle ? allMatches.slice(originalCount - middle) : [];
    if (serializedBytes(data) <= MAX_SERIALIZED_BYTES) {
      best = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
    data.matches = allMatches;
  }

  data.matches = best ? allMatches.slice(originalCount - best) : [];
  data.meta.response_truncated = true;
  data.meta.total_shared_records = originalCount;
  data.meta.shared_records = data.matches.length;
  data.meta.response_limit_bytes = MAX_SERIALIZED_BYTES;
  return data;
}

var buildReportData = require("./report-data").buildReportData;

function buildData(options) {
  var data = buildReportData(options, ACCENTS);
  data.meta.cache_hits = options.cacheHits || 0;
  data.meta.stale_ids = (options.staleIds || []).map(String);
  data.meta.match_limit = Number(options.matchLimit || 5000);
  if (serializedBytes(data) <= MAX_SERIALIZED_BYTES) return data;
  return fitResponseBudget(data);
}

module.exports = { buildData: buildData };
