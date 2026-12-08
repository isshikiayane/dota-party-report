// Generated from tests/fixtures/sample-data.js; edit the original source.
function samplePlayer(id, name, slot, heroId, kills, deaths, assists, netWorth, lastHits, gpm, xpm, damage, tower, healing, stuns, observers, sentries) {
  var player = {
    player_slot: slot,
    hero_id: heroId,
    kills: kills,
    deaths: deaths,
    assists: assists,
    net_worth: netWorth,
    last_hits: lastHits,
    gold_per_min: gpm,
    xp_per_min: xpm,
    hero_damage: damage,
    tower_damage: tower,
    hero_healing: healing,
    stuns: stuns,
    obs_placed: observers,
    sentry_placed: sentries
  };
  if (id != null) player.account_id = String(id);
  if (name) player.personaname = name;
  return player;
}

function sampleDetail(matchId, startTime, duration, radiantWin, radiantScore, direScore, radiantPlayers, direPlayers) {
  return {
    match_id: matchId,
    start_time: startTime,
    duration: duration,
    radiant_win: radiantWin,
    radiant_score: radiantScore,
    dire_score: direScore,
    game_mode: 22,
    lobby_type: 7,
    od_data: { has_parsed: true },
    players: radiantPlayers.concat(direPlayers)
  };
}

