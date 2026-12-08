# Implementation Plan

- [x] 1. 固定窗口、数据完整性和评分口径
  - 明确同场同阵营语义、样本分母、缺口状态和称号阈值。
  - Requirement: 1–4
- [x] 2. 扩展详情分析与云函数批次契约
  - 增加 `analysis`/`match` 模式、详情缓存、有限并发和评分版本。
  - Requirement: 5–7
- [x] 3. 实现小程序窗口榜单与增量加载
  - 增加 5/20/50 窗口、先首批后补齐、失败重试和过期响应保护。
  - Requirement: 1–4, 7
- [x] 4. 实现单场复盘与比赛 ID 入口
  - 首页独立查询，报告页复用同一复盘组件，覆盖错误/匿名/不在同队状态。
  - Requirement: 5–6
- [x] 5. 样例数据、回归测试与验收记录
  - 增加完整样例详情，验证评分不变量、窗口边界、竞态和原有报告流程。
  - Requirement: 1–7

> 代码、样例和测试脚本已完成；本机当前没有可用的 Linux Node.js，Windows Node 通过 WSL 桥接也无法启动，因此运行级 JavaScript 回归保留为环境阻塞，见 tests/party-power-acceptance.md。
