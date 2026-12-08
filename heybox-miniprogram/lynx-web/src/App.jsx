import { root, useState, useMemo, useRef, useInitData, useEffect } from '@lynx-js/react';
import tokens from '../../../design/tokens.json';
import report from '../../src/generated/report.js';
import power from '../../src/generated/power.js';
import blame from '../../src/generated/blame.js';
import analysis from '../../src/generated/analysis.js';
import { normalizeIds, errorText } from '../../src/api.js';
import { createDataService } from './data.js';
import { translate, translateHero, translateMessage } from './i18n.js';
import './style.css';

const tabs = [['overview', '开黑概览'], ['performance', '最近表现'], ['history', '对局记录'], ['heroes', '常用英雄'], ['review', '单场复盘'], ['share', '分享档案']];
function Action({ children, onTap, secondary = false, disabled = false, label, navigation, ripple = false }) {
  return <view className={'button ' + (secondary ? 'secondary ' : '') + (disabled ? 'disabled' : '')} data-navigation={disabled ? undefined : navigation} data-ripple={ripple ? "true" : undefined} accessibility-element accessibility-role="button" accessibility-label={label || (Array.isArray(children) ? children.join('') : String(children))} bindtap={disabled ? undefined : onTap}><text>{children}</text></view>;
}
function Metric({ value, label, note }) { return <view className="metric"><text className="caption">{label}</text><text className="metric-value">{value}</text><text className="muted">{note}</text></view>; }
function App() {
  const init = useInitData();
  const [language, setLanguage] = useState(init.language === 'en' ? 'en' : 'zh');
  const t = value => translate(value, language);
  const heroName = value => translateHero(value, language);
  const reducedMotion = init.reduceMotion;
  const [data, setData] = useState(null), [selected, setSelected] = useState([]), [tab, setTab] = useState('overview');
  const owner = init.steamId || '';
  const [friends, setFriends] = useState([]), [picked, setPicked] = useState([]), [search, setSearch] = useState('');
  const [friendPage, setFriendPage] = useState(1);
  const filteredFriends = friends.filter(f => (f.name+' '+f.steamId).toLowerCase().includes(search.toLowerCase()));
  const friendPages = Math.max(1, Math.ceil(filteredFriends.length / 10));
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(init.authError || ''), [consent, setConsent] = useState(false);
  const [review, setReview] = useState(null), [matchId, setMatchId] = useState(''), [page, setPage] = useState(1);
  const service = useRef(null);
  const [target, setTarget] = useState(5), [reviews, setReviews] = useState([]), [failures, setFailures] = useState([]), [details, setDetails] = useState([]);
  const windowData = data ? power.buildWindow(data, selected, target) : null;
  const board = data ? power.buildBoard({ data, selectedIds: selected, window: windowData, reviews, failures }) : null;
  const losses = data ? blame.buildBlameReport({ selectedIds: selected, details: details.filter(d => { const r = analysis.buildMatchReview(d, selected, data.heroes); return r.eligible && r.outcome === 'loss'; }), heroes: data.heroes }) : null;
  const stats = useMemo(() => data ? report.buildStats(data, selected) : null, [data, selected]);
  const theme = Object.fromEntries(Object.entries(tokens.color).map(([key, value]) => [key, value[init.dark ? 'dark' : 'light']]));
  for (const key of ['canvas', 'surface', 'raised']) theme['--'+key] = theme['--web-'+key];
  for (const [key, value] of Object.entries(tokens.static || {})) theme[key] = typeof value === 'object' ? value.web : value;
  function api() { 'background only'; return service.current ||= createDataService(init.origin); }
  function resetAnalysis() { 'background only'; setReviews([]); setFailures([]); setDetails([]); }
  async function loadFriends() {
    'background only'; if (busy) return; setBusy(true); setMessage('正在读取公开好友…');
    try { const result = await api().friends(owner); setFriends(result.friends); setFriendPage(1); setPicked([]); setMessage(result.friends.length ? `已读取 ${result.friends.length} 位好友。` : '没有读取到公开好友，请检查 Steam 隐私设置。'); }
    catch (error) { setMessage(errorText(error)); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (owner) loadFriends();
  }, [owner]);
  useEffect(() => { if (init.authError) setMessage(init.authError); }, [init.authError]);
  function pick(id) { 'background only'; if (busy) return; setPicked(old => old.includes(id) ? old.filter(x => x !== id) : old.length < 4 ? [...old, id] : old); }
  async function query() {
    'background only'; if (busy) return;
    try {
      if (!owner) throw new Error('请先登录 Steam。');
      const values = normalizeIds([owner, ...picked]);
      if (!consent) throw new Error('请先确认公开数据查询说明。');
      setBusy(true); setMessage('正在读取公开战绩…');
      const result = await api().report(values, false, setMessage);
      resetAnalysis(); setData(result); setSelected(values); setReview(null); setTab('overview'); setPage(1); setMessage('');
    } catch (error) { setMessage(errorText(error)); } finally { setBusy(false); }
  }
  function toggle(id) { 'background only'; if (busy) return; setSelected(old => old.includes(id) ? old.length > 2 ? old.filter(x => x !== id) : old : [...old, id]); setPage(1); setReview(null); resetAnalysis(); }
  async function openMatch(id) {
    'background only'; if (busy) return; setBusy(true); setMessage('正在读取单场复盘…');
    try { const detail = await api().match(id); if (!detail) throw new Error('此场完整详情暂不可用，请选择其他对局。'); setReview(analysis.buildMatchReview(detail, selected, data?.heroes || {})); setTab('review'); setMessage(''); }
    catch (error) { setMessage(errorText(error)); } finally { setBusy(false); }
  }
  async function analyzeWindow() {
    'background only'; if (busy) return; setBusy(true); resetAnalysis();
    const collected = [], failed = [], raw = [];
    try {
      for (const [i, record] of windowData.records.entries()) {
        setMessage(`正在分析 ${i + 1} / ${windowData.records.length} 场…`);
        try {
          const detail = await api().match(record.match_id);
          if (!detail) throw new Error('此场完整详情暂不可用。');
          raw.push(detail); collected.push(analysis.buildMatchReview(detail, selected, data.heroes));
        } catch (error) {
          failed.push({ matchId: String(record.match_id), message: errorText(error) });
          if (error.status === 429 || ['PERMISSION_DENIED', 'PERMISSION_NOT_IN_SNAPSHOT'].includes(error.code)) break;
        }
        if (i + 1 < windowData.records.length) await new Promise(resolve => setTimeout(resolve, 1100));
      }
      setReviews(collected); setFailures(failed); setDetails(raw); setMessage(failed.length ? `有 ${failed.length} 场详情未读取，结果仅基于成功读取的记录。` : '分析完成。');
    } finally { setBusy(false); }
  }
  const matches = data ? data.matches.filter(m => selected.every(id => m.players[id]) && selected.every(id => m.players[id].radiant === m.players[selected[0]].radiant)).sort((a,b) => b.start_time-a.start_time) : [];
  return <scroll-view className={"page "+(init.narrow?"compact ":"")+(init.mobile?"mobile ":"")+(reducedMotion?"reduce-motion":"")} data-language={language} scroll-orientation="vertical" style={theme}>
    <view className="shell">
      <view className="header">
        <view className="scroll-progress" accessibility-elements-hidden/>
        <view className="brand"><image className="brand-symbol" src="/art/sigil.svg" accessibility-elements-hidden/><text className="brand-name">{t("遗迹数计")}</text><text className="brand-game">DOTA 2</text></view>
        <view className="header-actions"><Action secondary label={language === "zh" ? "Switch to English" : "切换为中文"} onTap={() => { 'background only'; setLanguage(language === "zh" ? "en" : "zh"); }}>{language === "zh" ? "English" : "中文"}</Action>{owner && <Action secondary navigation="logout" disabled={busy}>{t("退出登录")}</Action>}</view>
      </view>
      {!owner ? <view className="login-layout">
        <view className="login-copy"><text className="login-game">Dota 2</text><text className="login-title">{t("你们的")}{'\n'}{t("开黑档案。")}</text><text className="login-description">{t("选上 Steam 好友，回看共同战绩、常用英雄与单场表现。")}</text><view className="login-action"><Action navigation="login">{t("通过 Steam 登录")}</Action></view><text className="muted login-security">{t("在 Steam 官方页面登录，无需在这里输入密码。")}</text></view>
        <view className="login-art" accessibility-elements-hidden><image className="battlefield" src={init.dark ? "/art/ancient-dark.svg" : "/art/ancient-light.svg"} mode="aspectFit"/></view>
      </view> : !data ? <view className="selection-page">
        <view className="page-heading"><view><text className="caption">{t("Steam 已连接")} · {owner}</text><text className="title">{t("这次和谁一起看？")}</text><text className="lead">{t("选择 1–4 位好友，查看你们的共同对局。")}</text></view><Action secondary onTap={loadFriends} disabled={busy}>{t("刷新好友")}</Action></view>
        <view className="selection-layout"><view className="friend-directory">
          <view className="directory-toolbar"><text className="section-title">{t("Steam 好友")}</text><input className="input search-input" placeholder={t("搜索好友昵称或 ID")} value={search} maxlength={100} bindinput={e => { 'background only'; setSearch(e.detail.value); setFriendPage(1); }}/></view>
          <view className="friend-grid">{filteredFriends.slice((friendPage-1)*10, friendPage*10).map(f => <view key={f.steamId} className={'friend '+(picked.includes(f.steamId)?'chosen':'')} accessibility-role="button" accessibility-label={t("选择好友 ")+f.name} bindtap={() => { 'background only'; pick(f.steamId); }}><view className="friend-card"><view className="friend-avatar"><text>{f.name.slice(0,1)}</text>{f.avatar && <image className="friend-avatar-image" src={f.avatar} mode="aspectFit" accessibility-elements-hidden binderror={e => { 'background only'; setFriends(old => old.map(person => person.steamId === f.steamId ? {...person, avatar: ''} : person)); }}/>}</view><view className="grow"><text className="friend-name">{f.name}</text><text className="muted">{f.steamId}</text></view><text className="selection-mark">{picked.includes(f.steamId)?'✓':'+'}</text></view></view>)}</view>
          {!friends.length && <view className="empty-state"><text className="section-title">{busy?t("正在读取公开好友…"):t("暂未读取到好友")}</text><text className="muted">{t("好友列表需要设为公开；读取失败时可以重新刷新。")}</text></view>}
          {friends.length > 0 && !filteredFriends.length && <view className="empty-state"><text>{t("没有匹配的好友")}</text><text className="muted">{t("换个昵称或 ID 搜索，已选队友会保留。")}</text></view>}
          <view className="form-row directory-note"><Action secondary disabled={friendPage===1} onTap={() => { 'background only'; setFriendPage(friendPage-1); }}>{t("上一页")}</Action><text>{friendPage} / {friendPages}</text><Action secondary disabled={friendPage>=friendPages} onTap={() => { 'background only'; setFriendPage(friendPage+1); }}>{t("下一页")}</Action><text className="muted">{t("每页 10 位好友 · 共 ")}{filteredFriends.length}</text></view>
        </view><view className="party-summary"><text className="section-title">{t("本次队伍")}</text><text className="muted">{t("你已自动加入")}</text><view className="party-owner"><text>{t("你")}</text><text className="muted">{owner}</text></view>
          {picked.map(id => <view key={id} className="picked-row" accessibility-role="button" accessibility-label={t("移除队友 ")+(friends.find(f => f.steamId===id)?.name || id)} bindtap={() => { 'background only'; pick(id); }}><text className="grow">{friends.find(f => f.steamId===id)?.name || id}</text><text>×</text></view>)}
          {!picked.length && <text className="party-hint muted">{t("从左侧选择队友，最多 4 位。")}</text>}
          <text className="caption space-top">{t("已选 ")}{picked.length} / 4</text><view className={'consent '+(consent?'chosen':'')} accessibility-role="checkbox" accessibility-label={t("确认公开数据查询说明")} bindtap={() => { 'background only'; setConsent(!consent); }}><text className="check">{consent?'✓':'□'}</text><text className="grow muted">{t("已获好友同意，通过本工具服务器查询这些账号的公开战绩。无需密码，结果可能不完整。")}</text></view><Action ripple onTap={query} disabled={busy || !picked.length}>{busy?t("正在查询…"):t("查看开黑档案")}</Action>
        </view></view>
      </view> : <view className="archive-page">
        <view className="page-heading"><view><text className="caption">{t("公开记录 · 同场同队")}</text><text className="title">{t("开黑档案")}</text><text className="muted">{t(stats.firstText)} — {t(stats.latestText)}</text></view><Action secondary disabled={busy} onTap={() => { 'background only'; setData(null); setMessage(''); }}>{t("重新选择队友")}</Action></view>
        <view className="archive-members"><text className="muted">{t("本次成员 · 至少保留两人")}</text><view className="member-list">{data.ids.map(id => <view key={id} className={'member '+(selected.includes(id)?'chosen':'')} accessibility-role="button" accessibility-label={t("统计成员 ")+data.players[id].name} bindtap={() => { 'background only'; toggle(id); }}><text>{data.players[id].name}</text><text className="selection-mark">{selected.includes(id)?'✓':'+'}</text></view>)}</view></view>
        <view className="archive-workspace"><view className="tabs">{tabs.map(([key,label]) => <view key={key} className={'tab '+(tab===key?'active':'')} accessibility-role="button" accessibility-label={t(label)} bindtap={() => { 'background only'; setTab(key); }}><text>{t(label)}</text></view>)}</view>
          <view className={"report-body "+(tab==='overview'?"dashboard":"")} >
          {tab==='overview' && <><view className="totals"><Metric value={stats.games} label={t("场共同对局")} note={t(`${stats.wins} 胜 / ${stats.losses} 负`)}/><Metric value={stats.winrateText} label={t("共同胜率")} note={t("同场同队口径")}/><Metric value={stats.hoursText} label={t("一起游戏")} note={t(stats.averageText)}/></view><view className="panel years-panel"><text className="section-title">{t("历年开黑")}</text>{stats.years.map(year => <view key={year.year} className="year-row"><text>{year.year}</text><view className="bar-track"><view className="bar" style={{width:year.width+'%'}}/></view><text>{t(`${year.games} 场`)}</text><text className="muted">{year.winrate}</text></view>)}{!stats.games && <text className="muted">{t("这个组合还没有共同对局，试试调整成员。")}</text>}<view className="form-row space-top"><text className="muted">{t("最长连胜 ")}{t(`${stats.streaks.win.length} 场`)}</text><text className="muted">{t("最长连负 ")}{t(`${stats.streaks.loss.length} 场`)}</text></view></view><view className="note"><text>{t("当前公开快照共 ")}{stats.sharedRecords}{t(" 条共同记录；对立阵营记录不计入共同胜负。公开记录可能缺失。")}</text></view></>}
          {tab==='performance' && <view className="panel"><text className="section-title">{t("最近表现")}</text><view className="form-row">{[5,20,50].map(n => <Action key={n} secondary={target!==n} disabled={busy} onTap={() => { 'background only'; setTarget(n); resetAnalysis(); }}>{t("最近 ")}{t(`${n} 场`)}</Action>)}<Action ripple disabled={busy || !windowData.records.length} onTap={analyzeWindow}>{busy?t("正在分析…"):t("开始分析")}</Action></view><text className="note-text space-top">{t("赢局贡献分越高越好，败局短板分越低越好。均为非官方 0–100 分；队内占比不是责任占比，具体得看录像。")}</text><text className="muted">{t(board.rangeText)} · {t(board.progressText)}</text>{board.rows.map(row => <view className="performance-row" key={row.id}><text className="section-title">{row.name}</text><view className="form-row"><Metric value={row.contribution==null?'—':row.contribution} label={t("赢局贡献分 / 100")} note={t(row.contributionDenominatorText)}/><Metric value={row.pressure==null?'—':row.pressure} label={t("败局短板分 / 100")} note={t(row.pressureDenominatorText)}/></view><text className="muted">{row.effectiveSamples}{t(" 场有效样本 · ")}{t(row.stabilityText)}</text></view>)}{!!losses.matches.length && <><text className="section-title space-top">{t("输的这几把")}</text><text className="muted">{t("按本场数据推算失分占比，不是责任判定。")}</text>{losses.matches.map(m => <view key={m.matchId} className="performance-row"><text>{m.matchId} · {m.scoreText}</text>{m.rows.map(row => <view key={row.accountId} className="review-row"><view className="grow"><text>{data.players[row.accountId]?.name || row.name}</text><text className="muted">{heroName(row.heroName)} · {row.kda}</text></view><text>{row.blamePctText}</text></view>)}</view>)}</>}</view>}
          {(tab==='history' || (!init.mobile && tab==='overview')) && <view className="panel history-panel"><text className="section-title">{t("对局记录 / ")}{t(`${matches.length} 场`)}</text>{matches.slice(tab==='overview'?0:(page-1)*15,tab==='overview'?5:page*15).map(m => { const win=m.radiant_win===m.players[selected[0]].radiant; return <view key={m.match_id} className="match-row" accessibility-role="button" accessibility-label={t("复盘 ")+m.match_id} bindtap={() => { 'background only'; openMatch(m.match_id); }}><text className={win?'positive':'negative'}>{win?t("胜利"):t("失利")}</text><view className="grow"><text>{report.formatDate(m.start_time,true)}</text><text className="muted">{m.match_id}</text></view><text>{report.formatDuration(m.duration)}</text><text className="muted">{t("复盘")}</text></view>; })}{matches.length===0 && <text className="muted">{t("没有共同对局，调整成员后再看。")}</text>}<view className="form-row space-top"><Action secondary disabled={page===1 || tab==='overview'} onTap={() => { 'background only'; setPage(page-1); }}>{t("上一页")}</Action><text>{page} / {Math.max(1,Math.ceil(matches.length/15))}</text><Action secondary disabled={page*15>=matches.length || tab==='overview'} onTap={() => { 'background only'; setPage(page+1); }}>{t("下一页")}</Action></view></view>}
          {(tab==='heroes' || (!init.mobile && tab==='overview')) && <view className="hero-columns">{stats.heroColumns.map(column => <view key={column.id} className="panel hero-column"><text className="section-title">{column.name}</text>{column.heroes.slice(0,tab==='overview'?3:column.heroes.length).map(hero => <view key={hero.key} className="hero-row"><view className="hero-thumb-frame" data-hero-src={hero.image} accessibility-role="img" accessibility-label={heroName(hero.name)}/><view className="grow"><text>{heroName(hero.name)}</text><text className="muted">{hero.avg} · K / D / A</text></view><view><text>{t(`${hero.games} 场`)}</text><text className="muted">{hero.winrate}</text></view></view>)}{!column.heroes.length && <text className="muted">{t("暂无英雄记录")}</text>}</view>)}</view>}
          {tab==='review' && <view className="panel"><text className="section-title">{t("单场复盘")}</text><view className="form-row"><input className="input grow" placeholder={t("输入比赛 ID")} value={matchId} maxlength={20} bindinput={e => { 'background only'; setMatchId(e.detail.value); }}/><Action disabled={busy} onTap={() => { 'background only'; openMatch(matchId); }}>{t("查看复盘")}</Action></view>{!review && <text className="muted">{t("从对局记录选择一场，或输入比赛 ID。")}</text>}{review && <><text className="review-score">{t(review.winnerText)} · {review.scoreText}</text><text className="muted">{t(review.dateText)} · {t(review.durationText)}</text><text className="muted">{t(review.selected.text)}</text><text className="note-text">{t("非官方评分，仅比较数据；队内占比不是责任占比，具体得看录像。")}{t(review.quality.text)}</text>{review.teams.map(team => <view key={team.side}><text className="section-title space-top">{t(team.sideText)} · {t(team.resultText)}</text>{team.players.map((p,i) => <view className="review-row" key={p.accountId || i}><view className="grow"><text>{p.accountId && p.name ? p.name : t(p.name) || heroName(p.heroName) || t("玩家")}</text><text className="muted">{heroName(p.heroName)} · {t(p.kda)}</text></view><text className="muted">{t(p.contributionText) || t("数据不足")}</text></view>)}</view>)}</>}</view>}
          {tab==='share' && <view className="panel"><text className="section-title">{t("分享开黑档案")}</text><text className="muted">{t("可截图保存下方档案，卡片保留数据来源。")}</text><view className="share-card" style={Object.fromEntries(Object.entries(tokens.color).map(([key,value]) => [key,value.dark]))}><text className="caption">{t("遗迹数计 · 开黑档案")}</text><text className="share-title">{t("一起打过 ")}{t(`${stats.games} 场`)}</text><text className="share-names">{stats.names.join(' / ')}</text><view className="form-row"><Metric value={stats.winrateText} label={t("共同胜率")} note={t(`${stats.wins} 胜 / ${stats.losses} 负`)}/><Metric value={stats.hoursText} label={t("一起游戏")} note={t("同场同队")}/></view><text>{t(stats.firstText)} — {t(stats.latestText)}</text><text className="muted space-top">{t("OpenDota 公开记录 · 非官方工具")}</text></view></view>}
          </view></view>
      </view>}
      {!owner && <view className="capabilities">
        <view className="capability"><text className="section-title">{t("共同战绩")}</text><text className="muted">{t("胜负、时长与历年走势，只看同场同队。")}</text></view>
        <view className="capability"><text className="section-title">{t("常用英雄")}</text><text className="muted">{t("看看一起开黑时，各自最熟悉的英雄。")}</text></view>
        <view className="capability"><text className="section-title">{t("单场复盘")}</text><text className="muted">{t("回到某一局，查看双方阵容与数据表现。")}</text></view>
      </view>}
      {!!message && <view className="notice" accessibility-live-region="polite"><text>{translateMessage(message, language)}</text></view>}
      <view className="footer"><text className="muted">{t("OpenDota 公开记录 · 非官方工具")}</text><text className="muted">{t("每个账号最多读取 5000 场，公开记录可能不完整。")}</text></view>
    </view>
  </scroll-view>;
}
root.render(<App/>);
