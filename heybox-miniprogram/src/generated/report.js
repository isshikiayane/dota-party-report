// Generated from wechat-miniprogram/miniprogram/utils/report.js; edit the original source.
import config from '../config.js';

var ROLE_NAMES = {
  Carry: "核心",
  Support: "辅助"
};

function pad(value) {
  return value < 10 ? "0" + value : String(value);
}

function getPlayer(data, id) {
  return (data.players && data.players[id]) || {
    id: id,
    name: "账号 " + id,
    avatar: "",
    tag: "PLAYER"
  };
}

function getHero(data, heroId) {
  return (data.heroes && data.heroes[String(heroId)]) || {
    id: heroId,
    name: "英雄 #" + heroId,
    slug: "unknown",
    roles: []
  };
}

function assetPath(value) {
  var text = String(value || "").trim();
  if (!text) return "";
  if (text.indexOf("http://") === 0 || text.indexOf("https://") === 0 || text.indexOf("wxfile://") === 0) return text;
  var marker = "assets/";
  var markerIndex = text.indexOf(marker);
  if (markerIndex >= 0) return "/" + text.slice(markerIndex);
  return text;
}

function avatarPath(avatar) {
  var value = assetPath(avatar);
  var isRemote = value.indexOf("http://") === 0 || value.indexOf("https://") === 0;
  if (!isRemote) return value;
  if (!config.allowRemoteAvatars || value.indexOf("https://") !== 0) return "";
  var match = value.match(/^https:\/\/([^\/:?#]+)(?::\d+)?(?:[\/?#]|$)/i);
  var host = match ? match[1].toLowerCase() : "";
  var allowedHosts = (config.avatarHosts || []).map(function (item) { return String(item).toLowerCase(); });
  return host && allowedHosts.indexOf(host) >= 0 ? value : "";
}

function buildMemberOptions(data, ids, selectedIds) {
  var selected = {};
  (selectedIds || []).forEach(function (id) {
    selected[String(id)] = true;
  });
  return (ids || []).map(function (id, index) {
    var key = String(id);
    var player = getPlayer(data, key);
    return {
      id: key,
      name: player.name,
      tag: player.tag || "PLAYER " + pad(index + 1),
      avatar: avatarPath(player.avatar),
      initial: initial(player.name),
      accent: player.accent || "amber",
      selected: !!selected[key]
    };
  });
}

function heroImagePath(hero) {
  if (!hero || !hero.slug || hero.slug === "unknown") return "";
  return "/assets/heroes/" + hero.slug + ".png";
}

function initial(name) {
  var text = String(name || "?").trim();
  return text ? text.slice(0, 1) : "?";
}

function isSameTeam(record, ids) {
  if (!ids.length || !record.players) return false;
  var first = record.players[ids[0]];
  if (!first) return false;
  return ids.every(function (id) {
    return record.players[id] && record.players[id].radiant === first.radiant;
  });
}

function winFor(record, id) {
  var row = record.players[id];
  if (!row) return false;
  return row.radiant ? record.radiant_win === true : record.radiant_win === false;
}

function formatDate(timestamp, withTime) {
  if (!timestamp) return "未查到";
  var date = new Date(Number(timestamp) * 1000);
  if (isNaN(date.getTime())) return "未查到";
  var text = date.getFullYear() + "/" + pad(date.getMonth() + 1) + "/" + pad(date.getDate());
  if (withTime) text += " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
  return text;
}

function formatDuration(seconds) {
  var value = Math.max(0, Number(seconds) || 0);
  var minutes = Math.floor(value / 60);
  var remain = Math.floor(value % 60);
  return minutes + "m " + pad(remain) + "s";
}

function formatHours(seconds) {
  return ((Number(seconds) || 0) / 3600).toFixed(1) + "h";
}

function selectBlameMatchIds(data, selectedIds, limit) {
  var ids = (selectedIds || []).map(String);
  var maximum = Math.max(1, Math.min(5, Number(limit) || 5));
  return (Array.isArray(data && data.matches) ? data.matches : [])
    .filter(function (record) {
      return isSameTeam(record, ids) && !winFor(record, ids[0]);
    })
    .sort(function (a, b) {
      var timeGap = (Number(b.start_time) || 0) - (Number(a.start_time) || 0);
      if (timeGap) return timeGap;
      return String(b.match_id).localeCompare(String(a.match_id));
    })
    .slice(0, maximum)
    .map(function (record) { return String(record.match_id); });
}

function roleLabel(hero) {
  var roles = (hero && hero.roles) || [];
  var hasCarry = roles.indexOf("Carry") >= 0;
  var hasSupport = roles.indexOf("Support") >= 0;
  if (hasCarry && hasSupport) return "混合";
  if (hasCarry) return ROLE_NAMES.Carry;
  if (hasSupport) return ROLE_NAMES.Support;
  return "功能位";
}

function emptyStreak() {
  return { length: 0, start: null, end: null, text: "暂无" };
}

function getStreaks(matches, id) {
  var bestWin = emptyStreak();
  var bestLoss = emptyStreak();
  var current = [];
  var currentWin = null;

  function commit() {
    if (!current.length) return;
    var target = currentWin ? bestWin : bestLoss;
    if (current.length > target.length) {
      target.length = current.length;
      target.start = current[0];
      target.end = current[current.length - 1];
      target.text = current.length + " 场 · " + formatDate(target.start.start_time) + " → " + formatDate(target.end.start_time);
    }
  }

  matches.forEach(function (record) {
    var value = winFor(record, id);
    if (currentWin === null || currentWin === value) {
      currentWin = value;
      current.push(record);
    } else {
      commit();
      current = [record];
      currentWin = value;
    }
  });
  commit();
  return { win: bestWin, loss: bestLoss };
}

function makeVerdict(games, winrate) {
  if (!games) return "没查到一起打的局，先换个组合看看。";
  if (games < 20) return "才打这几把，谁带谁还不好说。";
  if (winrate >= 0.55) return "这车能赢，下把还叫你们。";
  if (winrate >= 0.5) return "赢得比输得多，兄弟局还能打。";
  if (winrate >= 0.47) return "有来有回，胜负五五开。";
  return "输得比赢得多，下把还打不？";
}

function buildStats(data, selectedIds) {
  var ids = (selectedIds || data.ids || []).slice();
  var allMatches = Array.isArray(data.matches) ? data.matches : [];
  var present = allMatches.filter(function (record) {
    return ids.every(function (id) {
      return record.players && record.players[id];
    });
  });
  var games = present.filter(function (record) {
    return isSameTeam(record, ids);
  });
  var conflicts = present.length - games.length;
  var wins = games.filter(function (record) {
    return winFor(record, ids[0]);
  }).length;
  var losses = games.length - wins;
  var seconds = games.reduce(function (sum, record) {
    return sum + (Number(record.duration) || 0);
  }, 0);
  var partyKnown = games.filter(function (record) {
    return ids.every(function (id) {
      var size = record.players[id].partySize;
      return size != null && Number(size) >= ids.length;
    });
  }).length;

  var yearMap = {};
  games.forEach(function (record) {
    var year = new Date(Number(record.start_time) * 1000).getFullYear();
    if (!yearMap[year]) yearMap[year] = { year: year, games: 0, wins: 0, losses: 0, seconds: 0 };
    yearMap[year].games += 1;
    yearMap[year].wins += winFor(record, ids[0]) ? 1 : 0;
    yearMap[year].losses += winFor(record, ids[0]) ? 0 : 1;
    yearMap[year].seconds += Number(record.duration) || 0;
  });
  var years = Object.keys(yearMap).map(function (year) {
    return yearMap[year];
  }).sort(function (a, b) {
    return a.year - b.year;
  });
  var maxYearGames = years.reduce(function (max, item) {
    return Math.max(max, item.games);
  }, 1);
  years.forEach(function (item) {
    item.width = Math.max(8, Math.round(item.games / maxYearGames * 100));
    item.winrate = item.games ? (item.wins / item.games * 100).toFixed(1) + "%" : "—";
    item.hoursText = (item.seconds / 3600).toFixed(1) + "h";
  });

  var heroColumns = ids.map(function (id) {
    var map = {};
    games.forEach(function (record) {
      var row = record.players[id];
      var key = String(row.hero_id);
      if (!map[key]) map[key] = { heroId: key, games: 0, wins: 0, kills: 0, deaths: 0, assists: 0 };
      map[key].games += 1;
      map[key].wins += winFor(record, id) ? 1 : 0;
      map[key].kills += Number(row.kills) || 0;
      map[key].deaths += Number(row.deaths) || 0;
      map[key].assists += Number(row.assists) || 0;
    });
    var heroes = Object.keys(map).map(function (key) {
      var item = map[key];
      var hero = getHero(data, key);
      item.name = hero.name;
      item.slug = hero.slug;
      item.rolesText = roleLabel(hero);
      item.image = heroImagePath(hero);
      item.winrate = item.games ? (item.wins / item.games * 100).toFixed(1) + "%" : "—";
      item.avg = (item.kills / Math.max(1, item.games)).toFixed(1) + " / " + (item.deaths / Math.max(1, item.games)).toFixed(1) + " / " + (item.assists / Math.max(1, item.games)).toFixed(1);
      item.key = id + "-" + key;
      return item;
    }).sort(function (a, b) {
      return b.games - a.games;
    }).slice(0, 7);
    var player = getPlayer(data, id);
    return {
      id: id,
      name: player.name,
      avatar: avatarPath(player.avatar),
      initial: initial(player.name),
      games: games.length,
      heroes: heroes
    };
  });

  var first = games.length ? games[0] : null;
  var streaks = getStreaks(games, ids[0]);
  var members = ids.map(function (id, index) {
    var player = getPlayer(data, id);
    return {
      id: id,
      name: player.name,
      tag: player.tag || "PLAYER " + pad(index + 1),
      avatar: avatarPath(player.avatar),
      initial: initial(player.name),
      accent: player.accent || "amber"
    };
  });

  return {
    ids: ids,
    members: members,
    names: members.map(function (item) { return item.name; }),
    games: games.length,
    present: present.length,
    conflicts: conflicts,
    wins: wins,
    losses: losses,
    winrate: games.length ? wins / games.length : 0,
    winrateText: games.length ? (wins / games.length * 100).toFixed(1) + "%" : "—",
    seconds: seconds,
    hoursText: formatHours(seconds),
    averageText: games.length ? formatDuration(seconds / games.length) + " / 局" : "暂无共同比赛",
    firstText: first ? formatDate(first.start_time) : "未查到",
    firstMatchText: first ? "比赛 " + first.match_id : "当前公开快照无记录",
    latestText: games.length ? formatDate(games[games.length - 1].start_time, true) : "—",
    partyKnown: partyKnown,
    partyRatioText: partyKnown + " / " + games.length,
    years: years,
    selectedYear: years.length ? String(years[years.length - 1].year) : "",
    yearDetail: years.length ? years[years.length - 1] : null,
    heroColumns: heroColumns,
    timeline: games.slice(0, 8).map(function (record, index) {
      return {
        key: record.match_id,
        index: pad(index + 1),
        date: formatDate(record.start_time, true),
        matchId: record.match_id,
        durationText: formatDuration(record.duration),
        result: winFor(record, ids[0]) ? "胜" : "负",
        resultClass: winFor(record, ids[0]) ? "win" : "loss",
        heroes: ids.map(function (id) {
          var hero = getHero(data, record.players[id].hero_id);
          return {
            key: id + "-" + record.match_id,
            name: hero.name,
            image: heroImagePath(hero)
          };
        })
      };
    }),
    streaks: streaks,
    verdict: makeVerdict(games.length, games.length ? wins / games.length : 0),
    sourceText: data.meta && data.meta.source ? data.meta.source : "OpenDota public API",
    fetchedText: data.meta && data.meta.fetched_at ? formatDate(new Date(data.meta.fetched_at).getTime() / 1000, true) : "—",
    invalidRows: data.meta && data.meta.invalid_rows_excluded ? data.meta.invalid_rows_excluded : 0,
    sharedRecords: data.meta && data.meta.shared_records != null ? data.meta.shared_records : allMatches.length,
    responseTruncated: !!(data.meta && data.meta.response_truncated),
    totalSharedRecords: data.meta && data.meta.total_shared_records != null ? Number(data.meta.total_shared_records) : allMatches.length,
    staleIds: data.meta && Array.isArray(data.meta.stale_ids) ? data.meta.stale_ids.map(String) : [],
    staleNames: data.meta && Array.isArray(data.meta.stale_ids) ? data.meta.stale_ids.map(function (id) {
      return getPlayer(data, String(id)).name;
    }) : [],
    staleNamesText: data.meta && Array.isArray(data.meta.stale_ids) ? data.meta.stale_ids.map(function (id) {
      return getPlayer(data, String(id)).name;
    }).join("、") : "",
    historyLimit: data.meta && Number(data.meta.match_limit) > 0 ? Number(data.meta.match_limit) : 5000
  };
}

export default {
  buildStats: buildStats,
  buildMemberOptions: buildMemberOptions,
  getHero: getHero,
  formatDate: formatDate,
  formatDuration: formatDuration,
  selectBlameMatchIds: selectBlameMatchIds
};
