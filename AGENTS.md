# AGENTS.md

面向 coding agent 的项目约定。读 `README`/`使用说明.txt` 了解产品，读本文件了解不能违反的规则。

## 0. 全项目设计规范（强制引用）

- 任何涉及前端页面、布局、CSS/WXSS、公共组件、交互状态、视觉文案的任务，开始前必须完整阅读根目录 [DESIGN.md](DESIGN.md)，并结合 `heybox-miniprogram/DESIGN.md` 的平台细则执行。新组件和视觉改动不得偏离其令牌、语义、布局、状态和可访问性约束。
- 根目录 DESIGN.md 按 Google DESIGN.md alpha 格式维护。`design/tokens.json` 仍是运行时唯一颜色来源；变更令牌必须同步规范，不得用 DESIGN.md 直接替代生成器。规范内的后续优化目标须经用户授权才实施。
- 修改 DESIGN.md 后必须在根目录执行 `npx -p @google/design.md designmd lint DESIGN.md`，记录退出码及发现；如有错误须修正，无法执行必须如实报告。涉及页面视觉改动仍必须执行第 4、5 节现有门禁，官方 lint 不可代替运行态验证。

## 1. 项目结构

| 目录 | 内容 | 技术栈 |
| --- | --- | --- |
| `heybox-miniprogram/` | 遗迹数计主程序（小黑盒小程序 + 网页共用一套页面） | HTML/CSS/JS，Vite 构建，`@heybox/hb-sdk@0.9.2` |
| `wechat-miniprogram/` | 微信原生小程序 | WXML / WXSS / JS + 云函数 |
| `server/` | OpenDota 代理与 Steam 好友服务 | Node |
| `design/` | **配色单一来源**与生成器 | Node 脚本 |
| `specs/` | 设计规范、年度路线 | Markdown |
| `output/` | 截图、部署与验收证据 | 按 `output/<主题>-<日期>/` 归档 |

`heybox-miniprogram/src/generated/` 由 `scripts/sync-sources.mjs` 从微信端与 `shared/` 同步生成，**禁止手改**，改动会被下一次同步覆盖。

## 2. 配色与主题（强约束）

1. 颜色只有一个来源：`design/tokens.json`。改色的唯一正确流程是改它，然后在 `heybox-miniprogram/` 执行 `npm run tokens`，两端产物自动更新：
   - `heybox-miniprogram/src/tokens.generated.css`
   - `wechat-miniprogram/miniprogram/styles/tokens.wxss`
   - `wechat-miniprogram/miniprogram/theme.json`
   - `public/index.html` 与 `work/build_dota_report.js` 的 `DESIGN-TOKENS-BEGIN/END` 内联块（支持离线导出，禁止手改）
2. **禁止在样式里写入字面色值与字面圆角。** 颜色确属品牌装饰或主题不变区，必须登记到 `design/hardcoded-allowlist.json` 并写明用途；圆角只允许 `--radius-thumb/control/report/dialog` 四档。违反任一条，`npm test` 直接失败。
3. 两套主题由 `prefers-color-scheme` 驱动，深色为品牌主态，浅色为日间变体；不做应用内手动切换。
4. 微信端每处 `var()` 必须带深色兜底值，例如 `var(--ink, #F0EEE8)`。低版本基础库会静默忽略 CSS 变量，兜底是唯一的降级路径。
5. **主题不变区**：Web 的 `.war-report`（战报卡）与微信分享卡 canvas（`pages/report/report.js`）固定深色。改这两个位置时，不要换成会随主题翻转的令牌，否则浅色下会出现白底白字或深底深字。
6. 原生导航栏不随媒体查询变化：Web/小黑盒由 `src/main.js` 调用 `setNavigationBarStyle` 同步，微信由 `theme.json` 的 `@navBgColor` / `@navTxtStyle` 驱动。

## 3. 平台边界

- 小黑盒通过 hb-sdk 读取绑定 Steam 好友；微信只有账号输入与单场查询。**只统一视觉与状态，不抹平平台能力差异。**
- 小程序容器无法加载 Lynx 引擎。`.agents/skills/` 与 `.workbuddy/skills/` 下的 17 个 Lynx 技能只作设计源与工程规范参考，不得引入 Lynx 运行时，不得把 `@lynx-js/genui` 打包进业务页面。

## 4. 提交前必须全绿

```bash
cd heybox-miniprogram && npm test          # 同步校验 + 令牌一致性 + 色值/圆角门禁 + 25 项测试
cd heybox-miniprogram && npm run styles:audit   # 生成 design/audit-report.md（覆盖率与状态矩阵）
cd heybox-miniprogram && npm run contrast     # 真实渲染下的文字对比度扫描（深浅双主题 × 5 个状态）
cd heybox-miniprogram && npm run shots        # 20 张截图基线，含 320/390/430/1024 溢出断言
cd heybox-miniprogram && npm run a11y         # 触摸目标 ≥44px、可访问名称、图片替代文本
cd .. && node tests/regression.cjs         # 18 项回归
cd heybox-miniprogram && npx vite build --config web/vite.config.js --configLoader native
```

已知环境问题：`npm run build:web` 的 `prebuild` 步骤（`node scripts/sync-sources.mjs`）在本机 Node 22.22.2 下于 `fs.cpSync` 复制英雄图时段错误（exit 139），与代码无关。构建验证改用上面的直接 vite 命令，`--check` 模式的同步校验可正常执行。

## 5. 证据与诚实

- 不得编造文件名、路径、命令输出、测试数字或截图。
- 声称"已验证"必须附可复核证据：命令、退出码、产物路径。截图归档到 `output/<主题>-<日期>/`。
- 未能验证的部分要显式写"未验证"，不得用推断代替实测。修改前源码快照存于 `output/<主题>-<日期>/before/`。
- 视觉改动必须跑 `npm run contrast` 与 `npm run shots`；截图归档到 `output/playwright-baseline-<日期>/`。**不要靠肉眼读缩略图判断对比度**，本仓库已出现过误判。
- 修改统计、评分或数据请求逻辑属越界，本类改动只允许发生在视觉与样式层。

## 6. 文案口径

统一表述以 `heybox-miniprogram/DESIGN.md` 的文案表为准（查询 = 查看开黑档案、报告 = 开黑档案、详情 = 单场复盘等）。公开记录、非官方评分、示例标记必须继续可见，不得隐藏或改写其含义。
