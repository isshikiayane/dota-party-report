# 遗迹数计 · ReactLynx 网页版

## 2026-11-18 网页视觉重构

首页仅保留 Steam 登录、岩刻主视觉与三项功能说明，无示例入口或预置战绩。好友选择、档案侧栏、对局与复盘采用统一岩色界面；移动端栏目移至内容上方。深浅色和减少动效均跟随系统。

`art.mjs` 从 `design/tokens.json` 读取颜色，以固定种子生成 `public/art/` 的深浅色矢量主视觉。`npm run build` 和 `npm run dev` 自动重新生成，包含种子复现检查。无新增运行时依赖。统计、评分、登录和请求逻辑沿用既有实现。

本轮证据见 `../../output/dota-reforge-20261118/README.md`；截图与模拟数据仅用于本地验证，不是产品预置内容。尚未部署及验证真实账号登录后的数据。

独立网页工程，位于 heybox-miniprogram/lynx-web。ReactLynx 通过 Rsbuild 编译为 main.web.bundle，HTML 宿主使用真实 Lynx for Web 的 lynx-view 加载；不使用 ReactDOM，不把原页面嵌入 iframe。

## 本地运行

在本目录执行：

```powershell
npm ci
npm run dev
```

默认入口 http://localhost:5190/ 。如果复用父目录已有 node_modules，可以直接 npm run dev。build:lynx 会先编译页面，Vite 启动网页宿主；修改 ReactLynx 源码后需重新执行 npm run build:lynx 并刷新页面。

```powershell
npm run build
npm run preview
npm test
```

## 功能与复用

- Steam 官方登录后自动读取公开好友、搜索及最多四位好友选择。
- 成员组合、共同胜负、时长、历年走势、分页对局记录与英雄池。
- 最近 5 / 20 / 50 场分析、赢局贡献分、败局短板分、败局数据占比。
- 十人单场复盘、手动比赛 ID 查询、分享档案卡。
- 系统深浅主题、手机与桌面布局、键盘操作与标准 ARIA 语义。

src/data.js 复用 ../src/api.js 和 ../src/friends.js；页面直接消费 ../src/generated/ 的 report / analysis / power / blame，未修改生成物或评分算法。配色和圆角读取根目录 design/tokens.json。分享卡固定使用同源深色令牌。

网页后台线程使用 fetch 访问同源 /api；Vite 的开发及预览服务复用根目录 server/web-upstream.js 的参数校验、限流与缓存，并转发至 ../src/config.js 指定的现有业务服务。不需要浏览器密钥，也不需要另启动本地 Steam 服务。

## 构建与部署边界

public/lynx、public/runtime、public/assets 和 dist 均为生成物。Lynx Web 运行时使用已安装 SDK 的预编译发布产物，以保留 worker / WASM 的正确资源路径。Web 包中包含真实 Lynx 运行时与 WASM，因此体积大于原版普通网页。

部署需把 dist 放到站点根路径，并让 /api/opendota/* 与 /api/steam/friends 转发到既有业务服务。仅上传静态文件不会自动创建数据接口。此次未部署、提审或发布，也未改动原小黑盒/微信业务页面。

当前分享卡支持浏览器截图保存；尚未实现独立 PNG 下载按钮。真实账号完整战绩链路、长列表极端数据、Safari / Firefox 尚未验收。浏览器应支持 WebAssembly、Web Worker 和自定义元素。

验收证据：../../output/lynx-web-20261109/README.md。

## 中英文切换（2026-11-09）

页头 English / 中文 按钮可即时切换。语言选择保存在当前浏览器的 localStorage；存储不可用时仍可在本次页面中切换。同步 HTML lang 和浏览器标题。切换不清空已选成员、查询结果、当前栏目或复盘。

英文覆盖界面、查询进度/错误、统计单位、最近表现样本说明、英雄名、复盘和分享卡。玩家昵称保持原样，英雄英文名取自既有 OpenDota 英雄数据。现有统计和评分模块不改动。未知服务端中文错误显示通用英文提示，避免英文页面直接露出未翻译的错误。

词表：src/en.json；格式与英雄名适配：src/i18n.js；验证：i18n.test.mjs。

## 桌面布局（2026-11-11）

桌面使用账号/导航左栏，概览同时展示走势、近期对局和英雄池。首页仅提供 Steam 登录与功能说明。小屏自动收拢，完整数据仍从原栏目查看。验收与截图见 ../../output/web-desktop-20261111/README.md。

## Steam 登录（2026-11-11）

独立网页版改为「通过 Steam 登录 → 自动读取好友 → 选择最多四位队友 → 确认公开数据说明 → 查看开黑档案」。不再显示手动账号输入。无示例档案入口。登录使用 `openid` 库验证官方 OpenID 回调；密码与验证码只在 Steam 官方页面输入。

开发和预览服务均通过 `steam-auth.js` 提供以下同源接口：

- `GET /api/auth/steam`：跳转官方登录。
- `GET /api/auth/steam/callback`：校验浏览器 state、固定 Steam 身份/端点、签名字段，再交给 OpenID 库验证签名、发现信息和 nonce。
- `GET /api/auth/steam/session`：当前账号。
- `GET /api/auth/steam/friends`：从会话确定账号，复用现有好友服务，不接受客户端传 owner。
- `POST /api/auth/steam/logout`：校验 Origin，删除服务端会话与 Cookie。

会话 Cookie 为 HttpOnly、SameSite=Lax，HTTPS 下附加 Secure，八小时到期；登录 state 十分钟到期且回调一次性消费。每进程每分钟最多发起三十次登录。会话仅保存在单进程内存，重启需重新登录；多实例应替换为共享会话存储。

本地 `localhost`/`127.0.0.1` 自动确定回调源。公网运行必须先设置 `STEAM_AUTH_ORIGIN=https://你的域名`（只有 origin，不带末尾斜线），并把 `/api/auth/steam` 及其子路径转发到提供此处理器的 Node 进程；不能仅上传静态 `dist`。反向代理必须保留 Cookie 和 Origin。沿用现有好友接口与服务器端密钥，不向浏览器传密钥。

登录不改变 Steam 的好友隐私设置。好友列表不公开时页面显示既有隐私提示。

本轮验证：15 项独立网页测试、25 项原项目测试、18 项回归及浏览器模拟登录后好友流程通过；真实 Steam 登录入口确认 302 到官方站点。真实账号登录及真实好友列表仍待本人完成 Steam 登录后验证。详见 ../../output/steam-login-20261111/README.md。
