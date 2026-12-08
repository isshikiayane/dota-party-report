---
version: "alpha"
name: 遗迹数计 · 开黑档案
description: 精密、克制的 Dota 2 共同对局档案；黑曜石暗黑主态（Linear/Vercel × 遗迹红金），Apple/Stripe 级净白日间变体。
colors:
  primary: "#C4382B"
  dark:
    canvas: "#090B0E"
    surface: "#11141A"
    raised: "#1A1F28"
    line: "#252C37"
    control-line: "#3D4756"
    ink: "#F5F6F8"
    muted: "#9CA6B5"
    quiet: "#8893A4"
    accent: "#E6C27A"
    selected: "#231F17"
    action: "#C4382B"
    action-hover: "#CC3C2F"
    on-action: "#FFFFFF"
    positive: "#3DD68C"
    negative: "#F26D6D"
    win-surface: "#10291E"
    loss-surface: "#2E1416"
    scrim: "#040608cc"
    accent-hairline: "rgba(230,194,122,.28)"
    negative-veil: "rgba(242,109,109,.10)"
    negative-line: "rgba(242,109,109,.30)"
    positive-veil: "rgba(61,214,140,.10)"
    positive-line: "rgba(61,214,140,.28)"
    web-canvas: "#090B0E"
    web-surface: "#11141A"
    web-raised: "#1A1F28"
  light:
    canvas: "#F6F7F9"
    surface: "#FFFFFF"
    raised: "#ECEFF3"
    line: "#E2E6EC"
    control-line: "#B9C2CE"
    ink: "#0F1419"
    muted: "#525E6E"
    quiet: "#5E6B7B"
    accent: "#181D26"
    selected: "#EDF0F5"
    action: "#BF3226"
    action-hover: "#A5281D"
    on-action: "#FFFFFF"
    positive: "#147548"
    negative: "#B82E28"
    win-surface: "#E5F5EC"
    loss-surface: "#FCECEB"
    scrim: "#090B0E99"
    accent-hairline: "rgba(24,29,38,.16)"
    negative-veil: "rgba(184,46,40,.08)"
    negative-line: "rgba(184,46,40,.26)"
    positive-veil: "rgba(20,117,72,.08)"
    positive-line: "rgba(20,117,72,.24)"
    web-canvas: "#F6F7F9"
    web-surface: "#FFFFFF"
    web-raised: "#ECEFF3"
  report:
    canvas: "#0B0E13"
    surface: "#131720"
    raised: "#1C222E"
    line: "#2A3342"
    accent: "#E6C27A"
    muted: "#A4AFBE"
    quiet: "#8A96A8"
typography:
  title:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 2.25rem
    fontWeight: 700
    lineHeight: 1.35
  section:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 1.125rem
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 0.9375rem
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 0.875rem
    fontWeight: 600
  supporting:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 0.8125rem
  caption:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 0.75rem
  statistic:
    fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: 3.5rem
    fontWeight: 700
rounded:
  thumb: 6px
  control: 8px
  report: 14px
  dialog: 18px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  touch-target: 44px
  input-height: 52px
motion:
  fast:
    duration: 140ms
    timingFunction: 'cubic-bezier(.2,.8,.2,1)'
  content:
    duration: 180ms
    timingFunction: 'cubic-bezier(.2,.8,.2,1)'
  dialog:
    duration: 220ms
    timingFunction: 'cubic-bezier(.2,.8,.2,1)'
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.dark.on-action}"
    rounded: "{rounded.control}"
    typography: "{typography.label}"
    height: 48px
    padding: "{spacing.lg}"
  button-primary-hover:
    backgroundColor: "{colors.dark.action-hover}"
    textColor: "{colors.dark.on-action}"
  button-primary-light:
    backgroundColor: "{colors.light.action}"
    textColor: "{colors.light.on-action}"
    rounded: "{rounded.control}"
  button-primary-light-hover:
    backgroundColor: "{colors.light.action-hover}"
    textColor: "{colors.light.on-action}"
  button-disabled:
    backgroundColor: "{colors.dark.raised}"
    textColor: "{colors.dark.muted}"
  button-disabled-light:
    backgroundColor: "{colors.light.raised}"
    textColor: "{colors.light.muted}"
  input:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.control}"
    height: "{spacing.input-height}"
  input-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.control}"
  panel:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.report}"
    padding: "{spacing.lg}"
  panel-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.report}"
  selected:
    backgroundColor: "{colors.dark.selected}"
    textColor: "{colors.dark.ink}"
  selected-light:
    backgroundColor: "{colors.light.selected}"
    textColor: "{colors.light.ink}"
  tab-selected:
    backgroundColor: "{colors.dark.accent}"
    textColor: "{colors.dark.canvas}"
  tab-selected-light:
    backgroundColor: "{colors.light.accent}"
    textColor: "{colors.light.canvas}"
  win-badge:
    backgroundColor: "{colors.dark.win-surface}"
    textColor: "{colors.dark.positive}"
  win-badge-light:
    backgroundColor: "{colors.light.win-surface}"
    textColor: "{colors.light.positive}"
  loss-badge:
    backgroundColor: "{colors.dark.loss-surface}"
    textColor: "{colors.dark.negative}"
  loss-badge-light:
    backgroundColor: "{colors.light.loss-surface}"
    textColor: "{colors.light.negative}"
  dialog:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.dialog}"
  dialog-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.dialog}"
  war-report:
    backgroundColor: "{colors.report.canvas}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.dialog}"
  report-meta:
    backgroundColor: "{colors.report.surface}"
    textColor: "{colors.report.muted}"
  report-detail:
    backgroundColor: "{colors.report.raised}"
    textColor: "{colors.report.quiet}"