var sampleMatchDetails = {
  "sample-001": sampleDetail("sample-001", 1735689600, 2140, true, 31, 18,
    [
      samplePlayer("185716598", "息息壤壤我们的武陵", 1, 14, 8, 6, 19, 13200, 178, 421, 512, 28700, 2100, 0, 18, 1, 2),
      samplePlayer("247356648", "平衡蛇发女怪龙", 2, 39, 14, 5, 12, 15800, 241, 502, 568, 39200, 3100, 0, 12, 0, 1),
      samplePlayer(null, "", 3, 58, 2, 3, 26, 8200, 62, 288, 361, 9100, 800, 6800, 44, 7, 6),
      samplePlayer(null, "公共玩家 A", 4, 102, 4, 2, 21, 9300, 88, 318, 390, 13800, 1200, 4200, 31, 4, 4),
      samplePlayer(null, "公共玩家 B", 5, 119, 3, 2, 23, 7600, 54, 271, 344, 11200, 600, 3900, 38, 6, 5)
    ],
    [
      samplePlayer(null, "匿名玩家", 129, 1, 6, 8, 12, 10800, 152, 370, 420, 23200, 900, 0, 8, 0, 1),
      samplePlayer(null, "公共玩家 C", 130, 76, 5, 7, 10, 11900, 174, 391, 447, 25100, 1300, 0, 10, 0, 1),
      samplePlayer(null, "公共玩家 D", 131, 81, 3, 6, 14, 8700, 98, 302, 365, 14900, 700, 2100, 18, 2, 3),
      samplePlayer(null, "公共玩家 E", 132, 39, 2, 5, 15, 7900, 81, 286, 350, 12700, 500, 3400, 21, 3, 3),
      samplePlayer(null, "公共玩家 F", 133, 58, 2, 5, 13, 6900, 44, 252, 318, 8400, 400, 4900, 29, 5, 4)
    ]),
  "sample-002": sampleDetail("sample-002", 1735776000, 1880, true, 30, 17,
    [
      samplePlayer(null, "匿名天辉 1", 1, 81, 5, 8, 12, 10100, 141, 356, 409, 21200, 700, 0, 7, 0, 1),
      samplePlayer(null, "匿名天辉 2", 2, 76, 4, 7, 11, 11200, 166, 382, 438, 23800, 1100, 0, 11, 0, 1),
      samplePlayer(null, "匿名天辉 3", 3, 58, 2, 6, 17, 7600, 52, 267, 332, 9300, 500, 4200, 23, 4, 4),
      samplePlayer(null, "匿名天辉 4", 4, 102, 4, 5, 15, 8400, 70, 296, 351, 12200, 900, 3700, 20, 3, 3),
      samplePlayer(null, "匿名天辉 5", 5, 119, 2, 4, 16, 7200, 49, 258, 325, 10400, 400, 5100, 26, 5, 5)
    ],
    [
      samplePlayer("185716598", "息息壤壤我们的武陵", 129, 1, 7, 9, 11, 11800, 155, 385, 442, 22600, 1200, 0, 9, 0, 1),
      samplePlayer("247356648", "平衡蛇发女怪龙", 130, 102, 3, 8, 18, 8500, 76, 304, 368, 13100, 500, 5600, 34, 5, 5),
      samplePlayer(null, "公共玩家 G", 131, 14, 9, 6, 14, 13600, 190, 428, 501, 31800, 1800, 0, 13, 0, 1),
      samplePlayer(null, "公共玩家 H", 132, 58, 2, 6, 20, 7900, 48, 276, 341, 10200, 700, 6200, 36, 7, 6),
      samplePlayer(null, "公共玩家 I", 133, 39, 4, 5, 16, 9500, 112, 330, 398, 17700, 900, 1800, 19, 2, 2)
    ]),
  "sample-003": sampleDetail("sample-003", 1743465600, 2310, true, 38, 26,
    [
      samplePlayer("185716598", "息息壤壤我们的武陵", 1, 39, 12, 4, 21, 14600, 202, 461, 558, 36400, 2600, 0, 17, 0, 1),
      samplePlayer("247356648", "平衡蛇发女怪龙", 2, 58, 5, 7, 26, 9200, 71, 301, 387, 12100, 1000, 7200, 48, 8, 7),
      samplePlayer("404405754", "绿色英雄享受者", 3, 76, 15, 6, 13, 16200, 250, 509, 590, 42100, 3900, 0, 14, 0, 1),
      samplePlayer(null, "公共玩家 J", 4, 102, 3, 4, 25, 9000, 86, 318, 402, 14100, 1200, 5300, 33, 5, 5),
      samplePlayer(null, "公共玩家 K", 5, 119, 3, 5, 22, 7900, 58, 274, 351, 10900, 700, 4600, 35, 6, 6)
    ],
    [
      samplePlayer(null, "公共玩家 L", 129, 14, 8, 9, 14, 12600, 178, 401, 473, 28600, 1300, 0, 10, 0, 1),
      samplePlayer(null, "公共玩家 M", 130, 1, 5, 8, 15, 10400, 142, 359, 425, 21400, 900, 0, 8, 0, 1),
      samplePlayer(null, "公共玩家 N", 131, 81, 5, 7, 12, 9800, 121, 343, 409, 19600, 800, 0, 9, 0, 1),
      samplePlayer(null, "公共玩家 O", 132, 102, 4, 7, 18, 8300, 72, 292, 351, 12300, 500, 4100, 25, 4, 4),
      samplePlayer(null, "公共玩家 P", 133, 58, 4, 7, 20, 7600, 51, 269, 334, 10800, 500, 5500, 29, 6, 6)
    ]),
  "sample-004": sampleDetail("sample-004", 1743552000, 2010, true, 29, 21,
    [
      samplePlayer(null, "公共玩家 Q", 1, 14, 9, 5, 16, 14100, 211, 448, 535, 33500, 2400, 0, 15, 0, 1),
      samplePlayer(null, "公共玩家 R", 2, 39, 7, 5, 19, 11900, 169, 399, 474, 27900, 1600, 0, 12, 0, 1),
      samplePlayer(null, "公共玩家 S", 3, 58, 3, 4, 22, 8200, 57, 279, 360, 10200, 700, 4700, 37, 5, 5),
      samplePlayer(null, "公共玩家 T", 4, 102, 5, 4, 18, 9300, 82, 321, 405, 15100, 1100, 3900, 28, 4, 4),
      samplePlayer(null, "公共玩家 U", 5, 119, 5, 3, 20, 8500, 67, 305, 382, 13600, 900, 3300, 26, 4, 4)
    ],
    [
      samplePlayer(null, "公共玩家 V", 129, 81, 10, 8, 15, 13200, 181, 410, 482, 29800, 1400, 0, 12, 0, 1),
      samplePlayer("247356648", "平衡蛇发女怪龙", 130, 81, 10, 8, 15, 12300, 156, 389, 451, 26400, 1700, 0, 11, 0, 1),
      samplePlayer("404405754", "绿色英雄享受者", 131, 119, 4, 10, 23, 8800, 63, 291, 354, 11800, 600, 4400, 32, 5, 5),
      samplePlayer(null, "公共玩家 W", 132, 102, 3, 9, 18, 8100, 55, 275, 339, 10100, 500, 3600, 24, 4, 4),
      samplePlayer(null, "公共玩家 X", 133, 58, 1, 11, 21, 6900, 37, 246, 312, 7100, 300, 4800, 27, 6, 5)
    ]),
  "sample-005": sampleDetail("sample-005", 1751328000, 2450, false, 22, 35,
    [
      samplePlayer(null, "公共玩家 Y", 1, 76, 6, 10, 13, 11800, 157, 381, 439, 24400, 900, 0, 8, 0, 1),
      samplePlayer(null, "公共玩家 Z", 2, 39, 4, 9, 16, 10500, 126, 356, 421, 20300, 800, 0, 7, 0, 1),
      samplePlayer(null, "匿名玩家 2", 3, 14, 5, 8, 14, 10100, 139, 344, 405, 21800, 700, 0, 9, 0, 1),
      samplePlayer(null, "公共玩家 AA", 4, 102, 3, 8, 19, 7900, 61, 271, 338, 11200, 400, 3700, 26, 5, 5),
      samplePlayer(null, "公共玩家 AB", 5, 58, 2, 7, 20, 7500, 49, 258, 326, 9200, 300, 5200, 30, 6, 5)
    ],
    [
      samplePlayer("185716598", "息息壤壤我们的武陵", 129, 14, 5, 12, 16, 10900, 141, 368, 432, 24100, 1700, 0, 13, 0, 1),
      samplePlayer("247356648", "平衡蛇发女怪龙", 130, 58, 2, 11, 20, 7600, 51, 274, 339, 9800, 700, 5800, 42, 7, 6),
      samplePlayer("404405754", "绿色英雄享受者", 131, 102, 9, 9, 14, 11600, 128, 357, 425, 26200, 1300, 2900, 19, 3, 3),
      samplePlayer(null, "公共玩家 AC", 132, 81, 8, 8, 15, 12100, 174, 402, 470, 28800, 1600, 0, 12, 0, 1),
      samplePlayer(null, "公共玩家 AD", 133, 119, 6, 7, 23, 8800, 59, 285, 353, 12500, 600, 4500, 35, 6, 6)
    ])
};

