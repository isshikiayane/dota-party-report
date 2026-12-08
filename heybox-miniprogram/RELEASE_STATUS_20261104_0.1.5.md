# 0.1.5 上传与自动发布 · 2026-11-04

用户确认以当前真机测试版本上线。已撤回未发布的旧测试版 0.1.4（approved、publishTime=0），随后通过官方 CLI 上传 0.1.5 并提交审核，开启 --auto-publish。

- 小程序：遗迹数计，01a153d9-d040-7402-8b8d-f7ac40dc485c。
- 上传：138 个文件，599.9 KiB，SDK 0.9.2；预检、生产构建、文件校验通过。
- 再查询确认：0.1.5 status=auditing，autoPublish=true，publishTime=0；当前线上仍为 0.1.1。
- 本轮内容：数字 ID 查好友的首页流程、长好友列表底部操作区、顶部安全区、三个栏目独立滚动位置、左右跟手滑动及相邻内容预览、回弹、比赛卡片横滑与轻点复盘防误触。
- 验证：22 项测试通过；本地模拟交互与构建记录见 output/playwright/flow-20261104/RESULTS.md。未独立完成 Android/iOS 真机验收。
- 审核由平台决定；已设置通过后自动发布，不能将提交成功表述为已上线。

预览：https://web.xiaoheihe.cn/tools/common_share?miniprogram_version=0.1.5&user_miniprogram_id=01a153d9-d040-7402-8b8d-f7ac40dc485c
