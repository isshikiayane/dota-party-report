# 与小黑盒共用页面的浏览器版本

同一份 `index.html`、`src/main.js`、`src/styles.css`、生成的统计与评分模块、英雄图片和字体用于两个目标。浏览器构建通过 Vite 别名将宿主 SDK 换成 `web/browser.js`，不重写页面。

```powershell
npm run install:web
npm run build:web
```

本地开发预览可在 `heybox-miniprogram` 目录运行 `npx vite --config web/vite.config.js --configLoader native --host 127.0.0.1`。开发服务与 `vite preview` 均复用 `server/web-upstream.js` 提供受限查询接口，避免将 API 地址回退成首页。Steam 好友仍需单独启动既有的 5182 服务。

首次安装时 `web/package-lock.json` 固定浏览器截图依赖 html-to-image 1.11.13（MIT）。原小黑盒目标继续使用 `npm test` 和 `npm run build`；本目录依赖不会取代其 SDK。

浏览器差异：填写自己的 Steam 账号，复用服务器已有好友接口；OpenDota 请求经同源受限代理转发；分享卡下载为 PNG；入口复制不含账号和报告数据。没有伪造小黑盒登录态。公共好友列表仍受 Steam 隐私设置限制。

服务器 `server/index.js` 检测到 `heybox-miniprogram/dist-web/index.html` 后，从根路径与旧 `/report`、`/export` 入口提供同一应用。旧 URL 中的账号仅预填，仍由用户确认公开数据说明后查询。浏览器使用与小黑盒相同的每人 5000 条历史上限。

原微信 `POST /api/dota-report` 保留。新增 OpenDota 代理只支持数字玩家资料、玩家比赛列表和数字比赛详情，不是任意 URL 代理；服务器缓存最多 140 个结果，12 小时是新鲜度期限。Steam 请求仅转给现有 `127.0.0.1:5182` 服务，不复制或下发密钥。

备案和 HTTPS 状态沿用现有部署边界；本次继续通过 SSH 本机预览，没有对外发布小黑盒或微信版本。
