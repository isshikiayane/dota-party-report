import hbSDK from '@heybox/hb-sdk';
import './styles.css';
import './responsive.css';
import report from './generated/report.js';
import power from './generated/power.js';
import analysis from './generated/analysis.js';
import blame from './generated/blame.js';
import account from './generated/account.js';
import { createApi, errorText } from './api.js';
import { readUserFriends } from './friends.js';
import config from './config.js';
import { openDotaUrl, avatarUrl } from './network.js';
import { escapeHtml as escape, summaryMarkup } from './views.js';
import { buildSquadEvaluation, evaluationMarkup, formatBoardTitle, formatStabilityText, buildMemberFormSummary, shareCardMarkup } from './evaluation.js';

const $ = (selector) => document.querySelector(selector);
const isBrowser = import.meta.env.VITE_TARGET === 'web';
const api = createApi((request) => hbSDK.network.request(isBrowser ? request : { ...request, url: openDotaUrl(request.url) }));
const state = { data: null, selected: [], busy: false, reviews: [], failures: [], details: [], target: 5, page: 1, pageCount: 1, view: 'overview' };
const steam = { owner: '', friends: [], selected: new Set() };
const friendsEndpoint = isBrowser ? '/api/steam/friends' : config.serviceBaseUrl + '/api/steam/friends';
let friendsEpoch = 0;

const asset = (url) => {
  if (url?.startsWith('/assets/')) return import.meta.env.BASE_URL + url.slice(1);
  return /^https:\/\/avatars\.steamstatic\.com\/[a-zA-Z0-9_.-]+$/.test(url || '') ? (isBrowser ? url : avatarUrl(url)) : '';
};
const portrait = (person) => {
  const url = asset(person.avatar);
  return `<span class="avatar">${url ? `<img src="${escape(url)}" alt="" loading="lazy">` : escape(person.name?.slice(0, 1) || '?')}</span>`;
};
const section = (title, content) => `<section class="report-section"><h2>${title}</h2>${content}</section>`;
const chevron = '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const formatQualityText = (text) => String(text || '')
  .replace('双方十个人的数据齐了，这把可以算分。', '十人赛后数据完整，已计入评分。')
  .replace('这场数据不全，只作展示，不计入评分。', '部分赛后字段缺失，本场仅作展示，不计入评分。');
const formatProgressText = (text) => String(text || '').replace('已算', '已解析');

const viewScroll = {};
const viewOrder = ['overview', 'analysis', 'history'];
function selectView(view, dir = '') {
  state.view = view;
  document.querySelectorAll('[data-view]').forEach((button) => {
    const selected = button.dataset.view === view;
    button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
    const panel = $('#view-' + button.dataset.view);
    panel.hidden = !selected;
    if (selected) {
      if (dir) panel.setAttribute('data-dir', dir);
      else panel.removeAttribute('data-dir');
      observeReveals(panel);
    }
  });
}
function switchView(view) {
  if (view === state.view) return;
  const dir = viewOrder.indexOf(view) > viewOrder.indexOf(state.view) ? 'next' : 'prev';
  const tabs = $('.view-tabs');
  const top = $('#view-' + state.view).getBoundingClientRect().top + window.scrollY - tabs.offsetHeight - parseFloat(getComputedStyle(tabs).top);
  viewScroll[state.view] = Math.max(0, window.scrollY - top);
  selectView(view, dir);
  window.scrollTo({ top: top + (viewScroll[view] || 0), behavior: 'instant' });
}

