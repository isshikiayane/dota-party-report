# 组件契约 v0.1（P1 起点）

清点自实际选择器与样式值，不是设计稿推演。每一行都可回到源码核对。

## 1. 状态词表（统一命名）

| 状态 | Web 表达 | 微信表达 | 说明 |
| --- | --- | --- | --- |
| default | 无伪类 | 无伪类 | 基线 |
| hover | `:hover:not(:disabled)` | 不适用 | 触屏无 hover |
| active | `:active:not(:disabled)` | `:active` | 按下 |
| focus | `:focus-visible` | 不适用 | 键盘可达性，仅 Web |
| disabled | `[disabled]` | `[disabled]` | 两端均有 |
| loading | `[aria-busy=true]` | 无统一表达 | 微信缺口 |
| error | `.field-error` / `.status.error` | `.status.error` | 文字态 |
| selected | `.selected` / `[aria-pressed=true]` | `.selected` / `.active` | 选中 |

## 2. 组件对照表

| # | 组件 | Web / 小黑盒 | 微信 | 状态覆盖 | 缺口 |
| --- | --- | --- | --- | --- | --- |
| 1 | 按钮 | `.primary` `.secondary` `.text-button` `.icon-button` `.query-submit` | `.button.primary` `.button.ghost` `.save-button` `.share-button` `.selection-button` `.remove-button` `.retry-button` | Web：hover/active/focus/disabled；微信：active/disabled | Web 用 `[aria-busy=true]`；微信按钮用原生 `loading` 属性（`<button loading="{{loading}}">`，WXML 已有），**不需要自定义类**；微信禁用视觉不统一（部分靠 `opacity`） |
| 2 | 输入 | `input`（`#window input`） | `.id-input` `.quick-match-input` | focus/disabled；错误靠 `.field-error` 文本 | 两端均无 error 边框态（Web 有 `input[aria-invalid=true]`，微信无） |
| 3 | 卡片 / 面板 | `.roster-panel` `.member-picker` `.war-report` `#card-content` | `.panel` `.query-panel` `.kpi-card` `.notice` `.selection-panel` | 静态 | 微信 `.war-report` 无对应；Web 有主题不变区，微信战报是原生块 |
| 4 | 分段控件 | `.view-tabs` | `.window-tab` | `.active` / `.selected` | 微信缺键盘语义（平台限制）；两端选中指示方式不同 |
| 5 | 名册槽位 | `.roster-slot`（`.owner` `.empty` `.selected`） | `.selection-option` `.selection-check` | selected / disabled | Web 有 owner 态，微信只有 selected；容量上限提示仅 Web |
| 6 | 标签 / 徽标 | `.selection-mark` `.result-token` | `.status` `.counter` `.selection-check` | `.warn`（微信） | 两端语义不一致：Web 用 `.result-token` 表示来源标记，微信无同类 |
| 7 | 列表行 | `.steam-friend` `.match-row` | `.blame-row` `.power-row` `.hero-row` | Web：hover + 选中态；微信：静态 | 微信列表行无按下反馈 |
| 8 | 分享卡 | `#card-content`（DOM，随主题）+ `.war-report`（不变区） | canvas 绘制（`pages/report/report.js`） | 不适用（静态物料） | 实现路径完全不同，仅视觉对齐；微信固定深色属刻意设计 |

## 3. 尺寸与圆角基线（实测）

| 项 | Web | 微信 | 结论 |
| --- | --- | --- | --- |
| 按钮最小高度 | 44px；主按钮 48px；查询按钮 54px | `.button` 82rpx；`.id-input`/`.selection-option` 88rpx | 折算后接近，可统一为 44/48/54px ↔ 88/96/108rpx |
| 输入高度 | 52px | 82–88rpx | 需统一 |
| 圆角档位 | 四档令牌 `thumb 6 / control 10 / report 18 / dialog 22`（px） | 四档令牌 `12 / 20 / 36 / 44`（rpx） | **已收敛**（2026-11-06，66 条声明，两端字面值清零） |
| 间距 | 令牌 `--space-1/2/3/4/6/8`（4–32px），覆盖 **97%** | 同名令牌折算 8–64rpx，覆盖 27% | Web 完成校准；剩余 8 处为负偏移、1–2px 发丝线与 `calc()` 安全区，属刻意例外。微信待真机验收 |

## 4. 契约要求（P1 判定标准）

1. **颜色**：只允许 `var(--token)`；新增色值必须进 `design/tokens.json`。
2. **圆角**：只允许四档 —— `--radius-thumb`（缩略图、行内标签、细条）、`--radius-control`（按钮、输入、小控件）、`--radius-report`（面板、卡片、列表行容器）、`--radius-dialog`（弹层、分享卡）。微信按 1px = 2rpx 折算为 12/20/36/44rpx。新增第五档须先改本文件。
3. **触摸高度**：微信不小于 88rpx（约 44px），Web 不小于 44px。
4. **状态**：每组件至少覆盖 default / active / disabled；Web 另需 hover / focus；有异步行为的必须覆盖 loading 与 error。
5. **文字反白**：仅 `--on-action`（按钮）与 `--canvas`（强调底）两种，且必须通过对比度门禁。
6. **主题**：同一组件在两套主题下均需截图验收；主题不变区单独标注。

## 5. 缺口清单（按优先级）

| 优先级 | 缺口 | 影响 | 处理 |
| --- | --- | --- | --- |
| P1-1 | 两端圆角字面值（9 + 14 档）未收敛 | 视觉不统一，改版返工 | **已完成**：66 条声明归入四档，残留 0；微信折算 12/20/36/44rpx，均带兜底 |
| P1-2 | 微信状态色基于旧品牌色（`rgba(173,69,69)` / `rgba(128,180,155)`），与调色板不一致 | 深浅色下状态块与语义色脱节 | **已完成**：新增 `--negative-veil/line`、`--positive-veil/line` 四令牌，替换 10 处。复核后更正：加载态由微信原生 `loading` 属性承担，无需自定义类 |
| P1-2b | 微信输入框无错误边框态（仅 `.status.error` 文字提示） | 错误定位依赖读文案 | 需 JS 标记非法输入下标，属行为改动，无微信测试基建，暂不动 |
| P1-3 | 两端间距未令牌化 | 无法整体调节密度 | **部分完成**：`wechatStatic` 增 `space-1/2/3/4/6/8`（8–64rpx），两端零视觉替换 144 处；覆盖率 Web 59%、微信 27%，剩余为不在档位上的值，需带截图的排布校准 |
| P1-4 | 微信列表行无按下反馈 | 触屏操作缺少确认感 | 补 `:active` 背景 |
| P1-5 | Web `.record-balance` 无标记引用 | 死代码 | **已完成**（2026-11-06 删除 2 条规则与 2 个色值，构建与 25 项测试通过） |

## 6. 验收方式

- 矩阵：8 类组件 × 2 主题 × 必要状态（Web 7 态 / 微信 5 态）= Web 112 组、微信 80 组。
- 每组证据：截图归档 `output/components-<日期>/`，文件名 `<组件>-<状态>-<主题>-<宽度>.png`。
- 自动化部分：`npm test` 覆盖令牌一致性与色值/圆角门禁；`npm run contrast` 在真实渲染下扫描全部可见文字的对比度（双主题 × 5 个状态），已抓到并修复 3 处问题（步骤徽标与选中标签的白字压金底、选中标签 hover 被通用 hover 顶掉背景）；`npm run shots` 产出 20 张基线与 320/390/430/1024 宽度溢出断言。
