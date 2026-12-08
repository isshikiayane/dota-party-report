// Generated from wechat-miniprogram/cloudfunctions/dotaReport/blame-analysis.js; edit the original source.
"use strict";

var DEFAULT_MATCH_COUNT = 5;
var ROLE_LABELS = ["核心1", "核心2", "功能核", "辅助4", "辅助5"];

function clamp(value, lower, upper) {
  var number = Number(value);
  if (!Number.isFinite(number)) return lower;
  return Math.max(lower, Math.min(upper, number));
}

function safeDiv(a, b, fallback) {
  return b ? a / b : fallback;
}

function numberValue(value, fallback) {
  var number = Number(value);
  return Number.isFinite(number) ? number : (fallback || 0);
}

function integerValue(value) {
  return Math.round(numberValue(value, 0));
}

function percentText(value) {
  return Math.round(clamp(value, 0, 1) * 100) + "%";
}

function benchmarkPct(player, metric) {
  try {
    var benchmarks = player && player.benchmarks && player.benchmarks[metric];
    if (!benchmarks) return null;
    var value = benchmarks.pct;
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  } catch (error) {
    return null;
  }
}

function buildHeroMap(heroesRaw, officialHeroNames) {
  var heroes = {};
  var raw = heroesRaw || {};
  var names = officialHeroNames || {};
  Object.keys(raw).forEach(function (key) {
    var hero = raw[key] || {};
    var slug = String(hero.name || "").replace(/^npc_dota_hero_/, "");
    heroes[String(hero.id || key)] = {
      id: hero.id || Number(key),
      name: names[slug] || hero.localized_name || hero.name || "英雄 #" + key,
      slug: slug
    };
  });
  return heroes;
}

function heroFor(heroes, heroId) {
  var key = String(heroId == null ? "" : heroId);
  return (heroes && heroes[key]) || {
    id: heroId,
    name: "英雄 #" + key,
    slug: ""
  };
}

function playerIsRadiant(player) {
  if (player && typeof player.isRadiant === "boolean") return player.isRadiant;
  return numberValue(player && player.player_slot, 0) < 128;
}

function playerName(player) {
  if (!player) return "匿名玩家";
  return player.personaname || player.name || (player.account_id != null ? String(player.account_id) : "匿名玩家");
}

function inferRoles(teamPlayers) {
  var scored = teamPlayers.map(function (player, index) {
    var score = numberValue(player.net_worth, 0)
      + numberValue(player.last_hits, 0) * 22
      + numberValue(player.gold_per_min, 0) * 18;
    return { score: score, index: index };
  });
  scored.sort(function (a, b) { return b.score - a.score; });
  var roles = {};
  scored.forEach(function (item, index) {
    roles[item.index] = ROLE_LABELS[index] || "辅助5";
  });
  return roles;
}