let swipeStart, swipePreview, settlingSwipe = false, suppressClickUntil = 0;
function clearSwipePreview() {
  swipePreview?.layer.remove(); swipePreview = null;
}
function drawSwipe(dx) {
  const views = [...document.querySelectorAll('[data-view]')].map(button => button.dataset.view);
  const direction = dx < 0 ? 1 : -1;
  const next = views[views.indexOf(state.view) + direction];
  if (!swipePreview || swipePreview.next !== next || swipePreview.direction !== direction) {
    clearSwipePreview();
    const panel = $('#view-' + state.view), rect = panel.getBoundingClientRect();
    const bounds = $('#result').getBoundingClientRect();
    const top = Math.max(rect.top, $('.view-tabs').getBoundingClientRect().bottom);
    const layer = document.createElement('div'); layer.className = 'swipe-preview';
    layer.inert = true; layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, { top: top + 'px', left: bounds.left + 'px', width: bounds.width + 'px' });
    const clonePanel = (view, offset) => {
      const clone = $('#view-' + view).cloneNode(true);
      clone.hidden = false; clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      clone.classList.add('swipe-page'); clone.style.top = -offset + 'px';
      layer.append(clone); return clone;
    };
    const current = clonePanel(state.view, top - rect.top);
    const adjacent = next ? clonePanel(next, viewScroll[next] || 0) : null;
    document.body.append(layer);
    swipePreview = { layer, current, adjacent, next, direction, width: bounds.width };
  }
  const preview = swipePreview;
  const distance = preview.next ? Math.max(-preview.width, Math.min(preview.width, dx)) : dx * .2;
  preview.current.style.transform = `translateX(${distance}px)`;
  if (preview.adjacent) preview.adjacent.style.transform = `translateX(${distance + preview.direction * preview.width}px)`;
}
async function finishSwipe(commit) {
  const preview = swipePreview;
  if (!preview || settlingSwipe) return;
  settlingSwipe = true;
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
  const animate = (node, x) => node.animate([{ transform: node.style.transform }, { transform: `translateX(${x}px)` }], { duration, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).finished;
  try {
    await Promise.all([animate(preview.current, commit ? -preview.direction * preview.width : 0), ...(preview.adjacent ? [animate(preview.adjacent, commit ? 0 : preview.direction * preview.width)] : [])]);
    if (commit && preview.next) switchView(preview.next);
  } finally { clearSwipePreview(); settlingSwipe = false; }
}
$('#result').addEventListener('click', event => {
  if (Date.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
}, true);
$('#result').addEventListener('touchstart', event => {
  swipeStart = null;
  if (event.touches.length !== 1) { void finishSwipe(false); return; }
  if (settlingSwipe || event.touches.length !== 1 || !event.target.closest('.view-panel') || event.target.closest('button:not(.match-row), input, a, summary, label, dialog')) return;
  const touch = event.touches[0];
  // Leave screen-edge gestures to the host's back navigation.
  if (touch.clientX < 24 || touch.clientX > innerWidth - 24) return;
  swipeStart = { x: touch.clientX, y: touch.clientY, horizontal: false };
}, { passive: true });
$('#result').addEventListener('touchmove', event => {
  if (!swipeStart) return;
  if (event.touches.length !== 1) { swipeStart = null; void finishSwipe(false); return; }
  const dx = event.touches[0].clientX - swipeStart.x, dy = event.touches[0].clientY - swipeStart.y;
  if (!swipeStart.horizontal) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.5) { swipeStart = null; return; }
    swipeStart.horizontal = true;
  }
  event.preventDefault(); suppressClickUntil = Date.now() + 450;
  drawSwipe(dx);
}, { passive: false });
$('#result').addEventListener('touchcancel', () => { swipeStart = null; void finishSwipe(false); });
$('#result').addEventListener('touchend', event => {
  const start = swipeStart; swipeStart = null;
  if (!start || !start.horizontal) return;
  suppressClickUntil = Date.now() + 450;
  const dx = event.changedTouches[0]?.clientX - start.x;
  void finishSwipe(!event.touches.length && Math.abs(dx) >= Math.min(100, swipePreview.width * .25) && !!swipePreview.next);
}, { passive: true });

