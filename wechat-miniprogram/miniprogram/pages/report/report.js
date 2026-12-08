var reportUtils = require("../../utils/report");
var powerUtils = require("../../utils/power");
var config = require("../../config");
var api = require("../../utils/api")(wx, getApp);

function blamePercent(value) {
  var number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return Math.round(Math.max(0, Math.min(1, number)) * 100) + "%";
}

function blameDuration(seconds) {
  return reportUtils.formatDuration(seconds);
}

function makeBlameInitial(name) {
  var text = String(name || "?").trim();
  return text ? text.slice(0, 1) : "?";
}

function emptyBlame(status) {
  return {
    loading: false,
    available: false,
    requested: 0,
    analyzed: 0,
    failed: 0,
    matches: [],
    summary: { players: [], text: "" },
    failures: [],
    status: status || "",
    note: "只比败方队内表现，会看死亡、参战、经济和输出。结果仅供复盘，不是官方判定。"
  };
}

function buildBlameSummaryText(players) {
  if (!players.length) return "这几场败局里没有找到当前选中的人。";
  if (players.length === 1) return "只有一个人在败方，没法做队内对比。";
  var first = players[0];
  var second = players[1];
  if (Number(first.average) - Number(second.average) >= 0.03) {
    return "这几场综合看，" + first.name + " 的失分最多（" + first.averageText + "）。";
  }
  return "这几个人差不多，最高失分占比是 " + first.averageText + "。";
}

function buildSelectedBlameText(rows, selectedIds) {
  var selected = rows.filter(function (row) {
    return selectedIds.indexOf(String(row.accountId || "")) >= 0;
  }).sort(function (a, b) {
    return Number(b.blamePct) - Number(a.blamePct);
  });
  if (!selected.length) return "这场的败方里没有当前选中的人。";
  if (selected.length === 1) return "这场只有一个人在败方，不做队内对比。";
  if (Number(selected[0].blamePct) - Number(selected[1].blamePct) >= 0.05) {
    return "这把失分最多：" + selected[0].name + "（" + selected[0].blamePctText + "）";
  }
  return "这把几个人差不多，最高失分占比是 " + selected[0].blamePctText + "。";
}

function decorateBlame(blame, data, selectedIds) {
  var source = blame || {};
  var ids = (selectedIds || []).map(String);
  var players = (data && data.players) || {};
  function decorateRow(row, matchId, index) {
    var result = Object.assign({}, row || {});
    var accountId = String(result.accountId || "");
    var profile = players[accountId] || {};
    var name = profile.name || result.name || (accountId ? "账号 " + accountId : "匿名玩家");
    result.accountId = accountId;
    result.name = name;
    result.initial = result.initial || makeBlameInitial(name);
    result.known = ids.indexOf(accountId) >= 0;
    result.rowKey = result.rowKey || (matchId + "-" + (accountId || "anonymous") + "-" + index);
    result.heroName = result.heroName || (result.heroId ? "英雄 #" + result.heroId : "未知英雄");
    result.role = result.role || "功能位";
    result.kda = result.kda || String(result.kills || 0) + "/" + String(result.deaths || 0) + "/" + String(result.assists || 0);
    result.participationText = result.participationText || blamePercent(result.participation);
    result.resourceShareText = result.resourceShareText || blamePercent(result.resourceShare);
    result.damageShareText = result.damageShareText || blamePercent(result.damageShare);
    result.blamePctText = result.blamePctText || blamePercent(result.blamePct);
    result.noteText = result.noteText || ((result.notes || []).join("；"));
    result.strengthText = result.strengthText || ((result.strengths || []).join("；"));
    return result;
  }

  var matches = (Array.isArray(source.matches) ? source.matches : []).map(function (match) {
    var result = Object.assign({}, match || {});
    result.matchId = String(result.matchId == null ? "" : result.matchId);
    result.dateText = result.dateText || reportUtils.formatDate(result.startTime, true);
    result.durationText = result.durationText || blameDuration(result.duration);
    result.scoreText = result.scoreText || "? : ?";
    result.rows = (Array.isArray(result.rows) ? result.rows : []).map(function (row, index) {
      return decorateRow(row, result.matchId, index);
    });
    result.selectedVerdict = buildSelectedBlameText(result.rows, ids);
    return result;
  });

  var sourceSummary = source.summary || {};
  var summaryPlayers = (Array.isArray(sourceSummary.players) ? sourceSummary.players : []).map(function (row) {
    var result = Object.assign({}, row || {});
    var accountId = String(result.accountId || "");
    var profile = players[accountId] || {};
    result.accountId = accountId;
    result.name = profile.name || result.name || (accountId ? "账号 " + accountId : "匿名玩家");
    result.games = Number(result.games) || 0;
    result.average = Number(result.average) || 0;
    result.averageText = result.averageText || blamePercent(result.average);
    return result;
  }).filter(function (row) {
    return ids.indexOf(row.accountId) >= 0 && row.games > 0;
  }).sort(function (a, b) {
    return Number(b.average) - Number(a.average);
  });

  return Object.assign({}, emptyBlame(), source, {
    loading: false,
    available: matches.length > 0,
    requested: Number(source.requested) || matches.length,
    analyzed: matches.length,
    matches: matches,
    summary: {
      players: summaryPlayers,
      text: buildBlameSummaryText(summaryPlayers)
    },
    failures: Array.isArray(source.failures) ? source.failures : [],
    status: source.status || ""
  });
}

