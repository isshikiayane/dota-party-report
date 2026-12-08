# 遗迹数计 · 小黑盒工坊与网页版

本目录是「遗迹数计 / Dota 2 开黑档案」的主前端工程（当前版本 `0.2.0`），同时构建小黑盒工坊小程序（Android / iOS / 鸿蒙 `ohos`，`@heybox/hb-sdk`）与现代网页版（`dist-web`）。

- 设计规范与组件口径：[`DESIGN.md`](DESIGN.md)（全项目令牌规范见 [`../DESIGN.md`](../DESIGN.md)）
- 产品说明：[`PRODUCT.md`](PRODUCT.md)
- Steam 好友服务配置：[`STEAM_FRIENDS_SETUP.md`](STEAM_FRIENDS_SETUP.md) 与 [`server/DEPLOY_UBUNTU.md`](server/DEPLOY_UBUNTU.md)
- 网页版打包说明：[`web/README.md`](web/README.md)

## 核心能力

- **首页查询**：输入本人的 Dota Account ID / Steam64 / 链接后加载公开 Steam 好友，勾选 1–4 位好友点击“查看开黑档案”；同时提供可离线体验的内置样例。
- **开黑总览**：共同场次、胜负胜率、共同时长、历年走势、**队伍评析**（综合结论、实证特征标签与势头/节奏/分工/默契四维画像）。
- **成员与英雄池**：成员共同战绩、招牌英雄与常选池。
- **近期表现与复盘**：支持切换 5 / 20 / 50 场窗口，聚合展示成员赢局/败局表现特征，并支持一键进入单场十人复盘与败局观察。
- **海报级分享战报卡**：自适配深浅主题、不含账号 ID、底部预留 64 逻辑像素水印安全区。

## 本地开发与构建

> 在 Windows PowerShell 中如遇执行策略拦截，可将 `npm` / `npx` 替换为 `npm.cmd` / `npx.cmd`。

```bash
# 安装依赖
npm ci

# 运行全部测试与门禁（源码同步检查 + 令牌一致性 + 硬编码/圆角检查 + 28 项单元测试）
npm test

# 小黑盒小程序本地开发调试
npm run dev -- --no-open --port 5180 --browser-dev-host-port 5181

# 构建小黑盒小程序包（输出至 dist/）
npm run build

# 构建网页版（输出至 dist-web/，供根目录 server/ 直接托管）
npx vite build --config web/vite.config.js --configLoader native
```

小黑盒本地调试台地址：`http://127.0.0.1:5181/?mini_url=http%3A%2F%2F127.0.0.1%3A5180%2F`（手机与电脑处于同一局域网时可通过右上角二维码预览）。

### 设计令牌与视觉质量检查

```bash
# 修改 ../design/tokens.json 后同步更新两端样式与离线模板
npm run tokens

# 样式令牌覆盖率审计（输出至 ../design/audit-report.md）
npm run styles:audit

# 真实浏览器渲染下的深浅双主题对比度扫描
npm run contrast

# 生成 20 张多视口截图基线并校验无横向溢出
npm run shots

# 无障碍检查（触摸目标 ≥44px、可访问名称、图片替代文本）
npm run a11y
```

## 源码同步说明

`src/generated/` 目录由 [`scripts/sync-sources.mjs`](scripts/sync-sources.mjs) 从根目录 `shared/`、`wechat-miniprogram/` 与 `work/` 自动同步生成，**请勿直接手改**。修改共享算法后需同步源目录并运行 `npm test` 验证一致性。

## 数据、权限与隐私

- 声明权限：`network`、`share`、`userInfo`（当前账号由用户主动输入，不收集密码或登录凭据）。
- 正式小黑盒端通过 `hbSDK.network.request` 访问固定业务域名代理接口（OpenDota 数据、Steam 好友与头像代理），服务端保存 API Key，前端不暴露密钥。
- 英雄头像随包打包（`public/heroes/`），不依赖外部图床；dotaconstants 许可位于 [`public/dotaconstants-license.txt`](public/dotaconstants-license.txt)。
- 账号与比赛缓存仅保存在当前页面内存中（12 小时新鲜度窗口），刷新或关闭页面即释放。

## 发布到小黑盒工坊

```bash
# 登录小黑盒开发者账号
npx hb-sdk login

# 构建并上传审核（审核通过后自动发布）
npx hb-sdk remote deploy --auto-publish
```

官方文档：https://docs.xiaoheihe.cn/hb_sdk/guide/ai-agent-development