function message(text) {
  for (const id of ['status', 'query-feedback', 'analysis-status', 'history-status']) $('#' + id).textContent = '';
  const target = !$('#query-shell').hidden ? '#query-feedback' : state.view === 'analysis' ? '#analysis-status' : state.view === 'history' ? '#history-status' : '#status';
  $(target).textContent = text;
}
function busy(value, text = '') {
  state.busy = value;
  $('#result').setAttribute('aria-busy', String(value));
  $('#query').setAttribute('aria-busy', String(value));
  $('#generate span').textContent = value && text ? text : steam.selected.size ? '查看开黑档案' : '查询好友列表';
  document.querySelectorAll('[data-lock], #consent').forEach((el) => { el.disabled = value; });
  document.querySelectorAll('[data-page]').forEach((el) => { el.disabled = value || (el.dataset.page === '-1' ? state.page <= 1 : state.page >= state.pageCount); });
  document.querySelectorAll('[data-friend]').forEach(el => { el.disabled = value || (!el.checked && steam.selected.size >= 4); });
  document.querySelectorAll('[data-member]').forEach(el => { el.disabled = value || (state.selected.length === 2 && state.selected.includes(el.dataset.member)); });
  if (!value && state.data) renderBoard();
}
function renderQueryRoster() {
  const people = [{ name: '我', owner: true }, ...steam.friends.filter(person => steam.selected.has(person.steamId))];
  $('#friend-count').textContent = '已选 ' + (steam.owner ? people.length : 0) + ' / 5 人';
  $('#query-roster').innerHTML = Array.from({ length: 5 }, (_, i) => {
    const person = people[i];
    if (person?.owner) return `<div class="roster-slot owner">${portrait(person)}<span class="roster-label">我</span><span class="slot-note">本人</span></div>`;
    if (person) return `<button type="button" class="roster-slot selected" data-remove="${escape(person.steamId)}" aria-label="移出 ${escape(person.name)}" data-lock>${portrait(person)}<span class="roster-label">${escape(person.name)}</span><span class="slot-note">移出</span></button>`;
    return `<button type="button" class="roster-slot empty" data-add-slot data-lock aria-label="添加队友"><span class="slot-plus" aria-hidden="true">+</span><span class="roster-label">空位</span><span class="slot-note">待选</span></button>`;
  }).join('');
  $('#roster-hint').textContent = steam.selected.size === 4 ? '五人满编，点击已选队友可移出替换。' : '你已入列，再选 1–4 位队友即可查看档案。';
  updateQueryHint();
}
function updateQueryHint() {
  const selected = steam.selected.size > 0;
  const step = !steam.owner ? 'account' : selected ? 'ready' : 'friends';
  $('#query-shell').setAttribute('data-step', step);
  for (const name of ['account', 'friends', 'ready']) $('#step-' + name).setAttribute('aria-current', name === step ? 'step' : 'false');
  $('.consent').hidden = !selected;
  if (!state.busy) $('#generate span').textContent = selected ? '查看开黑档案' : '查询好友列表';
  $('#query-hint').textContent = !steam.owner ? '' : !selected ? '再挑选至少一位队友。' : !$('#consent').checked ? '勾选上方确认后即可拉取战绩。' : '就绪 · 将拉取当前阵容的同队公开记录。';
}
$('#query-roster').onclick = event => {
  const button = event.target.closest('button'); if (!button || state.busy) return;
  if (button.dataset.remove) { steam.selected.delete(button.dataset.remove); renderFriends(); }
  $('#friend-search').focus({ preventScroll: true });
};
$('#consent').onchange = () => { $('#query-feedback').textContent = ''; updateQueryHint(); };
function renderFriends() {
  const search = $('#friend-search');
  const q = search.value.trim().toLocaleLowerCase();
  $('#clear-friend-search').hidden = !search.value;
  const visible = steam.friends.filter(person => person.name.toLocaleLowerCase().includes(q) || person.steamId.includes(q));
  $('#friend-selection').textContent = steam.selected.size === 4 ? '已选满 4 位队友，移出一位后可替换。' : '已选 ' + steam.selected.size + ' / 4 位队友 · 筛选不会清空已选项';
  $('#friend-list').innerHTML = visible.map(person => `<label class="steam-friend"><input type="checkbox" data-lock data-friend="${escape(person.steamId)}" ${steam.selected.has(person.steamId) ? 'checked' : ''} ${state.busy || !steam.selected.has(person.steamId) && steam.selected.size >= 4 ? 'disabled' : ''}>${portrait(person)}<span class="friend-identity"><b>${escape(person.name)}</b><small class="account-id">${escape(person.steamId)}</small></span></label>`).join('') || '<p class="empty-state">没有找到匹配的好友，换个关键词或清空筛选试试。</p>';
  renderQueryRoster();
}
$('#friend-search').oninput = renderFriends;
$('#clear-friend-search').onclick = () => {
  const search = $('#friend-search');
  search.value = '';
  renderFriends();
  search.focus({ preventScroll: true });
};
$('#friend-list').onchange = event => {
  const input = event.target.closest('[data-friend]'); if (!input || state.busy) return;
  $('#query-feedback').textContent = '';
  if (input.checked && steam.selected.size < 4) steam.selected.add(input.dataset.friend);
  else steam.selected.delete(input.dataset.friend);
  renderFriends();
  $(`[data-friend="${input.dataset.friend}"]`)?.focus({ preventScroll: true });
};
export function showFriends(result) {
  const selected = result.owner === steam.owner ? steam.selected : new Set();
  Object.assign(steam, result); steam.selected = new Set([...selected].filter(id => result.friends.some(person => person.steamId === id)));
  $('#friend-search').value = ''; $('#friend-results').hidden = false;
  $('#friend-status').textContent = result.friends.length ? '已读取 ' + result.friends.length + ' 位公开好友。' : '未读取到公开好友，请检查账号 ID 与 Steam 好友列表隐私设置。';
  renderFriends();
}
async function loadFriends() {
  if (state.busy) return;
  const owner = $('#owner-account').value.trim();
  try {
    if (!/^\d{1,20}$/.test(owner)) throw new Error('请输入纯数字的 Dota 2 好友 ID 或 Steam64 ID。');
    account.toAccountId(owner);
  } catch (error) {
    $('#owner-account').setAttribute('aria-invalid', 'true');
    $('#owner-error').textContent = error.message; $('#owner-account').focus(); return;
  }
  const epoch = friendsEpoch;
  busy(true, '正在读取好友…'); $('#friend-status').textContent = '正在读取公开好友列表…';
  try {
    const result = await readUserFriends(() => hbSDK.user.getInfo(), config => hbSDK.network.request(config), friendsEndpoint, owner);
    if (epoch === friendsEpoch) showFriends(result);
  } catch (error) {
    if (epoch === friendsEpoch) $('#friend-status').textContent = /endpoint|HTTP 5\d\d/i.test(error?.message || '') ? '好友服务暂时不可用，请稍后重试。' : errorText(error);
  } finally { busy(false); }
}
$('#owner-account').oninput = () => {
  friendsEpoch++;
  steam.owner = ''; steam.friends = []; steam.selected.clear();
  $('#friend-results').hidden = true; $('#friend-list').innerHTML = '';
  $('#consent').checked = false;
  $('#owner-account').removeAttribute('aria-invalid'); $('#owner-error').textContent = '';
  $('#friend-status').textContent = ''; $('#query-feedback').textContent = '';
  updateQueryHint();
};
$('#owner-account').onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); $('#generate').click(); } };

