# 遗迹数计发布状态

更新于 2026-10-29（北京时间）。小黑盒小程序 ID：`01a153d9-d040-7402-8b8d-f7ac40dc485c`。

## 当前结论

`0.1.0` 已上传并提交审核，平台返回 `auditing`，`autoPublish=false`。尚未审核通过或正式发布。

## 已完成

- 服务器原发布目录 `/opt/dota-party/releases/20261024-ui-pro-max` 的 287 个源码及构建文件与本地一致；在此基础上完成业务域名接入，未替换后端算法。
- 新服务器目录 `/opt/dota-party/releases/20261029-heybox-https` 已启用并通过健康检查，旧目录保留供回退。
- `api.oceanzhen.com` 解析到 `43.142.59.51`；独立 `caddy-dota-api` 服务签发并提供有效 HTTPS 证书。原 Vaultwarden 的 Caddy 配置与停用状态未改。
- 小程序战绩、好友和头像均通过自有域名固定路由访问。头像代理只允许固定 Steam 主机和图片文件名。
- 新网络权限申请 `69b2db18-6769-40ae-ab01-d57c48dac5de` 已经系统 ICP 同名主体核验自动通过；network 的 `approved`、`effective` 均为 true。
- 公开 HTTPS 实测通过：健康检查、两人 1095 场共同对局（资料失败 0）、十人比赛详情、Steam 头像、公开好友列表。
- 小黑盒 17 项测试及 Web/包隔离 12 项检查通过；小程序 137 文件，SDK 0.9.2，目标 Android/iOS。
- 平台不接受无扩展名许可证文件；改为标准 `.txt` 后，原文完整保留，上传及提审成功。
- 游戏绑定仅接受桌面平台；本项目维持 Android/iOS，未为消除提醒而增加桌面端或改变工具类别。

## 待完成

- 等待平台审核。通过后用官方 CLI 手动发布 `0.1.0` 并核对线上状态；用户已经授权上线，无需重复请求同一发布授权。
- Android/iOS 宿主内的自动绑定、真实图片分享及手机完整流程未由本轮直接验证。公网 API、测试和提审成功不代表手机验收通过。
- 之后 SSH 握手连续失败，未再次修改服务器，也未把它归因于某条未经读取的防火墙规则。公网 HTTPS 仍正常。服务器保存的首轮候选与实际提审包的许可证文件名、游戏绑定元数据及构建 CSP 存在差异；业务代码和接口相同。恢复 SSH 后可同步最终归档，不影响当前 API。

## 入口与证据

- 网页入口：<https://api.oceanzhen.com/>
- 小黑盒候选预览：<https://web.xiaoheihe.cn/tools/common_share?miniprogram_version=0.1.0&user_miniprogram_id=01a153d9-d040-7402-8b8d-f7ac40dc485c>（以开发者账号在小黑盒内打开；其他账号可能需要预览白名单）。
- 本轮证据：`../output/heybox-release-20261029/`，包括上传回执、版本状态、网络批准、公开 HTTPS 实测、部署与回退配置。

## 回退

将 `/opt/dota-party/current` 切回 `/opt/dota-party/releases/20261024-ui-pro-max` 并重启 `dota-party`。需要关闭本轮公网入口时停止 `caddy-dota-api`，不启动原 `caddy` 服务。平台候选尚在审核，没有已发布版本可回退；不得把撤回/下架当作已经执行。
