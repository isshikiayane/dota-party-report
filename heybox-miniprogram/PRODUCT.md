# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

个人使用者，查询本人和已获同意的朋友的 Dota 2 公开对局。主要交付为手机小黑盒内运行的网页小程序。

## Product Purpose

从自己 Steam 好友中选择 1–4 位好友，连同自己回顾同场同阵营的公开记录，查看共同场次、胜率、年份走势、英雄池和解释性表现分析，并生成分享卡。首页先输入自己的数字 ID，再查询好友列表；选好友后同一个按钮变为“查看开黑档案”。不再自动读取宿主绑定账号，不再提供多人手填入口。当前代码已接入好友服务；实际运行状态以服务和宿主结果为准，不能将本地测试列表表述为用户真实好友。

## Capabilities and Constraints

HTML/CSS/JavaScript + Vite + hb-sdk 0.9.2（本轮核对已安装版本）。共享统计、评分、账号解析与数据请求接口保持现有契约。在线查询需用户确认和平台网络权限；测试夹具必须标记，不能冒充实时数据。缺失数据不能当作零分。保留键盘、读屏和失败恢复路径。手机端核心内容无需横向滚动。

## Brand Commitments

用户已选定名称“遗迹数计”，已用于本地界面与配置；平台名称审核尚未验证。避开游戏、电竞或机构式名称，功能说明仍应如实描述 Dota 2 用途。用户已同意采用 Impeccable 改善审美、纵向成员榜单、可展开复盘和手机布局。

## Evidence on Hand

src/generated/ 复用当前项目算法；样例仅位于 tests/fixtures/，没有正式页面演示入口。README.md 和 RELEASE_READINESS.md 记录平台接入与验证边界。2026-11-02 的界面改版证据见 UI_REDESIGN_REPORT.md；浏览器及 SDK 模拟不能证明真实手机截图分享通过。