function scoreLosingTeam(match, heroes) {
  if (!match || typeof match.radiant_win !== "boolean" || !Array.isArray(match.players)) return null;
  var losingIsRadiant = !match.radiant_win;
  var team = match.players.filter(function (player) {
    return playerIsRadiant(player) === losingIsRadiant;
  });
  if (team.length !== 5) {
    team = match.players.filter(function (player) {
      return numberValue(player && player.player_slot, 0) < 128 === losingIsRadiant;
    });
  }
  if (!team.length) return null;

  var totalKills = team.reduce(function (sum, player) { return sum + numberValue(player.kills, 0); }, 0);
  var totalDeaths = team.reduce(function (sum, player) { return sum + numberValue(player.deaths, 0); }, 0);
  var totalNet = team.reduce(function (sum, player) { return sum + numberValue(player.net_worth, 0); }, 0);
  var totalDamage = team.reduce(function (sum, player) { return sum + numberValue(player.hero_damage, 0); }, 0);
  var totalTower = team.reduce(function (sum, player) { return sum + numberValue(player.tower_damage, 0); }, 0);
  var roles = inferRoles(team);

  var rows = team.map(function (player, index) {
    var role = roles[index] || "功能位";
    var kills = numberValue(player.kills, 0);
    var deaths = numberValue(player.deaths, 0);
    var assists = numberValue(player.assists, 0);
    var netWorth = numberValue(player.net_worth, 0);
    var damage = numberValue(player.hero_damage, 0);
    var tower = numberValue(player.tower_damage, 0);
    var participation = safeDiv(kills + assists, totalKills, 0);
    var resourceShare = safeDiv(netWorth, totalNet, 0);
    var damageShare = safeDiv(damage, totalDamage, 0);
    var towerShare = safeDiv(tower, totalTower, 0);
    var deathShare = safeDiv(deaths, totalDeaths, 0);

    var bGpm = benchmarkPct(player, "gold_per_min");
    var bXpm = benchmarkPct(player, "xp_per_min");
    var bKill = benchmarkPct(player, "kills_per_min");
    var bDeath = benchmarkPct(player, "deaths_per_min");
    var bAssist = benchmarkPct(player, "assists_per_min");
    var bDamage = benchmarkPct(player, "hero_damage_per_min");
    var bTower = benchmarkPct(player, "tower_damage");

    var weights;
    if (role.indexOf("核心") === 0) {
      weights = { gpm: 0.16, xpm: 0.08, kill: 0.10, death: 0.16, ast: 0.05, dmg: 0.24, tower: 0.21 };
    } else if (role === "功能核") {
      weights = { gpm: 0.10, xpm: 0.08, kill: 0.09, death: 0.20, ast: 0.13, dmg: 0.22, tower: 0.18 };
    } else {
      weights = { gpm: 0.03, xpm: 0.05, kill: 0.04, death: 0.29, ast: 0.24, dmg: 0.13, tower: 0.06 };
    }

    var metrics = {
      gpm: bGpm,
      xpm: bXpm,
      kill: bKill,
      death: bDeath,
      ast: bAssist,
      dmg: bDamage,
      tower: bTower
    };
    var metricKeys = Object.keys(metrics);
    var denominator = metricKeys.reduce(function (sum, key) {
      return sum + (metrics[key] != null ? weights[key] : 0);
    }, 0);
    var badBenchmark = denominator ? metricKeys.reduce(function (sum, key) {
      // Most benchmarks are better when higher; deaths_per_min is the
      // exception because a high percentile means more deaths, not better
      // survival. Keep this relative heuristic explicit.
      var badness = key === "death" ? metrics[key] : 1 - metrics[key];
      return sum + (metrics[key] != null ? weights[key] * badness : 0);
    }, 0) / denominator : 0;

    var deathPenalty = clamp((deathShare - 0.20) / 0.22, 0, 1);
    var participationFloor = role.indexOf("辅助") === 0 ? 0.58 : 0.50;
    var participationPenalty = clamp((participationFloor - participation) / 0.25, 0, 1);
    var impactShare = 0.70 * damageShare + 0.30 * towerShare;
    var conversionGap = resourceShare - impactShare;
    var conversionPenalty = clamp((conversionGap + 0.02) / 0.18, 0, 1);
    if (role.indexOf("辅助") === 0) conversionPenalty *= 0.20;
    else if (role === "功能核") conversionPenalty *= 0.75;

    var farmPenalty = 0;
    if (role.indexOf("核心") === 0 && resourceShare > 0.25) {
      farmPenalty = clamp((resourceShare - Math.max(damageShare, towerShare)) / 0.20, 0, 1);
    }
    var kda = safeDiv(kills + assists, Math.max(1, deaths), 0);
    var kdaPenalty = clamp((2.0 - kda) / 1.5, 0, 1);
    var blame = 0.47 * badBenchmark
      + 0.21 * deathPenalty
      + 0.10 * participationPenalty
      + 0.13 * conversionPenalty
      + 0.06 * farmPenalty
      + 0.03 * kdaPenalty;

    var notes = [];
    var strengths = [];
    if (deaths >= Math.max(10, Math.ceil(totalDeaths * 0.28))) {
      notes.push("死亡 " + integerValue(deaths) + " 次，占全队 " + percentText(deathShare) + "，死亡负担很高");
    }
    if (participation < participationFloor) {
      notes.push("参战率 " + percentText(participation) + "，低于该职责的合理下限");
    }
    if (role.indexOf("核心") === 0 && conversionGap > 0.06) {
      notes.push("资源占比 " + percentText(resourceShare) + " 明显高于输出/推塔影响占比，资源转化偏低");
    }
    if (bDeath != null && bDeath >= 0.80) notes.push("同英雄基准死亡频率处于高分位 " + percentText(bDeath) + "（压力信号）");
    if (bDamage != null && bDamage < 0.20) notes.push("同英雄基准英雄伤害仅 " + percentText(bDamage) + " 分位");
    if (bGpm != null && bGpm < 0.20 && role.indexOf("辅助") !== 0) notes.push("同英雄基准 GPM 仅 " + percentText(bGpm) + " 分位");
    if (bAssist != null && bAssist < 0.20 && role.indexOf("辅助") === 0) notes.push("同英雄基准助攻效率仅 " + percentText(bAssist) + " 分位");

    if (participation >= 0.65) strengths.push("参战率 " + percentText(participation));
    if (damageShare > resourceShare + 0.05) strengths.push("输出占比 " + percentText(damageShare) + " 高于经济占比 " + percentText(resourceShare));
    if (bDamage != null && bDamage >= 0.70) strengths.push("英雄伤害 " + percentText(bDamage) + " 分位");
    if (bDeath != null && bDeath <= 0.30) strengths.push("死亡频率较低 " + percentText(bDeath) + " 分位");
    if (bGpm != null && bGpm >= 0.70) strengths.push("GPM " + percentText(bGpm) + " 分位");

    return {
      player: player,
      accountId: player.account_id == null ? "" : String(player.account_id),
      heroId: integerValue(player.hero_id),
      hero: heroFor(heroes, player.hero_id),
      role: role,
      kills: integerValue(kills),
      deaths: integerValue(deaths),
      assists: integerValue(assists),
      gpm: integerValue(player.gold_per_min),
      xpm: integerValue(player.xp_per_min),
      netWorth: integerValue(netWorth),
      heroDamage: integerValue(damage),
      towerDamage: integerValue(tower),
      participation: participation,
      resourceShare: resourceShare,
      damageShare: damageShare,
      towerShare: towerShare,
      deathShare: deathShare,
      blameRaw: Math.max(0, blame),
      notes: notes,
      strengths: strengths
    };
  });

  var rawSum = rows.reduce(function (sum, row) { return sum + Math.max(0.001, row.blameRaw); }, 0);
  rows.forEach(function (row) {
    row.blamePct = Math.max(0.001, row.blameRaw) / rawSum;
  });
  rows.sort(function (a, b) { return b.blameRaw - a.blameRaw; });
  return {
    rows: rows,
    losingIsRadiant: losingIsRadiant,
    teamKills: totalKills,
    teamDeaths: totalDeaths,
    teamNet: totalNet,
    teamDamage: totalDamage,
    teamTower: totalTower
  };
}

