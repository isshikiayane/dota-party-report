import { escapeHtml as escape } from './views.js';

const pad = (n) => (n < 10 ? '0' + n : String(n));

function isSameTeam(record, ids) {
  if (!record?.players || !ids.length) return false;
  const first = record.players[ids[0]];
  if (!first) return false;
  return ids.every((id) => record.players[id] && record.players[id].radiant === first.radiant);
}

function wonMatch(record, id) {
  const row = record?.players?.[id];
  if (!row) return false;
  return row.radiant ? record.radiant_win === true : record.radiant_win === false;
}

function pctText(wins, total) {
  return total ? (wins / total * 100).toFixed(1) + '%' : '—';
}

/**
 * Pure, evidence-backed squad performance evaluation computed solely from
 * already-loaded OpenDota match records and stats (no extra network calls).
 */
export function buildSquadEvaluation(data, selectedIds, stats) {
  const ids = (selectedIds || []).map(String);
  const modeMap = { 2: '双黑', 3: '三黑', 4: '四黑', 5: '五黑' };
  const mode = modeMap[ids.length] || `${ids.length} 人组`;
  const games = (Array.isArray(data?.matches) ? data.matches : [])
    .filter((r) => isSameTeam(r, ids))
    .sort((a, b) => (Number(a.start_time) || 0) - (Number(b.start_time) || 0));

  if (!games.length || !stats?.games) {
    return { empty: true, mode, verdict: null, traits: [], cards: [] };
  }

  const total = games.length;
  const wins = games.filter((r) => wonMatch(r, ids[0])).length;
  const winrate = wins / total;
  const winratePct = winrate * 100;

  // 1. Recent momentum vs career baseline
  const recentSize = Math.min(20, total);
  const recentMatches = games.slice(-recentSize);
  const recentWins = recentMatches.filter((r) => wonMatch(r, ids[0])).length;
  const recentPct = recentWins / recentSize * 100;
  const delta = recentPct - winratePct;

  // 2. Pace buckets (<30m, 30-45m, >=45m)
  const buckets = [
    { key: 'fast', label: '快攻局', range: '< 30m', games: 0, wins: 0 },
    { key: 'mid', label: '常规局', range: '30–45m', games: 0, wins: 0 },
    { key: 'late', label: '膀胱局', range: '45m+', games: 0, wins: 0 },
  ];
  let radiantGames = 0, radiantWins = 0, direGames = 0, direWins = 0;
  let nightGames = 0, primeGames = 0, weekendGames = 0;
  let totalDuration = 0;

  for (const r of games) {
    const won = wonMatch(r, ids[0]);
    const dur = Number(r.duration) || 0;
    totalDuration += dur;
    const bucket = dur < 1800 ? buckets[0] : dur < 2700 ? buckets[1] : buckets[2];
    bucket.games += 1;
    if (won) bucket.wins += 1;

    if (r.players[ids[0]].radiant) { radiantGames += 1; if (won) radiantWins += 1; }
    else { direGames += 1; if (won) direWins += 1; }

    const ts = Number(r.start_time) || 0;
    if (ts > 0) {
      const dt = new Date(ts * 1000);
      const hr = dt.getHours();
      const day = dt.getDay();
      if (hr >= 22 || hr < 4) nightGames += 1;
      if (hr >= 19 && hr < 23) primeGames += 1;
      if (day === 0 || day === 6) weekendGames += 1;
    }
  }
  const avgMinutes = totalDuration / total / 60;
  const radiantPct = radiantGames ? radiantWins / radiantGames * 100 : null;
  const direPct = direGames ? direWins / direGames * 100 : null;

  // 3. Squad role division (K / D / A & KDA) + hero diversity
  const allHeroIds = new Set();
  const memberMetrics = ids.map((id) => {
    const player = data?.players?.[id] || { name: '账号 ' + id };
    let kills = 0, deaths = 0, assists = 0;
    const heroCounts = new Map();
    const heroWins = new Map();
    for (const r of games) {
      const p = r.players[id];
      kills += Number(p.kills) || 0;
      deaths += Number(p.deaths) || 0;
      assists += Number(p.assists) || 0;
      const hid = String(p.hero_id);
      allHeroIds.add(hid);
      heroCounts.set(hid, (heroCounts.get(hid) || 0) + 1);
      if (wonMatch(r, id)) heroWins.set(hid, (heroWins.get(hid) || 0) + 1);
    }
    let topHeroId = '', topCount = 0;
    for (const [hid, count] of heroCounts.entries()) {
      if (count > topCount) { topHeroId = hid; topCount = count; }
    }
    const heroName = data?.heroes?.[topHeroId]?.name || (topHeroId ? `英雄 #${topHeroId}` : '—');
    return {
      id,
      name: player.name || '账号 ' + id,
      avgKills: kills / total,
      avgDeaths: deaths / total,
      avgAssists: assists / total,
      kda: (kills + assists) / Math.max(1, deaths),
      uniqueHeroes: heroCounts.size,
      topHeroName: heroName,
      topHeroGames: topCount,
      topHeroShare: topCount / total,
      topHeroWinrate: topCount ? (heroWins.get(topHeroId) || 0) / topCount * 100 : 0,
    };
  });

  const byMax = (fn) => memberMetrics.reduce((best, item) => (!best || fn(item) > fn(best) ? item : best), null);
  const killLead = byMax((m) => m.avgKills);
  const assistLead = byMax((m) => m.avgAssists);
  const kdaLead = byMax((m) => m.kda);
  const deathLead = byMax((m) => m.avgDeaths);
  const specialist = byMax((m) => m.topHeroShare);
  const heroPoolLead = byMax((m) => m.uniqueHeroes);

  // 4. Overall verdict (evidence-backed, sample-aware)
  let verdictTitle, verdictBody, verdictTone;
  if (total < 10) {
    verdictTitle = '刚搭上线，样本还在积累';
    verdictBody = `目前仅查到 ${total} 场同队记录（${wins} 胜 ${total - wins} 负），一两场起伏就会明显拉动胜率，再多开几把轮廓会更清楚。`;
    verdictTone = 'neutral';
  } else if (total < 20) {
    verdictTitle = winratePct >= 55 ? '开局顺风，雏形不错' : '初具雏形，趋势待稳';
    verdictBody = `共 ${total} 场同队对局，胜率 ${winratePct.toFixed(1)}%。样本还偏轻，可先看英雄习惯与对局节奏。`;
    verdictTone = winratePct >= 55 ? 'positive' : 'neutral';
  } else if (winratePct >= 56 && delta >= 0) {
    verdictTitle = '胜率过硬，默契在线的上分车';
    verdictBody = `${total} 场稳定打出 ${winratePct.toFixed(1)}% 胜率，近期 ${recentSize} 场依旧保持 ${recentPct.toFixed(1)}%，这套 ${mode} 具备把优势兑现成胜场的默契。`;
    verdictTone = 'positive';
  } else if (winratePct >= 56) {
    verdictTitle = '底子扎实，近期略有回落';
    verdictBody = `长期 ${winratePct.toFixed(1)}% 胜率证明班底可靠，不过近 ${recentSize} 场回落至 ${recentPct.toFixed(1)}%，换换节奏或英雄池或许就能止跌。`;
    verdictTone = 'accent';
  } else if (winratePct >= 51) {
    verdictTitle = '稳中向好，正胜率常驻班底';
    verdictBody = `${total} 场累计净胜 ${wins - (total - wins)} 场（${winratePct.toFixed(1)}%），优势不算碾压，但长期下来一直站在赢面这一边。`;
    verdictTone = 'positive';
  } else if (winratePct >= 47 && delta >= 5) {
    verdictTitle = '长期五五开，近期手感正热';
    verdictBody = `生涯胜率 ${winratePct.toFixed(1)}% 旗鼓相当，最近 ${recentSize} 场拉到 ${recentPct.toFixed(1)}%（+${delta.toFixed(1)}%），正处在上升区间。`;
    verdictTone = 'positive';
  } else if (winratePct >= 47) {
    verdictTitle = '有来有回，胜负五五开';
    verdictBody = `${total} 场下来 ${wins} 胜 ${total - wins} 负（${winratePct.toFixed(1)}%），输赢交替但一直没散，是最典型的硬核兄弟局。`;
    verdictTone = 'accent';
  } else if (delta >= 5) {
    verdictTitle = '触底回暖，近期开始追分';
    verdictBody = `整体胜率 ${winratePct.toFixed(1)}% 仍在还债，但近 ${recentSize} 场赢下 ${recentWins} 场（${recentPct.toFixed(1)}%），磨合正在见效。`;
    verdictTone = 'accent';
  } else {
    verdictTitle = '逆风同行，胜负之外还有交情';
    verdictBody = `${total} 场整体胜率 ${winratePct.toFixed(1)}%，负场比胜场多 ${(total - wins) - wins} 场。不妨点开「近期状态」与单场复盘，定位关键转折点。`;
    verdictTone = 'negative';
  }

  // 5. Evidence-backed trait badges (up to 4)
  const traits = [];
  if (total >= 300) traits.push({ label: '铁打老车队', detail: `${total} 场`, tone: 'accent' });
  else if (total >= 80) traits.push({ label: '长期固定搭档', detail: `${total} 场`, tone: 'accent' });
  else if (total >= 25) traits.push({ label: '稳定黑店', detail: `${total} 场`, tone: 'neutral' });

  if (total >= 10) {
    if (delta >= 5) traits.push({ label: '状态升温', detail: `近${recentSize}场 +${delta.toFixed(1)}%`, tone: 'positive' });
    else if (delta <= -5) traits.push({ label: '近期承压', detail: `近${recentSize}场 ${delta.toFixed(1)}%`, tone: 'negative' });
  }

  if (buckets[2].games >= 5 && buckets[2].wins / buckets[2].games >= 0.55) {
    traits.push({ label: '膀胱局专家', detail: `45m+ ${pctText(buckets[2].wins, buckets[2].games)}`, tone: 'positive' });
  } else if (buckets[0].games >= 5 && buckets[0].wins / buckets[0].games >= 0.58) {
    traits.push({ label: '快攻平推流', detail: `<30m ${pctText(buckets[0].wins, buckets[0].games)}`, tone: 'positive' });
  } else if (avgMinutes >= 42 && total >= 8) {
    traits.push({ label: '大后期常客', detail: `场均 ${Math.round(avgMinutes)}m`, tone: 'neutral' });
  }

  if (radiantGames >= 5 && direGames >= 5 && Math.abs(radiantPct - direPct) >= 8) {
    if (radiantPct > direPct) traits.push({ label: '天辉战神', detail: `天辉 ${radiantPct.toFixed(0)}%`, tone: 'positive' });
    else traits.push({ label: '夜魇劲旅', detail: `夜魇 ${direPct.toFixed(0)}%`, tone: 'accent' });
  }

  const nightShare = nightGames / total;
  const primeShare = primeGames / total;
  const weekendShare = weekendGames / total;
  if (nightShare >= 0.4) traits.push({ label: '深夜开黑党', detail: `22–04点 ${Math.round(nightShare * 100)}%`, tone: 'accent' });
  else if (primeShare >= 0.45) traits.push({ label: '晚间黄金档', detail: `19–23点 ${Math.round(primeShare * 100)}%`, tone: 'neutral' });
  else if (weekendShare >= 0.55) traits.push({ label: '周末限定车', detail: `周末 ${Math.round(weekendShare * 100)}%`, tone: 'neutral' });

  if (specialist && specialist.topHeroShare >= 0.3 && specialist.topHeroGames >= 6) {
    traits.push({ label: '绝活坐镇', detail: `${specialist.topHeroName} ${Math.round(specialist.topHeroShare * 100)}%`, tone: 'accent' });
  } else if (total >= 20 && allHeroIds.size >= ids.length * 12) {
    traits.push({ label: '英雄海车队', detail: `共 ${allHeroIds.size} 英雄`, tone: 'positive' });
  }

  // Time habit summary
  const peakHabit = nightShare >= 0.4
    ? `深夜档主力（22:00–04:00 占 ${Math.round(nightShare * 100)}%）`
    : primeShare >= 0.45
      ? `晚间黄金档（19:00–23:00 占 ${Math.round(primeShare * 100)}%）`
      : weekendShare >= 0.55
        ? `周末集中开黑（周六/日占 ${Math.round(weekendShare * 100)}%）`
        : `开黑时段较分散（周末占 ${Math.round(weekendShare * 100)}%）`;

  return {
    empty: false,
    mode,
    total,
    verdict: { title: verdictTitle, body: verdictBody, tone: verdictTone },
    traits: traits.slice(0, 4),
    momentum: {
      recentSize,
      recentWins,
      recentLosses: recentSize - recentWins,
      recentPct: recentPct.toFixed(1),
      delta,
      deltaText: Math.abs(delta) < 0.05 ? '与生涯持平' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)}% vs 生涯`,
      tone: delta >= 5 ? 'positive' : delta <= -5 ? 'negative' : 'neutral',
      streakNote: `最长连胜 ${stats.streaks.win.length} 场 · 最长连败 ${stats.streaks.loss.length} 场`,
    },
    pace: {
      buckets: buckets.map((b) => ({
        ...b,
        share: Math.round(b.games / total * 100),
        winrateText: pctText(b.wins, b.games),
      })),
      radiantText: radiantGames ? `${radiantPct.toFixed(1)}%（${radiantGames} 场）` : '暂无',
      direText: direGames ? `${direPct.toFixed(1)}%（${direGames} 场）` : '暂无',
    },
    division: {
      killLead: { name: killLead.name, value: `${killLead.avgKills.toFixed(1)} 杀/场` },
      assistLead: { name: assistLead.name, value: `${assistLead.avgAssists.toFixed(1)} 助/场` },
      kdaLead: { name: kdaLead.name, value: `${kdaLead.kda.toFixed(2)} KDA` },
      deathNote: `阵亡最高为 ${deathLead.name}（${deathLead.avgDeaths.toFixed(1)} 死/场），先手与辅助位承伤偏高属正常分工。`,
    },
    chemistry: {
      totalHeroes: allHeroIds.size,
      heroPoolLead: { name: heroPoolLead.name, count: heroPoolLead.uniqueHeroes },
      specialist: specialist ? {
        name: specialist.name,
        heroName: specialist.topHeroName,
        games: specialist.topHeroGames,
        winrateText: specialist.topHeroWinrate.toFixed(0) + '%',
      } : null,
      habitText: peakHabit,
    },
  };
}

export function evaluationMarkup(evalData) {
  if (!evalData || evalData.empty) return '';
  const { verdict, traits, momentum, pace, division, chemistry, mode, total } = evalData;
  const traitChips = traits.length
    ? `<div class="trait-list" aria-label="队伍实证特征">${traits.map((t) => `<span class="trait-chip tone-${escape(t.tone)}"><b>${escape(t.label)}</b><small>${escape(t.detail)}</small></span>`).join('')}</div>`
    : '';

  const paceRows = pace.buckets.map((b) => `<div class="pace-row"><span>${escape(b.label)} <small>${escape(b.range)}</small></span><div class="bar" aria-hidden="true"><i style="width:${b.games ? Math.max(8, b.share) : 0}%"></i></div><b>${b.games ? `${b.games} 场 · ${escape(b.winrateText)}` : '0 场'}</b></div>`).join('');

  return `<section class="report-section squad-eval" aria-label="队伍评析">
    <div class="eval-head">
      <div><p class="eval-kicker">队伍评析 · ${escape(mode)}（${total} 场公开记录）</p><h2 class="eval-verdict tone-${escape(verdict.tone)}">${escape(verdict.title)}</h2></div>
    </div>
    <p class="eval-summary">${escape(verdict.body)}</p>
    ${traitChips}
    <div class="eval-grid">
      <article class="eval-card">
        <div class="eval-card-head"><span>近期势头</span><b class="eval-delta tone-${escape(momentum.tone)}">${escape(momentum.deltaText)}</b></div>
        <div class="eval-metric"><strong>${escape(momentum.recentPct)}<small>%</small></strong><span>近 ${momentum.recentSize} 场 · ${momentum.recentWins} 胜 ${momentum.recentLosses} 负</span></div>
        <p class="eval-foot">${escape(momentum.streakNote)}</p>
      </article>
      <article class="eval-card">
        <div class="eval-card-head"><span>节奏与阵营</span><span class="eval-tag">时长分布</span></div>
        <div class="pace-list">${paceRows}</div>
        <p class="eval-foot">天辉 ${escape(pace.radiantText)} · 夜魇 ${escape(pace.direText)}</p>
      </article>
      <article class="eval-card">
        <div class="eval-card-head"><span>队内分工</span><span class="eval-tag">场均实证</span></div>
        <dl class="division-list">
          <div><dt>核心火力</dt><dd><b>${escape(division.killLead.name)}</b><span>${escape(division.killLead.value)}</span></dd></div>
          <div><dt>团战引擎</dt><dd><b>${escape(division.assistLead.name)}</b><span>${escape(division.assistLead.value)}</span></dd></div>
          <div><dt>效率支点</dt><dd><b>${escape(division.kdaLead.name)}</b><span>${escape(division.kdaLead.value)}</span></dd></div>
        </dl>
        <p class="eval-foot">${escape(division.deathNote)}</p>
      </article>
      <article class="eval-card">
        <div class="eval-card-head"><span>英雄与习惯</span><span class="eval-tag">共 ${chemistry.totalHeroes} 位英雄</span></div>
        <dl class="division-list">
          <div><dt>最高频招牌</dt><dd><b>${escape(chemistry.specialist.name)}</b><span>${escape(chemistry.specialist.heroName)} ${chemistry.specialist.games} 场（${escape(chemistry.specialist.winrateText)}）</span></dd></div>
          <div><dt>英雄池最广</dt><dd><b>${escape(chemistry.heroPoolLead.name)}</b><span>${chemistry.heroPoolLead.count} 位不同英雄</span></dd></div>
        </dl>
        <p class="eval-foot">${escape(chemistry.habitText)}</p>
      </article>
    </div>
    <p class="eval-disclaimer">以上评析由已拉取的公开战绩自动归纳，非官方评级，仅供车队复盘参考。</p>
  </section>`;
}

export function formatBoardTitle(text, kind) {
  const raw = String(text || '');
  if (!raw || raw.includes('场次太少')) return '样本待补充（至少需 2 场有效对局）';
  if (raw.includes('差不多')) return '队内发挥接近，暂无明显差距';
  if (kind === 'contribution') return raw.replace(/^这车大腿\s*·\s*/, '领跑 · ');
  return raw.replace(/^失分最多\s*·\s*/, '重点关注 · ');
}

export function formatStabilityText(stabilityObj) {
  if (!stabilityObj) return '—';
  if (stabilityObj.available && stabilityObj.score != null) return `${stabilityObj.score}/100`;
  return '样本不足';
}

/**
 * Aggregates per-match player reviews in the analyzed window into concise,
 * non-repetitive metric pills and a single short takeaway line.
 */
export function buildMemberFormSummary(reviews, playerId, row) {
  const id = String(playerId || '');
  const list = Array.isArray(reviews) ? reviews : [];
  let partSum = 0, partN = 0;
  let dmgSum = 0, dmgN = 0;
  let towerSum = 0, towerN = 0;
  let gpmSum = 0, gpmN = 0;
  const roles = { core: 0, flex: 0, support: 0 };

  for (const rev of list) {
    if (!rev?.eligible) continue;
    let found = null;
    for (const team of rev.teams || []) {
      found = (team.players || []).find((p) => String(p.accountId || '') === id);
      if (found) break;
    }
    if (!found) continue;
    if (typeof found.participation === 'number' && Number.isFinite(found.participation)) { partSum += found.participation; partN += 1; }
    if (typeof found.damageShare === 'number' && Number.isFinite(found.damageShare)) { dmgSum += found.damageShare; dmgN += 1; }
    if (typeof found.towerShare === 'number' && Number.isFinite(found.towerShare)) { towerSum += found.towerShare; towerN += 1; }
    if (typeof found.gpm === 'number' && Number.isFinite(found.gpm)) { gpmSum += found.gpm; gpmN += 1; }
    const rk = found.roleKind || (String(found.role || '').includes('辅助') ? 'support' : String(found.role || '').includes('三号位') ? 'flex' : 'core');
    if (rk in roles) roles[rk] += 1;
  }

  const pills = [];
  const roleTotal = roles.core + roles.flex + roles.support;
  if (roleTotal) {
    const dominant = roles.core >= roles.support && roles.core >= roles.flex
      ? '常打核心'
      : roles.support >= roles.core && roles.support >= roles.flex
        ? '常打辅助'
        : '多面摇摆';
    pills.push(dominant);
  }
  const avgPart = partN ? Math.round(partSum / partN * 100) : null;
  const avgDmg = dmgN ? Math.round(dmgSum / dmgN * 100) : null;
  const avgTower = towerN ? Math.round(towerSum / towerN * 100) : null;
  const avgGpm = gpmN ? Math.round(gpmSum / gpmN) : null;

  if (avgPart != null) pills.push(`场均参战 ${avgPart}%`);
  if (avgDmg != null) pills.push(`场均输出 ${avgDmg}%`);
  if (avgTower != null && avgTower >= 22) pills.push(`场均推塔 ${avgTower}%`);
  else if (avgGpm != null) pills.push(`场均 GPM ${avgGpm}`);

  let takeaway = '综合本窗口已解析场次的平均攻防表现。';
  if (avgPart != null && avgPart >= 62 && avgDmg != null && avgDmg >= 25) takeaway = '参战与输出双线拉满，团战存在感强。';
  else if (avgPart != null && avgPart >= 62) takeaway = '团战参战积极，节奏衔接紧密。';
  else if (avgDmg != null && avgDmg >= 28 && avgTower != null && avgTower >= 25) takeaway = '核心输出与推塔转化都很扎实。';
  else if (avgDmg != null && avgDmg >= 28) takeaway = '主要火力输出点，伤害占比突出。';
  else if (avgTower != null && avgTower >= 28) takeaway = '推进效率亮眼，拆塔贡献突出。';
  else if (row?.winStability?.available && row.winStability.score >= 82) takeaway = '赢局发挥稳健，少有大起大落。';
  else if (row?.pressure != null && row.pressure >= 55) takeaway = '败局承压偏高，可点下方场次细看复盘。';

  return { pills: pills.slice(0, 4), takeaway };
}

/**
 * Collector-grade theme-adaptive share poster markup.
 * Never outputs account IDs; preserves the mandatory 64px bottom watermark safe zone.
 */
export function shareCardMarkup(stats, evalData, renderPortrait) {
  const mode = evalData?.mode || `${stats.members.length} 人组`;
  const winPct = stats.games ? (stats.wins / stats.games * 100) : 0;
  const heroByMember = new Map((stats.heroColumns || []).map((col) => [String(col.id), col.heroes?.[0] || null]));
  const verdictBlock = evalData && !evalData.empty
    ? `<div class="card-verdict"><strong class="tone-${escape(evalData.verdict.tone)}">${escape(evalData.verdict.title)}</strong>${evalData.traits.length ? `<div class="card-traits">${evalData.traits.slice(0, 3).map((t) => `<span class="card-trait tone-${escape(t.tone)}">${escape(t.label)}</span>`).join('')}</div>` : ''}</div>`
    : '';
  const thirdStatLabel = evalData && !evalData.empty ? `近 ${evalData.momentum.recentSize} 场` : '场均时长';
  const thirdStatValue = evalData && !evalData.empty ? `${evalData.momentum.recentPct}%` : stats.averageText.replace(' / 局', '');

  return `<div class="card-head">
      <div class="card-brand-lockup">
        <svg viewBox="0 0 36 36" aria-hidden="true"><path d="m8 26 10-17 10 17Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="8" cy="26" r="3.6" fill="currentColor"/><circle cx="18" cy="9" r="3.6" fill="currentColor"/><circle cx="28" cy="26" r="3.6" fill="currentColor"/></svg>
        <div><span>遗迹数计</span><small>DOTA 2 · SQUAD DOSSIER</small></div>
      </div>
      <span class="card-mode-badge">${escape(mode)} · 档案</span>
    </div>
    ${verdictBlock}
    <div class="card-kpi-panel">
      <div class="card-kpi-top">
        <div class="record-total"><strong>${stats.games.toLocaleString()}</strong><span>场共同对局</span></div>
        <div class="card-winrate"><strong class="${winPct >= 50 ? 'win' : ''}">${escape(stats.winrateText.replace('%', ''))}<small>%</small></strong><span>${stats.wins.toLocaleString()} 胜 / ${stats.losses.toLocaleString()} 负</span></div>
      </div>
      <div class="card-balance" aria-hidden="true"><i style="width:${winPct}%"></i></div>
      <div class="card-mini-stats">
        <div><span>并肩时长</span><b>${escape(stats.hoursText.replace(/h$/, ''))}<small>h</small></b></div>
        <div><span>最长连胜</span><b class="win">${stats.streaks.win.length}<small> 场</small></b></div>
        <div><span>${escape(thirdStatLabel)}</span><b>${escape(thirdStatValue)}</b></div>
      </div>
    </div>
    <div class="card-squad">
      <div class="card-squad-head"><span>参战阵容</span>${evalData && !evalData.empty ? `<small>共 ${evalData.chemistry.totalHeroes} 位英雄</small>` : ''}</div>
      <div class="card-roster" style="--card-members:${stats.members.length}">${stats.members.map((person) => {
        const topHero = heroByMember.get(String(person.id));
        const heroTag = topHero ? `<small class="card-hero-tag">${escape(topHero.name)} · ${topHero.games}场</small>` : '';
        return `<div class="card-member">${renderPortrait(person)}<span class="card-member-name">${escape(person.name)}</span>${heroTag}</div>`;
      }).join('')}</div>
    </div>
    <div class="card-footer">
      <p class="card-date">${escape(stats.firstText)} — ${escape(stats.latestText)}</p>
      <small class="card-source">OpenDota 公开同队记录 · 非官方评级与组队统计 · 不含账号 ID</small>
    </div>
    <div class="watermark-space" aria-hidden="true"></div>`;
}

export function pad2(n) { return pad(n); }
