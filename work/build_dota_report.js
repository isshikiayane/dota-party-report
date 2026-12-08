const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ACCENTS = ['cyan', 'violet', 'amber', 'blue', 'rose'];

const { buildReportData } = require('../shared/report-data');

function buildData(options) {
  return buildReportData({ ...options, matchLimit: 10000 }, ACCENTS, (player, profile) => {
    player.steamid = profile.steamid || '';
    player.profileurl = profile.profileurl || '';
    player.sourceName = profile.personaname || profile.name || null;
  });
}

function renderReport(data) {
  const serverGenerated = data.meta.server_generated === true;
  // Inject fixed-dark share artwork colors while generating standalone HTML.
  const sharePalette = Object.fromEntries(Object.entries(require('../design/tokens.json').color).map(([key, value]) => [key.slice(2), value.dark]));
  let payload = JSON.stringify(data);
  payload = payload.replace(/</g, '\\u003c');

const html = String.raw`<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <title>Dota 2 开黑档案 · ${serverGenerated ? '公开战绩报告' : '内置离线样例'}</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='15' fill='%23110f0d'/%3E%3Cpath d='M18 43 32 17l15 26Z' fill='none' stroke='%23d9b66e' stroke-width='4'/%3E%3Ccircle cx='18' cy='43' r='6' fill='%23d8543f'/%3E%3Ccircle cx='32' cy='17' r='6' fill='%23d9b66e'/%3E%3Ccircle cx='47' cy='43' r='6' fill='%2373b79e'/%3E%3C%2Fsvg%3E">
  <style>
    /* DESIGN-TOKENS-BEGIN */
/* 由 design/build-tokens.cjs 生成，请勿手改。源：design/tokens.json */
:root {
  color-scheme: light dark;
  --fs-xs: 0.75rem;
  --fs-sm: 0.8125rem;
  --fs-label: 0.875rem;
  --fs-body: 0.9375rem;
  --fs-section: 1.125rem;
  --fs-title: 2.25rem;
  --fs-stat: 3.5rem;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --radius-thumb: 6px;
  --radius-control: 8px;
  --radius-report: 14px;
  --radius-dialog: 18px;
  --motion-fast: 140ms;
  --motion-content: 180ms;
  --motion-dialog: 220ms;
  --ease-out: cubic-bezier(.2,.8,.2,1);
  --layer-sticky: 10;
  --layer-dialog-header: 2;

  /* 颜色（浅色） */
  --canvas: #F6F7F9;
  --surface: #FFFFFF;
  --raised: #ECEFF3;
  --line: #E2E6EC;
  --control-line: #B9C2CE;
  --ink: #0F1419;
  --muted: #525E6E;
  --quiet: #5E6B7B;
  --accent: #181D26;
  --selected: #EDF0F5;
  --action: #BF3226;
  --action-hover: #A5281D;
  --on-action: #FFFFFF;
  --positive: #147548;
  --negative: #B82E28;
  --win-surface: #E5F5EC;
  --loss-surface: #FCECEB;
  --scrim: #090B0E99;
  --accent-hairline: rgba(24,29,38,.16);
  --negative-veil: rgba(184,46,40,.08);
  --negative-line: rgba(184,46,40,.26);
  --positive-veil: rgba(20,117,72,.08);
  --positive-line: rgba(20,117,72,.24);
  --web-canvas: #F6F7F9;
  --web-surface: #FFFFFF;
  --web-raised: #ECEFF3;
}

@media (prefers-color-scheme: dark) {
  :root {
    --canvas: #090B0E;
    --surface: #11141A;
    --raised: #1A1F28;
    --line: #252C37;
    --control-line: #3D4756;
    --ink: #F5F6F8;
    --muted: #9CA6B5;
    --quiet: #8893A4;
    --accent: #E6C27A;
    --selected: #231F17;
    --action: #C4382B;
    --action-hover: #CC3C2F;
    --on-action: #FFFFFF;
    --positive: #3DD68C;
    --negative: #F26D6D;
    --win-surface: #10291E;
    --loss-surface: #2E1416;
    --scrim: #040608cc;
    --accent-hairline: rgba(230,194,122,.28);
    --negative-veil: rgba(242,109,109,.10);
    --negative-line: rgba(242,109,109,.30);
    --positive-veil: rgba(61,214,140,.10);
    --positive-line: rgba(61,214,140,.28);
    --web-canvas: #090B0E;
    --web-surface: #11141A;
    --web-raised: #1A1F28;
  }
}
/* DESIGN-TOKENS-END */
:root{--bg:var(--canvas);--panel:var(--surface);--panel-2:var(--raised);--line-strong:var(--control-line);--faint:var(--quiet);--dire:var(--negative);--dire-deep:var(--loss-surface);--radiant:var(--positive);--radiant-deep:var(--win-surface);--gold:var(--accent);--cyan:var(--dire);--violet:var(--accent);--amber:var(--gold);--green:var(--radiant);--rose:var(--negative);--shadow:none}
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; touch-action: manipulation; }
    body {
      margin: 0;
      -webkit-touch-callout: none;
      min-width: 320px;
      max-width: 100%;
      overflow-x: hidden;
      color: var(--ink);
      background:
        radial-gradient(circle at 8% -10%, var(--negative-veil), transparent 33rem),
        radial-gradient(circle at 94% 4%, var(--positive-veil), transparent 34rem),
        radial-gradient(circle at 50% 82%, var(--accent-hairline), transparent 42rem),
        linear-gradient(180deg, var(--canvas) 0%, var(--canvas) 58%, var(--canvas) 100%);
      font-family: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      line-height: 1.5;
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      opacity: .28;
      background-image:
        linear-gradient(35deg, transparent 48.7%, var(--negative-veil) 49.4%, transparent 50.1%),
        linear-gradient(-35deg, transparent 48.7%, var(--positive-veil) 49.4%, transparent 50.1%),
        radial-gradient(circle at center, transparent 0 28%, var(--accent-hairline) 28.4% 28.8%, transparent 29.2%);
      background-size: 310px 210px, 310px 210px, 520px 520px;
      mask-image: linear-gradient(180deg, var(--scrim), var(--scrim) 58%, transparent 96%);
    }
    body::after {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      opacity: .08;
      background: repeating-linear-gradient(135deg, transparent 0 12px, var(--accent-hairline) 13px);
      mix-blend-mode: screen;
    }
    a { color: inherit; }
    button, input { font: inherit; }
    button { cursor: pointer; }
    .app { position: relative; z-index: 1; width: min(1440px, calc(100% - 40px)); max-width: 100%; margin: 0 auto; padding: calc(var(--space-6) + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 0 calc(72px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))); }
    .topbar { display: flex; justify-content: space-between; gap: var(--space-4); align-items: center; margin-bottom: var(--space-6); padding: var(--space-1) 0 var(--space-4); border-bottom: 1px solid var(--accent-hairline); color: var(--muted); font-size: 11px; letter-spacing: .16em; text-transform: uppercase; }
    .brand { display: flex; align-items: center; gap: var(--space-3); color: var(--ink); font-weight: 800; }
    .brand-icon { flex: 0 0 auto; width: 30px; height: 30px; filter: drop-shadow(0 0 10px var(--negative-veil)); }
    .brand-icon .logo-frame { fill: var(--surface); stroke: var(--accent-hairline); stroke-width: 2; }
    .brand-icon .logo-link { fill: none; stroke: var(--gold); stroke-width: 4; stroke-linejoin: round; }
    .brand-icon .logo-node-dire { fill: var(--dire); }
    .brand-icon .logo-node-gold { fill: var(--gold); }
    .brand-icon .logo-node-radiant { fill: var(--radiant); }
    .live { display: flex; gap: var(--space-2); align-items: center; white-space: nowrap; }
    .live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--green); box-shadow: 0 0 14px var(--green); animation: blink 1.7s infinite; }
    .hero { min-height: 360px; display: grid; grid-template-columns: 1fr; gap: var(--space-6); align-items: stretch; }
    .hero-copy, .panel { min-width: 0; max-width: 100%; border: 1px solid var(--line); box-shadow: var(--shadow); }
    .hero-copy { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: center; padding: clamp(var(--space-8), 5vw, 72px); background: radial-gradient(circle at 84% 22%, var(--positive-veil), transparent 28%), linear-gradient(112deg, var(--negative-veil), transparent 42%), linear-gradient(145deg, var(--surface), var(--surface)); }
    .hero-copy::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(118deg, var(--negative-veil), transparent 44%), linear-gradient(298deg, var(--positive-veil), transparent 37%); }
    .hero-copy::after { content: ""; position: absolute; width: 420px; height: 420px; right: -112px; bottom: -168px; border: 1px solid var(--accent-hairline); border-radius: 50%; background: repeating-conic-gradient(from 18deg, transparent 0 12deg, var(--negative-veil) 13deg, transparent 15deg); box-shadow: 0 0 0 28px var(--accent-hairline), 0 0 0 72px var(--positive-veil), inset 0 0 70px var(--scrim); }
    .hero-copy > * { position: relative; z-index: 1; }
    .eyebrow { display: flex; align-items: center; gap: var(--space-2); color: var(--gold); font-size: 11px; letter-spacing: .22em; text-transform: uppercase; font-weight: 800; }
    .eyebrow::before { content: ""; width: 34px; height: 2px; background: linear-gradient(90deg, var(--dire), var(--gold)); box-shadow: 0 0 12px var(--negative-veil); }
    h1 { max-width: none; margin: var(--space-4) 0 var(--space-4); font-size: clamp(34px, 5vw, 72px); line-height: 1.02; letter-spacing: .015em; font-weight: 900; white-space: nowrap; }
    h1 em { color: var(--dire); font-style: normal; text-shadow: 0 0 32px var(--negative-veil); }
    .hero-copy > p { max-width: 620px; margin: 0; color: var(--muted); font-size: 15px; }
    .section-kicker { margin: 0 0 var(--space-2); color: var(--gold); font-size: 11px; font-weight: 800; letter-spacing: .19em; text-transform: uppercase; }
    .section-title { margin: 0; font-size: clamp(22px, 3vw, 34px); letter-spacing: -.045em; }
    .section-sub { margin: var(--space-2) 0 0; color: var(--muted); font-size: 13px; }
    .panel { position: relative; overflow: hidden; margin-top: var(--space-6); padding: clamp(var(--space-4), 3vw, var(--space-8)); background: linear-gradient(145deg, var(--surface), var(--surface)); }
    .panel::before { content: ""; position: absolute; left: 0; top: 0; width: 100%; height: 1px; background: linear-gradient(90deg, var(--negative), var(--accent-hairline) 48%, var(--positive)); opacity: .72; }
    .panel-head { display: flex; justify-content: space-between; align-items: end; gap: var(--space-4); margin-bottom: var(--space-4); }
    .snapshot { color: var(--faint); font-size: 11px; text-align: right; line-height: 1.7; }
    .snapshot b { color: var(--green); font-weight: 700; }
    .offline-query-note { margin: -5px 0 var(--space-4); padding: var(--space-3) var(--space-3); border: 1px solid var(--accent-hairline); border-radius: var(--radius-control); color: var(--muted); background: var(--accent-hairline); font-size: 11px; }
    .offline-query-note b { color: var(--amber); }
    .selector { display: grid; gap: var(--space-3); }
    .selector-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .preset-row { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .preset { border: 1px solid var(--line); border-radius: var(--radius-control); color: var(--muted); background: var(--raised); padding: var(--space-2) var(--space-3); font-size: 11px; transition: .2s ease; }
    .preset.active, .preset:hover { border-color: var(--gold); color: var(--ink); background: linear-gradient(135deg, var(--negative-veil), var(--accent-hairline)); box-shadow: 0 0 18px var(--negative-veil), inset 0 0 12px var(--accent-hairline); }
    .btn { border: 1px solid var(--accent-hairline); border-radius: var(--radius-control); color: var(--ink); background: linear-gradient(135deg, var(--negative-veil), var(--accent-hairline)); padding: var(--space-2) var(--space-4); font-weight: 800; }
    .btn:hover { border-color: var(--gold); box-shadow: 0 0 20px var(--negative-veil); }
    .selected-count { color: var(--muted); font-size: 12px; }
    .player-select-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-2); }
    .player-select { position: relative; display: block; border: 1px solid var(--line); border-radius: var(--radius-control); padding: var(--space-3); background: var(--surface); cursor: pointer; transition: .2s ease; overflow: hidden; }
    .player-select:hover { border-color: var(--line-strong); transform: translateY(-2px); }
    .player-select.selected { border-color: var(--accent); background: linear-gradient(140deg, var(--negative-veil), var(--surface) 54%, var(--positive-veil)); box-shadow: inset 0 0 24px var(--negative-veil), 0 10px 28px var(--scrim); }
    .player-select input { position: absolute; opacity: 0; pointer-events: none; }
    .select-check { position: absolute; top: 12px; right: 12px; width: 17px; height: 17px; border: 1px solid var(--line-strong); border-radius: var(--radius-thumb); }
    .player-select.selected .select-check { border-color: var(--gold); background: var(--gold); box-shadow: 0 0 16px var(--accent-hairline); }
    .player-select.selected .select-check::after { content: "✓"; display: block; color: var(--selected); font-size: 12px; font-weight: 900; line-height: 15px; text-align: center; }
    .player-line { display: flex; align-items: center; gap: var(--space-2); padding-right: var(--space-6); }
    .avatar { flex: 0 0 auto; width: 40px; height: 40px; border-radius: var(--radius-control); border: 1px solid var(--line-strong); background: linear-gradient(145deg, var(--negative-veil), var(--positive-veil)); object-fit: cover; }
    .avatar-fallback { display: grid; place-items: center; color: var(--cyan); font-weight: 900; }
    .avatar + .avatar-fallback { display: none; }
    .player-name { min-width: 0; }
    .player-name strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
    .player-name span { display: block; margin-top: var(--space-1); color: var(--faint); font-size: 10px; }
    .player-id { display: block; margin-top: var(--space-3); color: var(--faint); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 10px; }
    .player-select .accent-bar { position: absolute; left: 0; bottom: 0; width: 100%; height: 2px; background: linear-gradient(90deg, var(--dire), var(--gold), var(--radiant)); opacity: .24; }
    .player-select.selected .accent-bar { opacity: 1; box-shadow: 0 0 14px var(--negative-veil); }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: var(--space-2); margin-top: var(--space-6); }
    .kpi { position: relative; min-height: 122px; overflow: hidden; border: 1px solid var(--line); border-radius: var(--radius-control); padding: var(--space-4); background: linear-gradient(145deg, var(--surface), var(--surface)); }
    .kpi::after { content: ""; position: absolute; right: -22px; bottom: -35px; width: 110px; height: 110px; border: 1px solid var(--accent-hairline); border-radius: 50%; box-shadow: 0 0 0 16px var(--negative-veil); }
    .kpi-label { color: var(--muted); font-size: 11px; }
    .kpi-value { margin-top: var(--space-2); font-size: clamp(25px, 4vw, 40px); font-weight: 800; letter-spacing: -.06em; }
    .kpi-note { color: var(--faint); font-size: 10px; }
    .kpi:nth-child(2) .kpi-value { color: var(--green); }
    .kpi:nth-child(3) .kpi-value { color: var(--gold); }
    .kpi:nth-child(4) .kpi-value { color: var(--dire); font-size: clamp(18px, 2.6vw, 27px); }
    .members { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-4) 0 0; }
    .member-chip { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-1) var(--space-2) var(--space-1) var(--space-1); border: 1px solid var(--line); border-radius: var(--radius-control); color: var(--muted); background: var(--raised); font-size: 11px; }
    .member-chip img { width: 23px; height: 23px; border-radius: 50%; object-fit: cover; }
    .member-chip b { color: var(--ink); font-weight: 700; }
    .share-actions { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: var(--space-2) var(--space-4); align-items: center; margin-top: var(--space-4); padding: var(--space-4) var(--space-4); border: 1px solid var(--accent-hairline); border-radius: var(--radius-control); background: linear-gradient(135deg, var(--negative-veil), var(--accent-hairline) 52%, var(--positive-veil)); }
    .share-copy strong { display: block; font-size: 13px; }
    .share-copy span { display: block; margin-top: var(--space-1); color: var(--muted); font-size: 10px; }
    .share-status { grid-column: 1 / -1; min-height: 16px; color: var(--gold); font-size: 10px; }
    .share-modal[hidden] { display: none; }
    .share-modal { position: fixed; z-index: 100; inset: 0; display: grid; place-items: center; padding: calc(var(--space-4) + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) var(--space-4) calc(var(--space-4) + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))); }
    .share-backdrop { position: absolute; inset: 0; background: var(--scrim); backdrop-filter: blur(8px); }
    .share-dialog { position: relative; width: min(420px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior-y: contain; border: 1px solid var(--line-strong); border-radius: var(--radius-report); padding: var(--space-4); background: var(--canvas); box-shadow: 0 28px 100px var(--scrim); }
    .share-dialog-head { display: flex; justify-content: space-between; gap: var(--space-3); align-items: center; margin-bottom: var(--space-3); }
    .share-dialog-head h2 { margin: 0; font-size: 18px; }
    .icon-button { display: grid; place-items: center; width: 36px; height: 36px; border: 1px solid var(--line); border-radius: 50%; color: var(--muted); background: var(--surface); font-size: 22px; }
    .share-preview { display: block; width: 100%; max-width: 100%; border: 1px solid var(--line); border-radius: var(--radius-control); background: var(--canvas); }
    .share-hint { margin: var(--space-2) 0 0; color: var(--muted); font-size: 11px; }
    .share-dialog-actions { display: flex; justify-content: flex-end; margin-top: var(--space-3); }
    body.modal-open { overflow: hidden; }
    .commentary-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: var(--space-3); }
    .comment-card { position: relative; overflow: hidden; min-height: 150px; border: 1px solid var(--line); border-radius: var(--radius-control); padding: var(--space-4) var(--space-4) var(--space-4) var(--space-4); background: linear-gradient(145deg, var(--surface), var(--surface)); }
    .comment-card::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--gold); box-shadow: 0 0 16px var(--accent-hairline); }
    .comment-card.good::before { background: var(--radiant); box-shadow: 0 0 16px var(--positive-veil); }
    .comment-card.dire::before { background: var(--dire); box-shadow: 0 0 16px var(--negative-veil); }
    .comment-card.muted::before { background: var(--faint); box-shadow: none; }
    .comment-card.verdict { grid-column: 1 / -1; min-height: 0; background: linear-gradient(115deg, var(--negative-veil), var(--accent-hairline) 52%, var(--positive-veil)); }
    .comment-label { color: var(--gold); font-size: 9px; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
    .comment-card.good .comment-label { color: var(--radiant); }
    .comment-card.dire .comment-label { color: var(--dire); }
    .comment-card.muted .comment-label { color: var(--muted); }
    .comment-card h3 { margin: var(--space-2) 0 var(--space-2); font-size: 16px; letter-spacing: -.025em; }
    .comment-card p { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.75; }
    .comment-meta { display: block; margin-top: var(--space-3); color: var(--faint); font-size: 10px; }
    .dashboard-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(330px, .85fr); gap: var(--space-6); margin-top: var(--space-6); }
    .dashboard-grid > * { min-width: 0; max-width: 100%; }
    .subpanel { min-width: 0; max-width: 100%; border: 1px solid var(--line); border-radius: var(--radius-control); padding: var(--space-4); background: linear-gradient(145deg, var(--surface), var(--surface)); }
    .subpanel h3 { margin: 0; font-size: 16px; letter-spacing: -.025em; }
    .subpanel .hint { margin: var(--space-1) 0 var(--space-4); color: var(--faint); font-size: 11px; }
    .year-chart { display: flex; gap: var(--space-2); align-items: end; height: 190px; padding: var(--space-4) var(--space-1) 0; border-bottom: 1px solid var(--line); }
    .year-bar-wrap { min-width: 30px; flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: end; align-items: center; gap: var(--space-2); cursor: pointer; }
    .year-bar { position: relative; width: min(42px, 75%); min-height: 4px; border: 1px solid var(--negative-veil); border-bottom: 0; border-radius: var(--radius-control) var(--radius-control) 0 0; background: linear-gradient(180deg, var(--negative), var(--raised)); box-shadow: 0 0 18px var(--negative-veil); transition: .25s ease; }
    .year-bar:hover { background: linear-gradient(180deg, var(--amber), var(--accent-hairline)); }
    .year-bar-wrap.selected .year-bar { border-color: var(--amber); background: linear-gradient(180deg, var(--amber), var(--accent-hairline)); box-shadow: 0 0 22px var(--accent-hairline); }
    .year-bar-wrap.selected .year-label { color: var(--amber); font-weight: 800; }
    .year-count { position: absolute; top: -18px; width: 100%; color: var(--dire); font-size: 9px; text-align: center; }
    .year-label { color: var(--faint); font-size: 10px; }
    .year-detail { min-height: 76px; margin-top: var(--space-4); padding: var(--space-3) var(--space-3); border: 1px solid var(--line); border-radius: var(--radius-control); background: var(--raised); }
    .year-detail-head { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); margin-bottom: var(--space-2); }
    .year-detail-head strong { color: var(--amber); font-size: 14px; }
    .year-detail-head span { color: var(--faint); font-size: 10px; }
    .year-detail-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-2); }
    .year-detail-stat { min-width: 0; }
    .year-detail-stat span { display: block; color: var(--faint); font-size: 9px; }
    .year-detail-stat b { display: block; margin-top: var(--space-1); color: var(--ink); font-size: 12px; line-height: 1.35; overflow-wrap: anywhere; word-break: normal; }
    .signal-grid { display: grid; gap: var(--space-2); }
    .signal { display: flex; justify-content: space-between; align-items: center; gap: var(--space-4); padding: var(--space-3) var(--space-3); border: 1px solid var(--line); border-radius: var(--radius-control); background: var(--raised); }
    .signal-label { color: var(--muted); font-size: 11px; }
    .signal-value { color: var(--ink); font-size: 13px; font-weight: 800; text-align: right; }
    .signal-value.good { color: var(--green); }
    .signal-value.warn { color: var(--amber); }
    .quality-note { margin-top: var(--space-3); padding: var(--space-3) var(--space-3); border-left: 2px solid var(--amber); background: var(--accent-hairline); color: var(--muted); font-size: 11px; }
    .quality-note b { color: var(--amber); }
    .hero-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: var(--space-3); }
    .hero-column { min-width: 0; border: 1px solid var(--line); border-radius: var(--radius-control); padding: var(--space-4); background: var(--raised); }
    .hero-column-head { display: flex; align-items: center; gap: var(--space-2); padding-bottom: var(--space-3); border-bottom: 1px solid var(--line); }
    .hero-column-head img { width: 30px; height: 30px; border-radius: var(--radius-control); object-fit: cover; }
    .hero-column-head strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
    .hero-column-head span { color: var(--faint); font-size: 10px; }
    .role-lens { display: grid; gap: var(--space-1); margin: var(--space-3) 0; }
    .role-row { display: grid; grid-template-columns: 52px 1fr 34px; align-items: center; gap: var(--space-2); color: var(--faint); font-size: 9px; }
    .role-track { height: 5px; border-radius: var(--radius-control); background: var(--accent-hairline); overflow: hidden; }
    .role-fill { height: 100%; border-radius: inherit; background: var(--dire); }
    .role-row:nth-child(2) .role-fill { background: var(--radiant); }
    .role-row:nth-child(3) .role-fill { background: var(--amber); }
    .hero-list { display: grid; gap: var(--space-2); }
    .hero-row { display: grid; grid-template-columns: 29px minmax(0,1fr) 90px; align-items: center; gap: var(--space-2); }
    .hero-row img { width: 29px; height: 29px; border-radius: var(--radius-thumb); object-fit: cover; background: var(--surface); }
    .hero-row-name { min-width: 0; }
    .hero-row-name strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
    .hero-row-name span { color: var(--faint); font-size: 9px; }
    .hero-row-stat { color: var(--muted); font-size: 10px; text-align: right; }
    .hero-row-stat b { color: var(--green); }
    .timeline { display: grid; gap: 0; position: relative; }
    .timeline::before { content: ""; position: absolute; left: 12px; top: 12px; bottom: 12px; width: 1px; background: linear-gradient(var(--dire), var(--gold) 48%, var(--positive-veil)); }
    .match-item { position: relative; display: grid; grid-template-columns: 25px minmax(0,1fr) auto; gap: var(--space-3); align-items: center; padding: var(--space-3) 0; }
    .match-node { position: relative; z-index: 1; width: 25px; height: 25px; display: grid; place-items: center; border: 1px solid var(--accent-hairline); border-radius: 50%; background: var(--surface); color: var(--gold); font-size: 9px; }
    .match-main { min-width: 0; }
    .match-main strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
    .match-main span { display: block; margin-top: var(--space-1); color: var(--faint); font-size: 10px; }
    .match-heroes { display: flex; gap: var(--space-1); margin-top: var(--space-1); }
    .mini-hero { width: 24px; height: 16px; border-radius: var(--radius-thumb); object-fit: cover; opacity: .9; }
    .match-result { min-width: 55px; color: var(--green); font-size: 11px; font-weight: 800; text-align: right; }
    .match-result.loss { color: var(--rose); }
    .data-boundary { display: grid; grid-template-columns: 1fr auto; gap: var(--space-4); align-items: center; border-color: var(--accent-hairline); background: linear-gradient(145deg, var(--raised), var(--surface)); }
    .boundary-title { display: flex; align-items: center; gap: var(--space-2); color: var(--amber); font-size: 12px; font-weight: 800; }
    .boundary-title::before { content: "!"; display: grid; place-items: center; width: 20px; height: 20px; border: 1px solid var(--amber); border-radius: 50%; }
    .boundary-text { margin: var(--space-2) 0 0; color: var(--muted); font-size: 11px; }
    .boundary-text code { color: var(--amber); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
    .refresh-status { min-width: 145px; color: var(--faint); font-size: 10px; text-align: right; }
    .foot { padding-top: var(--space-6); color: var(--faint); font-size: 10px; text-align: center; }
    .muted { color: var(--faint); }
    @keyframes blink { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
    @media (max-width: 980px) {
      .hero { grid-template-columns: 1fr; }
      .hero-copy { min-height: 390px; }
      .player-select-grid { grid-template-columns: repeat(3, minmax(0,1fr)); }
      .dashboard-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .app { width: min(100% - 22px, 1440px); padding-top: var(--space-3); }
      .topbar { font-size: 9px; }
      .topbar .live span:last-child { display: none; }
      .hero-copy { padding: var(--space-6) var(--space-6); }
      h1 { font-size: clamp(22px, 7.2vw, 38px); letter-spacing: 0; }
      .panel { padding: var(--space-4) var(--space-3); }
      .panel-head { align-items: start; flex-direction: column; }
      .snapshot { text-align: left; }
      .player-select-grid { grid-template-columns: 1fr; }
      .kpi-grid { grid-template-columns: repeat(2, minmax(0,1fr)); }
      .kpi { min-height: 105px; padding: var(--space-3); }
      .kpi-value { font-size: 28px; }
      .hero-grid { grid-template-columns: 1fr; }
      .commentary-grid { grid-template-columns: 1fr; }
      .year-detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .year-chart { max-width: 100%; gap: var(--space-1); padding-left: 0; padding-right: 0; overflow-x: auto; overscroll-behavior-x: contain; }
      .year-bar-wrap { min-width: 24px; }
      .data-boundary { grid-template-columns: 1fr; }
      .refresh-status { text-align: left; }
      .share-actions { grid-template-columns: 1fr; }
      .share-actions .btn { width: 100%; }
    }
    /* Shared archive surface, hierarchy and keyboard states. */
    body { background:var(--canvas); font-size:var(--fs-body); line-height:1.6; }
    body::before, body::after, .hero-copy::before, .hero-copy::after { display:none; }
    .hero-copy,.panel { background:var(--surface); box-shadow:none; border-radius:var(--radius-report); }
    .hero,.hero-copy { min-height:0; }
    .panel::before { background:var(--accent-hairline); }
    .brand-icon,.eyebrow::before,.live-dot { filter:none; box-shadow:none; animation:none; }
    h1 { font-size:clamp(var(--fs-section),5vw,var(--fs-title)); line-height:1.35; white-space:normal; overflow-wrap:anywhere; }
    h1 em { text-shadow:none; }
    .section-title { font-size:var(--fs-section); letter-spacing:0; }
    .btn,.preset { min-height:44px; border-radius:var(--radius-control); color:var(--ink); background:var(--surface); border-color:var(--control-line); box-shadow:none; }
    .btn:hover,.preset:hover,.preset.active { background:var(--selected); border-color:var(--accent); box-shadow:none; }
    button:disabled { color:var(--muted); background:var(--raised); opacity:1; }
    button:focus-visible,input:focus-visible,a:focus-visible,summary:focus-visible { outline:3px solid var(--accent); outline-offset:2px; }
    .kpi-value { font-variant-numeric:tabular-nums; }
    .boundary-text,.offline-query-note,.foot { font-size:var(--fs-xs); }
    :root { --faint:var(--muted); }
    .offline-query-note,.quality-note { background:var(--selected); color:var(--muted); }
    .offline-query-note b,.quality-note b { color:var(--accent); }
    .player-select:hover { transform:none; }
    .player-select.selected { background:var(--selected); box-shadow:none; }
    .player-select.selected .select-check { box-shadow:none; }
    .player-select.selected .select-check::after { color:var(--canvas); }
    .player-select.selected .accent-bar,.kpi::after { display:none; }
    .share-actions { background:var(--selected); }
    @media (prefers-reduced-motion:reduce) { *,*::before,*::after { animation:none!important; transition:none!important; scroll-behavior:auto!important; } }
  </style>
</head>
<body>
  <main class="app">
    <header class="topbar">
      <div class="brand">
        <svg class="brand-icon" viewBox="0 0 64 64" role="img" aria-label="开黑档案原创标记">
          <title>开黑档案</title>
          <rect class="logo-frame" x="2" y="2" width="60" height="60" rx="15"/>
          <path class="logo-link" d="M18 43 32 17l15 26Z"/>
          <circle class="logo-node-dire" cx="18" cy="43" r="6"/>
          <circle class="logo-node-gold" cx="32" cy="17" r="6"/>
          <circle class="logo-node-radiant" cx="47" cy="43" r="6"/>
        </svg>
        <span>DOTA 2 // 开黑档案</span>
      </div>
      <div class="live"><span class="live-dot"></span><span>${serverGenerated ? '服务器生成报告' : '内置离线样例'}</span><span id="snapshot">读取中…</span></div>
    </header>

    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow">${serverGenerated ? '公开战绩 × 开黑档案' : '内置样例 × 离线体验'}</div>
        <h1>谁和谁上分，<em>谁和谁坐牢</em></h1>
        <p>${serverGenerated ? '本报告由服务器查询 OpenDota 公开记录生成。勾选组合查看同场同阵营记录、胜率、英雄池和年份走势；返回查询页可更换账号。' : '本体验包内置 3 位示例玩家的公开比赛快照。勾选任意组合，页面会离线重算同场同阵营记录、胜率、英雄池、年份走势与第一次一起出现的比赛。'}</p>
      </div>
    </section>

    <section class="panel" id="selector">
      <div class="panel-head">
        <div>
          <p class="section-kicker">01 / 阵容选择</p>
          <h2 class="section-title">选择你想复盘的队伍</h2>
          <p class="section-sub">从${serverGenerated ? '本次查询的' : '内置样例'}玩家中至少选择 2 人；任意组合都按“同一场、同一阵营”统计。</p>
        </div>
        <div class="snapshot" id="selectorSnapshot">OpenDota public API<br><b>资料名已嵌入本地页面</b></div>
      </div>
      <div class="offline-query-note">${serverGenerated ? '<a href="/">返回查询页，输入其他账号</a>；下载的 HTML 保留本次查询快照。' : '<b>为什么没有 ID 输入框？</b> 小红书小工具运行时不联网，无法即时请求 OpenDota；当前比赛版只能在 3 位已内置样例玩家之间组合复盘。'}</div>
      <div class="selector">
        <div class="selector-toolbar">
          <div class="preset-row">
            <button class="preset active" data-preset="2">双黑</button>
            <button class="preset" data-preset="3">三黑</button>
            <button class="preset" data-preset="4">四黑</button>
            <button class="preset" data-preset="5">五黑</button>
          </div>
          <div class="selected-count" id="selectedCount">读取中…</div>
        </div>
        <div class="player-select-grid" id="playerSelectGrid"></div>
      </div>
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">公开同场同阵营记录</div><div class="kpi-value" id="kpiGames">—</div><div class="kpi-note" id="kpiGamesNote">—</div></div>
        <div class="kpi"><div class="kpi-label">队伍胜率</div><div class="kpi-value" id="kpiWinrate">—</div><div class="kpi-note" id="kpiRecord">—</div></div>
        <div class="kpi"><div class="kpi-label">总局内时间</div><div class="kpi-value" id="kpiHours">—</div><div class="kpi-note" id="kpiAvg">—</div></div>
        <div class="kpi"><div class="kpi-label">第一次共同比赛</div><div class="kpi-value" id="kpiFirst">—</div><div class="kpi-note" id="kpiFirstMatch">—</div></div>
      </div>
      <div class="members" id="members"></div>
      <div class="share-actions">
        <div class="share-copy"><strong>生成开黑结算卡</strong><span>把当前组合的场次、胜率和锐评生成 3:4 图片。</span></div>
        <button class="btn" id="shareCard" type="button">生成分享卡</button>
        <div class="share-status" id="shareStatus" role="status"></div>
      </div>
    </section>

    <section class="panel commentary-panel">
      <div class="panel-head">
        <div>
          <p class="section-kicker">战报 / 开黑锐评</p>
          <h2 class="section-title">这组人的开黑表现怎么样？</h2>
          <p class="section-sub">就这几场战绩唠两句，别当实力鉴定。</p>
        </div>
      </div>
      <div class="commentary-grid" id="commentaryGrid"></div>
    </section>

    <section class="dashboard-grid">
      <div class="subpanel">
        <p class="section-kicker">02 / 战线年表</p>
        <h3>你们在哪些年份一起打得最多？</h3>
        <p class="hint">按所选组合的共同比赛日期归档；点击任意年份柱子查看该年的场次、战绩和时长。</p>
        <div class="year-chart" id="yearChart"></div>
        <div class="year-detail" id="yearDetail"></div>
      </div>
      <div class="subpanel">
        <p class="section-kicker">03 / 组队证据</p>
        <h3>一起打的记录</h3>
        <p class="hint">把“共同出现”和“可证明同队组队”分开看。</p>
        <div class="signal-grid" id="signalGrid"></div>
        <div class="quality-note" id="qualityNote"></div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <div>
          <p class="section-kicker">04 / 常掏什么英雄</p>
          <h2 class="section-title">共同比赛中的英雄选择</h2>
          <p class="section-sub">展示当前选中组合中每个人最常使用的英雄及对应战绩。</p>
        </div>
      </div>
      <div class="hero-grid" id="heroGrid"></div>
    </section>

    <section class="dashboard-grid">
      <div class="subpanel">
        <p class="section-kicker">05 / 初次集结</p>
        <h3 id="timelineTitle">第一次一起出现的比赛</h3>
        <p class="hint">按公开比赛记录中最早的时间排序。</p>
        <div class="timeline" id="timeline"></div>
      </div>
      <div class="subpanel">
        <p class="section-kicker">06 / 连胜节奏</p>
        <h3>最长连胜 / 连败</h3>
        <p class="hint">只在所选组合的同阵营共同比赛中计算。</p>
        <div class="signal-grid" id="streaks"></div>
      </div>
    </section>

    <section class="panel data-boundary">
      <div>
        <div class="boundary-title">${serverGenerated ? '公开数据边界' : '离线样例与公开数据边界'}</div>
        <p class="boundary-text">本页记录 OpenDota 在 <code id="fetchedAt">—</code> 返回的${serverGenerated ? '公开比赛快照，查询数据会缓存在服务器上' : '示例快照，不联网，也不支持输入新账号'}。它只能覆盖 OpenDota 看得到、且已解析的比赛；隐私设置、未解析比赛或历史数据缺口都会让数量偏少。“同场同阵营”不等于 Valve 官方认定的组队场次。</p>
      </div>
      <div>
        <div class="btn offline-badge" id="refreshProfiles">${serverGenerated ? '公开比赛快照' : '内置样例 / 离线体验'}</div>
        <div class="refresh-status" id="refreshStatus">数据已打包在页面内；不会发起网络请求</div>
      </div>
    </section>

    <footer class="foot">DOTA 2 开黑档案 · ${serverGenerated ? '公开战绩报告' : '内置离线样例'} · 比赛数据来自 OpenDota 公开记录</footer>
  </main>

  <div class="share-modal" id="shareModal" hidden>
    <div class="share-backdrop" id="shareBackdrop"></div>
    <section class="share-dialog" role="dialog" aria-modal="true" aria-labelledby="shareTitle">
      <div class="share-dialog-head"><h2 id="shareTitle">开黑结算卡</h2><button class="icon-button" id="closeShare" type="button" aria-label="关闭分享卡预览">×</button></div>
      <img class="share-preview" id="sharePreview" alt="当前开黑组合的分享卡预览">
      <p class="share-hint" id="shareHint">可预览或下载分享卡。</p>
      <div class="share-dialog-actions"><button class="btn" id="saveShare" type="button">保存图片</button></div>
    </section>
  </div>

  <script>
    window.DOTA_DATA = __DATA_PAYLOAD__;
  </script>
  <script>
    (function () {
      'use strict';
      var DATA = window.DOTA_DATA;
      var IDS = DATA.ids.slice();
      var state = { selected: (DATA.meta.default_selected || IDS).slice(), year: null };
      var shareDataUrl = '';
      var tz = 'Asia/Shanghai';

      function esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
          return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
        });
      }
      function player(id) { return DATA.players[id]; }
      function hero(id) { return DATA.heroes[String(id)] || { name: '英雄 #' + id, slug: 'unknown', roles: [] }; }
      function avatarHtml(p, cls) {
        var initial = esc((p.name || '?').slice(0, 1));
        if (p.avatar) return '<img class="avatar ' + (cls || '') + '" src="' + esc(p.avatar) + '" alt="' + esc(p.name) + ' 的头像">';
        return '<span class="avatar ' + (cls || '') + ' avatar-fallback">' + initial + '</span>';
      }
      function heroImageUrl(h) {
        return h.image || '';
      }
      function dateTime(timestamp, compact) {
        if (!timestamp) return '未知时间';
        return new Intl.DateTimeFormat('zh-CN', compact ? { timeZone: tz, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(Number(timestamp) * 1000));
      }
      function dateOnly(timestamp) {
        if (!timestamp) return '—';
        return new Intl.DateTimeFormat('zh-CN', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Number(timestamp) * 1000));
      }
      function yearOf(timestamp) {
        return new Intl.DateTimeFormat('en', { timeZone: tz, year: 'numeric' }).format(new Date(Number(timestamp) * 1000));
      }
      function formatHours(seconds) {
        var hours = seconds / 3600;
        return hours >= 100 ? hours.toFixed(0) + ' h' : hours.toFixed(1) + ' h';
      }
      function formatDuration(seconds) {
        var mins = Math.round(seconds / 60);
        var h = Math.floor(mins / 60);
        var m = mins % 60;
        return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + 'm';
      }
      function winFor(record, id) {
        var row = record.players[id];
        return !!row && record.radiant_win === row.radiant;
      }
      function groupLabel(ids) {
        return ids.map(function (id) { return player(id).name; }).join(' × ');
      }
      function isSameTeam(record, ids) {
        var rows = ids.map(function (id) { return record.players[id]; });
        if (rows.some(function (row) { return !row; })) return false;
        return rows.every(function (row) { return row.radiant === rows[0].radiant; });
      }
      function getStats(ids) {
        var present = [];
        var conflicts = 0;
        DATA.matches.forEach(function (record) {
          if (!ids.every(function (id) { return !!record.players[id]; })) return;
          if (isSameTeam(record, ids)) present.push(record);
          else conflicts += 1;
        });
        present.sort(function (a, b) { return Number(a.start_time) - Number(b.start_time); });
        var wins = present.filter(function (record) { return winFor(record, ids[0]); }).length;
        var duration = present.reduce(function (sum, record) { return sum + Number(record.duration || 0); }, 0);
        var partyKnown = present.filter(function (record) {
          return ids.every(function (id) { return Number(record.players[id].partySize) >= ids.length; });
        }).length;
        return {
          ids: ids.slice(),
          matches: present,
          allPresent: present.length + conflicts,
          conflicts: conflicts,
          games: present.length,
          wins: wins,
          losses: present.length - wins,
          duration: duration,
          partyKnown: partyKnown,
          winrate: present.length ? wins / present.length : 0,
          first: present[0] || null,
          last: present[present.length - 1] || null
        };
      }
      function setSelection(ids) {
        state.selected = ids.slice();
        state.year = null;
        render();
        document.getElementById('selector').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      function renderRoster() {
        var html = IDS.map(function (id) {
          var p = player(id);
          var selected = state.selected.indexOf(id) >= 0;
          return '<label class="player-select ' + (selected ? 'selected' : '') + '">' +
            '<input type="checkbox" data-player-check="' + id + '" ' + (selected ? 'checked' : '') + '>' +
            '<span class="select-check"></span>' +
            '<div class="player-line">' + avatarHtml(p) + '<div class="player-name"><strong>' + esc(p.name) + '</strong><span>' + esc(p.tag) + '</span></div></div>' +
            '<code class="player-id">' + esc(id) + '</code><span class="accent-bar"></span></label>';
        }).join('');
        document.getElementById('playerSelectGrid').innerHTML = html;
        document.getElementById('selectedCount').textContent = '已选 ' + state.selected.length + ' / ' + IDS.length + ' 人';
        document.querySelectorAll('[data-preset]').forEach(function (button) {
          var size = Number(button.getAttribute('data-preset'));
          button.hidden = size > IDS.length;
          button.classList.toggle('active', size === state.selected.length);
        });
      }
      function renderMembers(stats) {
        document.getElementById('members').innerHTML = stats.ids.map(function (id) {
          var p = player(id);
          return '<span class="member-chip">' + avatarHtml(p) + '<b>' + esc(p.name) + '</b></span>';
        }).join('');
      }
      function renderKpis(stats) {
        document.getElementById('kpiGames').textContent = stats.games.toLocaleString('en-US');
        document.getElementById('kpiGamesNote').textContent = stats.conflicts ? stats.conflicts + ' 场同场但不同阵营未计入' : '未发现不同阵营同场记录';
        document.getElementById('kpiWinrate').textContent = (stats.winrate * 100).toFixed(1) + '%';
        document.getElementById('kpiRecord').textContent = stats.wins + ' 胜 · ' + stats.losses + ' 负';
        document.getElementById('kpiHours').textContent = formatHours(stats.duration);
        document.getElementById('kpiAvg').textContent = stats.games ? '平均 ' + formatDuration(stats.duration / stats.games) + ' / 局' : '暂无共同比赛';
        document.getElementById('kpiFirst').textContent = stats.first ? dateOnly(stats.first.start_time) : '未查到';
        document.getElementById('kpiFirstMatch').textContent = stats.first ? '比赛 ' + stats.first.match_id : '公开快照没有同队记录';
      }
      function commentCard(label, title, body, meta, tone) {
        return '<article class="comment-card ' + esc(tone || '') + '">' +
          '<span class="comment-label">' + esc(label) + '</span>' +
          '<h3>' + esc(title) + '</h3>' +
          '<p>' + esc(body) + '</p>' +
          '<span class="comment-meta">' + esc(meta) + '</span>' +
        '</article>';
      }
      function renderCommentary(stats) {
        var target = document.getElementById('commentaryGrid');
        var mode = ({ 2: '双黑', 3: '三黑', 4: '四黑', 5: '五黑' })[stats.ids.length] || stats.ids.length + ' 人组合';
        if (!stats.games) {
          target.innerHTML =
            commentCard('一起打了多久', '公开快照里还没有交集', '当前没有查到这些账号同时出现在同一阵营的比赛，因此无法判断活跃年份、胜率或英雄习惯。这不等同于确定没有一起玩过。', mode + ' · 公开数据可能存在缺口', 'muted') +
            commentCard('解读边界', '先不要把“没有记录”当成“没有开黑”', '隐私设置、未解析比赛和早期历史记录缺失都会让公开数据偏少。换一个组合后，点评会立即重新计算。', '数据来源：当前内嵌的 OpenDota 快照', 'muted') +
            commentCard('一句话锐评', '一把都没查到，先别分锅', '没有共同比赛样本时，夸人和分锅都只是脑补。先换一个组合，或者等待更多公开比赛被解析。', '零样本不做实力结论', 'verdict muted');
          return;
        }

        var byYear = {};
        stats.matches.forEach(function (record) {
          var year = yearOf(record.start_time);
          byYear[year] = (byYear[year] || 0) + 1;
        });
        var years = Object.keys(byYear).sort();
        var peakYear = years.reduce(function (best, year) { return !best || byYear[year] > byYear[best] ? year : best; }, null);
        var peakShare = peakYear ? byYear[peakYear] / stats.games : 0;
        var activityTitle;
        var activityBody;
        if (stats.games >= 500) {
          activityTitle = '这是一组长期固定搭档';
          activityBody = '共同比赛已经超过 500 场，不是偶尔碰巧排到一起。' + peakYear + ' 年最密集，共 ' + byYear[peakYear] + ' 场，占全部记录的 ' + (peakShare * 100).toFixed(1) + '%。';
        } else if (stats.games >= 100) {
          activityTitle = '这几个是老队友了';
          activityBody = '公开记录里有 ' + stats.games + ' 场同阵营比赛，足以看出持续合作的痕迹。最活跃的是 ' + peakYear + ' 年，共 ' + byYear[peakYear] + ' 场。';
        } else if (stats.games >= 20) {
          activityTitle = '有一段清晰的共同作战经历';
          activityBody = '目前找到 ' + stats.games + ' 场共同比赛，主要集中在 ' + peakYear + ' 年。样本可以观察趋势，但还不适合对细小差距下结论。';
        } else {
          activityTitle = '才查到这几把';
          activityBody = '目前只找到 ' + stats.games + ' 场共同比赛，一两场胜负就会明显改变比例。这里更适合当作开黑线索，而不是稳定实力评价。';
        }
        var activityMeta = dateOnly(stats.first.start_time) + ' → ' + dateOnly(stats.last.start_time) + ' · 覆盖 ' + years.length + ' 个年份';

        var winratePct = stats.winrate * 100;
        var recordTitle;
        var recordBody;
        var recordTone;
        if (stats.games < 20) {
          recordTitle = '胜率暂时只能参考';
          recordBody = stats.wins + ' 胜 ' + stats.losses + ' 负，胜率 ' + winratePct.toFixed(1) + '%。因为样本较少，几场比赛就能让结果发生明显变化。';
          recordTone = 'muted';
        } else if (winratePct >= 55) {
          recordTitle = '这套组合明显赢多输少';
          recordBody = '整体胜率达到 ' + winratePct.toFixed(1) + '%，长期结果明显偏正向，说明这组人同时出现时通常能把优势转化成胜场。';
          recordTone = 'good';
        } else if (winratePct >= 50) {
          recordTitle = '整体战绩小幅占优';
          recordBody = '胜率为 ' + winratePct.toFixed(1) + '%，赢面略高于五五开。优势不算夸张，但长期累积下来仍然多赢了 ' + (stats.wins - stats.losses) + ' 场。';
          recordTone = 'good';
        } else if (winratePct >= 47) {
          recordTitle = '整体非常接近五五开';
          recordBody = '胜率为 ' + winratePct.toFixed(1) + '%，胜负差距不大。这类组合往往更像稳定娱乐开黑，而不是单纯追求高胜率。';
          recordTone = '';
        } else {
          recordTitle = '这套组合目前输多赢少';
          recordBody = '整体胜率为 ' + winratePct.toFixed(1) + '%，公开记录中负场比胜场多 ' + (stats.losses - stats.wins) + ' 场。可能与阵容磨合、版本时期或固定英雄选择有关。';
          recordTone = 'dire';
        }

        var recentSize = Math.min(20, stats.games);
        var recent = stats.matches.slice(-recentSize);
        var recentWins = recent.filter(function (record) { return winFor(record, stats.ids[0]); }).length;
        var recentRate = recentWins / recentSize * 100;
        var delta = recentRate - winratePct;
        var recentTitle;
        var recentTone;
        if (delta >= 5) {
          recentTitle = '最近一段状态在升温';
          recentTone = 'good';
        } else if (delta <= -5) {
          recentTitle = '最近一段状态有所回落';
          recentTone = 'dire';
        } else {
          recentTitle = '近期表现接近长期水平';
          recentTone = '';
        }
        var longestWin = findStreak(stats.matches, true);
        var longestLoss = findStreak(stats.matches, false);
        var recentBody = '最近 ' + recentSize + ' 场取得 ' + recentWins + ' 胜，胜率 ' + recentRate.toFixed(1) + '%，比整体' + (Math.abs(delta) < .05 ? '几乎没有变化' : (delta > 0 ? '高 ' : '低 ') + Math.abs(delta).toFixed(1) + ' 个百分点') + '。';
        var recentMeta = '历史最长连胜 ' + longestWin.length + ' 场 · 最长连败 ' + longestLoss.length + ' 场';

        var heroProfiles = stats.ids.map(function (id) {
          var counts = {};
          var wins = {};
          stats.matches.forEach(function (record) {
            var heroId = String(record.players[id].hero_id);
            counts[heroId] = (counts[heroId] || 0) + 1;
            wins[heroId] = (wins[heroId] || 0) + (winFor(record, id) ? 1 : 0);
          });
          var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
          if (!top) return { id: id, note: player(id).name + '：暂无', share: 0 };
          return {
            id: id,
            note: player(id).name + '：' + hero(top).name + ' ' + counts[top] + ' 场（' + (wins[top] / counts[top] * 100).toFixed(0) + '%）',
            share: counts[top] / stats.games,
            heroName: hero(top).name
          };
        });
        var mostFixed = heroProfiles.reduce(function (best, item) { return !best || item.share > best.share ? item : best; }, null);
        var heroTitle = mostFixed && mostFixed.share >= .3 ? player(mostFixed.id).name + ' 的舒适区非常明显' : (mostFixed && mostFixed.share >= .16 ? '招牌英雄已经写在脸上' : '英雄选择没有被单一绝活绑死');
        var heroBody = heroProfiles.map(function (item) { return item.note; }).join('；') + '。' + (mostFixed && mostFixed.share >= .3 ? mostFixed.heroName + ' 占其当前组合比赛的 ' + (mostFixed.share * 100).toFixed(1) + '%，这已经不是偏爱，是常驻。' : '这些是当前组合里的最高频选择，不代表完整账号生涯的绝对主力。');

        var playerAverages = stats.ids.map(function (id) {
          var total = stats.matches.reduce(function (sum, record) {
            var row = record.players[id];
            sum.kills += Number(row.kills || 0);
            sum.deaths += Number(row.deaths || 0);
            sum.assists += Number(row.assists || 0);
            return sum;
          }, { kills: 0, deaths: 0, assists: 0 });
          return { id: id, kills: total.kills / stats.games, deaths: total.deaths / stats.games, assists: total.assists / stats.games };
        });
        function highestBy(key) {
          return playerAverages.reduce(function (best, item) { return !best || item[key] > best[key] ? item : best; }, null);
        }
        var killLead = highestBy('kills');
        var assistLead = highestBy('assists');
        var deathLead = highestBy('deaths');
        var roleBody = '人头最多的是 ' + player(killLead.id).name + '，场均 ' + killLead.kills.toFixed(1) + '；助攻最多的是 ' + player(assistLead.id).name + '，场均 ' + assistLead.assists.toFixed(1) + '；死亡最多的是 ' + player(deathLead.id).name + '，场均 ' + deathLead.deaths.toFixed(1) + '。';
        var roleMeta = '死亡多不自动等于最坑：辅助、先手和脏活位通常更容易付账';

        var proofRate = stats.partyKnown / stats.games * 100;
        var proofTitle;
        var proofBody;
        var proofTone;
        if (proofRate >= 80) {
          proofTitle = '这组开黑证据相当硬';
          proofBody = '有 ' + stats.partyKnown + ' 场公开记录的组队人数足以覆盖当前 ' + mode + '，占共同比赛的 ' + proofRate.toFixed(1) + '%。';
          proofTone = 'good';
        } else if (proofRate >= 30) {
          proofTitle = '能确认组队，但证据不是场场齐全';
          proofBody = '公开组队人数足够的记录为 ' + stats.partyKnown + ' / ' + stats.games + ' 场。其余比赛仍能确认同场同阵营，只是组队人数字段没有给全。';
          proofTone = '';
        } else {
          proofTitle = 'OpenDota 对老组队记录的记性不太好';
          proofBody = '只有 ' + stats.partyKnown + ' / ' + stats.games + ' 场公开记录带有足够的组队人数。别把字段缺失误解成这些人没有一起排。';
          proofTone = 'muted';
        }

        var verdictTitle;
        var verdictBody;
        var verdictTone;
        if (stats.games < 20) {
          verdictTitle = '才打这几把，谁带谁还不好说';
          verdictBody = stats.games + ' 场，还看不出谁带谁。再打几把看看。';
          verdictTone = 'verdict muted';
        } else if (winratePct >= 55 && delta >= 0) {
          verdictTitle = '这车能赢，下把还叫你们';
          verdictBody = '总胜率不低，最近也没掉链子。这车有得打。';
          verdictTone = 'verdict good';
        } else if (winratePct >= 50) {
          verdictTitle = '赢得比输得多，兄弟局还能打';
          verdictBody = '赢得多一点，还没到随便选都能赢的程度。';
          verdictTone = 'verdict good';
        } else if (winratePct >= 47) {
          verdictTitle = '有来有回，胜负五五开';
          verdictBody = '赢一把输一把，兄弟倒是一把没少陪。';
          verdictTone = 'verdict';
        } else if (delta >= 5) {
          verdictTitle = '前面掉的分，最近往回打了';
          verdictBody = '总战绩还没打回来，最近几把倒是赢多了。';
          verdictTone = 'verdict';
        } else {
          verdictTitle = '输得比赢得多，下把还打不？';
          verdictBody = '一起打了不少，输的还是更多。至于输在哪，得翻录像。';
          verdictTone = 'verdict dire';
        }

        target.innerHTML =
          commentCard('一起打了多久', activityTitle, activityBody, activityMeta, stats.games < 20 ? 'muted' : '') +
          commentCard('这车能不能赢', recordTitle, recordBody, stats.wins + ' 胜 · ' + stats.losses + ' 负 · ' + mode, recordTone) +
          commentCard('近期状态', recentTitle, recentBody, recentMeta, recentTone) +
          commentCard('常掏什么英雄', heroTitle, heroBody, '括号内为该英雄在当前组合中的胜率', '') +
          commentCard('队内分工', '人头、助攻和阵亡，摊开看看', roleBody, roleMeta, deathLead.deaths >= 10 ? 'dire' : '') +
          commentCard('证据硬度', proofTitle, proofBody, '组队人数字段缺失不影响“同场同阵营”的判断', proofTone) +
          commentCard('一句话锐评', verdictTitle, verdictBody, '基于当前组合的 ' + stats.games + ' 场公开共同比赛', verdictTone);
      }
      function renderYears(stats) {
        var byYear = {};
        stats.matches.forEach(function (record) {
          var year = yearOf(record.start_time);
          if (!byYear[year]) byYear[year] = { games: 0, wins: 0, duration: 0, first: null, last: null };
          byYear[year].games += 1;
          byYear[year].wins += winFor(record, stats.ids[0]) ? 1 : 0;
          byYear[year].duration += Number(record.duration || 0);
          if (!byYear[year].first || Number(record.start_time) < Number(byYear[year].first.start_time)) byYear[year].first = record;
          if (!byYear[year].last || Number(record.start_time) > Number(byYear[year].last.start_time)) byYear[year].last = record;
        });
        var years = Object.keys(byYear).sort();
        var max = Math.max.apply(null, years.map(function (year) { return byYear[year].games; }).concat([1]));
        var selectedYear = state.year && byYear[state.year] ? state.year : (years[years.length - 1] || null);
        state.year = selectedYear;
        document.getElementById('yearChart').innerHTML = years.length ? years.map(function (year) {
          var count = byYear[year].games;
          var height = Math.max(4, Math.round(count / max * 155));
          return '<div class="year-bar-wrap ' + (year === selectedYear ? 'selected' : '') + '" data-year="' + year + '" role="button" tabindex="0" aria-label="查看 ' + year + ' 年统计"><div class="year-bar" style="height:' + height + 'px"><span class="year-count">' + count + '</span></div><span class="year-label">' + year + '</span></div>';
        }).join('') : '<span class="muted">没有年度数据</span>';
        var detail = document.getElementById('yearDetail');
        if (!selectedYear) {
          detail.innerHTML = '<div class="muted">当前组合没有可显示的年度统计。</div>';
          return;
        }
        var item = byYear[selectedYear];
        var losses = item.games - item.wins;
        detail.innerHTML = '<div class="year-detail-head"><strong>' + selectedYear + ' 年</strong><span>点击其它年份柱子切换</span></div>' +
          '<div class="year-detail-grid">' +
            '<div class="year-detail-stat"><span>共同比赛</span><b>' + item.games + ' 场</b></div>' +
            '<div class="year-detail-stat"><span>战绩 / 胜率</span><b>' + item.wins + ' 胜 · ' + losses + ' 负 · ' + (item.wins / item.games * 100).toFixed(1) + '%</b></div>' +
            '<div class="year-detail-stat"><span>总时长 / 平均</span><b>' + formatHours(item.duration) + ' · ' + formatDuration(item.duration / item.games) + ' / 局</b></div>' +
            '<div class="year-detail-stat"><span>首场时间</span><b>' + dateTime(item.first.start_time) + '</b></div>' +
            '<div class="year-detail-stat"><span>末场时间</span><b>' + dateTime(item.last.start_time) + '</b></div>' +
          '</div>';
        document.querySelectorAll('[data-year]').forEach(function (bar) {
          bar.addEventListener('click', function () { state.year = bar.getAttribute('data-year'); renderYears(stats); });
          bar.addEventListener('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); state.year = bar.getAttribute('data-year'); renderYears(stats); } });
        });
      }
      function renderSignals(stats) {
        var first = stats.first;
        var firstGroupSizeKnown = first ? state.selected.every(function (id) { return first.players[id].partySize != null; }) : false;
        var firstGroupSizeEnough = first ? state.selected.every(function (id) { return Number(first.players[id].partySize) >= state.selected.length; }) : false;
        document.getElementById('signalGrid').innerHTML =
          '<div class="signal"><span class="signal-label">同时出现（不分阵营）</span><strong class="signal-value">' + stats.allPresent.toLocaleString('en-US') + ' 场</strong></div>' +
          '<div class="signal"><span class="signal-label">同阵营共同比赛</span><strong class="signal-value good">' + stats.games.toLocaleString('en-US') + ' 场</strong></div>' +
          '<div class="signal"><span class="signal-label">公开组队人数足够的场次</span><strong class="signal-value ' + (stats.partyKnown ? 'good' : 'warn') + '">' + stats.partyKnown + ' / ' + stats.games + '</strong></div>' +
          '<div class="signal"><span class="signal-label">首场的组队人数记录</span><strong class="signal-value">' + (firstGroupSizeKnown ? (firstGroupSizeEnough ? '满足人数' : '不足 / 不一致') : '缺失') + '</strong></div>';
        document.getElementById('qualityNote').innerHTML = '<b>为什么可能没有首场时间：</b>如果某个组合显示“未查到”，表示当前公开快照没有返回这组账号同时同阵营的记录，不等同于确定没有一起玩过。组队人数只是列表里的辅助字段，很多老比赛为空，不能替代完整的队伍编号。';
      }
      function renderHeroes(stats) {
        document.getElementById('heroGrid').innerHTML = stats.ids.map(function (id) {
          var p = player(id);
          var heroStats = {};
          stats.matches.forEach(function (record) {
            var row = record.players[id];
            if (!row) return;
            var key = String(row.hero_id);
            if (!heroStats[key]) heroStats[key] = { games: 0, wins: 0, kills: 0, deaths: 0, assists: 0 };
            heroStats[key].games += 1;
            heroStats[key].wins += winFor(record, id) ? 1 : 0;
            heroStats[key].kills += Number(row.kills || 0);
            heroStats[key].deaths += Number(row.deaths || 0);
            heroStats[key].assists += Number(row.assists || 0);
          });
          var list = Object.keys(heroStats).sort(function (a, b) { return heroStats[b].games - heroStats[a].games; });
          var roleCount = { 核心: 0, 辅助: 0, 混合: 0 };
          list.forEach(function (heroId) {
            var roles = hero(heroId).roles || [];
            if (roles.indexOf('Carry') >= 0 && roles.indexOf('Support') >= 0) roleCount.混合 += heroStats[heroId].games;
            else if (roles.indexOf('Carry') >= 0) roleCount.核心 += heroStats[heroId].games;
            else roleCount.辅助 += heroStats[heroId].games;
          });
          var total = roleCount.核心 + roleCount.辅助 + roleCount.混合 || 1;
          return '<div class="hero-column">' +
            '<div class="hero-column-head">' + avatarHtml(p) + '<div><strong>' + esc(p.name) + '</strong><span>' + stats.games + ' 场共同比赛</span></div></div>' +
            '<div class="role-lens">' +
              ['核心', '辅助', '混合'].map(function (role) {
                var percent = Math.round(roleCount[role] / total * 100);
                return '<div class="role-row"><span>' + role + '</span><div class="role-track"><div class="role-fill" style="width:' + percent + '%"></div></div><span>' + percent + '%</span></div>';
              }).join('') +
            '</div>' +
            '<div class="hero-list">' + (list.length ? list.slice(0, 7).map(function (heroId) {
              var h = hero(heroId);
              var s = heroStats[heroId];
              var wr = s.wins / s.games * 100;
              return '<div class="hero-row"><img src="' + heroImageUrl(h) + '" alt=""><div class="hero-row-name"><strong>' + esc(h.name) + '</strong><span>' + s.kills.toFixed(1) + ' / ' + s.deaths.toFixed(1) + ' / ' + s.assists.toFixed(1) + ' avg</span></div><div class="hero-row-stat">' + s.games + ' 场 · <b>' + wr.toFixed(1) + '%</b></div></div>';
            }).join('') : '<div class="muted">暂无英雄记录</div>') + '</div></div>';
        }).join('');
      }
      function renderMatchItem(record, ids, index) {
        var result = winFor(record, ids[0]);
        var heroesHtml = ids.map(function (id) {
          var h = hero(record.players[id].hero_id);
          return '<img class="mini-hero" src="' + heroImageUrl(h) + '" alt="' + esc(h.name) + '" title="' + esc(player(id).name + ' · ' + h.name) + '">';
        }).join('');
        return '<div class="match-item"><span class="match-node">' + String(index + 1).padStart(2, '0') + '</span><div class="match-main"><strong>' + dateTime(record.start_time) + '</strong><span>比赛 ' + esc(record.match_id) + ' · ' + formatDuration(record.duration) + '</span><div class="match-heroes">' + heroesHtml + '</div></div><strong class="match-result ' + (result ? '' : 'loss') + '">' + (result ? '胜' : '负') + '</strong></div>';
      }
      function renderTimeline(stats) {
        var first = stats.matches.slice(0, 5);
        document.getElementById('timelineTitle').textContent = stats.first ? '第一次一起出现的比赛' : '没有可显示的首场记录';
        document.getElementById('timeline').innerHTML = first.length ? first.map(function (record, i) { return renderMatchItem(record, stats.ids, i); }).join('') : '<div class="muted">当前公开快照没有返回这组账号同时同阵营的比赛，因此没有首场时间；这不等同于确定没有一起玩过。</div>';
      }
      function findStreak(matches, win) {
        var best = { length: 0, start: null, end: null };
        var current = [];
        matches.forEach(function (record) {
          var isWin = winFor(record, state.selected[0]);
          if (isWin === win) current.push(record);
          else {
            if (current.length > best.length) best = { length: current.length, start: current[0], end: current[current.length - 1] };
            current = [];
          }
        });
        if (current.length > best.length) best = { length: current.length, start: current[0], end: current[current.length - 1] };
        return best;
      }
      function renderStreaks(stats) {
        var win = findStreak(stats.matches, true);
        var loss = findStreak(stats.matches, false);
        function row(label, item, good) {
          var detail = item.length ? item.length + ' 场 · ' + dateOnly(item.start.start_time) + ' → ' + dateOnly(item.end.start_time) : '暂无';
          return '<div class="signal"><span class="signal-label">' + label + '</span><strong class="signal-value ' + (good ? 'good' : 'warn') + '">' + detail + '</strong></div>';
        }
        document.getElementById('streaks').innerHTML = row('最长连胜', win, true) + row('最长连败', loss, false) + '<div class="signal"><span class="signal-label">最近一场</span><strong class="signal-value">' + (stats.last ? dateTime(stats.last.start_time, true) : '—') + '</strong></div>';
      }
      function roundedRectPath(ctx, x, y, width, height, radius) {
        var r = Math.min(radius, width / 2, height / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + width - r, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + r);
        ctx.lineTo(x + width, y + height - r);
        ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
        ctx.lineTo(x + r, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      }
      function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
        var chars = Array.from(String(text || ''));
        var lines = [];
        var line = '';
        chars.forEach(function (char) {
          var test = line + char;
          if (line && ctx.measureText(test).width > maxWidth) {
            lines.push(line);
            line = char;
          } else {
            line = test;
          }
        });
        if (line) lines.push(line);
        if (lines.length > maxLines) {
          lines = lines.slice(0, maxLines);
          var last = lines[maxLines - 1];
          while (last && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
          lines[maxLines - 1] = last + '…';
        }
        lines.forEach(function (item, index) { ctx.fillText(item, x, y + index * lineHeight); });
        return y + lines.length * lineHeight;
      }
      function shareVerdict(stats) {
        if (!stats.games) return '公开样例里暂时没有这组人的同阵营共同比赛。';
        var winrate = stats.winrate * 100;
        if (stats.games < 20) return '才打这几把，谁带谁还不好说。';
        if (winrate >= 55) return '这车能赢，下把还叫你们。';
        if (winrate >= 50) return '赢得比输得多，兄弟局还能打。';
        if (winrate >= 47) return '有来有回，胜负五五开。';
        return '输得比赢得多，下把还打不？';
      }
      function generateShareCard() {
        var stats = getStats(state.selected);
        var canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1440;
        var ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('当前环境无法创建分享卡');

        var background = ctx.createLinearGradient(0, 0, 1080, 1440);
        background.addColorStop(0, '${sharePalette["surface"]}');
        background.addColorStop(.48, '${sharePalette["canvas"]}');
        background.addColorStop(1, '${sharePalette["raised"]}');
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, 1080, 1440);

        var glow = ctx.createRadialGradient(840, 180, 0, 840, 180, 430);
        glow.addColorStop(0, '${sharePalette["positive-veil"]}');
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 1080, 720);
        ctx.strokeStyle = '${sharePalette["accent-hairline"]}';
        ctx.lineWidth = 2;
        for (var ring = 0; ring < 4; ring += 1) {
          ctx.beginPath();
          ctx.arc(910, 1280, 110 + ring * 72, 0, Math.PI * 2);
          ctx.stroke();
        }

        roundedRectPath(ctx, 66, 62, 948, 1316, 42);
        ctx.strokeStyle = '${sharePalette["accent-hairline"]}';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.strokeStyle = '${sharePalette["accent"]}';
        ctx.lineWidth = 8;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(104, 142);
        ctx.lineTo(136, 88);
        ctx.lineTo(170, 142);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '${sharePalette["negative"]}'; ctx.beginPath(); ctx.arc(104, 142, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '${sharePalette["accent"]}'; ctx.beginPath(); ctx.arc(136, 88, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '${sharePalette["positive"]}'; ctx.beginPath(); ctx.arc(170, 142, 13, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '${sharePalette["muted"]}';
        ctx.font = '700 25px "Microsoft YaHei", sans-serif';
        ctx.letterSpacing = '2px';
        ctx.fillText('DOTA 2 // 开黑档案', 206, 120);
        ctx.fillStyle = '${sharePalette["accent"]}';
        ctx.font = '700 22px "Microsoft YaHei", sans-serif';
        ctx.fillText(DATA.meta.server_generated ? '公开战绩 · 开黑档案' : '内置样例 · 离线体验', 206, 158);

        var mode = ({ 2: '双黑', 3: '三黑', 4: '四黑', 5: '五黑' })[stats.ids.length] || stats.ids.length + ' 人组合';
        ctx.fillStyle = '${sharePalette["ink"]}';
        ctx.font = '900 64px "Microsoft YaHei", sans-serif';
        var names = stats.ids.map(function (id) { return player(id).name; }).join(' × ');
        var namesEnd = drawWrappedText(ctx, names, 86, 276, 908, 82, 2);
        ctx.fillStyle = '${sharePalette["muted"]}';
        ctx.font = '500 27px "Microsoft YaHei", sans-serif';
        ctx.fillText(mode + ' · 同场同阵营公开记录', 88, namesEnd + 16);

        function drawMetric(x, y, label, value, note, accent) {
          roundedRectPath(ctx, x, y, 430, 190, 28);
          ctx.fillStyle = '${sharePalette["surface"]}';
          ctx.fill();
          ctx.strokeStyle = '${sharePalette["line"]}';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '${sharePalette["muted"]}';
          ctx.font = '500 24px "Microsoft YaHei", sans-serif';
          ctx.fillText(label, x + 28, y + 47);
          ctx.fillStyle = accent;
          ctx.font = '900 52px "Microsoft YaHei", sans-serif';
          ctx.fillText(value, x + 28, y + 112);
          ctx.fillStyle = '${sharePalette["quiet"]}';
          ctx.font = '500 20px "Microsoft YaHei", sans-serif';
          ctx.fillText(note, x + 28, y + 153);
        }

        var metricY = Math.max(448, namesEnd + 72);
        drawMetric(86, metricY, '共同比赛', stats.games.toLocaleString('en-US') + ' 场', stats.conflicts ? stats.conflicts + ' 场不同阵营未计入' : '同场同阵营', '${sharePalette["ink"]}');
        drawMetric(564, metricY, '队伍胜率', (stats.winrate * 100).toFixed(1) + '%', stats.wins + ' 胜 · ' + stats.losses + ' 负', '${sharePalette["positive"]}');
        drawMetric(86, metricY + 222, '总局内时间', formatHours(stats.duration), stats.games ? '平均 ' + formatDuration(stats.duration / stats.games) + ' / 局' : '暂无共同比赛', '${sharePalette["accent"]}');
        drawMetric(564, metricY + 222, '第一次共同比赛', stats.first ? dateOnly(stats.first.start_time) : '未查到', stats.first ? '比赛 ' + stats.first.match_id : '公开样例无记录', '${sharePalette["negative"]}');

        var verdictY = metricY + 456;
        roundedRectPath(ctx, 86, verdictY, 908, 260, 32);
        var verdictGradient = ctx.createLinearGradient(86, verdictY, 994, verdictY + 260);
        verdictGradient.addColorStop(0, '${sharePalette["negative-veil"]}');
        verdictGradient.addColorStop(.55, '${sharePalette["selected"]}');
        verdictGradient.addColorStop(1, '${sharePalette["positive-veil"]}');
        ctx.fillStyle = verdictGradient;
        ctx.fill();
        ctx.strokeStyle = '${sharePalette["accent-hairline"]}';
        ctx.stroke();
        ctx.fillStyle = '${sharePalette["accent"]}';
        ctx.font = '800 22px "Microsoft YaHei", sans-serif';
        ctx.fillText('一句话锐评', 118, verdictY + 48);
        ctx.fillStyle = '${sharePalette["ink"]}';
        ctx.font = '900 46px "Microsoft YaHei", sans-serif';
        drawWrappedText(ctx, shareVerdict(stats), 118, verdictY + 116, 842, 62, 2);
        ctx.fillStyle = '${sharePalette["muted"]}';
        ctx.font = '500 21px "Microsoft YaHei", sans-serif';
        ctx.fillText(DATA.meta.server_generated ? '基于当前组合的公开比赛记录' : '基于当前组合的公开离线样例', 118, verdictY + 220);

        ctx.fillStyle = '${sharePalette["quiet"]}';
        ctx.font = '500 19px "Microsoft YaHei", sans-serif';
        ctx.fillText(DATA.meta.server_generated ? '公开数据可能不完整 · 同场同阵营不等于官方组队场次' : '示例数据仅供体验 · 同场同阵营不等于官方组队场次', 86, 1330);
        ctx.textAlign = 'right';
        ctx.fillText(dateOnly(new Date(DATA.meta.fetched_at).getTime() / 1000), 994, 1330);
        ctx.textAlign = 'left';

        shareDataUrl = canvas.toDataURL('image/png');
        document.getElementById('sharePreview').src = shareDataUrl;
        document.getElementById('shareModal').hidden = false;
        document.body.classList.add('modal-open');
        document.getElementById('shareStatus').textContent = '分享卡已生成，可预览或保存到相册。';
        document.getElementById('shareHint').textContent = '浏览器中点击保存可下载 PNG 图片，也可长按图片保存。';
      }
      function closeShareModal() {
        document.getElementById('shareModal').hidden = true;
        document.body.classList.remove('modal-open');
      }
      async function saveShareCard() {
        var status = document.getElementById('shareStatus');
        var hint = document.getElementById('shareHint');
        var button = document.getElementById('saveShare');
        var bridge = window.xhs && window.xhs.miniTool;
        if (!shareDataUrl) generateShareCard();
        if (!bridge || typeof bridge.writeTempFile !== 'function' || typeof bridge.saveImageToPhotosAlbum !== 'function') {
          var link = document.createElement('a');
          link.href = shareDataUrl;
          link.download = 'dota-party-card.png';
          document.body.appendChild(link);
          link.click();
          link.remove();
          status.textContent = '已发起分享卡下载。';
          hint.textContent = '请查看浏览器下载记录；手机也可长按图片保存。';
          return;
        }
        button.disabled = true;
        status.textContent = '正在保存到系统相册…';
        try {
          var result = await bridge.writeTempFile({ data: shareDataUrl });
          if (!result || !result.filePath) throw new Error('未获得临时文件路径');
          await bridge.saveImageToPhotosAlbum({ filePath: result.filePath });
          status.textContent = '分享卡已保存到系统相册。';
          hint.textContent = '可以关闭预览，前往相册查看 3:4 开黑结算卡。';
        } catch (error) {
          status.textContent = '保存失败：' + String(error && error.errMsg ? error.errMsg : error.message || error);
        } finally {
          button.disabled = false;
        }
      }
      function render() {
        var stats = getStats(state.selected);
        renderRoster();
        renderKpis(stats);
        renderMembers(stats);
        renderCommentary(stats);
        renderYears(stats);
        renderSignals(stats);
        renderHeroes(stats);
        renderTimeline(stats);
        renderStreaks(stats);
        document.getElementById('snapshot').textContent = DATA.meta.shared_records.toLocaleString('en-US') + ' 条共同比赛记录';
        document.getElementById('selectorSnapshot').innerHTML = '已验证 ' + DATA.meta.profile_verified + ' / ' + IDS.length + ' 个公开资料名<br><b>本页已嵌入 ' + DATA.meta.shared_records.toLocaleString('en-US') + ' 条共同记录</b>';
      }
      document.querySelectorAll('[data-preset]').forEach(function (button) {
        button.addEventListener('click', function () { setSelection(IDS.slice(0, Number(button.getAttribute('data-preset')))); });
      });
      document.getElementById('playerSelectGrid').addEventListener('change', function (event) {
        var input = event.target.closest('[data-player-check]');
        if (!input) return;
        var id = input.getAttribute('data-player-check');
        var next = state.selected.slice();
        if (input.checked && next.indexOf(id) < 0) next.push(id);
        if (!input.checked) next = next.filter(function (item) { return item !== id; });
        if (next.length < 2) { input.checked = true; return; }
        state.selected = IDS.filter(function (item) { return next.indexOf(item) >= 0; });
        state.year = null;
        render();
      });
      document.getElementById('shareCard').addEventListener('click', function () {
        try { generateShareCard(); }
        catch (error) { document.getElementById('shareStatus').textContent = '生成失败：' + String(error.message || error); }
      });
      document.getElementById('saveShare').addEventListener('click', saveShareCard);
      document.getElementById('closeShare').addEventListener('click', closeShareModal);
      document.getElementById('shareBackdrop').addEventListener('click', closeShareModal);
      document.addEventListener('keydown', function (event) { if (event.key === 'Escape') closeShareModal(); });
      document.getElementById('fetchedAt').textContent = dateTime(new Date(DATA.meta.fetched_at).getTime() / 1000);
      render();
    }());
  </script>
</body>
</html>`.replace('__DATA_PAYLOAD__', payload);
  return html;
}

