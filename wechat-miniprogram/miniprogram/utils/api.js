var config = require("../config");

module.exports = function (wx, getApp) {
  function baseUrl() {
    var url = config.serverBaseUrl || "";
    if (!url && config.developmentServerBaseUrl && wx.getAccountInfoSync) {
      if (wx.getAccountInfoSync().miniProgram.envVersion === "develop") url = config.developmentServerBaseUrl;
    }
    if (url && !/^https:\/\/[^/?#]+$|^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw new Error("服务器地址必须使用 HTTPS，本机开发地址除外");
    return url;
  }

  function isReady() {
    if (baseUrl()) return !!wx.request;
    var app = getApp();
    return !!(config.cloudEnv && app.globalData && app.globalData.cloudReady && wx.cloud && wx.cloud.callFunction);
  }

  function callFunction(options) {
    var base = baseUrl();
    if (!base) return wx.cloud.callFunction(options);
    return new Promise(function (resolve, reject) {
      wx.request({
        url: base + "/api/dota-report",
        method: "POST",
        header: { "content-type": "application/json" },
        data: options.data,
        timeout: 60000,
        success: function (response) {
          if (response.statusCode !== 200) return reject(new Error((response.data && response.data.message) || "服务器请求失败（HTTP " + response.statusCode + "）"));
          resolve({ result: response.data });
        },
        fail: function (error) { reject(new Error(error.errMsg || "网络请求失败")); }
      });
    });
  }

  return { isReady: isReady, callFunction: callFunction };
};