function resetReport(data) {
  state.data = structuredClone(data);
  state.selected = (data.meta.default_selected || data.ids).slice();
  state.reviews = []; state.failures = []; state.details = []; state.page = 1;
  for (const view in viewScroll) delete viewScroll[view];
  state.view = 'overview'; $('#query-shell').hidden = true;
  $('#result').hidden = false; render(); $('#result').scrollIntoView({ block: 'start' });
}
function render() {
  const data = state.data, stats = report.buildStats(data, state.selected);
  $('#report-source').textContent = 'OpenDota 公开数据 · 更新于 ' + stats.fetchedText;
  $('#member-count').textContent = '共 ' + data.ids.length + ' 人';
  $('#members').style.setProperty('--member-count', data.ids.length);
  $('#members').innerHTML = data.ids.map((id) => `<button type="button" data-member="${escape(id)}" data-lock aria-label="${escape(data.players[id].name)}，${state.selected.includes(id) ? '已选入统计' : '未选入统计'}" aria-pressed="${state.selected.includes(id)}" ${state.busy || state.selected.length === 2 && state.selected.includes(id) ? 'disabled' : ''}>${portrait(data.players[id])}<span class="roster-label">${escape(data.players[id].name)}</span><span class="selection-mark" aria-hidden="true">${state.selected.includes(id) ? '<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>' : ''}</span></button>`).join('');
  $('#combination-hint').textContent = '已选 ' + state.selected.length + ' 人 · 点头像切换（至少 2 人）';
  $('#member-names').innerHTML = data.ids.map(id => `<li>${escape(data.players[id].name)} · ${state.selected.includes(id) ? '计入统计' : '未计入'}</li>`).join('');
  $('#share-actions').hidden = !stats.games;
  $('#overview').hidden = !stats.games;
  $('#summary').innerHTML = summaryMarkup(stats);
  if (!stats.games) {
    $('#adjust-combination').textContent = data.ids.length > 2 ? '调整统计组合' : '更换阵容';
    $('#adjust-combination').onclick = () => { if (data.ids.length === 2) $('#edit-query').click(); else { $('#members').scrollIntoView({ block: 'center' }); $('#members button:not(:disabled)')?.focus({ preventScroll: true }); } };
  }
  const years = stats.years.map((y) => `<div class="year"><b>${escape(y.year)}</b><div class="bar" aria-hidden="true"><i style="width:${y.width}%"></i></div><span>${y.games.toLocaleString()} 场</span><small>胜率 ${escape(y.winrate)}</small></div>`).join('');
  const squadEval = evaluationMarkup(buildSquadEvaluation(data, state.selected, stats));
  $('#overview').innerHTML = squadEval + section('历年走势', years) + section('招牌英雄', `<div class="hero-columns">${stats.heroColumns.map((p) => `<div class="hero-person"><h3>${portrait(p)}<span>${escape(p.name)}</span></h3>${p.heroes.map((h) => `<div class="hero-row"><span class="hero-art"><img src="${escape(asset(h.image))}" alt="" loading="lazy" width="48" height="48"></span><div><b>${escape(h.name)}</b><small>${h.games} 场 · 胜率 ${escape(h.winrate)}</small></div><span class="hero-kda">${escape(h.avg)}<small>K / D / A</small></span></div>`).join('') || '<p class="empty-state">暂无英雄样本</p>'}</div>`).join('')}</div>`);
  animateSummaryNumbers(stats);
  const records = [...data.matches].filter((r) => state.selected.every((id) => r.players[id]) && state.selected.every((id) => r.players[id].radiant === r.players[state.selected[0]].radiant)).reverse();
  const rows = records.slice((state.page - 1) * 20, state.page * 20);
  state.pageCount = Math.max(1, Math.ceil(records.length / 20));
  $('#matches').innerHTML = section('对局记录', `<p class="muted history-count">共 ${records.length} 场同队对局，按时间倒序${stats.conflicts ? ` · 已排除异队 ${stats.conflicts} 场` : ''}。</p><div class="match-list">${rows.map((r) => {
    const won = r.players[state.selected[0]].radiant === r.radiant_win;
    const heroes = state.selected.map(id => {
      const hero = report.getHero(data, r.players[id].hero_id);
      return `<span class="match-hero"><span class="hero-art"><img src="${escape(asset('/assets/heroes/' + hero.slug + '.png'))}" width="32" height="32" alt="${escape(data.players[id].name + '使用' + hero.name)}" loading="lazy"></span><small>${escape(hero.name)}</small></span>`;
    }).join('');
    return `<button class="match-row" type="button" data-review="${escape(r.match_id)}" data-lock><span class="result-token ${won ? 'win' : 'loss'}">${won ? '胜' : '负'}</span><span class="match-main"><span class="match-top"><b>${escape(report.formatDate(r.start_time, true))}</b><span class="match-meta">${escape(report.formatDuration(r.duration))} · 复盘</span></span><span class="match-heroes" style="--hero-count:${state.selected.length}">${heroes}</span></span>${chevron}</button>`;
  }).join('') || '<p class="empty-state">当前阵容暂无共同对局。</p>'}</div>` + (records.length > 20 ? `<div class="pagination"><button type="button" class="secondary" data-page="-1" data-lock ${state.page === 1 ? 'disabled' : ''}>上一页</button><span>第 ${state.page} / ${state.pageCount} 页</span><button type="button" class="secondary" data-page="1" data-lock ${state.page === state.pageCount ? 'disabled' : ''}>下一页</button></div>` : ''));
  $('#quality').innerHTML = `<p>统计口径为所选账号「同场同队」的 OpenDota 公开比赛，不等同于客户端官方组队场次。单账号最多拉取 ${data.meta.match_limit || 5000} 场，隐藏战绩或历史缺字段会影响结果。</p><p>已过滤无效记录 ${stats.invalidRows} 条。${data.meta.profile_failures?.length ? '部分成员昵称或头像读取失败。' : ''}</p><p>档案仅保留于当前会话内存；服务端缓存公开查询结果 12 小时，随后续查询刷新。</p>`;
  $('#analysis-count').textContent = '按最近同队场次调取赛后详情，拆解攻防表现。';
  selectView(state.view); renderBoard();
}
function renderBoard() {
  const window = power.buildWindow(state.data, state.selected, state.target);
  const board = power.buildBoard({ data: state.data, selectedIds: state.selected, window, reviews: state.reviews, failures: state.failures, loading: state.busy });
  const status = !state.busy && board.pending ? (state.failures.length ? '部分场次未拉取成功，可点击重新分析重试。' : '点击「开始分析」调取这些场次的详细赛后数据。') : board.statusText;
  $('#analyze').textContent = state.busy ? '分析中…' : state.reviews.length || state.failures.length ? '重新分析' : '开始分析';
  const spotlight = board.analyzed ? `<div class="form-spotlight"><div class="spotlight-item tone-positive"><span>近期高光领跑</span><b>${escape(formatBoardTitle(board.contributionTitle, 'contribution'))}</b></div><div class="spotlight-item tone-negative"><span>重点复盘关注</span><b>${escape(formatBoardTitle(board.pressureTitle, 'pressure'))}</b></div></div>` : '';
  $('#board').innerHTML = `<div class="analysis-progress"><strong>最近 ${state.target} 场</strong><span>${escape(board.rangeText)}</span><p>${escape(formatProgressText(board.progressText))} · ${escape(board.failureText || status)}</p></div>${spotlight}<div class="performance-list">${board.rows.map((r) => {
    const evidence = r.evidenceMatches?.length ? `<div class="evidence-row">${r.evidenceMatches.slice(0, 3).map((mid) => `<button type="button" class="secondary evidence-chip" data-review="${escape(mid)}" data-lock>复盘 #${escape(mid.slice(-4))}</button>`).join('')}</div>` : '';
    const formSummary = r.effectiveSamples ? buildMemberFormSummary(state.reviews, r.id, r) : null;
    const metricPills = formSummary?.pills.length ? `<div class="form-metrics">${formSummary.pills.map((text) => `<span class="form-metric-chip">${escape(text)}</span>`).join('')}</div>` : '';
    const insights = r.effectiveSamples ? `<div class="person-insights"><div class="stability-row"><span>赢局稳定 <b>${escape(formatStabilityText(r.winStability))}</b></span><span>败局稳定 <b>${escape(formatStabilityText(r.lossStability))}</b></span></div>${metricPills}<p class="person-basis">${escape(formSummary.takeaway)}</p>${evidence}</div>` : '';
    return `<article class="performance-person"><div class="person-heading">${portrait(state.data.players[r.id])}<h3>${escape(r.name)}</h3><span class="sample-count">${r.effectiveSamples} 场有效样本</span></div><div class="score-pair"><div><div class="score-title"><span>赢局贡献</span><small>越高越亮眼</small></div><strong>${r.contribution == null ? '—' : r.contribution}<small>${r.contribution == null ? '暂无样本' : '/ 100'}</small></strong><small>${escape(r.contributionDenominatorText)}</small></div><div><div class="score-title"><span>败局承压</span><small>越低越稳健</small></div><strong>${r.pressure == null ? '—' : r.pressure}<small>${r.pressure == null ? '暂无样本' : '/ 100'}</small></strong><small>${escape(r.pressureDenominatorText)}</small></div></div>${insights}</article>`;
  }).join('')}</div>`;
  const losses = state.details.filter((detail) => { const review = analysis.buildMatchReview(detail, state.selected, state.data.heroes); return review.eligible && review.outcome === 'loss'; });
  const result = blame.buildBlameReport({ selectedIds: state.selected, details: losses, heroes: state.data.heroes });
  const openLosses = new Set([...document.querySelectorAll('.loss-detail[open]')].map(el => el.dataset.loss));
  $('#blame').innerHTML = losses.length ? section('败局拆解', `<p class="muted">仅在所选队友间按本场数据对比失分占比，供赛后复盘参考，不代表责任归属或 0–100 综合分。</p>${result.matches.map((m) => `<details class="loss-detail" data-loss="${escape(m.matchId)}" ${openLosses.has(String(m.matchId)) ? 'open' : ''}><summary><span>${escape(report.formatDate(m.startTime, true))}</span><b class="loss">负 · ${escape(m.scoreText)}</b></summary>${m.rows.map((r) => `<div class="loss-player"><div><b>${escape(state.data.players[r.accountId]?.name || r.name)}</b><small>${escape(r.heroName)} · ${escape(r.kda)}</small></div><span>失分占比 <b>${escape(r.blamePctText)}</b></span><p>${escape(r.noteText)}</p></div>`).join('')}</details>`).join('')}`) : '';
}