export default {
  meta: {
    source: "内置样例（来自 OpenDota 公开快照）",
    fetched_at: "2026-08-21T15:10:34.293Z",
    shared_records: 5,
    profile_verified: 3,
    invalid_rows_excluded: 0,
    default_selected: ["185716598", "247356648"]
  },
  ids: ["185716598", "247356648", "404405754"],
  players: {
    "185716598": {
      id: "185716598",
      tag: "PLAYER 01",
      name: "息息壤壤我们的武陵",
      avatar: "/assets/avatars/185716598.jpg",
      accent: "red"
    },
    "247356648": {
      id: "247356648",
      tag: "PLAYER 02",
      name: "平衡蛇发女怪龙",
      avatar: "/assets/avatars/247356648.jpg",
      accent: "gold"
    },
    "404405754": {
      id: "404405754",
      tag: "PLAYER 03",
      name: "绿色英雄享受者",
      avatar: "/assets/avatars/404405754.jpg",
      accent: "green"
    }
  },
  heroes: {
    "1": { id: 1, name: "敌法师", slug: "antimage", roles: ["Carry", "Escape"] },
    "14": { id: 14, name: "帕吉", slug: "pudge", roles: ["Disabler", "Initiator", "Durable"] },
    "39": { id: 39, name: "痛苦女王", slug: "queenofpain", roles: ["Carry", "Nuker", "Escape"] },
    "58": { id: 58, name: "魅惑魔女", slug: "enchantress", roles: ["Support", "Pusher"] },
    "76": { id: 76, name: "殁境神蚀者", slug: "obsidian_destroyer", roles: ["Carry", "Nuker"] },
    "81": { id: 81, name: "混沌骑士", slug: "chaos_knight", roles: ["Carry", "Disabler"] },
    "102": { id: 102, name: "亚巴顿", slug: "abaddon", roles: ["Support", "Carry"] },
    "119": { id: 119, name: "邪影芳灵", slug: "dark_willow", roles: ["Support", "Nuker"] }
  },
  matches: [
    {
      match_id: "sample-001",
      start_time: 1735689600,
      duration: 2140,
      radiant_win: true,
      players: {
        "185716598": { player_slot: 1, radiant: true, hero_id: 14, kills: 8, deaths: 6, assists: 19, partySize: 2 },
        "247356648": { player_slot: 2, radiant: true, hero_id: 39, kills: 14, deaths: 5, assists: 12, partySize: 2 }
      }
    },
    {
      match_id: "sample-002",
      start_time: 1735776000,
      duration: 1880,
      radiant_win: true,
      players: {
        "185716598": { player_slot: 129, radiant: false, hero_id: 1, kills: 7, deaths: 9, assists: 11, partySize: 2 },
        "247356648": { player_slot: 130, radiant: false, hero_id: 102, kills: 3, deaths: 8, assists: 18, partySize: 2 }
      }
    },
    {
      match_id: "sample-003",
      start_time: 1743465600,
      duration: 2310,
      radiant_win: true,
      players: {
        "185716598": { player_slot: 2, radiant: true, hero_id: 39, kills: 12, deaths: 4, assists: 21, partySize: 3 },
        "247356648": { player_slot: 3, radiant: true, hero_id: 58, kills: 5, deaths: 7, assists: 26, partySize: 3 },
        "404405754": { player_slot: 4, radiant: true, hero_id: 76, kills: 15, deaths: 6, assists: 13, partySize: 3 }
      }
    },
    {
      match_id: "sample-004",
      start_time: 1743552000,
      duration: 2010,
      radiant_win: true,
      players: {
        "247356648": { player_slot: 130, radiant: false, hero_id: 81, kills: 10, deaths: 8, assists: 15, partySize: 2 },
        "404405754": { player_slot: 131, radiant: false, hero_id: 119, kills: 4, deaths: 10, assists: 23, partySize: 2 }
      }
    },
    {
      match_id: "sample-005",
      start_time: 1751328000,
      duration: 2450,
      radiant_win: false,
      players: {
        "185716598": { player_slot: 129, radiant: false, hero_id: 14, kills: 5, deaths: 12, assists: 16, partySize: 3 },
        "247356648": { player_slot: 130, radiant: false, hero_id: 58, kills: 2, deaths: 11, assists: 20, partySize: 3 },
        "404405754": { player_slot: 131, radiant: false, hero_id: 102, kills: 9, deaths: 9, assists: 14, partySize: 3 }
      }
    }
  ],
  matchDetails: sampleMatchDetails
};
