# Steam 好友选择接入状态

首页默认使用“选择 Steam 好友”：打开后自动读取当前用户在小黑盒绑定的 Steam 账号，搜索并选择 1–4 位好友，加上自己生成 2–5 人报告。每次从当前用户读取绑定信息；小黑盒账号变化时清空旧好友与备用账号，丢弃旧好友请求结果。未能取得绑定账号时只补填自己的账号，失败时展开手动输入入口。用户不需要申请密钥或配置服务地址。

## 当前完成与未完成

已实现前端读取、搜索、多选、人数上限、报告账号接入，以及使用 Steam 官方 GetFriendList / GetPlayerSummaries 的 Node 服务。密钥只从服务器环境变量 STEAM_WEB_API_KEY 读取，绝不能使用 VITE_ 前缀。服务有五分钟内存缓存（最多20个账号）及每进程每分钟30次读取限制；Steam 查询只访问固定官方域名。

2026-10-20 检查：服务端本地密钥字段非空，尚未验证有效性；没有配置 HTTPS 服务地址或新增域名批准。好友读取尚未接通；没有查询用户真实好友，没有部署服务或提交额外权限申请。Steam 好友列表私密时明确报错，不当作零好友。

## 部署包

`server/Dockerfile` 复用已有 Node 服务，不安装额外依赖，以非 root 用户运行，监听 `0.0.0.0:9000`。`server/.dockerignore` 仅允许服务源码和 Dockerfile 进入构建上下文；不包含密钥、前端、测试或其他项目文件。健康检查为 `GET /health`，缺少密钥返回 503；200 只证明密钥已配置，不证明 Steam 接受该密钥。

可将 `server/` 作为容器构建目录，运行时注入 `STEAM_WEB_API_KEY`，HTTPS 入口保留 `/api/steam/friends` 路径。暂未选择或修改托管环境；当前可见的 `travel-collab-test` 是其他名称的体验环境，不能作为已获准的生产部署目标。未安装本地 Docker，因此镜像构建尚未验证。

当前缓存和每分钟 30 次上限均为单进程；多用户缓存按 Steam ID 隔离。此接口查询任意公开 Steam 好友列表，不是账号所有权鉴权接口。上线后需结合托管入口的全局配额与费用限额限制滥用，不能将单实例限流称为多实例全局限流。

## 配置路径

本机已准备 `../server/.env.steam.local`，将密钥填入 STEAM_WEB_API_KEY 等号后保存。在本目录运行 `npm run friends-server` 会读取该文件；文件位于小程序打包目录之外，已添加本地 Git 忽略规则。不要把这个文件或整个工程直接对外分享。

1. 开发者登录 [Steam 官方密钥页面](https://steamcommunity.com/dev/apikey) 申请 Web API Key；不向聊天发送密钥。账号是否符合申请条件以 Steam 页面为准。
2. 由部署人员在服务器设置 STEAM_WEB_API_KEY，以 `node server/steam-friends.mjs` 启动服务。默认仅监听 127.0.0.1:5182；通过 HTTPS 反向代理暴露 `/api/steam/friends`。正式运行需管理密钥、访问配额及进程生命周期。
3. 小程序 `.env.local` 配置 `VITE_STEAM_FRIENDS_URL=https://实际服务域名/api/steam/friends`，重新构建。该地址是公开配置，密钥不得写入小程序目录或构建产物。
4. 小黑盒网络权限需批准该服务域名；现有 OpenDota/头像域名申请不覆盖新增域名。新增本地 userInfo 声明仅用于获取绑定 Steam ID，不能代替好友接口或线上网络批准。
5. 在小黑盒真机验证绑定/未绑定、私密/公开、空列表、搜索多选、2–5人生成、限流和错误恢复。完整联网及真机验收仍待配置后进行。

## 复用与依据

检查了 GitHub Steam Web API 封装：现有项目为原生 JavaScript，所需仅两个固定官方请求，采用 Node 标准库与现有账号解析/报告流程，不增加跨语言依赖，不复制第三方代码。好友必须来自 Steam FriendList，不以 OpenDota 的同场玩家冒充。

- [小黑盒公开用户 API](https://docs.xiaoheihe.cn/hb_sdk/reference/sdk/user/)
- [绑定账号读取](https://docs.xiaoheihe.cn/hb_sdk/reference/sdk/user/getInfo)
- [Steam 官方好友接口](https://partner.steamgames.com/doc/webapi/ISteamUser#GetFriendList)

## 可选平台能力反馈草稿（未提交）

目标：小黑盒工坊私有能力反馈。SDK 0.9.1，小程序目标 Android/iOS，本地 Windows Browser Mock；真机版本与结果未知。

请求：提供用户确认后的绑定 Steam 好友选择能力，返回选中好友的 Steam ID、昵称及头像，或提供分页好友读取接口及对应权限、隐私和撤权语义。

场景：用户在“遗迹数计”选择 1–4 位 Steam 好友，连同自己查询公开同队记录。现有 user.getInfo 仅可返回绑定 Steam ID，user.getSteamGameList 为游戏库；公开用户 API 未提供好友列表。自建官方 API 服务需要额外密钥、HTTPS 服务和域名审批，也不能读取私密好友列表。

预期：无需逐个粘贴好友账号，清楚处理未绑定、拒绝、私密和空列表。该草稿不含密钥、Cookie、真实好友资料；只有用户明确同意后才通过官方反馈渠道提交。