async function analyzeWindow() {
  busy(true); state.reviews = []; state.failures = []; state.details = [];
  const window = power.buildWindow(state.data, state.selected, state.target);
  for (const record of window.records) {
    try { const detail = await api.match(record.match_id); state.details.push(detail); state.reviews.push(analysis.buildMatchReview(detail, state.selected, state.data.heroes)); }
    catch (error) {
      state.failures.push({ matchId: String(record.match_id), message: errorText(error) });
      if (['PERMISSION_DENIED', 'PERMISSION_NOT_IN_SNAPSHOT'].includes(error?.code) || error?.status === 429) { message(errorText(error)); break; }
    }
    renderBoard();
    await new Promise((resolve) => setTimeout(resolve, 1100));
  }
  busy(false);
  if (state.failures.length) message('部分场次拉取未完成，可稍后点击「重新分析」重试。');
}
async function reviewMatch(id) {
  const opener = document.activeElement;
  const scroll = window.scrollY;
  busy(true); message('正在调取单场复盘…');
  try {
    const review = analysis.buildMatchReview(await api.match(id), state.selected, state.data.heroes);
    const qualitySummary = [formatQualityText(review.quality.text), review.quality.gaps.join('；'), review.selected.sameTeam ? '' : review.selected.text].filter(Boolean).join(' ');
    $('#review-content').innerHTML = `<div class="review-heading"><div class="match-score" aria-label="天辉对夜魇比分"><span>天辉</span><strong>${escape(review.scoreText)}</strong><span>夜魇</span></div><p class="match-outcome">${escape(review.winnerText)}胜 · ${escape(review.durationText)}</p><p class="review-date">${escape(review.dateText)}</p><p class="review-quality">${escape(qualitySummary)}</p></div><p class="score-legend">赢局贡献越高越亮眼，败局承压越低越稳健（0–100 分，位置按净资产估算，缺项不补零；非官方评分，不作责任判定）。</p>${review.teams.map((team) => `<section class="review-team"><div class="section-heading"><h3>${escape(team.sideText)}</h3><b class="${team.winner ? 'win' : 'loss'}">${escape(team.resultText)}</b></div><div class="review-players">${team.players.map((r) => {
      const hero = report.getHero(state.data, r.heroId);
      return `<details class="review-player ${r.known ? 'is-selected' : ''}"><summary><span class="review-identity"><span class="hero-art"><img src="${escape(asset('/assets/heroes/' + hero.slug + '.png'))}" alt="" width="42" height="42"></span><span><b>${escape(state.data.players[r.accountId]?.name || r.name)}${r.known ? '<span class="known-label">队友</span>' : ''}</b><small>${escape(r.heroName)}</small></span></span><span class="review-kda"><b>${escape(r.kda)}</b><small>K / D / A</small></span><span class="review-scores"><span>贡献 <b>${r.contributionScore == null ? '—' : escape(r.contributionScore)}<small>${r.contributionScore == null ? '' : '/100'}</small></b></span><span>承压 <b>${r.pressureScore == null ? '—' : escape(r.pressureScore)}<small>${r.pressureScore == null ? '' : '/100'}</small></b></span><span class="expand-label">详情 ${chevron}</span></span></summary><div class="player-evidence"><p>${escape(r.role)}</p><dl><div><dt>GPM</dt><dd>${escape(r.gpmText)}</dd></div><div><dt>XPM</dt><dd>${escape(r.xpmText)}</dd></div><div><dt>净资产</dt><dd>${escape(r.netWorthText)}</dd></div><div><dt>英雄伤害</dt><dd>${escape(r.damageText)}</dd></div><div><dt>建筑伤害</dt><dd>${escape(r.towerText)}</dd></div><div><dt>参战率</dt><dd>${escape(r.participationText)}</dd></div></dl><p>${escape(r.highlightsText || '本场未触发明显亮点标签。')}</p><p>${escape(r.pressureNotesText || '承压指标正常或样本不足。')}</p>${r.gapsText ? `<p class="data-gap">缺失字段：${escape(r.gapsText)}</p>` : ''}</div></details>`;
    }).join('')}</div></section>`).join('')}`;
    message(''); openDialog($('#review-dialog'), opener, scroll);
  } catch (error) { message(errorText(error)); } finally { busy(false); }
}

