# 遗迹数计 · Dota 2 开黑档案

输入 2–5 个 Dota 2 账号（或从小黑盒 / 网页读取公开 Steam 好友），查看这群人到底是在一起稳定上分，还是默契坐牢。

本项目基于 OpenDota 公开比赛记录，筛选指定玩家**同场且同阵营**的对局，生成涵盖组合总览、队伍评析、历年走势、成员英雄池、近期表现（5/20/50 场）、单场十人复盘、败局观察与海报级分享战报卡的互动档案，支持深浅双主题自动适配系统外观。

[下载 Windows 免安装版](https://github.com/isshikiayane/dota-party-report/releases/latest) · [查看源代码](https://github.com/isshikiayane/dota-party-report) · [设计规范](DESIGN.md) · [反馈问题](https://github.com/isshikiayane/dota-party-report/issues)

---

## 核心功能

- **多端统一体验**：支持网页版、Windows 免安装版、小黑盒工坊小程序（`0.2.0`）与原生微信小程序。
- **开黑总览与队伍评析**：自动计算共同场次、胜负、胜率、共同开黑时长与时间跨度，基于实证数据生成队伍综合结论、特征标签与四维画像（势头 / 节奏 / 分工 / 默契）。
- **历年走势与成员英雄池**：按年份回顾开黑活跃度与胜率曲线，统计每位成员的招牌英雄与组合胜率。
- **近期表现与单场复盘**：支持切换最近 5 / 20 / 50 场窗口，聚合展示每位成员的赢局贡献、败局抗压、参战/输出/推进特征，并提供单场十人数据复盘与败局观察。
- **海报级分享战报卡与离线导出**：支持一键生成自适配深浅主题、不含账号 ID 的分享战报图（保留小黑盒底部水印安全区）；离线模式亦支持导出单 HTML 档案。
- **双主题视觉体系**：基于 `design/tokens.json` 单一配色来源，深色电竞主态与日间浅色变体随系统 `prefers-color-scheme` 自动切换，通过 WCAG AA 对比度门禁校验。

---

## 多端入口一览

| 形态 | 目录 | 说明 |
| --- | --- | --- |
| **网页版 / 小黑盒小程序（主程序）** | [`heybox-miniprogram/`](heybox-miniprogram/README.md) | 共用一套前端源码（Vite 构建 + `@heybox/hb-sdk`），支持 Steam 好友选择、完整队伍评析、近期表现、单场复盘与战报卡。 |
| **本地网页服务 / 离线回退** | [`server/`](server/) + [`public/`](public/) | 零第三方运行时依赖的 Node.js 服务，优先托管已构建的 `heybox-miniprogram/dist-web`，未构建时自动回退至 `public/index.html` 与离线单 HTML 导出。 |
| **微信小程序** | [`wechat-miniprogram/`](wechat-miniprogram/README.md) | 原生 WXML / WXSS / JS + 微信云函数 `dotaReport`，支持 2–5 账号查询、内置样例与 Canvas 战报分享卡。 |
| **ReactLynx 独立网页实验端** | [`heybox-miniprogram/lynx-web/`](heybox-miniprogram/lynx-web/README.md) | 独立 Rsbuild / Lynx for Web 工程，复用同一套 `design/tokens.json` 配色令牌，与小程序运行时隔离。 |

---

## Windows 用户：免安装版

适合直接本地使用的玩家，不需要安装 Git、Node.js、npm 或 Docker：

1. 打开 [Releases 下载页面](https://github.com/isshikiayane/dota-party-report/releases/latest)。
2. 下载 `Dota2-Party-Report-Windows-x64-Portable-*.zip`。
3. 右键完整解压，不要直接在压缩软件中运行。
4. 进入解压目录，双击 `启动 Dota 2 开黑档案.bat`。
5. 浏览器会自动打开 `http://localhost:3000`，输入 2–5 个账号即可查询。

运行期间请保持命令行窗口开启；关闭窗口后本地服务即停止。

### 支持的账号格式

- Dota Account ID（例如 `123456789`）
- Steam64 ID
- 末尾带数字 ID 的 Steam 或 OpenDota 个人资料链接

> 若 Steam 使用自定义个性 URL 无法直接解析，请改填 Dota Account ID 或 Steam64 ID。

---

## 开发者指南

### 环境要求

- Git
- Node.js 20 或更高版本（推荐 Node.js 22+）

### 1. 启动本地网页服务

```bash
git clone https://github.com/isshikiayane/dota-party-report.git
cd dota-party-report
npm start
```

根目录服务无第三方运行时依赖，无需安装即可启动并访问 `http://localhost:3000`。

### 2. 开发 / 构建前端主程序（网页版 & 小黑盒小程序）

```bash
cd heybox-miniprogram
npm ci

# 构建托管给 server/ 的网页版产物（输出至 heybox-miniprogram/dist-web）
npx vite build --config web/vite.config.js --configLoader native

# 小黑盒小程序本地调试
npm run dev -- --no-open --port 5180 --browser-dev-host-port 5181
```

更多说明见 [heybox-miniprogram/README.md](heybox-miniprogram/README.md) 与 [STEAM_FRIENDS_SETUP.md](heybox-miniprogram/STEAM_FRIENDS_SETUP.md)。

### 3. 运行测试与质量门禁

```bash
# 根目录单元测试（与 GitHub Actions CI 一致）
npm test

# 根目录跨端回归测试（18 项）
node tests/regression.cjs

# 小黑盒 / Web 同步校验 + 令牌一致性 + 硬编码门禁 + 单元测试（28 项）
cd heybox-miniprogram && npm test

# 设计令牌重新生成（修改 design/tokens.json 后执行）
cd heybox-miniprogram && npm run tokens

# 样式覆盖率审计 / 真实渲染对比度 / 截图基线 / 无障碍扫描
cd heybox-miniprogram && npm run styles:audit
cd heybox-miniprogram && npm run contrast
cd heybox-miniprogram && npm run shots
cd heybox-miniprogram && npm run a11y
```

> Windows PowerShell 若受执行策略限制无法直接运行 `npm` / `npx`，请改用 `npm.cmd` / `npx.cmd`。

---

## Docker 部署

```bash
docker compose up -d --build
```

启动后访问 `http://localhost:3000`，缓存保存在 Docker 数据卷中。停止服务：

```bash
docker compose down
```

生产环境 systemd 参考配置见 [deploy/lighthouse/README.md](deploy/lighthouse/README.md)。

---

## 可选环境变量

复制 `.env.example` 为 `.env` 按需配置：

```env
OPENDOTA_API_KEY=你的_OpenDota_Key
PORT=3000
CACHE_TTL_HOURS=12
REQUEST_TIMEOUT_MS=45000
```

| 配置项 | 作用 | 默认值 |
| --- | --- | --- |
| `OPENDOTA_API_KEY` | 使用自己的 OpenDota API Key，缓解公开限流 | 空 |
| `PORT` | 本地网页服务端口 | `3000` |
| `CACHE_TTL_HOURS` | 账号数据缓存有效期（小时） | `12` |
| `REQUEST_TIMEOUT_MS` | 单次 OpenDota 请求超时（毫秒） | `45000` |

> 请勿将包含真实密钥的 `.env` 或 `server/.env*` 文件提交到仓库。

---

## 项目结构

```text
.
├── heybox-miniprogram/   遗迹数计主程序（小黑盒小程序 + 网页版共用源码、Steam 好友服务、Lynx Web）
├── wechat-miniprogram/   微信原生小程序（WXML/WXSS/JS + dotaReport 云函数）
├── server/               本地 HTTP 服务、OpenDota 代理与缓存
├── shared/               跨端复用的账号解析与同场数据归并逻辑
├── design/               统一设计令牌单一来源（tokens.json）、两端生成器与样式审计脚本
├── public/               离线/未构建时的回退输入页
├── work/                 报告构建引擎（build_dota_report.js）与本地英雄名称快照
├── data/dotaconstants/   OpenDota dotaconstants 英雄数据源与许可
├── deploy/lighthouse/    Linux 服务器 systemd 部署参考
├── scripts/              跨端源码同步与英雄数据更新脚本
├── test/                 根目录基础单元测试（CI 执行）
├── tests/                跨端回归、战力算法、数据同步与复用性测试及样例数据
├── DESIGN.md             全项目视觉与交互设计规范
└── .github/workflows/    GitHub Actions 自动测试与 Windows 便携版打包
```

---

## 数据口径与隐私说明

- **数据来源**：依赖 OpenDota 公开接口，统计的是“指定账号出现在同一场公开比赛且处于同一阵营”的记录，不等于 Valve 客户端内的官方组队场次。若玩家关闭公开数据、比赛未解析或早期对局缺字段，统计结果会标注边界而非臆造数据。
- **评分口径**：近期表现（赢局稳定、败局抗压、队伍评析与败局观察）均为基于公开战绩数据的社区启发式参考，非官方排名或评分。
- **隐私边界**：项目不建立用户账号体系，也不收集密码或登录凭据；本地运行时缓存保存在本机或 Docker 数据卷中。分享战报卡或导出的离线 HTML 前，请确认不包含不愿公开的战绩信息。

---

## 常见问题

- **双击批处理后窗口一闪而过**：通常是因为直接在压缩软件里打开而非完整解压，请先完整解压 ZIP 再启动。
- **浏览器没有自动打开**：保持启动窗口开启，手动访问 `http://localhost:3000`。
- **提示 3000 端口被占用**：关闭之前仍在运行的程序窗口，或在 `.env` 中修改 `PORT`。
- **查询慢或提示限流**：OpenDota 公开接口有速率限制，可稍后重试或配置自己的 `OPENDOTA_API_KEY`。

---

## 许可证与声明

本项目代码采用 [MIT License](LICENSE)。

Dota、Dota 2、Steam、Valve 及英雄美术资产的商标与版权归 Valve Corporation 所有；英雄基础数据来自 [odota/dotaconstants](https://github.com/odota/dotaconstants)（MIT 许可）。本项目为非官方社区工具，与 Valve Corporation、Steam 或 OpenDota 无隶属、授权或合作关系。
