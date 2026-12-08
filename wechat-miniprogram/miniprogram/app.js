var config = require("./config");

App({
  globalData: {
    cloudReady: false,
    reportData: null,
    reportSource: "sample",
    config: config
  },

  onLaunch: function () {
    if (wx.cloud && config.cloudEnv) {
      wx.cloud.init({
        env: config.cloudEnv,
        traceUser: true
      });
      this.globalData.cloudReady = true;
    }
  }
});
