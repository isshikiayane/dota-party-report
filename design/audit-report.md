# 样式审计报告

生成时间：2026-12-08；由 `design/audit-styles.cjs` 自动生成，请勿手改。

## 令牌覆盖率

| 端 | 颜色令牌 | 颜色字面 | 覆盖 | 圆角令牌 | 圆角字面 | 覆盖 | 间距令牌 | 间距字面 | 覆盖 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 小黑盒 / Web | 372 | 38 | 91% | 46 | 0 | 100% | 331 | 10 | 97% |
| 微信小程序 | 320 | 0 | 100% | 52 | 0 | 100% | 210 | 0 | 100% |
| 独立 Lynx Web | 98 | 0 | 100% | 16 | 0 | 100% | 106 | 7 | 94% |
| Windows / 离线报告 | 219 | 0 | 100% | 29 | 0 | 100% | 140 | 8 | 95% |

说明：字面值统计已剔除 `var(--x, #fallback)` 的兜底值；间距只统计 `padding` / `margin` / `gap` 族。

## 状态覆盖

| 端 | 已实现的状态选择器 |
| --- | --- |
| 小黑盒 / Web | active / disabled / error / focus / hover / loading / selected |
| 微信小程序 | active / disabled / error / focus / loading / selected |
| 独立 Lynx Web | active / focus / hover / loading |
| Windows / 离线报告 | disabled / focus / hover / selected |

## 组件矩阵

| 组件 | 选择器 | 已覆盖状态 | 缺口 |
| --- | --- | --- | --- |
| 按钮 | `.primary / .button.primary` | hover·active·focus·disabled·loading | 微信原生 loading 与实际触控尺寸待模拟器/真机验证 |
| 输入 | `input / .id-input` | focus·disabled·error | 微信原生 focus 事件类及错误边框待实测 |
| 卡片 / 面板 | `.roster-panel / .panel` | 静态 | 微信战报为原生块，无对应不变区 |
| 分段控件 | `.view-tabs / .window-tab` | active·selected | 统一强调底与反白/反色文字，保留平台操作方式 |
| 名册槽位 | `.roster-slot / .selection-option` | selected·disabled | Web 有 owner 态，微信无 |
| 标签 / 徽标 | `.result-token / .status` | warn | 语义不对位，Web 表示来源，微信表示状态 |
| 列表行 | `.steam-friend / .blame-row` | hover·selected·active | 微信按下反馈待实测 |
| 分享卡 | `#card-content / canvas` | 不适用 | 实现路径不同，微信固定深色 |

## 门禁现状

| 断言 | 位置 | 状态 |
| --- | --- | --- |
| 令牌产物与 tokens.json 一致 | `design/build-tokens.cjs --check` | 已接入 `npm test` |
| 文字对比度 ≥ 4.5:1（16 组 × 2 主题） | 同上 | 通过，最低 4.70:1 |
| 无未登记硬编码色值 | `design/check-hardcoded.cjs` | 已接入 `npm test` |
| 无字面圆角 | 同上 | 已接入 `npm test` |
| 运行态文字对比度 | `scripts/check-contrast.mjs` | 独立执行并记录命令退出码 |
| 触摸目标 / 可访问名称 / 图片替代 | `scripts/check-a11y.mjs` | 独立执行并记录命令退出码 |
| 截图基线 + 横向溢出 | `scripts/screenshot-baseline.mjs` | 独立执行；320/390/430/1024 断言 |
| 小程序真机视觉验收 | — | **未做，需开发者工具/真机** |
