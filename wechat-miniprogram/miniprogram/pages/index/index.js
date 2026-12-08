var config = require("../../config");
var api = require("../../utils/api")(wx, getApp);
var ids = require("../../utils/ids");
var powerUtils = require("../../utils/power");

function formatQueryError(error) {
  var message = String((error && error.message) || "");
  if (message.indexOf("HTTP 429") >= 0) return "查得太频繁了，过会儿再试。";
  if (/HTTP 5\d\d|超时|网络请求失败/i.test(message)) return "OpenDota 暂时没响应，过会儿再试。";
  return message || "这次没查成，请稍后重试。";
}

Page({
  data: {
    players: [
      { number: 1, value: "" },
      { number: 2, value: "" }
    ],
    canAdd: true,
    loading: false,
    status: "",
    statusType: "",
    inputInvalid: false,
    focusedInput: -1,
    quickFocused: false,
    quickInvalid: false,
    cloudReady: false,
    configHint: "",
    quickMatchId: "",
    quickMatchStatus: ""
  },

  onLoad: function () {
    var ready = api.isReady();
    this.setData({
      cloudReady: ready,
      configHint: ready ? "可以查战绩了" : "暂时无法连接，请稍后重试"
    });
  },

  onInput: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var players = this.data.players.slice();
    players[index].value = event.detail.value;
    this.setData({ players: players, inputInvalid: false });
  },

  onAccountFocus: function (event) { this.setData({ focusedInput: Number(event.currentTarget.dataset.index) }); },
  onAccountBlur: function () { this.setData({ focusedInput: -1 }); },
  onQuickFocus: function () { this.setData({ quickFocused: true }); },
  onQuickBlur: function () { this.setData({ quickFocused: false }); },

  addPlayer: function () {
    if (this.data.players.length >= 5) return;
    var players = this.data.players.slice();
    players.push({ number: players.length + 1, value: "" });
    this.setData({ players: players, canAdd: players.length < 5, inputInvalid: false });
  },

  removePlayer: function (event) {
    if (this.data.players.length <= 2) return;
    var index = Number(event.currentTarget.dataset.index);
    var players = this.data.players.filter(function (item, itemIndex) {
      return itemIndex !== index;
    }).map(function (item, itemIndex) {
      return { number: itemIndex + 1, value: item.value };
    });
    this.setData({ players: players, canAdd: players.length < 5, inputInvalid: false });
  },

  setStatus: function (message, type) {
    this.setData({ status: message || "", statusType: type || "" });
  },

  submit: function () {
    if (this.data.loading) return;
    var values = this.data.players.map(function (item) { return item.value; });
    var validation = ids.validateInputs(values);
    if (!validation.ok) {
      this.setData({ inputInvalid: true });
      this.setStatus(validation.message, "error");
      return;
    }
    this.setData({ inputInvalid: false });
    if (!api.isReady()) {
      this.setStatus("暂时无法连接战绩服务，请稍后重试。", "error");
      return;
    }

    this.setData({ loading: true });
    this.setStatus("正在翻战绩，可能要等几十秒…", "loading");
    wx.showLoading({ title: "正在查战绩" });
    api.callFunction({
      name: config.functionName,
      data: {
        accountIds: validation.values,
        refresh: false
      }
    }).then(function (response) {
      var payload = response && response.result;
      if (!payload || payload.code !== 0 || !payload.data) {
        throw new Error((payload && payload.message) || "云函数没有返回报告");
      }
      var app = getApp();
      app.globalData.reportData = payload.data;
      app.globalData.reportSource = "online";
      wx.hideLoading();
      this.setData({ loading: false });
      wx.navigateTo({ url: "/pages/report/report?source=online" });
    }.bind(this)).catch(function (error) {
      wx.hideLoading();
      this.setData({ loading: false });
      this.setStatus("没查到：" + formatQueryError(error), "error");
    }.bind(this));
  },

  onQuickMatchInput: function (event) {
    this.setData({ quickMatchId: String(event.detail.value || ""), quickMatchStatus: "", quickInvalid: false });
  },

  queryMatchId: function () {
    var matchId = powerUtils.normalizeMatchId(this.data.quickMatchId);
    if (!matchId) {
      this.setData({ quickInvalid: true });
      this.setData({ quickMatchStatus: "请输入正确的数字比赛 ID。" });
      return;
    }
    this.setData({ quickInvalid: false });
    if (!api.isReady()) {
      this.setData({ quickMatchStatus: "现在连不上比赛数据，稍后再试。" });
      return;
    }
    wx.navigateTo({ url: "/pages/report/report?source=online&matchId=" + matchId });
  },

  onShareAppMessage: function () {
    return {
      title: "看看我们这车人到底是在上分，还是在集体坐牢",
      path: "/pages/index/index"
    };
  }
});