$('#generate').onclick = async () => {
  if (state.busy) return;
  if (!steam.selected.size) return loadFriends();
  if (!$('#consent').checked) return message('请先勾选公开战绩查询确认。');
  busy(true, '正在拉取战绩…');
  try {
    resetReport(await api.report([steam.owner, ...steam.selected], false, message)); message('');
  } catch (error) { message(errorText(error)); } finally { busy(false); }
};
$('#members').onclick = (event) => {
  const button = event.target.closest('[data-member]'); if (!button || state.busy) return;
  const id = button.dataset.member;
  if (state.selected.includes(id)) { if (state.selected.length <= 2) return message('至少保留两位队友。'); state.selected = state.selected.filter((value) => value !== id); }
  else state.selected.push(id);
  state.reviews = []; state.failures = []; state.details = []; state.page = 1; render();
  message('阵容已切换，如需查看状态评分请在「近期状态」重新分析。');
  $(`[data-member="${id}"]`).focus({ preventScroll: true });
};
$('#matches').onclick = (event) => {
  const button = event.target.closest('button'); if (!button || state.busy) return;
  if (button.dataset.review) reviewMatch(button.dataset.review);
  if (button.dataset.page) { state.page = Math.max(1, state.page + Number(button.dataset.page)); render(); }
};
$('#board').onclick = (event) => {
  const button = event.target.closest('[data-review]'); if (!button || state.busy) return;
  reviewMatch(button.dataset.review);
};
$('#window').onchange = (event) => { state.target = Number(event.target.value); state.reviews = []; state.failures = []; state.details = []; renderBoard(); };
$('#analyze').onclick = analyzeWindow;
$('#edit-query').onclick = () => { $('#query-shell').hidden = false; $('#result').hidden = true; $('#query-shell').scrollIntoView({ block: 'start' }); ($('#friend-results').hidden ? $('#owner-account') : $('#friend-search')).focus({ preventScroll: true }); };
$('.brand').onclick = (event) => { event.preventDefault(); $('#query-shell').hidden = false; $('#result').hidden = true; window.scrollTo({ top: 0 }); };
$('.view-tabs').onclick = (event) => { const button = event.target.closest('[data-view]'); if (button) switchView(button.dataset.view); };
$('.view-tabs').onkeydown = (event) => {
  const buttons = [...document.querySelectorAll('[data-view]')], current = buttons.indexOf(event.target);
  if (current < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
  switchView(buttons[next].dataset.view); buttons[next].focus({ preventScroll: true });
};
const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let countFrame = 0;
function animateSummaryNumbers(stats) {
  cancelAnimationFrame(countFrame);
  if (!stats.games || prefersReducedMotion()) return;
  const targets = [];
  const totalEl = $('#summary .record-total strong');
  if (totalEl) targets.push({ el: totalEl, end: stats.games, format: (v) => Math.round(v).toLocaleString() });
  const winNode = $('#summary .metric-win')?.firstChild;
  const winVal = parseFloat(stats.winrateText);
  if (winNode?.nodeType === 3 && Number.isFinite(winVal)) targets.push({ node: winNode, end: winVal, format: (v) => v.toFixed(1) });
  const hoursNode = $('#summary .summary-facts > div:nth-child(2) strong')?.firstChild;
  const hoursVal = parseFloat(stats.hoursText);
  if (hoursNode?.nodeType === 3 && Number.isFinite(hoursVal)) targets.push({ node: hoursNode, end: hoursVal, format: (v) => v.toFixed(1) });
  const recentNode = $('#overview .eval-metric strong')?.firstChild;
  const recentVal = recentNode ? parseFloat(recentNode.textContent) : NaN;
  if (recentNode?.nodeType === 3 && Number.isFinite(recentVal)) targets.push({ node: recentNode, end: recentVal, format: (v) => v.toFixed(1) });
  if (!targets.length) return;
  const start = performance.now(), duration = 560;
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    for (const item of targets) {
      const text = item.format(item.end * (t < 1 ? eased : 1));
      if (item.el) item.el.textContent = text;
      else item.node.textContent = text;
    }
    if (t < 1) countFrame = requestAnimationFrame(step);
  };
  countFrame = requestAnimationFrame(step);
}

