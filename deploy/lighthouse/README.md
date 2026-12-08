# 轻量服务器部署

复用原网页入口和微信云函数算法，无需安装 npm 依赖。服务监听 `127.0.0.1:5300`，以独立 `dota-party` 用户运行，由 systemd 管理。账号缓存位于 `/var/lib/dota-party/accounts`；不会上传本地 `.env`、凭据或历史缓存。

## 备案完成前的访问

在本机建立 SSH 通道（私钥路径替换为实际文件）：

```powershell
ssh -i "私钥文件路径" -N -L 127.0.0.1:5300:127.0.0.1:5300 -o ExitOnForwardFailure=yes ubuntu@43.142.59.51
```

浏览器打开 `http://127.0.0.1:5300`。关闭此 SSH 进程会关闭通道，服务器服务继续运行。

微信开发者工具打开项目 `wechat-miniprogram/`。开发版配置为同一通道地址；在开发工具的本地设置中按需开启“不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书”，仅用于本机开发验证。手机上的 `127.0.0.1` 指手机自身，不能通过电脑的通道访问；本配置不是手机验收或正式发布。

`serverBaseUrl` 为空时，体验版、正式版继续使用原 CloudBase 云函数。HTTP 适配保留四个请求模式和返回结构：报告、analysis、match、blame；接口为 `POST /api/dota-report`，JSON 请求，最多 8 KiB、60 次/分钟和四个并发请求。健康检查为 `GET /api/health`。

## 备案和 HTTPS 就绪后

1. 配置域名 HTTPS 反向代理，将网站和 `/api/dota-report` 转到 `127.0.0.1:5300`。现有好友服务仍为 `127.0.0.1:5182`，按独立路径转发。
2. 在微信后台配置 request 合法域名；头像下载域名仍保留 Steam。
3. 将 `miniprogram/config.js` 的 `serverBaseUrl` 设为已核实的 HTTPS 域名，重新编译，在 Android/iOS 验证报告、战力、单场复盘、分锅和分享后再上传。
4. 上传、提审和发布微信小程序是独立操作，本次不执行。

## 运维与回退

```bash
systemctl status dota-party
journalctl -u dota-party -n 50 --no-pager
sudo systemctl stop dota-party
sudo systemctl disable dota-party
```

首次部署保存至独立发布目录，`/opt/dota-party/current` 指向当前版本。后续更新应保留旧发布目录，切回旧链接后重启。微信服务器入口异常时可将 `serverBaseUrl` 清空并重新发布，回到原云函数；本次没有修改云端函数。
