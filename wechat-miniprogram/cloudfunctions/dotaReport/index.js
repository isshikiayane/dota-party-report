"use strict";

if (process.env.DOTA_RUNTIME !== "http") {
  var cloud = require("wx-server-sdk");
  cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
}
var fs = require("fs");
var path = require("path");
var buildData = require("./build-data").buildData;
var blameAnalysis = require("./blame-analysis");
var matchAnalysis = require("./match-analysis");


var HEROES_RAW = JSON.parse(fs.readFileSync(path.join(__dirname, "od_heroes.json"), "utf8"));
var HERO_NAMES = JSON.parse(fs.readFileSync(path.join(__dirname, "official_hero_names.json"), "utf8"));
var API_ROOT = process.env.OPENDOTA_API_ROOT || "https://api.opendota.com/api";
var REQUEST_TIMEOUT_MS = readIntegerEnv("REQUEST_TIMEOUT_MS", 9000, 5000, 60000);
var CACHE_TTL_MS = readIntegerEnv("CACHE_TTL_MS", 12 * 60 * 60 * 1000, 0, 7 * 24 * 60 * 60 * 1000);
var MATCH_LIMIT = readIntegerEnv("MATCH_LIMIT", 5000, 100, 10000);
var MAX_REQUEST_ATTEMPTS = readIntegerEnv("MAX_REQUEST_ATTEMPTS", 2, 1, 5);
var ACCOUNT_CONCURRENCY = readIntegerEnv("ACCOUNT_CONCURRENCY", 2, 1, 5);
var PROFILE_TIMEOUT_MS = Math.min(3000, REQUEST_TIMEOUT_MS);
// One invocation is deliberately capped at five details. The client loads a
// 20/50-match window in bounded batches so a large window cannot turn into one
// long, unbounded cloud-function request.
var ANALYSIS_BATCH_LIMIT = readIntegerEnv("ANALYSIS_BATCH_LIMIT", 5, 1, 5);
var BLAME_MATCH_COUNT = ANALYSIS_BATCH_LIMIT;
var BLAME_CONCURRENCY = readIntegerEnv("BLAME_CONCURRENCY", 2, 1, 3);
var BLAME_TIMEOUT_MS = readIntegerEnv("BLAME_TIMEOUT_MS", Math.min(REQUEST_TIMEOUT_MS, 9000), 5000, 30000);
var DETAIL_CACHE_TTL_MS = readIntegerEnv("DETAIL_CACHE_TTL_MS", 12 * 60 * 60 * 1000, 0, 7 * 24 * 60 * 60 * 1000);
var BLAME_HEROES = blameAnalysis.buildHeroMap(HEROES_RAW, HERO_NAMES);
var cache = new Map();
var detailCache = new Map();