---

## Overview

遗迹数计面向长期一起开黑的 Dota 2 玩家，将公开对局沉淀为精密、可读、值得分享的个人战绩档案。2026-12-08 全量 UI/UX 重构将设计语言升级为「精密黑曜石电竞 × Linear/Vercel 质感」：深色以纯粹黑曜石画布（`#090B0E`）、碳灰表面（`#11141A`）、极细结构线、香槟金强调与 Dota 赤红主行动构成高精度数据界面；浅色对齐 Apple/Stripe 级净白灰阶（`#F6F7F9` / `#FFFFFF`）与炭黑选中态，去除混杂色块与笨重表单感。

本文件采用 [Google DESIGN.md alpha 规范](https://github.com/google-labs-code/design.md)。YAML 描述设计契约；运行时颜色与圆角的唯一权威来源仍是 `design/tokens.json`，每次修改均通过 `npm run tokens` 同步至 Web/小黑盒、微信与离线页面。重构前后源码快照与验证证据归档于 `output/uiux-overhaul-20261208/`。

### 前端范围与职责

| 入口 | 源文件与布局 | 视觉定位与统一策略 |
| --- | --- | --- |
| 小黑盒 / 主网页 | `heybox-miniprogram/index.html`、`src/main.js`、`src/views.js`、`src/styles.css`、`src/overlays.css`、`src/responsive.css` | 旗舰体验：桌面端采用非对称双栏首屏与双列数据工作台，移动端紧凑高效；原生 `<dialog>`、分段导航轨、可视化胜率条与精密分享卡。 |
| 微信原生 | `wechat-miniprogram/miniprogram/app.wxss`、`pages/index/index.{wxml,wxss}`、`pages/report/report.{wxml,wxss}`、`styles/tokens.wxss`、`theme.json` | 共享令牌、更锐利的圆角与黑曜石/净白双主题，精炼去人机味文案，保留原生手填队友与单场直查能力。 |
| 独立 Lynx Web | `heybox-miniprogram/lynx-web/src/App.jsx`、`src/style.css` | 复用 `design/tokens.json` 双主题变量，与小程序运行时严格隔离。 |
| Windows 本地 / 导出 | `public/index.html`、`work/build_dota_report.js` | 生成器内联同步令牌，采用一致的黑曜石/净白视觉层级与精炼文案，保留离线运行能力。 |

## Colors

深浅主题基于语义角色而非机械反色。`canvas` / `surface` / `raised` 构建三层明度阶梯，`line` 为极细分隔，`control-line` 为可辨认控件描边；`ink` / `muted` / `quiet` 划分主文、辅助说明与角注；`accent` 承担选中态、焦点环与走势条（深色香槟金 `#E6C27A`，浅色炭黑 `#181D26`）；`action` 专用于核心操作按钮（Dota 赤红）；`positive`（天辉翠绿）与 `negative`（夜魇绯红）只表达胜负、攻防状态或校验风险，始终配合文字标识。

`.war-report` 为主题不变区，固定使用黑曜石碳面（`#0B0E13` / `#131720`）并显式声明 `color-scheme: only dark`，确保在深色中无缝融入旗舰层级、在浅色中呈现高对比暗色战报卡。所有色对经 `design/build-tokens.cjs`（36 项静态门禁）与 `npm run contrast`（真实渲染全页面扫描）双重验证，普通正文 ≥ 4.5:1，大字 ≥ 3:1。

## Typography

采用系统无衬线字体栈（`-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`），所有场次、胜率、时长、KDA、比分与页码启用 `font-variant-numeric: tabular-nums`。字阶由 `--fs-xs/sm/label/body/section/title/stat`（12/13/14/15/18/36/56px）统一驱动；标题收紧字距（`-0.025em` 至 `-0.035em`）、正文保持 `1.6` 行高，数字与单位清晰分层。

## Layout

基于 4px 基准节奏（4/8/12/16/24/32px；微信 8/16/24/32/48/64rpx）。所有交互控件满足 44px 触控底线，核心输入与主 CTA 高度 52px。

主 Web 桌面端（≥ 760px）首页首屏采用最大宽 `1040px` 的双栏非对称布局（左侧品牌陈述与五英雄战术展示条，右侧集成步骤与输入工作卡），选人阶段切回 `780px` 聚焦双列好友网格，报告工作台最大宽 `980px`（战报卡横向双区、招牌英雄与近期状态卡片双列排布）。移动端（320/390/430px）纵向紧凑流式排布，绝不依赖横向滚动；短屏（≤ 600px）自动解除底部操作条 sticky，避免遮挡输入区。

## Elevation & Depth

以精确的明度阶梯（`canvas` → `surface` → `raised`）与 `1px` 极细边框表达空间层次，摒弃厚重投影、噪点纹理与多层框套框。战报卡顶部以克制的赤红至香槟金发丝线点题；原生 `<dialog>` 使用 top layer 与 `overscroll-behavior: contain` 隔离背景滚动。

## Shapes

收紧四档圆角以体现精密工具质感：`--radius-thumb` 6px、`--radius-control` 8px、`--radius-report` 14px、`--radius-dialog` 18px（微信折算 12/16/28/36rpx）。圆形头像与加载器用 `50%`，移动端全屏弹层用 `0`。

## Motion & Micro-interaction

`140ms` 控件微反馈、`180ms` 面板切换、`220ms` 弹层入场，统一 `cubic-bezier(.2,.8,.2,1)`；遵守 `prefers-reduced-motion: reduce`。保留原有手势横滑预览与 260ms 回弹，不改变任何交互逻辑。

## Voice & Content Strategy

采用「克制精炼 × 懂 Dota 的产品口吻」：去掉说教、教程腔与冗余修饰，用短句和准确名词直接传递信息（如「把一起打过的局，算个明白」「并肩作战」「招牌英雄」「近期状态」「赢局贡献 / 败局承压」「败局拆解」「单场复盘」）。公开数据口径、非官方评分边界、同场同队说明、好友同意确认与服务器缓存周期保持完整可见，以自然不生硬的角注与折叠说明呈现；未知值始终用破折号 `—`。

## Components

| 组件 | Web / 小黑盒 | 微信 | 视觉与交互契约 |
| --- | --- | --- | --- |
| 主/次按钮 | `.primary` / `.secondary` / `.text-button` | `.button.primary` / `.button.ghost` | 赤红单一主行动（52px），次级细边框清晰对比，完整 hover/active/focus-visible/disabled/loading 态 |
| 输入与检索 | `input`、`[aria-invalid=true]` | `.id-input` | 52px 高度、清晰聚焦轮廓与就地报错态 |
| 阵容槽与好友 | `.roster-slot`、`.steam-friend` | `.selection-option` | 强调边线 + 选中微底 + 勾选标记，满员锁定并说明上限 |
| 分段导航 | `.view-tabs`、`fieldset#window` | `.window-tab` | 凹槽容器 + 高对比实色滑块，保留键盘方向键与 ARIA |
| 战报卡 | `.war-report`、`.record-balance` | `.kpi-grid`、`.panel` | 固定黑曜石碳面、可视化天辉/夜魇胜率分割条、主 KPI → 胜率时长 → 起止与连胜 |
| 列表与状态卡 | `.match-row`、`.performance-person`、`.hero-row` | 复盘/败局/英雄列表 | 轻边界、等宽数字对齐、紧凑无冗余嵌套 |
| 弹层与分享卡 | `#review-dialog`、`#card-dialog` | 复盘层、`.share-sheet` | 原生 `<dialog closedby="any">`、安全区适配、64px 底部水印安全区 |

## Do's and Don'ts

- 颜色与圆角修改必须先改 `design/tokens.json` 并执行 `npm run tokens`，同步更新本文件；禁止手改 generated 文件或引入未登记字面色值/圆角。
- 严格遵守平台能力边界，不修改统计、评分与网络请求算法，不向小程序引入 Lynx 运行时。
- 每次视觉或规范修改必须通过 `npx -p @google/design.md designmd lint DESIGN.md` 以及 `npm test`、`npm run styles:audit`、`npm run contrast`、`npm run shots`、`npm run a11y`、`node tests/regression.cjs` 与 `vite build`，并将前后证据归档至 `output/`。
