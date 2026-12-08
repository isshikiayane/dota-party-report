// Generated from wechat-miniprogram/cloudfunctions/dotaReport/match-analysis.js; edit the original source.
"use strict";

// Keep the scoring contract explicit. This is an explainable product heuristic,
// not an official Valve/OpenDota rating and not a causal estimate of win impact.
var ANALYSIS_VERSION = "party-power-v1";
var MIN_SIGNALS = 3;
var ROLE_LABELS = ["核心1", "核心2", "功能核", "辅助4", "辅助5"];

function finite(value) {
  var number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function numberValue(value, fallback) {
  var number = finite(value);
  return number == null ? fallback : number;
}

function integerValue(value) {
  var number = finite(value);
  return number == null ? null : Math.round(number);
}

function clamp(value, lower, upper) {
  var number = finite(value);
  if (number == null) return lower;
  return Math.max(lower, Math.min(upper, number));
}

function safeRatio(value, total) {
  if (value == null || total == null || total <= 0) return null;
  return clamp(value / total, 0, 1);
}

function average(values) {
  var usable = values.filter(function (value) { return value != null; });
  if (!usable.length) return null;
  return usable.reduce(function (sum, value) { return sum + value; }, 0) / usable.length;
}

function weightedAverage(items) {
  var numerator = 0;
  var denominator = 0;
  items.forEach(function (item) {
    if (!item || item.value == null || !item.weight) return;
    numerator += item.value * item.weight;
    denominator += item.weight;
  });
  return denominator ? numerator / denominator : null;
}

function playerIsRadiant(player) {
  if (player && typeof player.isRadiant === "boolean") return player.isRadiant;
  if (player && typeof player.is_radiant === "boolean") return player.is_radiant;
  var slot = finite(player && player.player_slot);
  return slot == null ? null : slot < 128;
}

function accountIdOf(player) {
  if (!player || player.account_id == null) return "";
  var value = String(player.account_id).trim();
  return value && value !== "0" ? value : "";
}

function playerName(player) {
  if (!player) return "匿名玩家";
  return String(player.personaname || player.name || accountIdOf(player) || "匿名玩家");
}

function heroFor(heroes, heroId) {
  var key = String(heroId == null ? "" : heroId);
  return (heroes && heroes[key]) || {
    id: heroId,
    name: heroId == null ? "未知英雄" : "英雄 #" + key,
    slug: ""
  };
}

function metric(player, key) {
  return finite(player && player[key]);
}

function benchmarkPct(player, key) {
  var entry = player && player.benchmarks && player.benchmarks[key];
  if (!entry) return null;
  // `pct` is the conservative, documented-looking field available on the
  // player benchmark object. Do not label the less certain pct_bracket fallback
  // as a verified same-bracket comparison.
  var value = finite(entry.pct);
  return value == null ? null : clamp(value, 0, 1);
}

function benchmarkGood(player, roleKind) {
  var keys = roleKind === "support"
    ? ["assists_per_min", "hero_healing_per_min", "stuns_per_min", "hero_damage_per_min"]
    : ["gold_per_min", "xp_per_min", "kills_per_min", "hero_damage_per_min", "tower_damage"];
  var values = keys.map(function (key) { return benchmarkPct(player, key); });
  return average(values);
}

function benchmarkBad(player, roleKind) {
  var positiveKeys = roleKind === "support"
    ? ["assists_per_min", "hero_healing_per_min", "stuns_per_min", "hero_damage_per_min"]
    : ["gold_per_min", "xp_per_min", "kills_per_min", "hero_damage_per_min", "tower_damage"];
  var values = positiveKeys.map(function (key) {
    var value = benchmarkPct(player, key);
    return value == null ? null : 1 - value;
  });
  var deathPct = benchmarkPct(player, "deaths_per_min");
  if (deathPct != null) values.push(deathPct);
  return average(values);
}

function sumTeam(team, key) {
  var values = team.map(function (player) { return metric(player, key); });
  if (!values.some(function (value) { return value != null; })) return null;
  return values.reduce(function (sum, value) { return sum + (value == null ? 0 : value); }, 0);
}

function inferRoles(team) {
  var scored = team.map(function (player, index) {
    var values = [metric(player, "net_worth"), metric(player, "last_hits"), metric(player, "gold_per_min")];
    var score = values[0] == null ? 0 : values[0];
    score += (values[1] == null ? 0 : values[1] * 22);
    score += (values[2] == null ? 0 : values[2] * 18);
    var available = values.filter(function (value) { return value != null; }).length;
    return { index: index, score: available ? score : null, available: available };
  });
  scored.sort(function (a, b) {
    if (a.score == null && b.score == null) return a.index - b.index;
    if (a.score == null) return 1;
    if (b.score == null) return -1;
    return b.score - a.score;
  });
  var roles = {};
  scored.forEach(function (item, index) {
    var kind = index < 2 ? "core" : (index === 2 ? "flex" : "support");
    roles[item.index] = {
      label: ROLE_LABELS[index] || "辅助5",
      kind: kind,
      text: (ROLE_LABELS[index] || "辅助5") + "（按经济估计）",
      basis: "按经济和补刀估计位置，只用来调整评分，不代表实际分路"
    };
  });
  return roles;
}

function utilityShare(player, totals) {
  var values = [];
  var teamfight = metric(player, "teamfight_participation");
  if (teamfight != null) values.push(clamp(teamfight, 0, 1));
  ["hero_healing", "stuns", "obs_placed", "sentry_placed", "purchase_ward_observer", "purchase_ward_sentry"].forEach(function (key) {
    var value = metric(player, key);
    var total = totals[key];
    var ratio = safeRatio(value, total);
    if (ratio != null) values.push(ratio);
  });
  return average(values);
}

function featureSet(player, team, role) {
  var totals = {
    kills: sumTeam(team, "kills"),
    assists: sumTeam(team, "assists"),
    deaths: sumTeam(team, "deaths"),
    net_worth: sumTeam(team, "net_worth"),
    hero_damage: sumTeam(team, "hero_damage"),
    tower_damage: sumTeam(team, "tower_damage"),
    hero_healing: sumTeam(team, "hero_healing"),
    stuns: sumTeam(team, "stuns"),
    obs_placed: sumTeam(team, "obs_placed"),
    sentry_placed: sumTeam(team, "sentry_placed"),
    purchase_ward_observer: sumTeam(team, "purchase_ward_observer"),
    purchase_ward_sentry: sumTeam(team, "purchase_ward_sentry")
  };
  var kills = metric(player, "kills");
  var assists = metric(player, "assists");
  var deaths = metric(player, "deaths");
  var netWorth = metric(player, "net_worth");
  var damage = metric(player, "hero_damage");
  var tower = metric(player, "tower_damage");
  var participation = kills == null || assists == null || totals.kills == null
    ? null
    : safeRatio(kills + assists, totals.kills);
  var assistShare = safeRatio(assists, totals.assists);
  var damageShare = safeRatio(damage, totals.hero_damage);
  var towerShare = safeRatio(tower, totals.tower_damage);
  var resourceShare = safeRatio(netWorth, totals.net_worth);
  var deathShare = safeRatio(deaths, totals.deaths);
  var utility = utilityShare(player, totals);
  var impactShare = damageShare == null && towerShare == null
    ? null
    : (0.70 * (damageShare == null ? 0 : damageShare) + 0.30 * (towerShare == null ? 0 : towerShare));
  var conversionGap = resourceShare == null || impactShare == null ? null : resourceShare - impactShare;
  var kda = kills == null || assists == null || deaths == null ? null : (kills + assists) / Math.max(1, deaths);
  var deathPct = benchmarkPct(player, "deaths_per_min");
  var goodBenchmark = benchmarkGood(player, role.kind);
  var badBenchmarkValue = benchmarkBad(player, role.kind);
  var componentCount = [participation, assistShare, damageShare, towerShare, resourceShare, utility, goodBenchmark]
    .filter(function (value) { return value != null; }).length;
  return {
    kills: kills,
    deaths: deaths,
    assists: assists,
    netWorth: netWorth,
    damage: damage,
    tower: tower,
    gpm: metric(player, "gold_per_min"),
    xpm: metric(player, "xp_per_min"),
    healing: metric(player, "hero_healing"),
    stuns: metric(player, "stuns"),
    wards: (metric(player, "obs_placed") || 0) + (metric(player, "sentry_placed") || 0),
    participation: participation,
    assistShare: assistShare,
    damageShare: damageShare,
    towerShare: towerShare,
    resourceShare: resourceShare,
    deathShare: deathShare,
    utilityShare: utility,
    impactShare: impactShare,
    conversionGap: conversionGap,
    kda: kda,
    deathBenchmark: deathPct,
    goodBenchmark: goodBenchmark,
    badBenchmark: badBenchmarkValue,
    componentCount: componentCount
  };
}

function shareScore(value) {
  return value == null ? null : clamp(value / 0.20, 0, 1);
}

function lowParticipation(value, roleKind) {
  if (value == null) return null;
  var floor = roleKind === "support" ? 0.58 : (roleKind === "flex" ? 0.54 : 0.50);
  return clamp((floor - value) / 0.25, 0, 1);
}

function conversionPressure(value, roleKind) {
  if (value == null) return null;
  var result = clamp((value + 0.02) / 0.18, 0, 1);
  if (roleKind === "support") return result * 0.20;
  if (roleKind === "flex") return result * 0.75;
  return result;
}

function deathPressure(value) {
  return value == null ? null : clamp((value - 0.20) / 0.22, 0, 1);
}

function kdaPressure(value) {
  return value == null ? null : clamp((2.0 - value) / 1.5, 0, 1);
}

function componentText(key, value) {
  if (value == null) return "";
  var labels = {
    participation: "参与本队 {value}% 的击杀",
    assistShare: "助攻次数占本队总助攻的 {value}%",
    damageShare: "造成本队 {value}% 的英雄伤害",
    towerShare: "造成本队 {value}% 的建筑伤害"
  };
  return labels[key].replace("{value}", Math.round(value * 100));
}

function scoreRow(player, team, role) {
  var feature = featureSet(player, team, role);
  var contributionItems = [
    { key: "participation", value: shareScore(feature.participation), weight: role.kind === "support" ? 0.27 : (role.kind === "flex" ? 0.24 : 0.20) },
    { key: "assistShare", value: shareScore(feature.assistShare), weight: role.kind === "support" ? 0.20 : (role.kind === "flex" ? 0.14 : 0.05) },
    { key: "damageShare", value: shareScore(feature.damageShare), weight: role.kind === "support" ? 0.15 : (role.kind === "flex" ? 0.18 : 0.27) },
    { key: "towerShare", value: shareScore(feature.towerShare), weight: role.kind === "support" ? 0.05 : (role.kind === "flex" ? 0.12 : 0.20) },
    { key: "utilityShare", value: shareScore(feature.utilityShare), weight: role.kind === "support" ? 0.20 : (role.kind === "flex" ? 0.18 : 0.05) },
    { key: "resourceShare", value: shareScore(feature.resourceShare), weight: role.kind === "support" ? 0 : (role.kind === "flex" ? 0.04 : 0.10) },
    { key: "benchmark", value: feature.goodBenchmark, weight: role.kind === "support" ? 0.13 : (role.kind === "flex" ? 0.10 : 0.13) }
  ];
  var contribution = weightedAverage(contributionItems);
  var pressureItems = [
    { key: "death", value: deathPressure(feature.deathShare), weight: role.kind === "support" ? 0.26 : (role.kind === "flex" ? 0.22 : 0.28) },
    { key: "participation", value: lowParticipation(feature.participation, role.kind), weight: role.kind === "support" ? 0.20 : (role.kind === "flex" ? 0.15 : 0.15) },
    { key: "conversion", value: conversionPressure(feature.conversionGap, role.kind), weight: role.kind === "support" ? 0.02 : (role.kind === "flex" ? 0.18 : 0.22) },
    { key: "benchmark", value: feature.badBenchmark, weight: role.kind === "support" ? 0.30 : (role.kind === "flex" ? 0.25 : 0.25) },
    { key: "kda", value: kdaPressure(feature.kda), weight: role.kind === "support" ? 0.07 : 0.10 }
  ];
  var pressure = weightedAverage(pressureItems);
  var contributions = contributionItems.filter(function (item) { return item.value != null; }).sort(function (a, b) { return b.value - a.value; });
  var highlights = contributions.filter(function (item) {
    return ["participation", "assistShare", "damageShare", "towerShare"].indexOf(item.key) >= 0 && item.value >= 0.55;
  }).slice(0, 2).map(function (item) {
    return componentText(item.key, feature[item.key]);
  });
  var pressureNotes = [];
  if (feature.deaths != null && feature.deathShare != null && feature.deathShare >= 0.28) {
    pressureNotes.push("死亡 " + Math.round(feature.deaths) + " 次，占本队 " + Math.round(feature.deathShare * 100) + "%");
  }
  if (feature.participation != null && lowParticipation(feature.participation, role.kind) >= 0.35) {
    pressureNotes.push("参战率 " + Math.round(feature.participation * 100) + "%，按这个位置看，参战偏少");
  }
  if (role.kind !== "support" && feature.conversionGap != null && feature.conversionGap > 0.06) {
    pressureNotes.push("钱吃得多，输出和推塔没跟上");
  }
  if (feature.deathBenchmark != null && feature.deathBenchmark >= 0.80) {
    pressureNotes.push("比多数玩这个英雄的人死得更频繁");
  }
  if (feature.badBenchmark != null && feature.badBenchmark >= 0.65) {
    pressureNotes.push("有几项数据低于这个英雄的常见水平");
  }
  var gaps = [];
  if (feature.damage == null) gaps.push("缺少英雄伤害");
  if (feature.tower == null) gaps.push("缺少推塔伤害");
  if (feature.netWorth == null) gaps.push("缺少净资产");
  if (feature.utilityShare == null) gaps.push("缺少治疗/控制/视野等治疗、控制和视野字段");
  if (feature.goodBenchmark == null) gaps.push("缺少 OpenDota 同英雄基准");
  return {
    accountId: accountIdOf(player),
    name: playerName(player),
    heroId: integerValue(player && player.hero_id),
    hero: null,
    role: role.text,
    roleKind: role.kind,
    roleBasis: role.basis,
    kills: feature.kills,
    deaths: feature.deaths,
    assists: feature.assists,
    gpm: feature.gpm,
    xpm: feature.xpm,
    netWorth: feature.netWorth,
    heroDamage: feature.damage,
    towerDamage: feature.tower,
    healing: feature.healing,
    stuns: feature.stuns,
    wards: feature.wards,
    participation: feature.participation,
    resourceShare: feature.resourceShare,
    damageShare: feature.damageShare,
    towerShare: feature.towerShare,
    deathShare: feature.deathShare,
    contributionRaw: contribution,
    pressureRaw: pressure,
    signalCount: feature.componentCount,
    contributionValid: contribution != null && feature.componentCount >= MIN_SIGNALS,
    pressureValid: pressure != null && feature.componentCount >= MIN_SIGNALS,
    highlights: highlights,
    pressureNotes: pressureNotes.length ? pressureNotes : [pressure != null && feature.componentCount >= MIN_SIGNALS ? "按本次可用数据，未发现明显短板。" : "数据不足，暂不判断短板。"],
    gaps: gaps,
    benchmarkScope: feature.goodBenchmark == null && feature.badBenchmark == null ? "" : "同英雄基准",
    benchmarkNote: "仅使用 OpenDota 返回的 pct；缺失不按 0 分处理"
  };
}

function scoreTeam(team, heroes) {
  var roles = inferRoles(team);
  var rows = team.map(function (player, index) {
    var row = scoreRow(player, team, roles[index]);
    row.hero = heroFor(heroes, player && player.hero_id);
    return row;
  });
  var pressureRows = rows.filter(function (row) { return row.pressureValid; });
  var pressureTotal = pressureRows.reduce(function (sum, row) { return sum + Math.max(0.001, row.pressureRaw); }, 0);
  rows.forEach(function (row) {
    row.pressureShare = row.pressureValid ? Math.max(0.001, row.pressureRaw) / pressureTotal : null;
  });
  return rows;
}

function sideText(isRadiant) {
  return isRadiant ? "天辉" : "夜魇";
}

function resultForSide(radiantWin, isRadiant) {
  if (typeof radiantWin !== "boolean" || isRadiant == null) return "未知结果";
  return (radiantWin === isRadiant) ? "胜" : "负";
}

function formatDate(timestamp) {
  if (timestamp == null) return "未查到";
  var date = new Date(Number(timestamp) * 1000);
  if (isNaN(date.getTime())) return "未查到";
  function pad(value) { return value < 10 ? "0" + value : String(value); }
  return date.getFullYear() + "/" + pad(date.getMonth() + 1) + "/" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
}

function formatDuration(seconds) {
  var value = Math.max(0, numberValue(seconds, 0));
  return Math.floor(value / 60) + "m " + String(Math.floor(value % 60)).padStart(2, "0") + "s";
}

function serializeRow(row, player, isRadiant, radiantWin, selectedIds) {
  var accountId = row.accountId;
  var selected = selectedIds.indexOf(accountId) >= 0;
  var contributionScore = row.contributionValid ? Math.round(clamp(row.contributionRaw, 0, 1) * 100) : null;
  var pressureScore = row.pressureValid ? Math.round(clamp(row.pressureRaw, 0, 1) * 100) : null;
  return {
    rowKey: (accountId || "anonymous") + "-" + String(player && player.player_slot == null ? "slot" : player.player_slot) + "-" + (row.heroId || "hero") + "-" + (isRadiant ? "r" : "d"),
    accountId: accountId,
    name: row.name,
    initial: row.name ? row.name.slice(0, 1) : "?",
    known: selected,
    isRadiant: isRadiant,
    resultText: resultForSide(radiantWin, isRadiant),
    heroId: row.heroId,
    heroName: row.hero && row.hero.name ? row.hero.name : "未知英雄",
    role: row.role,
    roleBasis: row.roleBasis,
    kda: row.kills == null || row.deaths == null || row.assists == null ? "数据缺失" : row.kills + "/" + row.deaths + "/" + row.assists,
    kills: row.kills,
    deaths: row.deaths,
    assists: row.assists,
    gpmText: row.gpm == null ? "—" : String(Math.round(row.gpm)),
    xpmText: row.xpm == null ? "—" : String(Math.round(row.xpm)),
    netWorthText: row.netWorth == null ? "—" : String(Math.round(row.netWorth)),
    damageText: row.heroDamage == null ? "—" : String(Math.round(row.heroDamage)),
    towerText: row.towerDamage == null ? "—" : String(Math.round(row.towerDamage)),
    healingText: row.healing == null ? "—" : String(Math.round(row.healing)),
    stunsText: row.stuns == null ? "—" : String(Math.round(row.stuns)),
    wardsText: row.wards == null ? "—" : String(Math.round(row.wards)),
    participationText: row.participation == null ? "—" : Math.round(row.participation * 100) + "%",
    resourceShareText: row.resourceShare == null ? "—" : Math.round(row.resourceShare * 100) + "%",
    damageShareText: row.damageShare == null ? "—" : Math.round(row.damageShare * 100) + "%",
    towerShareText: row.towerShare == null ? "—" : Math.round(row.towerShare * 100) + "%",
    contributionScore: contributionScore,
    contributionText: contributionScore == null ? "数据不够，先不打分" : contributionScore + " / 100",
    pressureScore: pressureScore,
    pressureText: pressureScore == null ? "数据不够，先不打分" : pressureScore + " / 100",
    pressureShare: row.pressureShare,
    pressureShareText: row.pressureShare == null ? "—" : Math.round(row.pressureShare * 100) + "%",
    signalCount: row.signalCount,
    contributionValid: row.contributionValid,
    pressureValid: row.pressureValid,
    highlights: row.highlights,
    highlightsText: row.highlights.join("；"),
    pressureNotes: row.pressureNotes,
    pressureNotesText: row.pressureNotes.join("；"),
    gaps: row.gaps,
    gapsText: row.gaps.join("；"),
    benchmarkScope: row.benchmarkScope,
    benchmarkNote: row.benchmarkNote
  };
}

function emptyReview(matchId, message) {
  return {
    analysisVersion: ANALYSIS_VERSION,
    matchId: String(matchId == null ? "" : matchId),
    startTime: 0,
    dateText: "未查到",
    durationText: "未查到",
    radiantWin: null,
    winnerText: "未知",
    scoreText: "? : ?",
    gameModeText: "模式未提供",
    lobbyText: "房间类型未提供",
    parsed: false,
    teams: [],
    selected: {
      state: "unknown",
      sameTeam: false,
      selectedIds: [],
      presentIds: [],
      missingIds: [],
      text: message || "比赛详情缺少可分析数据"
    },
    eligible: false,
    outcome: "unknown",
    quality: {
      status: "incomplete",
      text: message || "比赛详情缺少可分析数据，不能进入榜单。",
      players: 0,
      completeTeams: false,
      gaps: [message || "缺少比赛详情"]
    },
    selectedRows: [],
    selectedScoreSummary: []
  };
}

function buildMatchReview(detail, selectedIds, heroes) {
  detail = detail || {};
  selectedIds = (selectedIds || []).map(String);
  var matchId = String(detail.match_id == null ? "" : detail.match_id);
  if (typeof detail.radiant_win !== "boolean" || !Array.isArray(detail.players)) {
    return emptyReview(matchId, "缺少比赛胜负或玩家列表");
  }
  var players = detail.players.filter(function (player) { return player && playerIsRadiant(player) != null; }).sort(function (a, b) {
    return numberValue(a.player_slot, 0) - numberValue(b.player_slot, 0);
  });
  var radiant = players.filter(function (player) { return playerIsRadiant(player) === true; });
  var dire = players.filter(function (player) { return playerIsRadiant(player) === false; });
  var completeTeams = radiant.length === 5 && dire.length === 5;
  var allPlayers = radiant.concat(dire);
  var found = {};
  allPlayers.forEach(function (player) {
    var id = accountIdOf(player);
    if (id) found[id] = player;
  });
  var missingIds = selectedIds.filter(function (id) { return !found[id]; });
  var presentIds = selectedIds.filter(function (id) { return !!found[id]; });
  var sides = presentIds.map(function (id) { return playerIsRadiant(found[id]); }).filter(function (value, index, values) {
    return values.indexOf(value) === index;
  });
  var state = selectedIds.length === 0 ? "not_provided" : (missingIds.length ? "members_missing" : (sides.length > 1 ? "not_same_team" : "same_team"));
  var selectedSide = sides.length === 1 ? sides[0] : null;
  var selectedText = state === "not_provided"
    ? "没选队友，这里先看两边所有人。"
    : (state === "members_missing" ? "这场没找齐你选的队友，先不算进榜单。"
      : (state === "not_same_team" ? "这把你们在对面，不算一起赢输。" : "这把都在一队，可以一起比较。"));
  var scoredRadiant = completeTeams ? scoreTeam(radiant, heroes || {}) : [];
  var scoredDire = completeTeams ? scoreTeam(dire, heroes || {}) : [];
  var radiantMap = {};
  var direMap = {};
  scoredRadiant.forEach(function (row) { radiantMap[row.accountId] = row; });
  scoredDire.forEach(function (row) { direMap[row.accountId] = row; });
  function serializeTeam(team, rows, isRadiant) {
    return {
      side: isRadiant ? "radiant" : "dire",
      sideText: sideText(isRadiant),
      resultText: resultForSide(detail.radiant_win, isRadiant),
      winner: detail.radiant_win === isRadiant,
      players: team.map(function (player) {
        var id = accountIdOf(player);
        var row = rows.filter(function (candidate) { return candidate.accountId === id; })[0];
        if (!row) {
          row = scoreRow(player, team, { kind: "support", text: "职责推断·未定", basis: "数据不足，未完成职责推断" });
          row.hero = heroFor(heroes || {}, player.hero_id);
        }
        return serializeRow(row, player, isRadiant, detail.radiant_win, selectedIds);
      })
    };
  }
  var teams = [];
  if (radiant.length) teams.push(serializeTeam(radiant, scoredRadiant, true));
  if (dire.length) teams.push(serializeTeam(dire, scoredDire, false));
  var selectedRows = selectedSide === true ? scoredRadiant.filter(function (row) { return selectedIds.indexOf(row.accountId) >= 0; })
    : (selectedSide === false ? scoredDire.filter(function (row) { return selectedIds.indexOf(row.accountId) >= 0; }) : []);
  var baseDataComplete = allPlayers.every(function (player) {
    return player && metric(player, "hero_id") != null && metric(player, "hero_id") > 0
      && metric(player, "kills") != null
      && metric(player, "deaths") != null
      && metric(player, "assists") != null;
  });
  var selectedSignalsComplete = !selectedIds.length || (selectedRows.length === selectedIds.length && selectedRows.every(function (row) {
    return row.signalCount >= MIN_SIGNALS;
  }));
  var selectedSignalGaps = selectedRows.filter(function (row) { return row.signalCount < MIN_SIGNALS; }).map(function (row) {
    return row.name + " 可用信号不足 " + MIN_SIGNALS + " 项";
  });
  var baseGaps = [];
  if (!matchId) baseGaps.push("缺少比赛 ID");
  if (players.length !== 10) baseGaps.push("玩家列表只有 " + players.length + " 人，不是完整 5v5");
  if (!baseDataComplete) baseGaps.push("缺少基础英雄或 K/D/A 字段");
  if (detail.start_time == null) baseGaps.push("缺少开始时间");
  if (detail.duration == null) baseGaps.push("缺少比赛时长");
  if (state === "members_missing") baseGaps.push("当前成员缺失");
  if (state === "not_same_team") baseGaps.push("当前成员不在同一阵营");
  baseGaps = baseGaps.concat(selectedSignalGaps);
  var status = !completeTeams || !baseDataComplete || (selectedIds.length && state !== "same_team") ? "incomplete" : (baseGaps.length ? "partial" : "complete");
  var outcome = selectedSide == null ? "unknown" : (detail.radiant_win === selectedSide ? "win" : "loss");
  var review = {
    analysisVersion: ANALYSIS_VERSION,
    matchId: matchId,
    startTime: numberValue(detail.start_time, 0),
    dateText: formatDate(detail.start_time),
    durationText: formatDuration(detail.duration),
    radiantWin: detail.radiant_win,
    winnerText: sideText(detail.radiant_win),
    scoreText: String(detail.radiant_score == null ? "?" : detail.radiant_score) + " : " + String(detail.dire_score == null ? "?" : detail.dire_score),
    gameModeText: detail.game_mode == null ? "模式未提供" : "模式 " + detail.game_mode,
    lobbyText: detail.lobby_type == null ? "房间类型未提供" : "房间 " + detail.lobby_type,
    parsed: !!(detail.od_data && detail.od_data.has_parsed) || detail.has_parsed === true,
    teams: teams,
    selected: {
      state: state,
      sameTeam: state === "same_team",
      side: selectedSide == null ? "" : (selectedSide ? "radiant" : "dire"),
      sideText: selectedSide == null ? "" : sideText(selectedSide),
      selectedIds: selectedIds,
      presentIds: presentIds,
      missingIds: missingIds,
      text: selectedText
    },
    eligible: completeTeams && baseDataComplete && selectedSignalsComplete && (selectedIds.length === 0 || state === "same_team"),
    outcome: outcome,
    quality: {
      status: status,
      text: status === "complete" ? "双方十个人的数据齐了，这把可以算分。"
        : (status === "partial" ? "这场能看，但有些数据缺了，缺的部分不打分。"
          : "比赛详情或当前成员关系不完整，不能进入榜单。"),
      players: players.length,
      completeTeams: completeTeams,
      gaps: baseGaps
    }
  };
  // Keep the two maps referenced so a future adapter can inspect selected rows
  // without recomputing the side. The UI receives all ten rows through teams.
  review.selectedRows = selectedRows.map(function (row) { return row.accountId; });
  review.selectedScoreSummary = selectedRows.map(function (row) {
    return {
      accountId: row.accountId,
      contributionScore: row.contributionValid ? Math.round(row.contributionRaw * 100) : null,
      pressureScore: row.pressureValid ? Math.round(row.pressureRaw * 100) : null,
      contributionBasis: row.highlights,
      pressureBasis: row.pressureNotes,
      gaps: row.gaps
    };
  });
  // These maps intentionally remain local to make it obvious that scores are
  // team-relative; no cross-team or cross-match absolute ranking is performed.
  void radiantMap;
  void direMap;
  return review;
}

function buildAnalysisReport(options) {
  options = options || {};
  var selectedIds = (options.selectedIds || []).map(String);
  var details = options.details || [];
  var failures = (options.failures || []).map(function (failure) {
    return {
      matchId: String(failure.matchId == null ? "" : failure.matchId),
      message: String(failure.message || "比赛详情读取失败")
    };
  });
  var matches = details.map(function (item) {
    var detail = item && item.detail ? item.detail : item;
    return buildMatchReview(detail, selectedIds, options.heroes || {});
  });
  var analyzed = selectedIds.length ? matches.filter(function (review) { return review.eligible; }).length : matches.length;
  var insufficient = matches.length - analyzed;
  return {
    analysisVersion: ANALYSIS_VERSION,
    requested: Number(options.requestedCount || details.length),
    analyzed: analyzed,
    insufficient: insufficient,
    failed: failures.length,
    matches: matches,
    failures: failures,
    note: "赢局和输局分开看，分数只比数据。输局的队内占比不是责任占比，具体得看录像。"
  };
}

export default {
  ANALYSIS_VERSION: ANALYSIS_VERSION,
  MIN_SIGNALS: MIN_SIGNALS,
  buildMatchReview: buildMatchReview,
  buildAnalysisReport: buildAnalysisReport,
  scoreTeam: scoreTeam,
  benchmarkPct: benchmarkPct,
  inferRoles: inferRoles
};
