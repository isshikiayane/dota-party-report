# Dota 2 开黑档案 · 微信小程序版

这是「遗迹数计 / Dota 2 开黑档案」的原生微信小程序实现，保留“输入 2–5 个账号、查询同场同阵营记录、展示成员英雄池与历年走势、近期表现复盘与生成分享卡”的核心流程，并与全项目共用 [`design/tokens.json`](../design/tokens.json) 配色体系（自动生成 `miniprogram/styles/tokens.wxss` 与 `miniprogram/theme.json`）。

账号解析与比赛归并逻辑统一维护于根目录 [`shared/`](../shared/README.md)，本目录下的小程序与云函数文件为同步生成的副本。修改共享源码后，请在仓库根目录执行：

```bash
node scripts/sync-shared.cjs
```

## 本地预览

1. 使用微信开发者工具打开本目录 `wechat-miniprogram/`（不要打开仓库根目录）。
2. 当前项目配置位于 [`project.config.json`](project.config.json)，云环境配置位于 [`miniprogram/config.js`](miniprogram/config.js)。
3. 首页提供“查看样例 / 离线体验”入口，可不依赖云端直接检查页面、头像、英雄池、近期表现与分享卡；在线查询通过 `dotaReport` 云函数代理 OpenDota 数据。
4. 分享卡默认不内置开发预览码；`miniprogram/config.js` 的 `shareCodeAsset` 留空时会显示正式入口待配置占位提示。

## 云函数环境变量（`cloudfunctions/dotaReport`）

云函数为微信 Event Function（通过 `wx.cloud.callFunction` 调用，不对外暴露公共 HTTP 接口），负责代理 OpenDota 请求、清洗缺字段记录并在实例内存中缓存账号与比赛详情。可选环境变量：

- `OPENDOTA_API_KEY`：OpenDota API Key（仅配置在云端，不要写入前端）。
- `CACHE_TTL_MS`：账号缓存新鲜度窗口，默认 12 小时。
- `DETAIL_CACHE_TTL_MS`：比赛详情缓存新鲜度窗口，默认 12 小时。
- `REQUEST_TIMEOUT_MS`：单次上游超时，默认 9 秒（玩家资料单次最多 3 秒，失败降级不阻断查询）。
- `MATCH_LIMIT`：单账号读取比赛记录上限，默认 5000（范围 100–10000）。
- `MAX_REQUEST_ATTEMPTS`：遇到 5xx / 429 / 网络异常的最大尝试次数，默认 2。
- `ACCOUNT_CONCURRENCY`：同时查询账号并发数，默认 2。
- `ANALYSIS_BATCH_LIMIT`：近期表现单次详情分析上限，默认 5（最大 5），客户端按批次读取 5 / 20 / 50 场窗口。

若启用 Steam 远程头像下载，需在微信小程序后台将 `https://avatars.steamstatic.com` 加入 `downloadFile` 合法域名；英雄头像已随包打包（`miniprogram/assets/heroes/`），不依赖外部图床。

## 边界说明

- 结果页与分享卡不输出 Steam64 ID，仅展示昵称、头像和战绩统计。
- OpenDota 公开数据可能不完整，“同场同阵营”不等于客户端官方好友组队场次。
- 近期表现的赢局贡献、败局抗压与稳定性为可解释社区启发式指标；缺少有效样本时显式标注，不将缺失视作 0 分。
- 云函数实例内存缓存 TTL 仅用于判断数据新鲜度，并非持久化定时删除机制；隐私说明中不应将其表述为“到期自动销毁”。

## 正式小程序码替换流程

1. 首次正式发布前，保持 `miniprogram/config.js` 中 `shareCodeAsset` 为空字符串。
2. 正式发布后，在微信公众平台生成指向 `pages/index/index` 的正式小程序码并核对 AppID 与路径。
3. 将正式码保存为 `miniprogram/assets/official-miniprogram-code.jpg`，并在 `miniprogram/config.js` 中将 `shareCodeAsset` 设为 `"/assets/official-miniprogram-code.jpg"`。
4. 重新生成 3 / 4 / 5 人分享卡并真机扫码确认落到正式首页。