function loadLegacyData(ids) {
  if (!Array.isArray(ids) || ids.length < 2 || ids.length > 5) {
    throw new Error('请通过 DEMO_IDS 提供 2–5 个逗号分隔账号，例如 DEMO_IDS=123456789,987654321');
  }
  const bundles = {};
  for (const id of ids) bundles[id] = JSON.parse(fs.readFileSync(path.join(ROOT, 'od_' + id + '.json'), 'utf8'));
  return buildData({
    ids,
    bundles,
    heroesRaw: JSON.parse(fs.readFileSync(path.join(ROOT, 'od_heroes.json'), 'utf8')),
    officialHeroNames: JSON.parse(fs.readFileSync(path.join(ROOT, 'official_hero_names.json'), 'utf8')),
    defaultSelection: ids.slice(0, 2)
  });
}

if (require.main === module) {
  const outputPath = path.join(ROOT, '..', 'outputs', 'dota_party_life_2_5.html');
  const demoIds = String(process.env.DEMO_IDS || '').split(',').map((id) => id.trim()).filter(Boolean);
  const data = loadLegacyData(demoIds);
  const html = renderReport(data);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, html, 'utf8');
  console.log(JSON.stringify({
    output: outputPath,
    bytes: Buffer.byteLength(html),
    canonical_matches: data.meta.canonical_matches,
    shared_records: data.meta.shared_records,
    profile_verified: data.meta.profile_verified
  }, null, 2));
}

module.exports = { buildData, renderReport };
