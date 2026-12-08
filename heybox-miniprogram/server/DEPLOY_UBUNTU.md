# Ubuntu 首次部署

目标：用户新购的上海 Ubuntu 服务器。用户反馈 Ubuntu 26.04、Node v22.22.1，Steam 和 OpenDota 探针均为 HTTP 200。以下步骤尚未在远端执行；不使用此前其他项目的 CloudBase 环境。

上传 `heybox-friends-server.tar.gz` 到服务器的 `/home/ubuntu`，在终端执行：

```bash
cd /home/ubuntu
mkdir -p heybox-friends-upload
tar -xzf heybox-friends-server.tar.gz -C heybox-friends-upload
cd heybox-friends-upload
node --check steam-friends.mjs
```

先确认以下命令没有列出已有部署文件，且 5182 没有监听进程；若存在，不要覆盖，先检查原服务。

```bash
ls -ld /opt/heybox-friends /etc/heybox-friends.env /etc/systemd/system/heybox-friends.service 2>/dev/null
ss -ltn 'sport = :5182'
```

首次安装：

```bash
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin heybox-friends
sudo install -d -m 755 /opt/heybox-friends
sudo install -m 644 steam-friends.mjs /opt/heybox-friends/steam-friends.mjs
sudo install -m 644 heybox-friends.service /etc/systemd/system/heybox-friends.service
```

仅在远程终端输入开发者 Steam Web API Key，不粘贴到聊天或脚本正文。下面的输入不会回显，也不会将密钥字面量写入 shell 历史；文件权限设为仅 root 可读写。systemd 在降低权限之前读取该文件，服务进程不以 root 运行。

```bash
read -rsp 'Steam Web API Key: ' STEAM_KEY
printf '\n'
if [[ "$STEAM_KEY" =~ ^[[:xdigit:]]{32}$ ]]; then
  sudo install -m 600 /dev/null /etc/heybox-friends.env
  printf 'STEAM_WEB_API_KEY=%s\n' "$STEAM_KEY" | sudo tee /etc/heybox-friends.env >/dev/null
else
  printf '密钥格式不正确，未保存。请重新输入。\n'
fi
unset STEAM_KEY
```

密钥保存成功后：

```bash
sudo systemd-analyze verify /etc/systemd/system/heybox-friends.service
sudo systemctl daemon-reload
sudo systemctl enable --now heybox-friends
sudo systemctl status heybox-friends --no-pager
curl --retry 5 --retry-connrefused --retry-delay 1 --max-time 10 -fsS http://127.0.0.1:5182/health
```

预期服务为 `active (running)`，健康检查为 `{"ready":true}`。这只证明配置及进程可用，不证明密钥有效或真实好友查询通过。需要停止时运行 `sudo systemctl disable --now heybox-friends`；保留源码和密钥文件用于排查，不自动删除。

后续需要用户提供域名及备案状态，再配置 HTTPS 反向代理和小黑盒平台域名权限。不要对公网开放 5182，不要将临时 HTTP 地址写入正式小程序。不提供域名时先停在本机健康检查阶段。

只有好友服务需要从服务器访问 Steam。小程序中的 OpenDota 请求仍由客户端发出，因此服务器探针 200 不代表客户端正式联网验收通过。
