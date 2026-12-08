# dotaReport 云端部署与复测记录

- 时间：2026-09-17（Asia/Shanghai）
- 环境：`travel-d1g72cksx1d28d676`
- 函数：`dotaReport`
- 状态：Active
- 运行时：Node.js 18.15
- 超时：90 秒
- 回退快照：`tests/cloud-dotaReport-backup-20260917/`
- 最终云端下载：`tests/cloud-dotaReport-deployed-20260917-final/`

## 代码一致性

最终云端下载的 8 个文件与本地候选逐个 SHA-256 一致。关键文件：

- `index.js`: `8b2f7be8c05ae80c7348125ce8288d312edac5df866dcfbdfbb15233abb2e5a6`
- `build-data.js`: `371e19e5ae86d94577ebe4b6950b18b106bed2367a8eb4f17afe4c77e899456d`
- `match-analysis.js`: `5af53da7c5bd0440fef3c693497c41b7c70ec2fb8ce885bee9a853f2c7ae3622`
- `blame-analysis.js`: `04c44cf76ba5ba7fabd9d88bcf284212bf2d22e1f29e1c6c1663ffd49e66cb89`

## 真实调用

- 2 人基础报告：PASS，1095 场共同记录，无页面异常。
- 5 人请求：首次复测发现返回包超过 1 MiB；增加最新记录预算裁剪和口径元数据后再次部署，复测 PASS，5 个成员全部返回，无异常日志。该组测试账号无共同比赛，因此只证明 5 人请求/响应链路通过。
- 战力分析：PASS，最近 20 场中 20 场成功、0 失败。
- 败局分锅：PASS，5/5 场成功。
- 单场复盘：PASS，比赛 `8192711308` 返回可用复盘。
- 本地回归：48/48 PASS。

## 未执行

未上传小程序，未生成体验版，未提交审核，未发布，未进行 iOS/Android 真机验收。
