// Generated from wechat-miniprogram/miniprogram/utils/power.js; edit the original source.
"use strict";

var WINDOW_OPTIONS = [5, 20, 50];
var BATCH_SIZE = 5;
var ANALYSIS_VERSION = "party-power-v1";

function finite(value) {
  var number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clamp(value, lower, upper) {
  var number = finite(value);
  if (number == null) return lower;
  return Math.max(lower, Math.min(upper, number));
}

function pad(value) {
  return value < 10 ? "0" + value : String(value);
}

function formatDate(timestamp, withTime) {
  var value = finite(timestamp);
  if (value == null || value <= 0) return "未查到";
  var date = new Date(value * 1000);
  if (isNaN(date.getTime())) return "未查到";
  var text = date.getFullYear() + "/" + pad(date.getMonth() + 1) + "/" + pad(date.getDate());
  return withTime ? text + " " + pad(date.getHours()) + ":" + pad(date.getMinutes()) : text;
}

function normalizeMatchId(value) {
  var text = String(value == null ? "" : value).trim();
  if (!/^\d{1,20}$/.test(text) || /^0+$/.test(text)) return "";
  return text;
}

function selectedPlayer(data, id) {
  return (data && data.players && data.players[String(id)]) || {};
}

function playerName(data, id) {
  var player = selectedPlayer(data, id);
  return player.name || (id ? "账号 " + id : "匿名玩家");
}

function playerIsRadiant(player) {
  if (player && typeof player.radiant === "boolean") return player.radiant;
  if (player && typeof player.isRadiant === "boolean") return player.isRadiant;
  if (player && typeof player.is_radiant === "boolean") return player.is_radiant;
  var slot = finite(player && player.player_slot);
  return slot == null ? null : slot < 128;
}

function winFor(record, id) {
  var row = record && record.players && record.players[String(id)];
  if (!row || typeof record.radiant_win !== "boolean") return null;
  var radiant = playerIsRadiant(row);
  return radiant == null ? null : radiant ? record.radiant_win : !record.radiant_win;
}

function isSameTeam(record, ids) {
  if (!record || !record.players || !ids.length) return false;
  var first = record.players[String(ids[0])];
  var firstSide = playerIsRadiant(first);
  if (firstSide == null) return false;
  return ids.every(function (id) {
    var row = record.players[String(id)];
    return !!row && playerIsRadiant(row) === firstSide;
  });
}

function selectWindowRecords(data, selectedIds, target) {
  var ids = (selectedIds || []).map(String);
  var limit = WINDOW_OPTIONS.indexOf(Number(target)) >= 0 ? Number(target) : 20;
  return (Array.isArray(data && data.matches) ? data.matches : [])
    .filter(function (record) { return isSameTeam(record, ids); })
    .sort(function (a, b) {
      var timeGap = (finite(b.start_time) || 0) - (finite(a.start_time) || 0);
      if (timeGap) return timeGap;
      return String(b.match_id).localeCompare(String(a.match_id));
    })
    .slice(0, limit);
}

function buildWindow(data, selectedIds, target) {
  var records = selectWindowRecords(data, selectedIds, target);
  var wins = records.filter(function (record) { return winFor(record, String(selectedIds[0])) === true; }).length;
  var losses = records.length - wins;
  var oldest = records.length ? records[records.length - 1] : null;
  var newest = records.length ? records[0] : null;
  return {
    target: WINDOW_OPTIONS.indexOf(Number(target)) >= 0 ? Number(target) : 20,
    records: records,
    matchIds: records.map(function (record) { return String(record.match_id); }),
    candidateCount: records.length,
    wins: wins,
    losses: losses,
    fromText: oldest ? formatDate(oldest.start_time) : "未查到",
    toText: newest ? formatDate(newest.start_time) : "未查到",
    rangeText: oldest && newest ? formatDate(oldest.start_time) + " → " + formatDate(newest.start_time) : "暂无时间范围"
  };
}

function median(values) {
  if (!values.length) return null;
  var sorted = values.slice().sort(function (a, b) { return a - b; });
  var middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function stability(values) {
  var clean = values.filter(function (value) { return finite(value) != null; }).map(Number);
  if (!clean.length) return { available: false, score: null, text: "还算不了" };
  if (clean.length < 2) return { available: false, score: null, text: "只打了（" + clean.length + " 场）" };
  var center = median(clean);
  var deviations = clean.map(function (value) { return Math.abs(value - center); });
  var mad = median(deviations);
  var score = Math.round(clamp(100 - mad * 2, 0, 100));
  return { available: true, score: score, text: score + " / 100" };
}

function scoreSummary(review, id) {
  var summaries = Array.isArray(review && review.selectedScoreSummary) ? review.selectedScoreSummary : [];
  var found = summaries.filter(function (row) { return String(row.accountId || "") === String(id); })[0];
  if (found) return found;
  var teams = Array.isArray(review && review.teams) ? review.teams : [];
  for (var i = 0; i < teams.length; i += 1) {
    var rows = Array.isArray(teams[i].players) ? teams[i].players : [];
    var row = rows.filter(function (item) { return String(item.accountId || "") === String(id); })[0];
    if (row) return row;
  }
  return null;
}

function makeTitle(rows, key, label, direction) {
  var candidates = rows.filter(function (row) { return row[key + "Samples"] >= 2 && row[key] != null; }).sort(function (a, b) {
    return direction === "low" ? a[key] - b[key] : b[key] - a[key];
  });
  if (candidates.length < 2) return { text: "场次太少，先不评", playerId: "" };
  var first = candidates[0];
  var second = candidates[1];
  if (Math.abs(first[key] - second[key]) < 6) return { text: "这几把差不多", playerId: "" };
  return { text: label + " · " + first.name, playerId: first.id };
}

function sortRows(a, b) {
  var aHasWin = a.contributionSamples > 0;
  var bHasWin = b.contributionSamples > 0;
  if (aHasWin !== bHasWin) return aHasWin ? -1 : 1;
  if (aHasWin && a.contribution !== b.contribution) return b.contribution - a.contribution;
  var aHasLoss = a.pressureSamples > 0;
  var bHasLoss = b.pressureSamples > 0;
  if (aHasLoss !== bHasLoss) return aHasLoss ? -1 : 1;
  if (aHasLoss && a.pressure !== b.pressure) return a.pressure - b.pressure;
  return a.name.localeCompare(b.name);
}

function emptyRow(data, id) {
  return {
    id: String(id),
    name: playerName(data, id),
    rank: 0,
    contribution: null,
    contributionText: "赢局数据不够",
    contributionSamples: 0,
    contributionDenominatorText: "赢局 0 场",
    pressure: null,
    pressureText: "输局数据不够",
    pressureSamples: 0,
    pressureDenominatorText: "败局 0 场",
    winStability: stability([]),
    lossStability: stability([]),
    stabilityText: "赢局发挥：还算不了 · 输局发挥：还算不了",
    effectiveSamples: 0,
    evidenceMatches: [],
    basisText: "暂无可比单场数据",
    statusText: "能算的局数还不够"
  };
}

function buildBoard(options) {
  options = options || {};
  var data = options.data || {};
  var ids = (options.selectedIds || []).map(String);
  var window = options.window || buildWindow(data, ids, options.target || 20);
  var reviews = Array.isArray(options.reviews) ? options.reviews : [];
  var failures = Array.isArray(options.failures) ? options.failures : [];
  var reviewMap = {};
  reviews.forEach(function (review) {
    if (review && review.matchId != null) reviewMap[String(review.matchId)] = review;
  });
  var comparable = window.records.map(function (record) {
    return reviewMap[String(record.match_id)];
  }).filter(function (review) {
    return !!review && review.eligible && (review.outcome === "win" || review.outcome === "loss");
  });
  var rows = ids.map(function (id) {
    var winValues = [];
    var lossValues = [];
    var winEvidence = [];
    var lossEvidence = [];
    var basis = [];
    comparable.forEach(function (review) {
      var score = scoreSummary(review, id);
      if (!score) return;
      if (review.outcome === "win" && score.contributionScore != null) {
        winValues.push(Number(score.contributionScore));
        winEvidence.push(String(review.matchId));
      }
      if (review.outcome === "loss" && score.pressureScore != null) {
        lossValues.push(Number(score.pressureScore));
        lossEvidence.push(String(review.matchId));
      }
      var notes = (score.contributionBasis || score.highlights || []).concat(score.pressureBasis || score.pressureNotes || []);
      notes.slice(0, 2).forEach(function (note) { if (note && basis.indexOf(note) < 0) basis.push(note); });
    });
    var row = emptyRow(data, id);
    row.contributionSamples = winValues.length;
    row.contribution = winValues.length ? Math.round(winValues.reduce(function (sum, value) { return sum + value; }, 0) / winValues.length) : null;
    row.contributionText = row.contribution == null ? "赢局数据不够" : row.contribution + " / 100";
    row.contributionDenominatorText = "赢局 " + window.wins + " 场 · 有效 " + row.contributionSamples + " 场";
    row.pressureSamples = lossValues.length;
    row.pressure = lossValues.length ? Math.round(lossValues.reduce(function (sum, value) { return sum + value; }, 0) / lossValues.length) : null;
    row.pressureText = row.pressure == null ? "输局数据不够" : row.pressure + " / 100";
    row.pressureDenominatorText = "败局 " + window.losses + " 场 · 有效 " + row.pressureSamples + " 场";
    row.winStability = stability(winValues);
    row.lossStability = stability(lossValues);
    row.stabilityText = "赢局发挥：" + row.winStability.text + " · 输局发挥：" + row.lossStability.text;
    row.effectiveSamples = row.contributionSamples + row.pressureSamples;
    row.evidenceMatches = winEvidence.concat(lossEvidence).slice(0, 5);
    row.basisText = basis.length ? basis.join("；") : (row.effectiveSamples ? "按这些比赛的可用数据计算" : "还没有能对比的单场数据");
    row.statusText = row.effectiveSamples ? "算了 " + row.effectiveSamples + " 场" : "能算的局数还不够";
    return row;
  }).sort(sortRows);
  rows.forEach(function (row, index) { row.rank = index + 1; });
  var contributionTitle = makeTitle(rows, "contribution", "这车大腿", "high");
  var pressureTitle = makeTitle(rows, "pressure", "失分最多", "high");
  var inspected = reviews.filter(function (review) {
    return review && window.matchIds.indexOf(String(review.matchId)) >= 0;
  });
  var analyzed = comparable.length;
  var insufficient = inspected.filter(function (review) { return !review.eligible; }).length;
  var knownFailureIds = failures.map(function (failure) { return String(failure.matchId || ""); });
  var failed = knownFailureIds.filter(Boolean).length;
  var failureMessages = [];
  failures.forEach(function (failure) {
    var message = String(failure && failure.message || "").trim();
    if (message && failureMessages.indexOf(message) < 0) failureMessages.push(message);
  });
  var processedIds = inspected.map(function (review) { return String(review.matchId); }).concat(knownFailureIds);
  var pending = window.matchIds.filter(function (id) { return processedIds.indexOf(id) < 0; }).length;
  var loading = !!options.loading || pending > 0;
  var progressText = "找到 " + window.candidateCount + " 场 · 已算 " + analyzed + " 场 · 失败 " + failed + " 场 · 数据不全 " + insufficient + " 场";
  var statusText;
  if (loading) statusText = "还在算，先看已出来的结果。还有 " + pending + " 场。";
  else if (!window.candidateCount) statusText = "没找到这个组合同场同队的比赛。";
  else if (window.candidateCount < window.target) statusText = "只找到 " + window.candidateCount + " 场，就按这些比赛算。";
  else if (failed) statusText = "有 " + failed + " 场没拿到详细数据，可以单独重试。";
  else statusText = "全部算完了。";
  var failureText = failureMessages.slice(0, 2).join("；");
  if (failureMessages.length > 2) failureText += "；另有 " + (failureMessages.length - 2) + " 类错误";
  return {
    version: options.version || ANALYSIS_VERSION,
    window: window.target,
    target: window.target,
    targetText: "最近 " + window.target + " 场",
    candidateCount: window.candidateCount,
    wins: window.wins,
    losses: window.losses,
    fromText: window.fromText,
    toText: window.toText,
    rangeText: window.rangeText,
    analyzed: analyzed,
    failed: failed,
    insufficient: insufficient,
    pending: pending,
    loading: loading,
    complete: !loading,
    progressText: progressText,
    statusText: statusText,
    failureText: failureText,
    rows: rows,
    contributionTitle: contributionTitle.text,
    pressureTitle: pressureTitle.text,
    contributionTitleId: contributionTitle.playerId,
    pressureTitleId: pressureTitle.playerId,
    note: "赢的和输的分开算。分数只是队内对比，不是官方评分，也不代表谁该为胜负负责。",
    retryableFailures: failures,
    processedIds: processedIds
  };
}

function detailFor(data, matchId) {
  var details = data && data.matchDetails;
  if (Array.isArray(details)) {
    return details.filter(function (item) { return String(item.match_id) === String(matchId); })[0] || null;
  }
  return details && details[String(matchId)] ? details[String(matchId)] : null;
}

function localPlayerId(player) {
  if (!player || player.account_id == null) return "";
  var id = String(player.account_id);
  return id === "0" ? "" : id;
}

function localName(player, data) {
  var id = localPlayerId(player);
  return (id && playerName(data, id)) || String((player && (player.personaname || player.name)) || "匿名玩家");
}

function localRole(team, player) {
  var scored = team.map(function (item, index) {
    return {
      index: index,
      value: (finite(item.net_worth) || 0) + (finite(item.last_hits) || 0) * 22 + (finite(item.gold_per_min) || 0) * 18
    };
  }).sort(function (a, b) { return b.value - a.value; });
  var index = team.indexOf(player);
  var rank = scored.map(function (item) { return item.index; }).indexOf(index);
  var label = rank < 2 ? "核心" : (rank === 2 ? "三号位" : "辅助");
  return { kind: rank < 2 ? "core" : (rank === 2 ? "flex" : "support"), text: label + "（按经济估计）" };
}

function localRatio(value, total) {
  if (value == null || !total) return null;
  return clamp(value / total, 0, 1);
}

function buildLocalReview(detail, selectedIds, data) {
  if (!detail || typeof detail.radiant_win !== "boolean" || !Array.isArray(detail.players)) {
    return {
      analysisVersion: ANALYSIS_VERSION,
      matchId: String(detail && detail.match_id || ""),
      eligible: false,
      outcome: "unknown",
      selected: { state: "unknown", text: "样例详情缺少胜负或玩家列表" },
      quality: { status: "incomplete", text: "样例详情缺少可分析数据，不能进入榜单。", gaps: ["缺少胜负或玩家列表"], players: 0, completeTeams: false },
      teams: []
    };
  }
  var players = detail.players.slice().sort(function (a, b) { return (finite(a.player_slot) || 0) - (finite(b.player_slot) || 0); });
  var radiant = players.filter(function (player) { return playerIsRadiant(player) === true; });
  var dire = players.filter(function (player) { return playerIsRadiant(player) === false; });
  var completeTeams = radiant.length === 5 && dire.length === 5;
  var baseDataComplete = players.every(function (player) {
    return player && finite(player.hero_id) != null && finite(player.hero_id) > 0
      && finite(player.kills) != null
      && finite(player.deaths) != null
      && finite(player.assists) != null;
  });
  var ids = (selectedIds || []).map(String);
  var byId = {};
  players.forEach(function (player) { var id = localPlayerId(player); if (id) byId[id] = player; });
  var missing = ids.filter(function (id) { return !byId[id]; });
  var sides = ids.filter(function (id) { return !!byId[id]; }).map(function (id) { return playerIsRadiant(byId[id]); }).filter(function (value, index, values) { return values.indexOf(value) === index; });
  var state = !ids.length ? "not_provided" : (missing.length ? "members_missing" : (sides.length > 1 ? "not_same_team" : "same_team"));
  var selectedSide = sides.length === 1 ? sides[0] : null;
  function scoreTeam(team, isRadiant) {
    var totalKills = team.reduce(function (sum, player) { return sum + (finite(player.kills) || 0); }, 0);
    var totalAssists = team.reduce(function (sum, player) { return sum + (finite(player.assists) || 0); }, 0);
    var totalDeaths = team.reduce(function (sum, player) { return sum + (finite(player.deaths) || 0); }, 0);
    var totalDamage = team.reduce(function (sum, player) { return sum + (finite(player.hero_damage) || 0); }, 0);
    var totalTower = team.reduce(function (sum, player) { return sum + (finite(player.tower_damage) || 0); }, 0);
    var totalNet = team.reduce(function (sum, player) { return sum + (finite(player.net_worth) || 0); }, 0);
    var rows = team.map(function (player) {
      var role = localRole(team, player);
      var kills = finite(player.kills);
      var deaths = finite(player.deaths);
      var assists = finite(player.assists);
      var participation = kills == null || assists == null || !totalKills ? null : localRatio(kills + assists, totalKills);
      var assistShare = localRatio(assists, totalAssists);
      var damageShare = localRatio(finite(player.hero_damage), totalDamage);
      var towerShare = localRatio(finite(player.tower_damage), totalTower);
      var resourceShare = localRatio(finite(player.net_worth), totalNet);
      var deathShare = localRatio(deaths, totalDeaths);
      var utility = localRatio((finite(player.hero_healing) || 0) + (finite(player.stuns) || 0) + (finite(player.obs_placed) || 0) + (finite(player.sentry_placed) || 0), team.reduce(function (sum, item) {
        return sum + (finite(item.hero_healing) || 0) + (finite(item.stuns) || 0) + (finite(item.obs_placed) || 0) + (finite(item.sentry_placed) || 0);
      }, 0));
      var contributionParts = role.kind === "support"
        ? [participation, assistShare, utility, damageShare]
        : [participation, damageShare, towerShare, resourceShare];
      var pressureParts = [deathShare == null ? null : clamp((deathShare - 0.2) / 0.22, 0, 1), participation == null ? null : clamp((0.5 - participation) / 0.5, 0, 1), resourceShare == null || damageShare == null ? null : clamp((resourceShare - damageShare + 0.02) / 0.18, 0, 1)];
      var contributionUsable = contributionParts.filter(function (value) { return value != null; });
      var pressureUsable = pressureParts.filter(function (value) { return value != null; });
      var contribution = contributionUsable.length >= 3 ? contributionUsable.reduce(function (sum, value) { return sum + clamp(value / 0.2, 0, 1); }, 0) / contributionUsable.length : null;
      var pressure = pressureUsable.length >= 2 ? pressureUsable.reduce(function (sum, value) { return sum + value; }, 0) / pressureUsable.length : null;
      return {
        accountId: localPlayerId(player),
        name: localName(player, data),
        heroName: (data.heroes && data.heroes[String(player.hero_id)] && data.heroes[String(player.hero_id)].name) || "英雄 #" + String(player.hero_id || "?"),
        role: role.text,
        roleBasis: "按净资产/正补/GPM 排序，仅作评分权重",
        kda: kills == null || deaths == null || assists == null ? "数据缺失" : kills + "/" + deaths + "/" + assists,
        gpmText: player.gold_per_min == null ? "—" : String(player.gold_per_min),
        xpmText: player.xp_per_min == null ? "—" : String(player.xp_per_min),
        netWorthText: player.net_worth == null ? "—" : String(player.net_worth),
        damageText: player.hero_damage == null ? "—" : String(player.hero_damage),
        towerText: player.tower_damage == null ? "—" : String(player.tower_damage),
        healingText: player.hero_healing == null ? "—" : String(player.hero_healing),
        stunsText: player.stuns == null ? "—" : String(player.stuns),
        wardsText: String((finite(player.obs_placed) || 0) + (finite(player.sentry_placed) || 0)),
        participationText: participation == null ? "—" : Math.round(participation * 100) + "%",
        resourceShareText: resourceShare == null ? "—" : Math.round(resourceShare * 100) + "%",
        damageShareText: damageShare == null ? "—" : Math.round(damageShare * 100) + "%",
        towerShareText: towerShare == null ? "—" : Math.round(towerShare * 100) + "%",
        contributionScore: contribution == null ? null : Math.round(contribution * 100),
        pressureScore: pressure == null ? null : Math.round(pressure * 100),
        contributionBasis: participation != null ? ["参战 " + Math.round(participation * 100) + "%"] : [],
        pressureBasis: deathShare != null ? ["死亡占比 " + Math.round(deathShare * 100) + "%"] : [],
        highlights: [],
        pressureNotes: [],
        gaps: [],
        signalCount: contributionUsable.length,
        contributionValid: contribution != null,
        pressureValid: pressure != null,
        known: ids.indexOf(localPlayerId(player)) >= 0,
        isRadiant: isRadiant,
        resultText: detail.radiant_win === isRadiant ? "胜" : "负",
        pressureShare: null
      };
    });
    var pressureRows = rows.filter(function (row) { return row.pressureScore != null; });
    var pressureTotal = pressureRows.reduce(function (sum, row) { return sum + Math.max(1, row.pressureScore); }, 0);
    rows.forEach(function (row) { row.pressureShare = row.pressureScore == null ? null : Math.max(1, row.pressureScore) / pressureTotal; });
    return rows;
  }
  var radiantRows = completeTeams ? scoreTeam(radiant, true) : [];
  var direRows = completeTeams ? scoreTeam(dire, false) : [];
  function teamObject(team, rows, isRadiant) {
    return {
      side: isRadiant ? "radiant" : "dire",
      sideText: isRadiant ? "天辉" : "夜魇",
      resultText: detail.radiant_win === isRadiant ? "胜" : "负",
      winner: detail.radiant_win === isRadiant,
      players: rows
    };
  }
  var selectedRows = selectedSide === true ? radiantRows.filter(function (row) { return ids.indexOf(row.accountId) >= 0; }) : (selectedSide === false ? direRows.filter(function (row) { return ids.indexOf(row.accountId) >= 0; }) : []);
  var selectedSignalsComplete = !ids.length || (selectedRows.length === ids.length && selectedRows.every(function (row) {
    return row.signalCount >= 3;
  }));
  var qualityGaps = [];
  if (!completeTeams) qualityGaps.push("样例不是完整 5v5");
  if (!baseDataComplete) qualityGaps.push("缺少基础英雄或 K/D/A 字段");
  if (state === "members_missing") qualityGaps.push("当前成员缺失");
  if (state === "not_same_team") qualityGaps.push("当前成员不在同一阵营");
  return {
    analysisVersion: ANALYSIS_VERSION,
    local: true,
    matchId: String(detail.match_id == null ? "" : detail.match_id),
    startTime: finite(detail.start_time) || 0,
    dateText: formatDate(detail.start_time, true),
    durationText: (Math.floor((finite(detail.duration) || 0) / 60)) + "m " + pad(Math.floor((finite(detail.duration) || 0) % 60)) + "s",
    radiantWin: detail.radiant_win,
    winnerText: detail.radiant_win ? "天辉" : "夜魇",
    scoreText: String(detail.radiant_score == null ? "?" : detail.radiant_score) + " : " + String(detail.dire_score == null ? "?" : detail.dire_score),
    gameModeText: detail.game_mode == null ? "模式未提供" : "模式 " + detail.game_mode,
    lobbyText: detail.lobby_type == null ? "房间类型未提供" : "房间 " + detail.lobby_type,
    parsed: !!(detail.od_data && detail.od_data.has_parsed),
    teams: [teamObject(radiant, radiantRows, true), teamObject(dire, direRows, false)],
    selected: {
      state: state,
      sameTeam: state === "same_team",
      sideText: selectedSide == null ? "" : (selectedSide ? "天辉" : "夜魇"),
      selectedIds: ids,
      presentIds: ids.filter(function (id) { return !!byId[id]; }),
      missingIds: missing,
      text: !ids.length ? "没选队友，这里先看两边所有人。" : (missing.length ? "这场没找齐你选的队友，先不算进榜单。" : (sides.length > 1 ? "这把你们在对面，不算一起赢输。" : "这把都在一队，算进这几场。"))
    },
    eligible: completeTeams && baseDataComplete && selectedSignalsComplete && (!ids.length || state === "same_team"),
    outcome: selectedSide == null ? "unknown" : (detail.radiant_win === selectedSide ? "win" : "loss"),
    selectedScoreSummary: selectedRows.map(function (row) { return row; }),
    quality: {
      status: completeTeams && baseDataComplete && selectedSignalsComplete && (!ids.length || state === "same_team") ? "complete" : "incomplete",
      text: completeTeams && baseDataComplete && selectedSignalsComplete && (!ids.length || state === "same_team") ? "这是演示对局，双方数据齐全。" : "样例详情不完整，不能进入榜单。",
      players: players.length,
      completeTeams: completeTeams,
      gaps: qualityGaps
    }
  };
}

function decorateReview(review, data, selectedIds) {
  if (!review) return null;
  var ids = (selectedIds || []).map(String);
  var result = Object.assign({}, review);
  result.quality = Object.assign({}, review.quality || {}, {
    gapsText: ((review.quality && review.quality.gaps) || []).join("；")
  });
  result.teams = (review.teams || []).map(function (team) {
    return Object.assign({}, team, {
      players: (team.players || []).map(function (row, index) {
        var item = Object.assign({}, row);
        item.accountId = String(item.accountId || "");
        if (ids.indexOf(item.accountId) >= 0) {
          item.name = playerName(data, item.accountId);
          item.known = true;
        }
        item.initial = item.name ? item.name.slice(0, 1) : "?";
        item.rowKey = item.rowKey || (result.matchId + "-" + (team.side || "team") + "-" + (item.accountId || "anonymous") + "-" + index);
        item.contributionText = item.contributionText || (item.contributionScore == null ? "数据不够，先不打分" : item.contributionScore + " / 100");
        item.pressureText = item.pressureText || (item.pressureScore == null ? "数据不够，先不打分" : item.pressureScore + " / 100");
        item.contributionBasisText = (item.contributionBasis || item.highlights || []).join("；");
        item.pressureBasisText = (item.pressureBasis || item.pressureNotes || []).join("；");
        item.gapsText = (item.gaps || []).join("；");
        return item;
      })
    });
  });
  result.selectedScoreSummary = (review.selectedScoreSummary || []).map(function (row) {
    var item = Object.assign({}, row);
    item.accountId = String(item.accountId || "");
    if (ids.indexOf(item.accountId) >= 0) item.name = playerName(data, item.accountId);
    return item;
  });
  return result;
}

function localReviewsForWindow(data, selectedIds, records) {
  return records.map(function (record) {
    var detail = detailFor(data, record.match_id);
    return detail ? buildLocalReview(detail, selectedIds, data) : null;
  }).filter(Boolean);
}

export default {
  WINDOW_OPTIONS: WINDOW_OPTIONS,
  BATCH_SIZE: BATCH_SIZE,
  ANALYSIS_VERSION: ANALYSIS_VERSION,
  normalizeMatchId: normalizeMatchId,
  selectWindowRecords: selectWindowRecords,
  buildWindow: buildWindow,
  buildBoard: buildBoard,
  detailFor: detailFor,
  buildLocalReview: buildLocalReview,
  localReviewsForWindow: localReviewsForWindow,
  decorateReview: decorateReview,
  formatDate: formatDate
};
