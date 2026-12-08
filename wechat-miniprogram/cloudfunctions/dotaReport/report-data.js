// Generated from shared/report-data.js; run runtime/node.exe scripts/sync-shared.cjs. Do not edit.
"use strict";

function buildReportData(options, accents, decoratePlayer) {
  var ids = Array.from(new Set((options.ids || []).map(String)));
  if (ids.length < 2 || ids.length > 5) throw new Error("report requires 2 to 5 unique account IDs");

  var bundles = options.bundles || {};
  var heroesRaw = options.heroesRaw || {};
  var officialHeroNames = options.officialHeroNames || {};
  var players = {};
  var matchMap = new Map();
  var invalidRowsExcluded = 0;

  ids.forEach(function (id, index) {
    var bundle = bundles[id];
    if (!bundle) throw new Error("missing data bundle for account " + id);
    var profile = bundle.profile && bundle.profile.profile ? bundle.profile.profile : {};
    players[id] = {
      id: id,
      tag: "PLAYER " + String(index + 1).padStart(2, "0"),
      accent: accents[index] || accents[0],
      name: profile.personaname || profile.name || "Account " + id,
      avatar: profile.avatarfull || profile.avatarmedium || profile.avatar || "",
      apiStatus: bundle.profile && bundle.profile.profile ? 200 : 404
    };

    if (decoratePlayer) decoratePlayer(players[id], profile);

    (bundle.matches || []).forEach(function (row) {
      var hasRequiredFields = row.match_id != null
        && row.player_slot != null
        && row.hero_id != null
        && row.start_time != null
        && row.duration != null
        && typeof row.radiant_win === "boolean";
      var playerSlot = Number(row.player_slot);
      var heroId = Number(row.hero_id);
      var startTime = Number(row.start_time);
      var duration = Number(row.duration);
      if (!hasRequiredFields
        || !Number.isFinite(playerSlot)
        || !Number.isFinite(heroId)
        || !Number.isFinite(startTime)
        || !Number.isFinite(duration)
        || playerSlot < 0
        || heroId <= 0
        || startTime <= 0
        || duration <= 0) {
        invalidRowsExcluded += 1;
        return;
      }
      var matchId = String(row.match_id);
      var record = matchMap.get(matchId);
      if (!record) {
        record = {
          match_id: matchId,
          start_time: startTime,
          duration: duration,
          radiant_win: row.radiant_win,
          game_mode: row.game_mode,
          lobby_type: row.lobby_type,
          players: {}
        };
        matchMap.set(matchId, record);
      }
      record.start_time = record.start_time || startTime;
      record.duration = Math.max(record.duration || 0, duration);
      if (typeof record.radiant_win !== "boolean" && typeof row.radiant_win === "boolean") record.radiant_win = row.radiant_win;
      record.players[id] = {
        player_slot: playerSlot,
        radiant: playerSlot < 128,
        hero_id: heroId,
        kills: row.kills,
        deaths: row.deaths,
        assists: row.assists,
        partySize: row.party_size,
        radiant_win: row.radiant_win
      };
    });
  });

  var heroes = {};
  Object.keys(heroesRaw).forEach(function (key) {
    var hero = heroesRaw[key] || {};
    var slug = String(hero.name || "").replace(/^npc_dota_hero_/, "");
    heroes[String(hero.id || key)] = {
      id: hero.id || Number(key),
      name: officialHeroNames[slug] || hero.localized_name || hero.name || "英雄 #" + key,
      slug: slug,
      roles: Array.isArray(hero.roles) ? hero.roles : []
    };
  });

  var matches = Array.from(matchMap.values())
    .filter(function (match) { return Object.keys(match.players).length >= 2; })
    .sort(function (a, b) { return Number(a.start_time) - Number(b.start_time); });

  var data = {
    meta: {
      source: "OpenDota public API",
      fetched_at: options.fetchedAt || new Date().toISOString(),
      api_query: "GET /players/{account_id} and GET /players/{account_id}/matches?significant=0&limit=" + String(options.matchLimit || 5000),
      selected_history_rows: ids.reduce(function (sum, id) { return sum + ((bundles[id].matches || []).length); }, 0),
      canonical_matches: matchMap.size,
      shared_records: matches.length,
      invalid_rows_excluded: invalidRowsExcluded,
      profile_verified: ids.filter(function (id) { return players[id].apiStatus === 200; }).length,
      default_selected: (options.defaultSelection || ids).map(String).filter(function (id) { return ids.indexOf(id) >= 0; })
    },
    ids: ids,
    players: players,
    heroes: heroes,
    matches: matches
  };
  return data;
}

module.exports = { buildReportData: buildReportData };