function readIntegerEnv(name, fallback, min, max) {
  var value = Number(process.env[name]);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

var toAccountId = require("./account-id").toAccountId;

function normalizeAccountIds(values) {
  var ids = Array.from(new Set((values || []).map(toAccountId)));
  if (ids.length < 2 || ids.length > 5) throw new Error("请输入 2–5 个不同的 Dota 账号 ID");
  return ids;
}

function normalizeOptionalAccountIds(values) {
  var ids = Array.from(new Set((values || []).map(toAccountId)));
  if (ids.length > 5) throw new Error("一次最多提供 5 个 Dota 账号 ID");
  return ids;
}

function normalizeMatchIds(values, maximum) {
  if (!Array.isArray(values)) return [];
  maximum = maximum || ANALYSIS_BATCH_LIMIT;
  var ids = Array.from(new Set(values.map(function (value) {
    return String(value == null ? "" : value).trim();
  }).filter(Boolean)));
  if (ids.length > maximum) {
    throw new Error("一次最多分析 " + maximum + " 场比赛详情");
  }
  ids.forEach(function (id) {
    if (!/^\d{1,20}$/.test(id)) throw new Error("比赛 ID 格式无效");
    if (/^0+$/.test(id)) throw new Error("比赛 ID 格式无效");
  });
  return ids;
}

function normalizeSingleMatchId(value) {
  var ids = normalizeMatchIds([value], 1);
  if (ids.length !== 1) throw new Error("请输入比赛 ID");
  return ids[0];
}

function apiUrl(pathname, params) {
  var url = new URL(API_ROOT + pathname);
  Object.keys(params || {}).forEach(function (key) {
    var value = params[key];
    if (value !== "" && value != null) url.searchParams.set(key, String(value));
  });
  if (process.env.OPENDOTA_API_KEY) url.searchParams.set("api_key", process.env.OPENDOTA_API_KEY);
  return url;
}

function wait(milliseconds) {
  return new Promise(function (resolve) { setTimeout(resolve, milliseconds); });
}

function endpointLabel(url) {
  var pathname = url && url.pathname ? url.pathname : String(url);
  var search = url && url.search ? url.search : "";
  return pathname + search.replace(/([?&])api_key=[^&]*/g, "$1api_key=***");
}

function isRetryableStatus(status) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isRetryableNetworkError(error) {
  if (!error) return false;
  if (error.name === "AbortError") return true;
  var message = String(error.message || error);
  return error.name === "TypeError" || /fetch failed|network|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENETUNREACH/i.test(message);
}

function retryDelay(attempt, status) {
  var base = status === 429 ? 900 : 500;
  var jitter = Math.floor(Math.random() * 250);
  return Math.min(5000, base * Math.pow(2, Math.max(0, attempt - 1)) + jitter);
}

function retryRequest(url, attempt, status, options) {
  return wait(retryDelay(attempt, status)).then(function () {
    return fetchJson(url, attempt + 1, options);
  });
}

function fetchJson(url, attempt, options) {
  attempt = attempt || 1;
  options = options || {};
  var timeoutMs = options.timeoutMs || REQUEST_TIMEOUT_MS;
  var maxAttempts = options.maxAttempts || MAX_REQUEST_ATTEMPTS;
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
  return fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "dota-party-report-miniprogram/0.1"
    },
    signal: controller.signal
  }).then(function (response) {
    if (!response.ok) {
      var status = response.status;
      if (isRetryableStatus(status) && attempt < maxAttempts) {
        return response.text().catch(function () { return ""; }).then(function () {
          return retryRequest(url, attempt, status, options);
        });
      }
      throw new Error("OpenDota 请求失败（HTTP " + status + "）: " + endpointLabel(url));
    }
    return response.json().catch(function () {
      throw new Error("OpenDota 返回格式异常: " + endpointLabel(url));
    });
  }).catch(function (error) {
    if (isRetryableNetworkError(error) && attempt < maxAttempts) {
      return retryRequest(url, attempt, 0, options);
    }
    if (error && error.name === "AbortError") throw new Error("OpenDota 请求超时: " + endpointLabel(url));
    if (isRetryableNetworkError(error)) {
      throw new Error("OpenDota 网络请求失败: " + endpointLabel(url));
    }
    throw error;
  }).finally(function () {
    clearTimeout(timer);
  });
}

function fetchAccountBundle(id) {
  var profile = fetchJson(apiUrl("/players/" + id), 1, {
    timeoutMs: PROFILE_TIMEOUT_MS,
    maxAttempts: 1
  }).catch(function (error) {
    console.warn("[dotaReport] 玩家资料降级 " + id + "：" + ((error && error.message) || error));
    return {};
  });
  return Promise.all([
    profile,
    fetchJson(apiUrl("/players/" + id + "/matches", { significant: 0, limit: MATCH_LIMIT }), 1)
  ]).then(function (result) {
    if (!Array.isArray(result[1])) throw new Error("账号 " + id + " 的比赛历史格式异常");
    return { profile: result[0], matches: result[1] };
  });
}

function mapWithConcurrency(items, limit, worker) {
  var results = new Array(items.length);
  var nextIndex = 0;
  function run() {
    var index = nextIndex;
    nextIndex += 1;
    if (index >= items.length) return Promise.resolve();
    return Promise.resolve().then(function () {
      return worker(items[index], index);
    }).then(function (value) {
      results[index] = value;
      return run();
    });
  }
  var workers = [];
  var count = Math.min(limit, items.length);
  for (var index = 0; index < count; index += 1) workers.push(run());
  return Promise.all(workers).then(function () { return results; });
}

function fetchMatchDetail(matchId) {
  var key = String(matchId);
  var cached = detailCache.get(key);
  if (cached && Date.now() - cached.savedAt < DETAIL_CACHE_TTL_MS) {
    return Promise.resolve({ detail: cached.detail, cached: true });
  }
  return fetchJson(apiUrl("/matches/" + key), 1, {
    timeoutMs: BLAME_TIMEOUT_MS,
    maxAttempts: MAX_REQUEST_ATTEMPTS
  }).then(function (detail) {
    if (!detail || typeof detail !== "object" || !Array.isArray(detail.players)) {
      throw new Error("比赛详情格式异常");
    }
    detailCache.set(key, { savedAt: Date.now(), detail: detail });
    return { detail: detail, cached: false };
  });
}

function fetchBlameDetails(matchIds) {
  return mapWithConcurrency(matchIds, BLAME_CONCURRENCY, function (matchId) {
    return fetchMatchDetail(matchId).then(function (result) {
      return { matchId: matchId, detail: result.detail };
    }).catch(function (error) {
      return {
        matchId: matchId,
        error: String((error && error.message) || "OpenDota 暂时不可用")
      };
    });
  });
}