function formatBlameError(error) {
  var message = String((error && error.message) || "");
  if (message.indexOf("HTTP 429") >= 0) return "查得太频繁了，过会儿再看分锅。其他统计不受影响。";
  if (/HTTP 5\d\d|超时|网络请求失败/i.test(message)) return "OpenDota 暂时没响应，过会儿再看分锅。其他统计不受影响。";
  return message || "这次分锅没算出来，其他统计不受影响。";
}

function textOrDash(value) {
  return value == null || value === "" ? "—" : String(value);
}

function emptyMatchReview(status) {
  return {
    visible: false,
    loading: false,
    matchId: "",
    error: status || "",
    review: null
  };
}

function truncateCanvasText(value, maxLength) {
  var text = textOrDash(value);
  if (text.length <= maxLength) return text;
  return text.slice(0, Math.max(1, maxLength - 1)) + "…";
}

function wrapCanvasText(value, maxChars, maxLines) {
  var text = textOrDash(value);
  var lines = [];
  for (var index = 0; index < maxLines && text; index += 1) {
    var line = text.slice(0, maxChars);
    text = text.slice(maxChars);
    if (index === maxLines - 1 && text) line = line.slice(0, Math.max(1, maxChars - 1)) + "…";
    lines.push(line);
  }
  return lines.length ? lines : ["—"];
}

function normalizeCanvasPath(value) {
  var text = String(value || "").trim();
  if (!text) return "";
  if (text.indexOf("http://") === 0 || text.indexOf("https://") === 0 || text.indexOf("wxfile://") === 0) return text;
  var marker = "assets/";
  var markerIndex = text.indexOf(marker);
  return markerIndex >= 0 ? "/" + text.slice(markerIndex) : text;
}

function loadCanvasImage(canvas, src) {
  return new Promise(function (resolve, reject) {
    var value = normalizeCanvasPath(src);
    if (!value || !canvas || !canvas.createImage) {
      resolve(null);
      return;
    }
    var image;
    try {
      image = canvas.createImage();
    } catch (error) {
      resolve(null);
      return;
    }
    var settled = false;
    var timer = setTimeout(function () {
      finish(null);
    }, 2500);
    function finish(result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result || null);
    }
    image.onload = function () { finish(image); };
    image.onerror = function () { finish(null); };
    function setSource(pathname) {
      try {
        image.src = pathname || value;
      } catch (error) {
        finish(null);
      }
    }
    try {
      if (wx.getImageInfo) {
        wx.getImageInfo({
          src: value,
          success: function (result) {
            setSource(normalizeCanvasPath((result && result.path) || value));
          },
          fail: function () {
            setSource(value);
          }
        });
      } else {
        setSource(value);
      }
    } catch (error) {
      setSource(value);
    }
  });
}

function getShareCanvasNode(attempt) {
  return new Promise(function (resolve, reject) {
    if (!wx.createSelectorQuery) {
      reject(new Error("当前基础库不支持 Canvas 2D"));
      return;
    }
    var query;
    try {
      query = wx.createSelectorQuery();
      query.select("#shareCanvas").fields({ node: true, size: true }).exec(function (result) {
        try {
          var item = result && result[0];
          if (item && item.node) {
            var canvas = item.node;
            canvas.width = 750;
            canvas.height = 1000;
            var context = canvas.getContext && canvas.getContext("2d");
            if (context) {
              resolve({ canvas: canvas, context: context });
              return;
            }
          }
        } catch (error) {
          if ((attempt || 0) >= 4) {
            reject(error);
            return;
          }
        }
        if ((attempt || 0) < 4) {
          setTimeout(function () {
            getShareCanvasNode((attempt || 0) + 1).then(resolve, reject);
          }, 80);
        } else {
          reject(new Error("Canvas 2D 节点初始化失败"));
        }
      });
    } catch (error) {
      reject(error);
    }
  });
}

function createCanvasPainter(context) {
  return {
    setFillStyle: function (value) { context.fillStyle = value; },
    setStrokeStyle: function (value) { context.strokeStyle = value; },
    setLineWidth: function (value) { context.lineWidth = value; },
    setFontSize: function (value) { context.font = String(value) + "px sans-serif"; },
    fillRect: function (x, y, w, h) { context.fillRect(x, y, w, h); },
    strokeRect: function (x, y, w, h) { context.strokeRect(x, y, w, h); },
    fillText: function (value, x, y) { context.fillText(String(value), x, y); },
    drawImage: function (source, x, y, w, h) {
      if (source) context.drawImage(source, x, y, w, h);
    }
  };
}

function exportCanvasImage(canvas, width, height, success, fail) {
  var settled = false;
  function finish(handler, value) {
    if (settled) return;
    settled = true;
    handler(value);
  }
  function writeDataUrl() {
    if (!canvas || !canvas.toDataURL || !wx.getFileSystemManager || !wx.base64ToArrayBuffer || !wx.env || !wx.env.USER_DATA_PATH) {
      finish(fail, { errMsg: "Canvas 导出接口不可用" });
      return;
    }
    try {
      var dataUrl = canvas.toDataURL("image/png");
      var marker = dataUrl.indexOf(",");
      if (marker < 0) throw new Error("Canvas 导出数据格式异常");
      var filePath = wx.env.USER_DATA_PATH + "/dota-party-report-" + Date.now() + ".png";
      wx.getFileSystemManager().writeFile({
        filePath: filePath,
        data: wx.base64ToArrayBuffer(dataUrl.slice(marker + 1)),
        success: function () { finish(success, { tempFilePath: filePath }); },
        fail: function (error) { finish(fail, error); }
      });
    } catch (error) {
      finish(fail, error);
    }
  }
  if (!wx.canvasToTempFilePath) {
    writeDataUrl();
    return;
  }
  try {
    wx.canvasToTempFilePath({
      canvas: canvas,
      x: 0,
      y: 0,
      width: width,
      height: height,
      destWidth: 1500,
      destHeight: 2000,
      fileType: "png",
      success: function (result) { finish(success, result); },
      fail: function () { writeDataUrl(); }
    });
  } catch (error) {
    writeDataUrl();
  }
}

