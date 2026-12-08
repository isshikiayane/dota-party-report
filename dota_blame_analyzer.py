#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dota 2 OpenDota 五场“锅”分析脚本
默认分析：
8987216391, 8987282866, 8987338216, 8987429161, 8985014346

你的账号：247356648
朋友账号：404405754

运行：
    python dota_blame_analyzer.py

可选：
    python dota_blame_analyzer.py --match 8985014346
    python dota_blame_analyzer.py --matches 8987216391 8987282866
    python dota_blame_analyzer.py --user 247356648 --friend 404405754
    python dota_blame_analyzer.py --api-key YOUR_OPENDOTA_API_KEY

输出：
    dota_blame_report.md
    .dota_cache/<match_id>.json
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

DEFAULT_MATCHES = [
    8987216391,
    8987282866,
    8987338216,
    8987429161,
    8985014346,
]
DEFAULT_USER = 247356648
DEFAULT_FRIEND = 404405754
BASE_URL = "https://api.opendota.com/api"
CACHE_DIR = Path(".dota_cache")
REPORT_FILE = Path("dota_blame_report.md")


def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


def safe_div(a, b, default=0.0):
    return a / b if b else default


def pct(v):
    if v is None:
        return "—"
    return f"{v * 100:.0f}%"


def fetch_json(url: str, timeout: int = 20, retries: int = 4) -> Any:
    last_err = None
    for attempt in range(retries):
        try:
            req = Request(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0 DotaBlameAnalyzer/1.0",
                    "Accept": "application/json",
                },
            )
            with urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except HTTPError as e:
            last_err = e
            if e.code == 429:
                wait = 2 ** attempt + 1
                print(f"[限流] OpenDota 429，{wait}s 后重试…", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
        except (URLError, TimeoutError) as e:
            last_err = e
            wait = 2 ** attempt
            print(f"[网络] {e}，{wait}s 后重试…", file=sys.stderr)
            time.sleep(wait)
    raise RuntimeError(f"请求失败：{url}\n{last_err}")


def api_url(path: str, api_key: Optional[str] = None) -> str:
    url = BASE_URL + path
    if api_key:
        url += "?" + urlencode({"api_key": api_key})
    return url


def load_heroes(api_key: Optional[str] = None) -> Dict[int, str]:
    fallback = {}
    try:
        data = fetch_json(api_url("/constants/heroes", api_key))
        for k, v in data.items():
            fallback[int(k)] = v.get("localized_name") or v.get("name") or f"Hero#{k}"
    except Exception as e:
        print(f"[警告] 英雄常量拉取失败，将显示 hero_id：{e}", file=sys.stderr)
    return fallback


def fetch_match(match_id: int, api_key: Optional[str], refresh: bool = False) -> Dict[str, Any]:
    CACHE_DIR.mkdir(exist_ok=True)
    cache = CACHE_DIR / f"{match_id}.json"
    if cache.exists() and not refresh:
        try:
            return json.loads(cache.read_text(encoding="utf-8"))
        except Exception:
            pass

    data = fetch_json(api_url(f"/matches/{match_id}", api_key))
    cache.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return data


def benchmark_pct(player: Dict[str, Any], metric: str) -> Optional[float]:
    try:
        v = player["benchmarks"][metric]
        # 更偏向同分段 pct_bracket；缺失时退回全体 pct
        p = v.get("pct_bracket")
        if p is None:
            p = v.get("pct")
        return float(p) if p is not None else None
    except Exception:
        return None


@dataclass
class Eval:
    player: Dict[str, Any]
    hero: str
    role: str
    blame_raw: float
    blame_pct: float
    participation: float
    resource_share: float
    damage_share: float
    tower_share: float
    death_share: float
    notes: List[str]
    strength_notes: List[str]


def infer_roles(team_players: List[Dict[str, Any]]) -> Dict[int, str]:
    """
    不使用官方 lane_role 时的保守推断：
    按净资产/正补/GPM综合排序，只用于调整评分权重，不声称真实分路。
    """
    scored = []
    for p in team_players:
        score = (
            (p.get("net_worth") or 0) * 1.0
            + (p.get("last_hits") or 0) * 22
            + (p.get("gold_per_min") or 0) * 18
        )
        scored.append((score, p))
    scored.sort(reverse=True, key=lambda x: x[0])
    labels = ["核心1", "核心2", "功能核", "辅助4", "辅助5"]
    return {id(p): labels[i] for i, (_, p) in enumerate(scored)}


def score_losing_team(
    match: Dict[str, Any],
    heroes: Dict[int, str],
) -> Tuple[List[Eval], Dict[str, Any]]:
    radiant_win = bool(match.get("radiant_win"))
    losing_is_radiant = not radiant_win

    team = [p for p in match.get("players", []) if bool(p.get("isRadiant")) == losing_is_radiant]
    if len(team) != 5:
        # fallback by slot
        team = [
            p for p in match.get("players", [])
            if ((p.get("player_slot", 0) < 128) == losing_is_radiant)
        ]

    total_kills = sum(p.get("kills", 0) or 0 for p in team)
    total_deaths = sum(p.get("deaths", 0) or 0 for p in team)
    total_net = sum(p.get("net_worth", 0) or 0 for p in team)
    total_damage = sum(p.get("hero_damage", 0) or 0 for p in team)
    total_tower = sum(p.get("tower_damage", 0) or 0 for p in team)
    roles = infer_roles(team)

    rows = []
    for p in team:
        role = roles[id(p)]
        kills = p.get("kills", 0) or 0
        deaths = p.get("deaths", 0) or 0
        assists = p.get("assists", 0) or 0
        nw = p.get("net_worth", 0) or 0
        dmg = p.get("hero_damage", 0) or 0
        tower = p.get("tower_damage", 0) or 0

        part = safe_div(kills + assists, total_kills, 0.0)
        rshare = safe_div(nw, total_net, 0.0)
        dshare = safe_div(dmg, total_damage, 0.0)
        tshare = safe_div(tower, total_tower, 0.0)
        death_share = safe_div(deaths, total_deaths, 0.0)

        # OpenDota benchmark：低 percentile = 相对同英雄/同分段表现差
        b_gpm = benchmark_pct(p, "gold_per_min")
        b_xpm = benchmark_pct(p, "xp_per_min")
        b_kill = benchmark_pct(p, "kills_per_min")
        b_death = benchmark_pct(p, "deaths_per_min")
        b_ast = benchmark_pct(p, "assists_per_min")
        b_dmg = benchmark_pct(p, "hero_damage_per_min")
        b_tower = benchmark_pct(p, "tower_damage")

        # 按角色调整 benchmark 权重
        if role.startswith("核心"):
            weights = {
                "gpm": 0.16, "xpm": 0.08, "kill": 0.10, "death": 0.16,
                "ast": 0.05, "dmg": 0.24, "tower": 0.21
            }
        elif role == "功能核":
            weights = {
                "gpm": 0.10, "xpm": 0.08, "kill": 0.09, "death": 0.20,
                "ast": 0.13, "dmg": 0.22, "tower": 0.18
            }
        else:
            weights = {
                "gpm": 0.03, "xpm": 0.05, "kill": 0.04, "death": 0.29,
                "ast": 0.24, "dmg": 0.13, "tower": 0.06
            }

        metrics = {
            "gpm": b_gpm, "xpm": b_xpm, "kill": b_kill, "death": b_death,
            "ast": b_ast, "dmg": b_dmg, "tower": b_tower
        }
        denom = sum(weights[k] for k, v in metrics.items() if v is not None)
        bad_bench = 0.0
        if denom:
            bad_bench = sum(weights[k] * (1 - metrics[k]) for k in metrics if metrics[k] is not None) / denom

        # 团队内责任项
        # 死亡占比超过20%开始加锅
        death_pen = clamp((death_share - 0.20) / 0.22)

        # 参战过低加锅；辅助阈值更高
        part_floor = 0.58 if role.startswith("辅助") else 0.50
        part_pen = clamp((part_floor - part) / 0.25)

        # 资源转化：核心/功能核重点看，辅助弱化
        impact_share = 0.70 * dshare + 0.30 * tshare
        conversion_gap = rshare - impact_share
        conv_pen = clamp((conversion_gap + 0.02) / 0.18)
        if role.startswith("辅助"):
            conv_pen *= 0.20
        elif role == "功能核":
            conv_pen *= 0.75

        # 极端“吃资源但没打作用”
        farm_pen = 0.0
        if role.startswith("核心") and rshare > 0.25:
            farm_pen = clamp((rshare - max(dshare, tshare)) / 0.20)

        # KDA仅作辅助，避免“保KDA不做事”骗过系统
        kda = safe_div(kills + assists, max(1, deaths), 0)
        kda_pen = clamp((2.0 - kda) / 1.5)

        blame = (
            0.47 * bad_bench
            + 0.21 * death_pen
            + 0.10 * part_pen
            + 0.13 * conv_pen
            + 0.06 * farm_pen
            + 0.03 * kda_pen
        )

        notes = []
        good = []

        if deaths >= max(10, math.ceil(total_deaths * 0.28)):
            notes.append(f"死亡 {deaths} 次，占全队 {death_share:.0%}，死亡负担很高")
        if part < part_floor:
            notes.append(f"参战率 {part:.0%}，低于该职责的合理下限")
        if role.startswith("核心") and conversion_gap > 0.06:
            notes.append(f"资源占比 {rshare:.0%} 明显高于输出/推塔影响占比，资源转化偏低")
        if b_death is not None and b_death < 0.20:
            notes.append(f"同英雄同分段死亡控制仅 {b_death:.0%} 分位")
        if b_dmg is not None and b_dmg < 0.20:
            notes.append(f"同英雄同分段英雄伤害仅 {b_dmg:.0%} 分位")
        if b_gpm is not None and b_gpm < 0.20 and not role.startswith("辅助"):
            notes.append(f"GPM 仅 {b_gpm:.0%} 分位")
        if b_ast is not None and b_ast < 0.20 and role.startswith("辅助"):
            notes.append(f"助攻效率仅 {b_ast:.0%} 分位")

        if part >= 0.65:
            good.append(f"参战率 {part:.0%}")
        if dshare > rshare + 0.05:
            good.append(f"输出占比 {dshare:.0%} 高于经济占比 {rshare:.0%}")
        if b_dmg is not None and b_dmg >= 0.70:
            good.append(f"英雄伤害 {b_dmg:.0%} 分位")
        if b_death is not None and b_death >= 0.70:
            good.append(f"死亡控制 {b_death:.0%} 分位")
        if b_gpm is not None and b_gpm >= 0.70:
            good.append(f"GPM {b_gpm:.0%} 分位")

        rows.append(Eval(
            player=p,
            hero=heroes.get(int(p.get("hero_id", 0)), f"Hero#{p.get('hero_id')}"),
            role=role,
            blame_raw=blame,
            blame_pct=0.0,
            participation=part,
            resource_share=rshare,
            damage_share=dshare,
            tower_share=tshare,
            death_share=death_share,
            notes=notes,
            strength_notes=good,
        ))

    raw_sum = sum(max(0.001, r.blame_raw) for r in rows)
    for r in rows:
        r.blame_pct = max(0.001, r.blame_raw) / raw_sum

    rows.sort(key=lambda x: x.blame_raw, reverse=True)

    ctx = {
        "losing_is_radiant": losing_is_radiant,
        "team_kills": total_kills,
        "team_deaths": total_deaths,
        "team_net": total_net,
        "team_damage": total_damage,
        "team_tower": total_tower,
    }
    return rows, ctx


def verdict_label(rank: int, score_gap: float = 0.0) -> str:
    if rank == 0:
        return "主锅"
    if rank == 1:
        return "次锅"
    if rank == 2:
        return "有锅"
    if rank == 3:
        return "小锅"
    return "相对不背锅"


def player_name(p: Dict[str, Any]) -> str:
    return p.get("personaname") or str(p.get("account_id") or "匿名")


def render_match(match: Dict[str, Any], heroes: Dict[int, str], user_id: int, friend_id: int) -> Tuple[str, Dict[int, float]]:
    mid = match.get("match_id")
    duration = match.get("duration", 0) or 0
    mins = duration / 60
    radiant_win = bool(match.get("radiant_win"))
    winner = "天辉" if radiant_win else "夜魇"
    rscore = match.get("radiant_score", "?")
    dscore = match.get("dire_score", "?")

    rows, ctx = score_losing_team(match, heroes)
    blame_by_account = {int(r.player.get("account_id") or 0): r.blame_pct for r in rows}

    lines = []
    lines.append(f"## 比赛 {mid}")
    lines.append("")
    lines.append(f"- 结果：**{winner}胜**，比分 **{rscore}:{dscore}**，时长 **{mins:.1f} 分钟**")
    lines.append(f"- OpenDota parsed：**{bool(match.get('od_data', {}).get('has_parsed'))}**")
    lines.append("")
    lines.append("| 排名 | 玩家 | 英雄 | 推断职责* | K/D/A | GPM | XPM | 净资产 | 英雄伤害 | 参战 | 锅占比 | 判定 |")
    lines.append("|---:|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|")

    for i, r in enumerate(rows):
        p = r.player
        aid = int(p.get("account_id") or 0)
        tag = ""
        if aid == user_id:
            tag = " **←你**"
        elif aid == friend_id:
            tag = " **←404**"
        kda = f"{p.get('kills',0)}/{p.get('deaths',0)}/{p.get('assists',0)}"
        lines.append(
            f"| {i+1} | {player_name(p)}{tag} | {r.hero} | {r.role} | {kda} | "
            f"{p.get('gold_per_min',0)} | {p.get('xp_per_min',0)} | {p.get('net_worth',0)} | "
            f"{p.get('hero_damage',0)} | {r.participation:.0%} | **{r.blame_pct:.0%}** | "
            f"**{verdict_label(i)}** |"
        )

    lines.append("")
    lines.append("### 责任判断")
    for i, r in enumerate(rows):
        p = r.player
        aid = int(p.get("account_id") or 0)
        who = "你" if aid == user_id else ("404" if aid == friend_id else player_name(p))
        reason = "；".join(r.notes[:3]) if r.notes else "没有明显单项崩坏，主要由相对表现排序产生"
        good = "；".join(r.strength_notes[:2])
        if good:
            lines.append(f"- **{verdict_label(i)}：{who}（{r.hero}，{r.blame_pct:.0%}）**：{reason}。亮点：{good}。")
        else:
            lines.append(f"- **{verdict_label(i)}：{who}（{r.hero}，{r.blame_pct:.0%}）**：{reason}。")

    user = next((r for r in rows if int(r.player.get("account_id") or 0) == user_id), None)
    friend = next((r for r in rows if int(r.player.get("account_id") or 0) == friend_id), None)
    lines.append("")
    lines.append("### 你 vs 404")
    if user and friend:
        if user.blame_pct + 0.05 < friend.blame_pct:
            lines.append(f"**这场 404 的责任明显更大：{friend.blame_pct:.0%} vs 你的 {user.blame_pct:.0%}。**")
        elif friend.blame_pct + 0.05 < user.blame_pct:
            lines.append(f"**这场你的责任明显更大：{user.blame_pct:.0%} vs 404 的 {friend.blame_pct:.0%}。**")
        else:
            lines.append(f"**这场你们责任接近：你 {user.blame_pct:.0%}，404 {friend.blame_pct:.0%}。**")
    elif user or friend:
        lines.append("只有你们其中一人在败方，另一人在胜方，因此不做同队锅占比直接比较。")
    else:
        lines.append("这场败方没有检测到你或 404。")

    lines.append("")
    lines.append("> *“推断职责”仅用于评分权重，是按本场净资产/正补/GPM推断的资源职责，不等于真实分路。")
    lines.append("")
    return "\n".join(lines), blame_by_account


def main():
    ap = argparse.ArgumentParser(description="OpenDota 比赛锅分析")
    ap.add_argument("--match", type=int, help="只分析一场")
    ap.add_argument("--matches", type=int, nargs="+", help="分析指定多场")
    ap.add_argument("--user", type=int, default=DEFAULT_USER, help="你的 account_id")
    ap.add_argument("--friend", type=int, default=DEFAULT_FRIEND, help="朋友 account_id")
    ap.add_argument("--api-key", default=os.getenv("OPENDOTA_API_KEY"), help="可选 OpenDota API key")
    ap.add_argument("--refresh", action="store_true", help="忽略缓存重新拉取")
    args = ap.parse_args()

    if args.match:
        match_ids = [args.match]
    elif args.matches:
        match_ids = args.matches
    else:
        match_ids = DEFAULT_MATCHES

    print(f"你的账号：{args.user}")
    print(f"404账号：{args.friend}")
    print(f"比赛：{', '.join(map(str, match_ids))}")
    print()

    heroes = load_heroes(args.api_key)

    all_sections = []
    user_total = 0.0
    friend_total = 0.0
    user_games = 0
    friend_games = 0
    failures = []

    for idx, mid in enumerate(match_ids, 1):
        print(f"[{idx}/{len(match_ids)}] 拉取 {mid} …")
        try:
            m = fetch_match(mid, args.api_key, args.refresh)
            section, b = render_match(m, heroes, args.user, args.friend)
            all_sections.append(section)

            if args.user in b:
                user_total += b[args.user]
                user_games += 1
            if args.friend in b:
                friend_total += b[args.friend]
                friend_games += 1
        except Exception as e:
            failures.append((mid, str(e)))
            all_sections.append(f"## 比赛 {mid}\n\n**拉取/分析失败：** `{e}`\n")
        time.sleep(0.45)  # 温和一点，减少公共 API 限流风险

    header = [
        "# Dota 2 五场锅分析",
        "",
        f"- 你的 account_id：**{args.user}**",
        f"- 朋友 account_id：**{args.friend}**",
        f"- 比赛：{', '.join(map(str, match_ids))}",
        "",
        "## 综合结论",
        "",
    ]

    if user_games and friend_games:
        ua = user_total / user_games
        fa = friend_total / friend_games
        header.append(f"- 你：败局中平均锅占比 **{ua:.1%}**（{user_games} 场可比）")
        header.append(f"- 404：败局中平均锅占比 **{fa:.1%}**（{friend_games} 场可比）")
        if ua + 0.03 < fa:
            header.append(f"- **综合锅王：404**，平均比你高 **{fa-ua:.1%}**。")
        elif fa + 0.03 < ua:
            header.append(f"- **综合锅王：你**，平均比 404 高 **{ua-fa:.1%}**。")
        else:
            header.append("- **综合看你们俩责任接近，没有明显单方面锅王。**")
    else:
        header.append("- 可比败局不足，无法计算你 vs 404 的综合锅榜。")

    if failures:
        header.append("")
        header.append("### 拉取失败")
        for mid, err in failures:
            header.append(f"- {mid}: `{err}`")

    report = "\n".join(header) + "\n\n" + "\n".join(all_sections)
    REPORT_FILE.write_text(report, encoding="utf-8")

    print()
    print("=" * 72)
    print(report)
    print("=" * 72)
    print(f"\n报告已保存：{REPORT_FILE.resolve()}")
    print(f"原始 JSON 缓存：{CACHE_DIR.resolve()}")


if __name__ == "__main__":
    main()
