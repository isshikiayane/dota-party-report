# 0.2.0 上传与自动发布 · 2026-12-08

用户确认以当前重构版本提审小黑盒 `0.2.0` 并开启审核通过后自动发布（`--auto-publish`）。

- 小程序：遗迹数计，`01a153d9-d040-7402-8b8d-f7ac40dc485c`。
- 上传：138 个文件，653.7 KiB（0.64 MiB），SDK `0.9.2`；预检、生产构建、文件校验与签名通过。
- 再查询确认：`0.2.0` `status=auditing`，`autoPublish=true`，`publishTime=0`；当前线上版本仍为 `0.1.5`。
- 本轮内容：
  - 重建双主题设计系统（黑曜石电竞暗黑主态与净白日间变体）与全量精炼文案；
  - 新增「队伍评析」模块（总评定调、实证特征标签、近期势头、节奏与阵营、队内分工、英雄与习惯）；
  - 升级「近期状态」（队内领跑摘要、发挥稳定性、窗口指标胶囊聚合与快捷复盘入口）；
  - 重做海报级战报分享卡（保留深浅适配、无账号 ID 约束与 64px 底部水印安全区）；
  - 新增顶部滚动进度条、光标聚光灯高光、按钮流光与涟漪、视口滚动渐入、核心数字缓出递增与原生 `<dialog>` / `<details>` 过渡动效。
- 验证：`npm test`（28/28 + 同步/令牌/硬编码/圆角 0 违规）、`npm run styles:audit`、`npm run contrast`、`npm run a11y`、20 张截图基线（`output/playwright-baseline-20261208-share-card/`）、`node tests/regression.cjs`（18/18）全通过；`designmd lint DESIGN.md` 0 errors。未独立完成 Android/iOS/鸿蒙小黑盒宿主真机验收。
- 审核由平台决定；已设置通过后自动发布，提交成功不代表当前已上线。

预览：https://web.xiaoheihe.cn/tools/common_share?miniprogram_version=0.2.0&user_miniprogram_id=01a153d9-d040-7402-8b8d-f7ac40dc485c