function buildAnalysisResponse(ids, matchIds) {
  return fetchBlameDetails(matchIds).then(function (items) {
    var details = items.filter(function (item) { return item && item.detail; });
    var failures = items.filter(function (item) { return item && item.error; }).map(function (item) {
      return { matchId: item.matchId, message: item.error };
    });
    return matchAnalysis.buildAnalysisReport({
      selectedIds: ids,
      details: details,
      failures: failures,
      requestedCount: matchIds.length,
      heroes: BLAME_HEROES
    });
  });
}

function buildSingleMatchResponse(matchId, selectedIds) {
  return fetchMatchDetail(matchId).then(function (result) {
    return {
      review: matchAnalysis.buildMatchReview(result.detail, selectedIds || [], BLAME_HEROES),
      cached: result.cached
    };
  });
}

function buildBlameResponse(ids, matchIds) {
  return fetchBlameDetails(matchIds).then(function (items) {
    var details = items.filter(function (item) { return item && item.detail; });
    var failures = items.filter(function (item) { return item && item.error; }).map(function (item) {
      return { matchId: item.matchId, message: item.error };
    });
    return blameAnalysis.buildBlameReport({
      selectedIds: ids,
      details: details,
      failures: failures,
      requestedCount: matchIds.length,
      heroes: BLAME_HEROES
    });
  });
}

function getAccountBundle(id, refresh) {
  var cached = cache.get(id);
  if (!refresh && cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return Promise.resolve({ bundle: cached.bundle, cached: true, stale: false });
  }
  return fetchAccountBundle(id).then(function (bundle) {
    cache.set(id, { savedAt: Date.now(), bundle: bundle });
    return { bundle: bundle, cached: false, stale: false };
  }).catch(function (error) {
    if (cached && cached.bundle) {
      console.warn("[dotaReport] 使用账号 " + id + " 的过期缓存：" + ((error && error.message) || error));
      return { bundle: cached.bundle, cached: true, stale: true };
    }
    throw new Error("账号 " + id + " 查询失败：" + ((error && error.message) || "OpenDota 暂时不可用"));
  });
}

exports.main = async function (event) {
  try {
    event = event || {};
    if (event.mode === "match") {
      var singleMatchId = normalizeSingleMatchId(event.matchId);
      var selectedForMatch = [];
      if (Array.isArray(event.accountIds) && event.accountIds.length) {
        selectedForMatch = normalizeOptionalAccountIds(event.accountIds);
      }
      var single = await buildSingleMatchResponse(singleMatchId, selectedForMatch);
      return {
        code: 0,
        message: "ok",
        data: {
          review: single.review,
          analysisVersion: matchAnalysis.ANALYSIS_VERSION,
          cached: !!single.cached
        }
      };
    }

    var ids = normalizeAccountIds(event.accountIds);
    if (event.mode === "analysis") {
      var analysisMatchIds = normalizeMatchIds(event.matchIds, ANALYSIS_BATCH_LIMIT);
      if (!analysisMatchIds.length) throw new Error("至少提供一场比赛 ID");
      var analysis = await buildAnalysisResponse(ids, analysisMatchIds);
      return {
        code: 0,
        message: "ok",
        data: {
          analysis: analysis,
          analysisVersion: matchAnalysis.ANALYSIS_VERSION,
          batchLimit: ANALYSIS_BATCH_LIMIT
        }
      };
    }

    if (event.mode === "blame") {
      var matchIds = normalizeMatchIds(event.matchIds, BLAME_MATCH_COUNT);
      var blame = await buildBlameResponse(ids, matchIds);
      return { code: 0, message: "ok", data: { blame: blame } };
    }
    var refresh = !!event.refresh;
    var rows = await mapWithConcurrency(ids, ACCOUNT_CONCURRENCY, function (id) {
      return getAccountBundle(id, refresh);
    });
    var bundles = {};
    rows.forEach(function (row, index) { bundles[ids[index]] = row.bundle; });
    var data = buildData({
      ids: ids,
      bundles: bundles,
      heroesRaw: HEROES_RAW,
      officialHeroNames: HERO_NAMES,
      fetchedAt: new Date().toISOString(),
      defaultSelection: ids,
      cacheHits: rows.filter(function (row) { return row.cached; }).length,
      staleIds: rows.map(function (row, index) { return row.stale ? ids[index] : ""; }).filter(Boolean),
      matchLimit: MATCH_LIMIT
    });
    return { code: 0, message: "ok", data: data };
  } catch (error) {
    console.error("[dotaReport]", error);
    return {
      code: -1,
      message: error && error.message ? error.message : "报告生成失败",
      data: null
    };
  }
};
