module.exports = {
  // 备案、HTTPS 和微信 request 合法域名就绪后填写正式服务器地址；留空沿用云函数。
  serverBaseUrl: "",
  // 仅开发版使用 SSH 本机通道，体验版和正式版仍走上面的正式配置或云函数。
  developmentServerBaseUrl: "http://127.0.0.1:5300",
  // 复用已绑定的 CloudBase 环境。
  cloudEnv: "travel-d1g72cksx1d28d676",
  functionName: "dotaReport",
  // 正式发布并获取正式小程序码后，将资源放到 assets 并在此填写包内绝对路径。
  // 留空时分享卡显示“正式入口待配置”，不会误用开发预览码。
  shareCodeAsset: "",
  // 需要在微信小程序后台将下列 HTTPS 主机配置为 downloadFile 合法域名。
  allowRemoteAvatars: true,
  avatarHosts: ["avatars.steamstatic.com"],
  version: "0.1.1"
};
