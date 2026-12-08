# 共享逻辑与英雄数据

账号解析的唯一源码为 `account-id.js`，比赛数据归并的唯一源码为 `report-data.js`。
桌面端直接引用；小程序与云函数使用生成的包内副本，不跨包加载。
数量校验、重复输入处理、玩家额外字段、配色和云响应裁剪仍在原入口中。

在项目根目录执行（Windows 自带 runtime）：

```powershell
.\runtime\node.exe scripts/sync-shared.cjs
.\runtime\node.exe scripts/sync-shared.cjs --check
python tests/release-preflight.py
```

同步只读取本地文件；`--check` 不修复差异。修改共享源码后先同步，再预检。
不要编辑带 Generated 标记的副本。中文英雄名称以 `work/official_hero_names.json` 为准，
同步到云函数，现有图片与离线样例保持不变。

## 显式更新英雄数据

基础数据来自 OpenDota 的 `odota/dotaconstants`，只取 `build/heroes.json` 和 MIT LICENSE。
固定快照、出处与 SHA-256 在 `data/dotaconstants/`；无运行时 npm 依赖，不自动联网更新。
`source.json` 记录来源和提交；`changes.json` 记录本次与旧数据相比的英雄增删及字段变化。

```powershell
.\runtime\node.exe scripts/update-hero-data.cjs --commit 5c0242df9057848fa2036ca3fafe9f2bd4508163
.\runtime\node.exe scripts/update-hero-data.cjs --check
.\runtime\node.exe scripts/sync-shared.cjs --check
```

后续更新必须明确指定经过核对的完整提交 SHA，不能使用 master 或浮动版本。
脚本先下载并校验全部内容，再暂存并替换快照、来源、许可证及桌面/云函数副本。
下载、解析、结构或许可证校验失败不改旧文件；文件替换失败会尝试恢复原文件。
这不是应对断电的持久事务；不要并行运行更新脚本，更新后应运行预检。

## 验证边界

`tests/shared-reuse.cjs` 使用重构前捕获的固定输入与输出作回归基线；
大报告使用按键排序后的 JSON 校验值，避免把属性顺序差异当作行为变化。
旧分锅、战力和单场复盘继续沿用原接口、算法和测试，Python 命令行工具保留。

预检分别报告本地检查和历史云函数源码差异。历史不一致不会阻止准备本地候选；
本地通过不证明已部署、已编译、已通过真机分享验收或已正式发布。
候选 ZIP 是独立的小程序/云函数源码包，开发时需另行按原流程安装云函数依赖。
