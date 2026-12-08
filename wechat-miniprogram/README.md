# Dota 2 开黑档案 · 微信小程序版

这是现有 `Dota 2 开黑档案` 的原生微信小程序迁移版。它保留“输入 2–5 个账号、查询同场同阵营记录、展示头像/英雄池/年份走势、生成分享卡”的核心流程；原桌面版仍在工作区原位置，不会被本目录替换。

账号解析和比赛归并现在维护于根目录 `shared/`，小程序/云函数内为同步生成的副本。
修改后运行 `runtime/node.exe scripts/sync-shared.cjs`，发布预检会检查副本和英雄数据来源。
英雄基础数据为固定提交的 OpenDota dotaconstants 本地快照；使用与更新方法见 `../shared/README.md`。

## 本地预览

1. 用微信开发者工具打开本目录 `wechat-miniprogram/`。
2. 本项目当前复用 AppID `wxc25b98cfa024d00d`，并绑定 CloudBase 环境 `travel-d1g72cksx1d28d676`。
3. 首页的“内置样例 / 离线体验”可以直接检查页面、头像、英雄头像、战力榜和分享卡；“在线生成报告”沿用已有云函数链路。
4. 分享卡不再内置开发预览码；`miniprogram/config.js` 的 `shareCodeAsset` 默认留空，卡片会明确显示“正式入口待配置”。`tests/preview-qr.png` 仅是开发验收证据，禁止作为正式小程序码。

## 开启在线查询

1. miniprogram/config.js 已写入环境 ID；仓库此前已有 dotaReport Node.js 18.15 Event Function 部署记录。
2. 云函数会代理 OpenDota 请求、清洗无效记录，并在函数实例内缓存账号数据 12 小时。可选环境变量：
   - `OPENDOTA_API_KEY`：OpenDota 付费 API Key（不要写进前端）。
   - `CACHE_TTL_MS`：缓存时长，默认 12 小时。
   - `REQUEST_TIMEOUT_MS`：单次上游超时，默认 9 秒；玩家资料单次最多 3 秒，失败降级，不阻断比赛历史查询。
   - `MATCH_LIMIT`：每个账号读取的比赛记录上限，默认 5000，范围 100–10000。
   - `MAX_REQUEST_ATTEMPTS`：OpenDota 5xx/429/网络异常的最大尝试次数，默认 2；玩家资料仅尝试一次。
   - `ACCOUNT_CONCURRENCY`：同时查询账号数，默认 2，用于避免一次性打满 OpenDota。
   - ANALYSIS_BATCH_LIMIT：战力榜单次详情分析上限，默认 5，最大 5；客户端按批次读取 5/20/50 窗口。
   - DETAIL_CACHE_TTL_MS：函数实例内比赛详情缓存时长，默认 12 小时。
3. 项目已开启合法域名校验并启用 Steam 远程头像。请在小程序后台将 `https://avatars.steamstatic.com` 加入下载合法域名后，再重新编译项目；若未配置该域名，微信开发者工具会提示 `downloadFile 合法域名校验出错`。英雄头像已经随小程序本地打包，不依赖远程图床。

## 当前边界

- 结果页不输出 Steam64 ID，只展示昵称、头像和报告统计。
- 云函数是 Event Function，通过 `wx.cloud.callFunction` 调用，不开放公共 HTTP 入口。
- OpenDota 公开数据可能不完整；“同场同阵营”不等于客户端官方组队场次。
- 2026-09-17 的授权部署记录显示，云函数已支持 `analysis`、`match`、`blame`，并完成当日真实功能复测；这不代表当前云端或双端真机已验证。详见 `../tests/cloud-deployment-20260917.md`。
- 榜单的赢局贡献、败局压力和稳定性是 party-power-v1 可解释启发式；没有有效样本时显示“无样本/样本不足”，不把缺失当作 0 分。
- 曾执行过微信开发者工具体验预览，但其二维码不再进入小程序包。尚未发布正式版。

## 发布前准备（2026-09-30）

从桌面项目根目录在 WSL 执行 `python3 tests/release-preflight.py`，可复跑六套本地测试、核对项目入口、生成文件哈希清单并验证候选源码 ZIP。结果在 `../tests/release-preflight-YYYYMMDD/`。源码 ZIP 不等于微信编译包或已上传版本，不含测试目录、私有项目配置和云函数 node_modules。

请在开发者工具中打开本目录，而不是桌面项目根目录。本轮已在用户授权下上传候选 `0.1.0`，并真实复测两人/五人报告、5/20/50 战力窗口、单场复盘与分锅。上传不等于已选定体验版或正式发布；后台及双端验收仍待完成。最新结论见 `../PRE_RELEASE_REPORT.md`；后台填写稿见 `../release/BACKEND_SETUP.md`；真机用例见 `../release/DEVICE_ACCEPTANCE.md`；提审材料和回滚顺序见 `../release/REVIEW_AND_ROLLBACK.md`。

缓存 TTL 是判断新鲜度的期限，不是自动删除期限。账号缓存过期后，上游失败仍可能使用实例中尚存的旧数据并显示 stale 提示；当前没有持久化数据库缓存，也没有按 TTL 主动清理 Map。后台隐私文案不得声称“12 小时后自动删除”。

## 正式小程序码替换

1. 首次发布前：保持 `shareCodeAsset: ""`，使用无可扫码占位卡进行体验版验收；不复制、不重命名 `tests/preview-qr.png` 为正式资源。
2. 首次正式发布后：在微信公众平台为正式版生成小程序码，目标页设为 `pages/index/index`；下载原图并核对 AppID、路径和环境。
3. 将已核对的正式码保存为 `miniprogram/assets/official-miniprogram-code.jpg`，再把 `shareCodeAsset` 设为 `/assets/official-miniprogram-code.jpg`。
4. 在体验版中重新生成 3、4、5 人分享卡，真机扫码确认落到正式首页；通过后再上传包含正式码的后续版本。