Page({
  data: {
    loading: true,
    sourceLabel: "在线查询",
    sourceClass: "online",
    stats: {},
    members: [],
    playerOptions: [],
    selectedIds: [],
    selectionReady: false,
    selectionHint: "",
    years: [],
    selectedYear: "",
    yearDetail: null,
    heroColumns: [],
    timeline: [],
    streaks: {},
    matchOnly: false,
    matchIdInput: "",
    matchQueryStatus: "",
    power: {
      window: 20,
      windowOptions: [5, 20, 50],
      targetText: "最近 20 场",
      candidateCount: 0,
      wins: 0,
      losses: 0,
      fromText: "未查到",
      toText: "未查到",
      rangeText: "暂无时间范围",
      analyzed: 0,
      failed: 0,
      insufficient: 0,
      pending: 0,
      loading: false,
      complete: false,
      progressText: "",
      statusText: "",
      failureText: "",
      rows: [],
      contributionTitle: "场次太少，先不评",
      pressureTitle: "场次太少，先不评",
      note: "赢局贡献分与败局短板分分开计算。",
      retryableFailures: []
    },
    matchReview: emptyMatchReview(),
    blame: emptyBlame(),
    share: {
      visible: false,
      busy: false,
      canvasReady: false,
      path: "",
      status: ""
    }
  },

  onLoad: function (options) {
    var app = getApp();
    var data = app.globalData && app.globalData.reportData;
    var source = "online";
    var requestedMatchId = options && options.matchId ? String(options.matchId) : "";
    if (requestedMatchId) {
      requestedMatchId = powerUtils.normalizeMatchId(requestedMatchId);
      if (!requestedMatchId) {
        wx.showToast({ title: "比赛 ID 格式无效", icon: "none" });
        this.backHome();
        return;
      }
      this._rawData = data || { ids: [], players: {}, heroes: {}, matches: [] };
      this._source = source;
      this._allIds = (this._rawData.ids || []).map(String);
      this.setData({
        loading: true,
        matchOnly: true,
        sourceLabel: "比赛 ID 快捷查询",
        sourceClass: "online",
        matchIdInput: requestedMatchId,
        matchReview: Object.assign(emptyMatchReview(), { visible: true, loading: true, matchId: requestedMatchId })
      });
      this.openMatchReview(requestedMatchId);
      return;
    }
    if (!data) {
      wx.showToast({ title: "报告数据已失效", icon: "none" });
      this.backHome();
      return;
    }
    this.renderData(data, source);
  },

  renderData: function (data, source) {
    var allIds = (data.ids || []).map(function (id) { return String(id); });
    var preferred = data.meta && Array.isArray(data.meta.default_selected) ? data.meta.default_selected.map(String) : [];
    var ids = preferred.filter(function (id) { return allIds.indexOf(id) >= 0; });
    if (ids.length < 2) ids = allIds.slice();
    this._rawData = data;
    this._source = source;
    this._allIds = allIds;
    this._powerReviews = [];
    this._powerFailures = [];
    this._powerReviewCache = {};
    this._powerFailureCache = {};
    this._powerSelectionKey = "";
    this.renderStats(ids);
    if (data.blame) {
      this.setData({ blame: decorateBlame(data.blame, data, ids) });
    } else {
      this.setData({ blame: emptyBlame() });
    }
    this.setData({
      matchOnly: false,
      matchIdInput: "",
      matchQueryStatus: "",
      matchReview: emptyMatchReview()
    });
    this.loadPowerForWindow(20, ids);
    this.loadBlameForSelection(ids);
  },

  renderStats: function (selectedIds) {
    var ids = (selectedIds || []).map(function (id) { return String(id); });
    var stats = reportUtils.buildStats(this._rawData, ids);
    var activeYear = stats.selectedYear;
    var years = stats.years.map(function (item) {
      return {
        year: item.year,
        games: item.games,
        wins: item.wins,
        losses: item.losses,
        seconds: item.seconds,
        width: item.width,
        winrate: item.winrate,
        hoursText: item.hoursText,
        active: String(item.year) === String(activeYear)
      };
    });
    this._stats = stats;
    this.setData({
      loading: false,
      sourceLabel: "在线查询 · OpenDota",
      sourceClass: "online",
      stats: stats,
      members: stats.members,
      playerOptions: reportUtils.buildMemberOptions(this._rawData, this._allIds, ids),
      selectedIds: ids,
      selectionReady: ids.length >= 2,
      selectionHint: "",
      years: years,
      selectedYear: stats.selectedYear,
      yearDetail: stats.yearDetail,
      heroColumns: stats.heroColumns,
      timeline: stats.timeline,
      power: powerUtils.buildBoard({
        data: this._rawData,
        selectedIds: ids,
        target: 20,
        reviews: [],
        failures: [],
        loading: true
      }),
      streaks: stats.streaks,
      "share.visible": false,
      "share.path": ""
    });
  },

  selectYear: function (event) {
    var year = String(event.currentTarget.dataset.year);
    var item = this._stats.years.filter(function (row) {
      return String(row.year) === year;
    })[0] || null;
    var years = this.data.years.map(function (row) {
      return {
        year: row.year,
        games: row.games,
        wins: row.wins,
        losses: row.losses,
        seconds: row.seconds,
        width: row.width,
        winrate: row.winrate,
        hoursText: row.hoursText,
        active: String(row.year) === year
      };
    });
    this.setData({ selectedYear: year, yearDetail: item, years: years });
  },

  togglePlayer: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var option = this.data.playerOptions[index];
    if (!option) return;
    var selectedIds = this.data.selectedIds.slice();
    var selectedIndex = selectedIds.indexOf(option.id);
    var hint = "";
    if (selectedIndex >= 0) {
      selectedIds.splice(selectedIndex, 1);
      hint = selectedIds.length < 2 ? "至少选两个人。" : "已选 " + selectedIds.length + " 人，点右上角看结果。";
    } else {
      selectedIds.push(option.id);
      hint = "已选 " + selectedIds.length + " 人，点右上角看结果。";
    }
    this.setData({
      playerOptions: reportUtils.buildMemberOptions(this._rawData, this._allIds, selectedIds),
      selectedIds: selectedIds,
      selectionReady: selectedIds.length >= 2,
      selectionHint: hint
    });
  },

  applySelection: function () {
    if (!this.data.selectionReady) {
      this.setData({ selectionHint: "至少选两个人。" });
      return;
    }
    var selectedIds = this.data.selectedIds.slice();
    this._powerReviewCache = {};
    this._powerFailureCache = {};
    this._powerSelectionKey = "";
    this.renderStats(selectedIds);
    this.setData({ matchReview: emptyMatchReview() });
    this.loadPowerForWindow(this.data.power.window || 20, selectedIds);
    this.loadBlameForSelection(selectedIds);
  },

  changePowerWindow: function (event) {
    var target = Number(event.currentTarget.dataset.window);
    if (powerUtils.WINDOW_OPTIONS.indexOf(target) < 0) return;
    this.loadPowerForWindow(target, this.data.selectedIds || []);
  },

  updatePowerBoard: function (target, selectedIds, loading) {
    var board = powerUtils.buildBoard({
      data: this._rawData || {},
      selectedIds: selectedIds,
      target: target,
      reviews: this._powerReviews || [],
      failures: this._powerFailures || [],
      loading: loading,
      version: powerUtils.ANALYSIS_VERSION
    });
    this.setData({ power: Object.assign({}, board, { window: target, windowOptions: powerUtils.WINDOW_OPTIONS }) });
  },

  loadPowerForWindow: function (target, selectedIds) {
    var ids = (selectedIds || []).map(String);
    if (ids.length < 2) return;
    var requestId = (this._powerRequest || 0) + 1;
    this._powerRequest = requestId;
    this._powerTarget = target;
    this._powerSelectedIds = ids;
    var selectionKey = ids.slice().sort().join(",");
    if (this._powerSelectionKey !== selectionKey) {
      this._powerSelectionKey = selectionKey;
      this._powerReviewCache = {};
      this._powerFailureCache = {};
    }
    this._powerReviewCache = this._powerReviewCache || {};
    this._powerFailureCache = this._powerFailureCache || {};
    var window = powerUtils.buildWindow(this._rawData || {}, ids, target);
    this._powerReviews = window.matchIds.map(function (matchId) {
      return this._powerReviewCache[String(matchId)];
    }.bind(this)).filter(Boolean);
    this._powerFailures = window.matchIds.map(function (matchId) {
      return this._powerFailureCache[String(matchId)];
    }.bind(this)).filter(Boolean);
    var queue = window.matchIds.filter(function (matchId) {
      return !this._powerReviewCache[String(matchId)] && !this._powerFailureCache[String(matchId)];
    }.bind(this));
    this.updatePowerBoard(target, ids, queue.length > 0);
    if (!window.matchIds.length) {
      this.updatePowerBoard(target, ids, false);
      return;
    }

    if (!api.isReady()) {
      queue.forEach(function (matchId) {
        this._powerFailureCache[String(matchId)] = { matchId: matchId, message: "当前环境无法读取比赛详情" };
      }.bind(this));
      this._powerFailures = window.matchIds.map(function (matchId) {
        return this._powerFailureCache[String(matchId)];
      }.bind(this)).filter(Boolean);
      this.updatePowerBoard(target, ids, false);
      return;
    }
    if (!queue.length) {
      this.updatePowerBoard(target, ids, false);
      return;
    }
    this.runPowerBatches(requestId, target, ids, queue);
  },

  runPowerBatches: function (requestId, target, selectedIds, matchIds) {
    var page = this;
    var queue = (matchIds || []).map(String);
    function addFailure(matchId, message) {
      var failure = { matchId: String(matchId), message: String(message || "比赛详情读取失败") };
      page._powerFailureCache[String(matchId)] = failure;
      page._powerFailures = (page._powerFailures || []).filter(function (failureItem) {
        return String(failureItem.matchId) !== String(matchId);
      });
      page._powerFailures.push(failure);
    }
    function mergeAnalysis(payload, batch) {
      var report = payload && payload.data && payload.data.analysis;
      if (!report) {
        if (payload && payload.data && payload.data.meta) {
          throw new Error("云函数版本不匹配：当前前端需要 party-power-v1，请先更新 dotaReport 云函数；本地代码未自动部署。");
        }
        throw new Error("云函数没有返回战力分析");
      }
      if (payload.data.analysisVersion && payload.data.analysisVersion !== powerUtils.ANALYSIS_VERSION) {
        throw new Error("评分版本不匹配：前端需要 " + powerUtils.ANALYSIS_VERSION + "，云函数返回 " + payload.data.analysisVersion);
      }
      var received = Array.isArray(report.matches) ? report.matches : [];
      received.forEach(function (review) {
        if (!review || review.matchId == null) return;
        var matchId = String(review.matchId);
        var decorated = powerUtils.decorateReview(review, page._rawData || {}, selectedIds);
        page._powerReviewCache[matchId] = decorated;
        delete page._powerFailureCache[matchId];
        page._powerReviews = (page._powerReviews || []).filter(function (item) {
          return String(item.matchId) !== matchId;
        });
        page._powerReviews.push(decorated);
        page._powerFailures = (page._powerFailures || []).filter(function (failure) {
          return String(failure.matchId) !== matchId;
        });
      });
      (Array.isArray(report.failures) ? report.failures : []).forEach(function (failure) {
        addFailure(failure.matchId, failure.message);
      });
      var receivedIds = received.map(function (review) { return String(review.matchId); });
      batch.forEach(function (matchId) {
        if (receivedIds.indexOf(String(matchId)) < 0 && !(page._powerFailures || []).some(function (failure) { return String(failure.matchId) === String(matchId); })) {
          addFailure(matchId, "详情未返回可用结果");
        }
      });
    }
    function next() {
      if (requestId !== page._powerRequest) return;
      var batch = queue.splice(0, powerUtils.BATCH_SIZE);
      if (!batch.length) {
        page.updatePowerBoard(target, selectedIds, false);
        return;
      }
      api.callFunction({
        name: config.functionName,
        data: {
          mode: "analysis",
          accountIds: selectedIds,
          matchIds: batch
        }
      }).then(function (response) {
        if (requestId !== page._powerRequest) return;
        var payload = response && response.result;
        if (!payload || payload.code !== 0) throw new Error((payload && payload.message) || "战力分析请求失败");
        mergeAnalysis(payload, batch);
      }).catch(function (error) {
        if (requestId !== page._powerRequest) return;
        batch.forEach(function (matchId) { addFailure(matchId, formatBlameError(error)); });
      }).then(function () {
        if (requestId !== page._powerRequest) return;
        page.updatePowerBoard(target, selectedIds, queue.length > 0);
        if (queue.length) setTimeout(next, 0);
      });
    }
    next();
  },

  retryPowerFailures: function () {
    var failures = (this._powerFailures || []).map(function (failure) { return String(failure.matchId); }).filter(Boolean);
    if (!failures.length) return;
    var target = this._powerTarget || (this.data.power && this.data.power.window) || 20;
    var ids = (this._powerSelectedIds || this.data.selectedIds || []).map(String);
    this._powerFailures = (this._powerFailures || []).filter(function (failure) {
      return failures.indexOf(String(failure.matchId)) < 0;
    });
    failures.forEach(function (matchId) {
      delete this._powerFailureCache[String(matchId)];
    }.bind(this));
    var requestId = (this._powerRequest || 0) + 1;
    this._powerRequest = requestId;
    this.updatePowerBoard(target, ids, true);
    this.runPowerBatches(requestId, target, ids, failures);
  },

  onMatchIdInput: function (event) {
    this.setData({ matchIdInput: String(event.detail.value || ""), matchQueryStatus: "" });
  },

  queryMatchId: function () {
    var value = String(this.data.matchIdInput || "").trim();
    var matchId = powerUtils.normalizeMatchId(value);
    if (!matchId) {
      this.setData({ matchQueryStatus: "请输入合法的数字比赛 ID。" });
      return;
    }
    this.openMatchReview(matchId);
  },

  openMatchReview: function (value) {
    if (value && value.currentTarget && value.currentTarget.dataset) {
      value = value.currentTarget.dataset.matchid;
    }
    var matchId = String(value == null ? "" : value).trim();

    matchId = powerUtils.normalizeMatchId(matchId);
    if (!matchId) {
      this.setData({ matchQueryStatus: "请输入合法的数字比赛 ID。" });
      return;
    }
    var ids = this.data.selectedIds || [];
    var requestId = (this._matchRequest || 0) + 1;
    this._matchRequest = requestId;
    this.setData({
      loading: this.data.matchOnly ? true : false,
      matchReview: { visible: true, loading: true, matchId: matchId, error: "", review: null },
      matchIdInput: matchId,
      matchQueryStatus: ""
    });

    if (!api.isReady()) {
      this.setData({ loading: false, matchReview: { visible: true, loading: false, matchId: matchId, error: "当前环境无法读取比赛详情。", review: null } });
      return;
    }
    api.callFunction({
      name: config.functionName,
      data: { mode: "match", matchId: matchId, accountIds: ids.length >= 2 ? ids : [] }
    }).then(function (response) {
      if (requestId !== this._matchRequest) return;
      var payload = response && response.result;
      if (!payload || payload.code !== 0 || !payload.data || !payload.data.review) {
        if (payload && payload.data && payload.data.meta) {
          throw new Error("云函数版本不匹配：当前前端需要 party-power-v1，请先更新 dotaReport 云函数；本地代码未自动部署。");
        }
        throw new Error((payload && payload.message) || "云函数没有返回比赛复盘");
      }
      this.setData({ loading: false, matchReview: { visible: true, loading: false, matchId: matchId, error: "", review: powerUtils.decorateReview(payload.data.review, this._rawData || {}, ids) } });
    }.bind(this)).catch(function (error) {
      if (requestId !== this._matchRequest) return;
      this.setData({ loading: false, matchReview: { visible: true, loading: false, matchId: matchId, error: formatBlameError(error), review: null } });
    }.bind(this));
  },

  closeMatchReview: function () {
    this.setData({ "matchReview.visible": false });
  },

  loadBlameForSelection: function (selectedIds) {
    var ids = (selectedIds || []).map(String);
    var page = this;
    var requestId = (this._blameRequest || 0) + 1;
    this._blameRequest = requestId;



    if (!api.isReady()) {
      this.setData({ blame: emptyBlame("当前环境无法读取败局详情，基础报告不受影响。") });
      return;
    }

    var matchIds = reportUtils.selectBlameMatchIds(this._rawData, ids, 5);
    if (!matchIds.length) {
      this.setData({ blame: emptyBlame("当前组合没有可分析的共同败局。") });
      return;
    }
    this.setData({
      blame: Object.assign(emptyBlame(), {
        loading: true,
        requested: matchIds.length,
        status: "正在看最近 " + matchIds.length + " 场败局…"
      })
    });
    api.callFunction({
      name: config.functionName,
      data: {
        mode: "blame",
        accountIds: ids,
        matchIds: matchIds
      }
    }).then(function (response) {
      if (requestId !== page._blameRequest) return;
      var payload = response && response.result;
      if (!payload || payload.code !== 0 || !payload.data || !payload.data.blame) {
        throw new Error((payload && payload.message) || "云函数没有返回分锅结果");
      }
      page.setData({ blame: decorateBlame(payload.data.blame, page._rawData, ids) });
    }).catch(function (error) {
      if (requestId !== page._blameRequest) return;
      page.setData({ blame: emptyBlame(formatBlameError(error)) });
    });
  },

  onAvatarError: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var members = this.data.members.slice();
    if (members[index]) {
      members[index].avatar = "";
      this.setData({ members: members });
    }
  },

  onColumnAvatarError: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var columns = this.data.heroColumns.slice();
    if (columns[index]) {
      columns[index].avatar = "";
      this.setData({ heroColumns: columns });
    }
  },

  onOptionAvatarError: function (event) {
    var index = Number(event.currentTarget.dataset.index);
    var options = this.data.playerOptions.slice();
    if (options[index]) {
      options[index].avatar = "";
      this.setData({ playerOptions: options });
    }
  },

  onHeroError: function (event) {
    var key = String(event.currentTarget.dataset.key);
    var columns = this.data.heroColumns.map(function (column) {
      return {
        id: column.id,
        name: column.name,
        avatar: column.avatar,
        initial: column.initial,
        games: column.games,
        heroes: column.heroes.map(function (hero) {
          if (hero.key === key) hero.image = "";
          return hero;
        })
      };
    });
    this.setData({ heroColumns: columns });
  },

  closeShare: function () {
    this.setData({ "share.visible": false });
  },

  noop: function () {},

  createShareCard: function () {
    var stats = this._stats;
    if (!stats || !stats.ids || stats.ids.length < 2) return;
    if (this.data.share.busy) return;
    var page = this;
    var width = 750;
    var height = 1000;
    var memberList = (this.data.members && this.data.members.length ? this.data.members : (stats.members || [])).slice(0, 5);
    if (!memberList.length) {
      memberList = (stats.names || []).map(function (name, index) {
        return {
          name: name,
          tag: "PLAYER " + (index + 1),
          initial: truncateCanvasText(name, 1),
          accent: index % 2 ? "gold" : "red",
          avatar: ""
        };
      });
    }

    var qrCodePath = String(config.shareCodeAsset || "").trim();
    this.setData({
      "share.busy": true,
      "share.status": "正在生成分享卡…",
      "share.canvasReady": true
    }, function () {
      getShareCanvasNode(0).then(function (surface) {
        return Promise.all(memberList.map(function (member) {
          return loadCanvasImage(surface.canvas, member.avatar);
        }).concat([loadCanvasImage(surface.canvas, qrCodePath)])).then(function (imageResults) {
          return drawShareCard(surface, imageResults, page, stats, memberList);
        });
      }).catch(function (error) {
        page.setData({ "share.busy": false, "share.status": "分享卡生成失败：" + ((error && error.message) || "Canvas 2D 不可用") });
      });
    });
    function drawShareCard(surface, imageResults, page, stats, memberList) {
      var imagePaths = imageResults.slice(0, memberList.length);
      var qrImagePath = imageResults[memberList.length] || null;
      var ctx = createCanvasPainter(surface.context);
      var accentColors = {
        red: "#dc806f",
        rust: "#dc806f",
        gold: "#c5a775",
        amber: "#c5a775",
        green: "#80b49b"
      };
      var ink = "#e8e2d6";
      var muted = "#a8adb2";
      var gold = "#c5a775";
      var orange = "#dc806f";
      var green = "#80b49b";
      var line = "rgba(39,114,88,.26)";

      ctx.setFillStyle("#171b20");
      ctx.fillRect(0, 0, width, height);
      ctx.setFillStyle(orange);
      ctx.fillRect(0, 0, width, 14);
      ctx.setStrokeStyle("rgba(39,114,88,.34)");
      ctx.setLineWidth(2);
      ctx.strokeRect(28, 28, width - 56, height - 56);

      var qrX = 610;
      var qrY = 40;
      var qrSize = 96;
      ctx.setFillStyle("#e8e2d6");
      ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      ctx.setStrokeStyle("rgba(39,114,88,.55)");
      ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      if (qrImagePath) {
        ctx.drawImage(qrImagePath, qrX, qrY, qrSize, qrSize);
      } else {
        ctx.setFillStyle("#22282f");
        ctx.fillRect(qrX, qrY, qrSize, qrSize);
        ctx.setFillStyle(gold);
        ctx.setFontSize(11);
        ctx.fillText("二维码待配置", qrX - 1, qrY + 55);
      }

      ctx.setFillStyle(gold);
      ctx.setFontSize(16);
      ctx.fillText("遗迹数计", 78, 76);
      ctx.setFillStyle(muted);
      ctx.setFontSize(13);
      ctx.fillText(truncateCanvasText(page.data.sourceLabel || "在线查询 · OpenDota", 26), 78, 99);
      ctx.setFillStyle(gold);
      ctx.setFontSize(11);
      ctx.fillText(qrImagePath ? "扫码进入小程序" : "正式入口待配置", qrImagePath ? 607 : 588, 156);
      ctx.setFillStyle(ink);
      ctx.setFontSize(42);
      ctx.fillText("开黑档案", 78, 156);
      ctx.setFillStyle(muted);
      ctx.setFontSize(15);
      ctx.fillText((stats.ids && stats.ids.length > 2 ? "多人" : "双人") + "开黑档案  /  不显示账号 ID", 78, 184);

      ctx.setFillStyle("#22282f");
      ctx.fillRect(78, 220, 594, 142);
      ctx.setStrokeStyle(line);
      ctx.strokeRect(78, 220, 594, 142);
      ctx.setFillStyle(gold);
      ctx.setFontSize(13);
      ctx.fillText("共同对局", 98, 248);
      ctx.setFillStyle(ink);
      ctx.setFontSize(47);
      ctx.fillText(String(stats.games || 0), 98, 312);
      ctx.setFillStyle(muted);
      ctx.setFontSize(14);
      ctx.fillText("共同对局", 100, 338);
      ctx.setStrokeStyle("rgba(39,114,88,.18)");
      ctx.fillRect(310, 248, 1, 90);
      ctx.setFillStyle(green);
      ctx.setFontSize(42);
      ctx.fillText(truncateCanvasText(stats.winrateText, 8), 340, 310);
      ctx.setFillStyle(muted);
      ctx.setFontSize(14);
      ctx.fillText(String(stats.wins || 0) + " 胜  ·  " + String(stats.losses || 0) + " 负", 342, 338);

      ctx.setFillStyle(gold);
      ctx.setFontSize(13);
      ctx.fillText("队友  /  " + (stats.ids ? stats.ids.length : memberList.length), 78, 394);
      function drawMemberCard(member, imagePath, index, x, y, cardWidth, cardHeight, compact) {
        var accent = accentColors[member.accent] || gold;
        ctx.setFillStyle("#22282f");
        ctx.fillRect(x, y, cardWidth, cardHeight);
        ctx.setStrokeStyle("rgba(39,114,88,.24)");
        ctx.strokeRect(x, y, cardWidth, cardHeight);
        ctx.setFillStyle(accent);
        ctx.fillRect(x, y, cardWidth, 4);
        ctx.setFillStyle("#22282f");
        var avatarSize = compact ? 36 : 64;
        var avatarX = x + (compact ? 10 : 16);
        var avatarY = y + (compact ? 10 : 24);
        ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
        if (imagePath) {
          ctx.drawImage(imagePath, avatarX, avatarY, avatarSize, avatarSize);
        } else {
          ctx.setFillStyle(accent);
          ctx.setFontSize(compact ? 18 : 26);
          ctx.fillText(truncateCanvasText(member.initial || member.name, 1), avatarX + (compact ? 10 : 20), avatarY + (compact ? 25 : 41));
        }
        ctx.setStrokeStyle(accent);
        ctx.strokeRect(avatarX, avatarY, avatarSize, avatarSize);
        ctx.setFillStyle(ink);
        ctx.setFontSize(compact ? 13 : 17);
        ctx.fillText(truncateCanvasText(member.name || "PLAYER", compact ? 7 : 8), x + (compact ? 54 : 96), y + (compact ? 25 : 55));
        ctx.setFillStyle(muted);
        ctx.setFontSize(compact ? 9 : 12);
        ctx.fillText(truncateCanvasText(member.tag || ("PLAYER " + (index + 1)), compact ? 10 : 14), x + (compact ? 54 : 96), y + (compact ? 42 : 78));
      }

      if (memberList.length <= 2) {
        memberList.forEach(function (member, index) {
          drawMemberCard(member, imagePaths[index], index, index ? 386 : 78, 410, 286, 112, false);
        });
      } else {
        memberList.forEach(function (member, index) {
          var column = index % 3;
          var row = Math.floor(index / 3);
          drawMemberCard(member, imagePaths[index], index, 78 + column * 202, 410 + row * 62, 190, 56, true);
        });
      }

      ctx.setFillStyle("rgba(173,69,69,.12)");
      ctx.fillRect(78, 548, 594, 124);
      ctx.setStrokeStyle("rgba(39,114,88,.3)");
      ctx.strokeRect(78, 548, 594, 124);
      ctx.setFillStyle(gold);
      ctx.setFontSize(13);
      ctx.fillText("共同对局回顾", 98, 576);
      ctx.setFillStyle(ink);
      ctx.setFontSize(24);
      wrapCanvasText(stats.verdict, 23, 2).forEach(function (verdictLine, index) {
        ctx.fillText(verdictLine, 98, 617 + index * 29);
      });
      ctx.setFillStyle(muted);
      ctx.setFontSize(12);
      ctx.fillText("这里只算同场同队，不保证每把都是组排", 98, 652);

      ctx.setFillStyle("#22282f");
      ctx.fillRect(78, 700, 594, 168);
      ctx.setStrokeStyle(line);
      ctx.strokeRect(78, 700, 594, 168);
      ctx.setFillStyle(gold);
      ctx.setFontSize(13);
      ctx.fillText("一起打过的那些局", 98, 728);
      ctx.setStrokeStyle("rgba(39,114,88,.18)");
      ctx.fillRect(375, 742, 1, 104);
      ctx.fillRect(98, 794, 554, 1);
      ctx.setFillStyle(muted);
      ctx.setFontSize(12);
      ctx.fillText("一起打了多久", 98, 766);
      ctx.fillText("胜 / 负", 405, 766);
      ctx.fillText("最早一起打", 98, 826);
      ctx.fillText("没算进去的记录", 405, 826);
      ctx.setFillStyle(gold);
      ctx.setFontSize(22);
      ctx.fillText(truncateCanvasText(stats.hoursText, 11), 98, 788);
      ctx.setFillStyle(green);
      ctx.fillText(String(stats.wins || 0) + " / " + String(stats.losses || 0), 405, 788);
      ctx.setFillStyle(ink);
      ctx.setFontSize(17);
      ctx.fillText(truncateCanvasText(stats.firstText, 12), 98, 848);
      ctx.setFillStyle(muted);
      ctx.setFontSize(14);
      ctx.fillText(Number(stats.invalidRows || 0) + " 条异常记录已剔除", 405, 848);

      var footerY = 904;
      ctx.setStrokeStyle("rgba(39,114,88,.18)");
      ctx.setLineWidth(1);
      ctx.fillRect(78, footerY - 18, 594, 1);
      ctx.setFillStyle(muted);
      ctx.setFontSize(12);
      ctx.fillText("每账号最多 " + String(stats.historyLimit || 5000) + " 条历史  ·  " + truncateCanvasText(stats.sourceText || "OpenDota public API", 18), 78, footerY + 12);
      ctx.setFillStyle(gold);
      ctx.setFontSize(14);
      ctx.fillText("遗迹数计", 78, footerY + 42);
      ctx.setFillStyle("rgba(39,114,88,.5)");
      ctx.setFontSize(12);
      ctx.fillText("开黑记录  /  " + (stats.fetchedText || "公开战绩"), 460, footerY + 42);

      var exportStarted = false;
      var exportSettled = false;
      var exportTimeout = setTimeout(function () {
        if (!exportSettled) {
          exportSettled = true;
          page.setData({ "share.busy": false, "share.status": "分享卡导出超时，请重试。" });
        }
      }, 6000);
      function exportCanvas() {
        if (exportStarted || exportSettled) return;
        exportStarted = true;
        exportCanvasImage(surface.canvas, width, height, function (result) {
          if (exportSettled) return;
          exportSettled = true;
          clearTimeout(exportTimeout);
          page.setData({
            "share.visible": true,
            "share.busy": false,
            "share.path": result.tempFilePath,
            "share.status": "分享卡已生成，可保存到相册。"
          });
        }, function (error) {
          if (exportSettled) return;
          exportSettled = true;
          clearTimeout(exportTimeout);
          page.setData({ "share.busy": false, "share.status": "分享卡生成失败：" + ((error && (error.errMsg || error.message)) || "Canvas 不可用") });
        });
      }
      setTimeout(exportCanvas, 60);
    }
  },

  saveShare: function () {
    var path = this.data.share.path;
    var page = this;
    if (!path) return;
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: function () {
        page.setData({ "share.status": "已保存到系统相册。" });
        wx.showToast({ title: "已保存", icon: "success" });
      },
      fail: function (error) {
        var message = String((error && error.errMsg) || "");
        if (message.indexOf("auth deny") >= 0 || message.indexOf("authorize") >= 0) {
          wx.openSetting({});
          page.setData({ "share.status": "请在设置中允许保存图片后重试。" });
        } else {
          page.setData({ "share.status": "保存失败：" + (message || "请稍后重试") });
        }
      }
    });
  },

  backHome: function () {
    var origin = this;
    if (typeof getCurrentPages === "function" && getCurrentPages().length <= 1) {
      wx.reLaunch({ url: "/pages/index/index" });
      return;
    }
    wx.navigateBack({
      success: function () {
        setTimeout(function () {
          if (typeof getCurrentPages !== "function") return;
          var pages = getCurrentPages();
          var last = pages[pages.length - 1];
          if (last === origin && last.route === "pages/report/report") {
            wx.reLaunch({ url: "/pages/index/index" });
          }
        }, 350);
      },
      fail: function () {
        wx.reLaunch({ url: "/pages/index/index" });
      }
    });
  },

  onShareAppMessage: function () {
    var stats = this._stats || {};
    return {
      title: stats.verdict || "一起打过的局，都在这里",
      path: "/pages/index/index"
    };
  }
});


