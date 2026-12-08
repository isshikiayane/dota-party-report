export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function summaryMarkup(stats) {
  if (!stats.games) {
    return `<div class="empty-state"><h2>这组阵容暂无同队记录</h2><p>公开记录中尚未找到所选成员同场同队的比赛，可调整上方组合或更换账号再试。</p><button class="secondary" type="button" id="adjust-combination">调整统计组合</button></div>`;
  }
  const winPct = stats.wins / stats.games * 100;
  return `<div class="summary-heading"><h2>并肩作战</h2><span>同队公开记录</span></div>
    <div class="report-totals">
      <div class="report-hero-kpi">
        <div class="record-total"><strong>${stats.games.toLocaleString()}</strong><span>场共同对局</span></div>
        <div class="record-balance" aria-hidden="true"><i style="width:${winPct}%"></i></div>
      </div>
      <div class="summary-facts">
        <div><span>胜率</span><strong class="metric-win">${escapeHtml(stats.winrateText.replace('%', ''))}<small>%</small></strong><small>${stats.wins.toLocaleString()} 胜 / ${stats.losses.toLocaleString()} 负</small></div>
        <div><span>并肩时长</span><strong>${escapeHtml(stats.hoursText.replace(/h$/, ''))}<small>小时</small></strong><small>场均 ${escapeHtml(stats.averageText)}</small></div>
      </div>
    </div>
    <div class="report-meta-bar">
      <div class="date-range"><span>战绩跨度</span><span>${escapeHtml(stats.firstText)} — ${escapeHtml(stats.latestText)}</span></div>
      <div class="streaks"><span>最长连胜 <b class="win">${stats.streaks.win.length}</b> 场</span><span>最长连败 <b class="loss">${stats.streaks.loss.length}</b> 场</span></div>
    </div>`;
}
