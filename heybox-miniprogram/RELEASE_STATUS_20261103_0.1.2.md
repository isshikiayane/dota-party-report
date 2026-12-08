# 0.1.2 提审记录 · 2026-11-03

- 本次修复启动好友读取失败时强制进入手动模式的问题，增加未登录时的点击登录入口及登录后自动续读。
- 已通过官方 CLI 构建、预检、上传 138 个文件并提交审核。
- 提交后重新查询确认：0.1.2 为 `auditing`，`autoPublish=true`，审核通过后自动发布。
- 查询时线上版本仍为 0.1.1（`released`）。
- 现有 17 项测试与新增登录流程测试通过；小程序与网页构建通过。SDK 保持 0.9.2。
- 未进行 Android/iOS 真机登录、绑定 Steam ID 与真实好友读取验收，不能将本地模拟测试视为真机通过。

预览：https://web.xiaoheihe.cn/tools/common_share?miniprogram_version=0.1.2&user_miniprogram_id=01a153d9-d040-7402-8b8d-f7ac40dc485c