/* Viewport scroll-reveal choreography (auto-skipped under reduced motion) */
let revealObserver = null;
function observeReveals(scope = document) {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('reveal-pending');
        entry.target.classList.add('is-revealed');
        revealObserver.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
  }
  const nodes = scope.querySelectorAll('.report-section, .eval-card, .hero-person, .performance-person, .match-row');
  for (const el of nodes) {
    if (el.classList.contains('is-revealed')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top < innerHeight * 0.92) continue;
    el.classList.add('reveal-pending');
    revealObserver.observe(el);
  }
}

/* Interactive cursor spotlight + tactile button click ripple */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const spotlightSelector = '.intro, .war-report, .query-panel, .eval-card, .performance-person, .match-row';
  document.addEventListener('pointermove', (event) => {
    if (prefersReducedMotion()) return;
    const card = event.target?.closest?.(spotlightSelector);
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.classList.add('has-pointer');
    card.style.setProperty('--mx', (event.clientX - rect.left).toFixed(1) + 'px');
    card.style.setProperty('--my', (event.clientY - rect.top).toFixed(1) + 'px');
  }, { passive: true });
}
document.addEventListener('pointerdown', (event) => {
  if (prefersReducedMotion()) return;
  const target = event.target?.closest?.('button:not(:disabled)');
  if (!target || target.classList.contains('text-button')) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 0.85;
  const ring = document.createElement('span');
  ring.className = 'ripple-ring';
  ring.setAttribute('aria-hidden', 'true');
  ring.style.width = ring.style.height = size + 'px';
  ring.style.left = (event.clientX - rect.left) + 'px';
  ring.style.top = (event.clientY - rect.top) + 'px';
  target.append(ring);
  ring.addEventListener('animationend', () => ring.remove(), { once: true });
}, { passive: true });

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) return false;
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}
function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}
async function closeDialog(dialog) {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length) {
      await Promise.race([Promise.allSettled(animations.map(a => a.finished)), new Promise(r => setTimeout(r, 400))]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

$('#close-review').onclick = () => { void closeDialog($('#review-dialog')); };
$('#close-card').onclick = () => { void closeDialog($('#card-dialog')); };

function openDialog(dialog, opener = document.activeElement, scroll = window.scrollY) {
  dialog.removeAttribute('data-closing');
  dialog.returnFocus = opener; dialog.returnScroll = scroll;
  dialog.showModal(); dialog.scrollTop = 0;
  dialog.querySelector('.dialog-header button').focus({ preventScroll: true });
}
const supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('cancel', (event) => {
    if (!supportsTopLayerExit()) { event.preventDefault(); void closeDialog(dialog); }
  });
  dialog.addEventListener('close', () => {
    dialog.removeAttribute('data-closing');
    dialog.returnValue = '';
    dialog.returnFocus?.focus({ preventScroll: true });
    window.scrollTo({ top: dialog.returnScroll });
  });
  if (!supportsClosedBy) {
    let startedOutside = false;
    const outside = event => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    dialog.addEventListener('pointerdown', event => { startedOutside = event.target === dialog && outside(event); });
    dialog.addEventListener('pointerup', event => {
      if (startedOutside && outside(event)) void closeDialog(dialog);
      startedOutside = false;
    });
  }
}

$('#card').onclick = () => {
  const stats = report.buildStats(state.data, state.selected);
  const evalData = buildSquadEvaluation(state.data, state.selected, stats);
  $('#card-content').innerHTML = shareCardMarkup(stats, evalData, portrait);
  $('#card-status').textContent = isBrowser ? '已隐去账号 ID，保存高清 PNG 即可发给队友。' : '卡片已隐去账号 ID，请在手机小黑盒面板保存或分享。'; openDialog($('#card-dialog'));
};
$('#screenshot').onclick = async () => {
  const button = $('#screenshot'); button.disabled = true;
  try {
    const rect = $('#card-content').getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0, left = viewport?.offsetLeft || 0;
    if (!isBrowser && (rect.left < left || rect.right > left + (viewport?.width || innerWidth) || rect.top < Math.max(top, $('#card-dialog .dialog-header').getBoundingClientRect().bottom) || rect.bottom > top + (viewport?.height || innerHeight) || $('#card-content').scrollHeight > $('#card-content').clientHeight)) throw new Error('卡片超出当前可见区域，请收起键盘或转为竖屏后重试。');
    await hbSDK.share.screenshot({ rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, watermarkTheme: isDark() ? 'dark' : 'light', saveToAlbum: true, delay: 100 });
    const notice = isBrowser ? '战报卡已生成并发起 PNG 下载。' : '已调起截图分享，请在小黑盒面板完成保存。';
    $('#card-status').textContent = notice; message(notice);
  } catch (error) { $('#card-status').textContent = errorText(error); } finally { button.disabled = false; }
};
$('#copy').onclick = async () => { try { await hbSDK.share.copyLink(); message(isBrowser ? '入口链接已复制（不含账号与战绩数据；本机预览地址仅限本地访问）。' : '小程序入口已复制，链接不含账号与战绩数据。'); } catch (error) { message(errorText(error)); } };
document.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement) {
    event.target.hidden = true;
    const parent = event.target.closest('.avatar, .hero-art');
    if (parent) { parent.append(document.createTextNode('?')); parent.setAttribute('aria-label', event.target.alt || '图片暂不可用'); }
  }
}, true);
if (isBrowser) {
  $('#owner-account').value = (new URLSearchParams(location.search).get('ids') || '').split(',')[0];
  $('#copy').textContent = '复制入口链接';
  $('footer details p').textContent = '英雄基础数据来自 odota/dotaconstants（MIT），字体为 Noto Sans SC（SIL OFL），浏览器导出使用 html-to-image（MIT）。档案仅保留于当前会话，公开战绩缓存在服务端内存。';
}
updateQueryHint();