function verdictLabel(rank) {
  if (rank === 0) return "主锅";
  if (rank === 1) return "次锅";
  if (rank === 2) return "有锅";
  if (rank === 3) return "小锅";
  return "相对不背锅";
}

function serializeRow(row, rank, selectedIds) {
  var hero = row.hero || {};
  var selected = selectedIds.indexOf(row.accountId) >= 0;
  return {
    rowKey: (row.accountId || "anonymous") + "-" + String(rank + 1),
    rank: rank + 1,
    rankText: String(rank + 1),
    accountId: row.accountId,
    name: playerName(row.player),
    known: selected,
    heroId: row.heroId,
    heroName: hero.name,
    role: row.role,
    kda: row.kills + "/" + row.deaths + "/" + row.assists,
    kills: row.kills,
    deaths: row.deaths,
    assists: row.assists,
    gpm: row.gpm,
    xpm: row.xpm,
    netWorth: row.netWorth,
    heroDamage: row.heroDamage,
    towerDamage: row.towerDamage,
    participation: row.participation,
    participationText: percentText(row.participation),
    resourceShare: row.resourceShare,
    resourceShareText: percentText(row.resourceShare),
    damageShare: row.damageShare,
    damageShareText: percentText(row.damageShare),
    towerShare: row.towerShare,
    towerShareText: percentText(row.towerShare),
    deathShare: row.deathShare,
    deathShareText: percentText(row.deathShare),
    blamePct: row.blamePct,
    blamePctText: percentText(row.blamePct),
    verdict: verdictLabel(rank),
    notes: row.notes,
    noteText: row.notes.join("；"),
    strengths: row.strengths,
    strengthText: row.strengths.join("；")
  };
}

function selectedVerdict(rows, selectedIds) {
  var selected = rows.filter(function (row) { return selectedIds.indexOf(row.accountId) >= 0; });
  selected.sort(function (a, b) { return b.blamePct - a.blamePct; });
  if (!selected.length) return "这场败方没有检测到当前组合成员。";
  if (selected.length === 1) return "这场只有一位当前组合成员在败方，不做组内比较。";
  if (selected[0].blamePct - selected[1].blamePct >= 0.05) {
    return "本组相对主锅：" + playerName(selected[0].player) + "（" + percentText(selected[0].blamePct) + "）";
  }
  return "本组成员责任接近，最高锅占比为 " + percentText(selected[0].blamePct) + "。";
}

function buildMatchResult(match, heroes, selectedIds) {
  var scored = scoreLosingTeam(match, heroes);
  if (!scored) return null;
  var rows = scored.rows.map(function (row, index) {
    return serializeRow(row, index, selectedIds);
  });
  return {
    matchId: String(match.match_id == null ? "" : match.match_id),
    startTime: numberValue(match.start_time, 0),
    duration: numberValue(match.duration, 0),
    radiantWin: match.radiant_win,
    winner: match.radiant_win ? "天辉" : "夜魇",
    losingSide: scored.losingIsRadiant ? "天辉" : "夜魇",
    scoreText: String(match.radiant_score == null ? "?" : match.radiant_score) + ":" + String(match.dire_score == null ? "?" : match.dire_score),
    parsed: !!(match.od_data && match.od_data.has_parsed),
    teamKills: integerValue(scored.teamKills),
    teamDeaths: integerValue(scored.teamDeaths),
    rows: rows,
    selectedVerdict: selectedVerdict(scored.rows, selectedIds)
  };
}

function buildSummary(matches, selectedIds) {
  var map = {};
  selectedIds.forEach(function (id) {
    map[id] = { accountId: id, name: id, games: 0, totalBlame: 0, average: 0 };
  });
  matches.forEach(function (match) {
    match.rows.forEach(function (row) {
      if (!map[row.accountId]) return;
      map[row.accountId].games += 1;
      map[row.accountId].totalBlame += numberValue(row.blamePct, 0);
    });
  });
  var players = Object.keys(map).map(function (id) {
    var row = map[id];
    row.average = row.games ? row.totalBlame / row.games : 0;
    row.averageText = percentText(row.average);
    return row;
  }).filter(function (row) { return row.games > 0; });
  players.sort(function (a, b) { return b.average - a.average; });
  var text;
  if (!players.length) {
    text = "当前分析的败方中没有检测到本组成员。";
  } else if (players.length === 1) {
    text = "只有一位本组成员进入败方样本，暂不做综合比较。";
  } else if (players[0].average - players[1].average >= 0.03) {
    text = "综合锅王：" + players[0].name + "，平均锅占比 " + players[0].averageText + "。";
  } else {
    text = "综合看责任接近，最高平均锅占比为 " + players[0].averageText + "。";
  }
  return { players: players, text: text };
}

function buildBlameReport(options) {
  options = options || {};
  var selectedIds = (options.selectedIds || []).map(String);
  var details = options.details || [];
  var failures = (options.failures || []).map(function (failure) {
    return {
      matchId: String(failure.matchId == null ? "" : failure.matchId),
      message: String(failure.message || "比赛详情读取失败")
    };
  });
  var heroes = options.heroes || {};
  var matches = [];

  details.forEach(function (item) {
    var detail = item && item.detail ? item.detail : item;
    var result = buildMatchResult(detail, heroes, selectedIds);
    if (result) matches.push(result);
    else failures.push({
      matchId: String((item && item.matchId) || (detail && detail.match_id) || ""),
      message: "比赛详情缺少可分析的败方数据"
    });
  });

  matches.sort(function (a, b) { return b.startTime - a.startTime; });
  var summary = buildSummary(matches, selectedIds);
  return {
    available: matches.length > 0,
    requested: Number(options.requestedCount || details.length || DEFAULT_MATCH_COUNT),
    analyzed: matches.length,
    failed: failures.length,
    matches: matches,
    summary: summary,
    failures: failures,
    status: failures.length ? "有 " + failures.length + " 场比赛详情未能读取，以下仅展示成功分析的败局。" : "",
    note: "这是启发式相对评分：只在败方内部比较，使用死亡、参战、资源转化和 OpenDota 同英雄分位等信号，不等于官方判定。"
  };
}

export default {
  buildHeroMap: buildHeroMap,
  scoreLosingTeam: scoreLosingTeam,
  buildBlameReport: buildBlameReport
};