async function applySafeArea() {
  document.documentElement.classList.toggle('viewport-short', (window.visualViewport?.height || innerHeight) <= 600);
  try {
    const info = await hbSDK.viewport.getWindowInfo();
    document.documentElement.style.setProperty('--app-safe-top', Math.max(0, info.safeArea?.top || 0, info.statusBarHeight || 0, info.screenTop || 0) + 'px');
    document.documentElement.style.setProperty('--app-safe-bottom', Math.max(0, info.windowHeight - (info.safeArea?.bottom ?? info.windowHeight)) + 'px');
  } catch { /* Older hosts retain the CSS env() safe-area fallback. */ }
}
applySafeArea();
let resizeTimer;
const onViewportResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(applySafeArea, 100); };
window.addEventListener('resize', onViewportResize);
window.visualViewport?.addEventListener('resize', onViewportResize);

hbSDK.on('viewport_change', onViewportResize);
if (!isBrowser) hbSDK.onHandshakeStateChange(onViewportResize);

/* 跟随系统深浅色：页面配色由 CSS 媒体查询自动切换，宿主导航栏不随之变化，需主动同步前景色。 */
const darkScheme = window.matchMedia('(prefers-color-scheme: dark)');
const isDark = () => darkScheme.matches;
const syncHostTheme = () => {
  if (isBrowser) return;
  hbSDK.viewport
    .setNavigationBarStyle({ foregroundStyle: isDark() ? 'light' : 'dark' })
    .catch((error) => console.warn('无法同步导航栏样式', error));
};
if (typeof darkScheme.addEventListener === 'function') darkScheme.addEventListener('change', syncHostTheme);
else if (typeof darkScheme.addListener === 'function') darkScheme.addListener(syncHostTheme);
syncHostTheme();
