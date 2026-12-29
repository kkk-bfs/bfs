/**
 * CustomUIV3 内嵌 PLC IO/报警状态（替代 iframe /newviews/plcstatus）
 * 复用 /js/newplcstatus.js 的布局解析，UI 自绘。
 */
(function (global) {
  "use strict";

  var state = {
    root: null,
    lang: "zh-CN",
    timer: null,
    ioLayout: { plc1: [], plc2: [] },
    alarmLayout: {},
    mainTab: "io",
    ioTab: "plc1",
    alarmTab: "vw6",
    busy: false,
    ready: false,
  };

  function zh() {
    return String(state.lang || "").indexOf("zh") === 0;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[src="' + src + '"]') && global.PLC_STATUS) {
        resolve(global.PLC_STATUS);
        return;
      }
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () {
        resolve(global.PLC_STATUS);
      };
      s.onerror = function () {
        reject(new Error("load " + src));
      };
      document.head.appendChild(s);
    });
  }

  async function ensureLib() {
    if (global.PLC_STATUS) return global.PLC_STATUS;
    return loadScript("/js/newplcstatus.js?v=12");
  }

  function apiGet(path) {
    if (global.SpxApi && typeof global.SpxApi.get === "function")
      return global.SpxApi.get(path);
    return fetch("/api/v0" + path).then(function (r) {
      if (!r.ok) throw new Error(path + " HTTP " + r.status);
      return r.json();
    });
  }

  function shellHtml() {
    var t = zh();
    return (
      '<div class="spx-plc-io" id="spxPlcIoRoot">' +
      '  <div class="spx-plc-io-tabs" role="tablist">' +
      '    <button type="button" class="spx-plc-io-tab active" data-act="spx-plc-io-main" data-tab="io">' +
      (t ? "IO 状态" : "IO") +
      "</button>" +
      '    <button type="button" class="spx-plc-io-tab" data-act="spx-plc-io-main" data-tab="alarm">' +
      (t ? "报警状态" : "Alarms") +
      "</button>" +
      "  </div>" +
      '  <div class="spx-plc-io-body">' +
      '    <div class="spx-plc-io-pane" data-pane="io">' +
      '      <div class="spx-plc-io-subtabs" role="tablist">' +
      '        <button type="button" class="spx-plc-io-subtab active" data-act="spx-plc-io-plc" data-tab="plc1">1PLC</button>' +
      '        <button type="button" class="spx-plc-io-subtab" data-act="spx-plc-io-plc" data-tab="plc2">2PLC</button>' +
      "      </div>" +
      '      <div class="spx-plc-io-board" id="spxPlcIoBoard"></div>' +
      "    </div>" +
      '    <div class="spx-plc-io-pane" data-pane="alarm" hidden>' +
      '      <div class="spx-plc-io-subtabs" id="spxPlcAlarmTabs" role="tablist"></div>' +
      '      <div class="spx-plc-io-alarm-list" id="spxPlcAlarmList"></div>' +
      "    </div>" +
      "  </div>" +
      '  <div class="spx-plc-io-msg" id="spxPlcIoMsg"></div>' +
      "</div>"
    );
  }

  function setMsg(text, isErr) {
    var el = state.root && state.root.querySelector("#spxPlcIoMsg");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("err", !!isErr);
  }

  function renderIoBoard() {
    var PS = global.PLC_STATUS;
    var board = state.root.querySelector("#spxPlcIoBoard");
    if (!board || !PS) return;
    var plcIndex = state.ioTab === "plc2" ? 2 : 1;
    var groups = plcIndex === 1 ? state.ioLayout.plc1 : state.ioLayout.plc2;
    var headers = PS.buildIoColumnHeaders(plcIndex) || [];
    var cells = PS.buildCompactGridCells(plcIndex, groups) || [];
    var colClass = plcIndex === 1 ? "cols-5" : "cols-2";
    var html =
      '<div class="spx-plc-io-headers ' +
      colClass +
      '">' +
      headers
        .map(function (h) {
          return '<div class="spx-plc-io-h">' + esc(h) + "</div>";
        })
        .join("") +
      "</div>" +
      '<div class="spx-plc-io-grid ' +
      colClass +
      '">';
    if (!groups || !groups.length) {
      html +=
        '<div class="spx-plc-io-empty">' +
        (zh() ? "未找到 IO 寄存器 (VW150–162)" : "No IO registers") +
        "</div>";
    } else {
      html += cells
        .map(function (bit) {
          var label = bit.label || "";
          var title = bit.ioAddr + (label ? " — " + label : "");
          var empty = bit.empty ? " is-empty" : "";
          var attrs = bit.empty
            ? ""
            : ' data-reg="' +
              esc(bit.regAddress) +
              '" data-bit="' +
              bit.bit +
              '"';
          var desc = label
            ? '<span class="desc">' + esc(label) + "</span>"
            : bit.empty
              ? ""
              : '<span class="desc muted">' + esc(bit.ioAddr) + "</span>";
          return (
            '<div class="spx-plc-io-cell' +
            empty +
            '"' +
            attrs +
            ' title="' +
            esc(title) +
            '">' +
            '<span class="led"></span>' +
            '<span class="addr">' +
            esc(bit.ioAddr) +
            "</span>" +
            desc +
            "</div>"
          );
        })
        .join("");
    }
    html += "</div>";
    board.innerHTML = html;
  }

  var ALARM_TABS = [
    { key: "vw6", zh: "VW6", en: "VW6" },
    { key: "label", zh: "贴标", en: "Label" },
    { key: "motor", zh: "电机", en: "Motor" },
    { key: "plc", zh: "设备", en: "Device" },
    { key: "api", zh: "系统", en: "System" },
  ];

  function renderAlarmTabs(counts) {
    var tabs = state.root.querySelector("#spxPlcAlarmTabs");
    if (!tabs) return;
    counts = counts || {};
    tabs.innerHTML = ALARM_TABS.map(function (t) {
      var c = counts[t.key] || { active: 0, total: 0 };
      var on = state.alarmTab === t.key ? " active" : "";
      var hot = c.active > 0 ? " has-active" : "";
      return (
        '<button type="button" class="spx-plc-io-subtab' +
        on +
        '" data-act="spx-plc-io-alarm" data-tab="' +
        t.key +
        '">' +
        (zh() ? t.zh : t.en) +
        '<span class="cnt' +
        hot +
        '">' +
        c.active +
        "/" +
        c.total +
        "</span></button>"
      );
    }).join("");
  }

  function renderAlarmList(rows) {
    var list = state.root.querySelector("#spxPlcAlarmList");
    if (!list) return;
    var items = (rows || []).filter(function (r) {
      return r.groupKey === state.alarmTab;
    });
    items.sort(function (a, b) {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return String(a.key).localeCompare(String(b.key));
    });
    if (!items.length) {
      list.innerHTML =
        '<div class="spx-plc-io-empty">' + (zh() ? "无匹配项" : "No items") + "</div>";
      return;
    }
    list.innerHTML = items
      .map(function (row) {
        var on = row.active ? " active" : "";
        var label = row.label || row.msg || row.key;
        return (
          '<div class="spx-plc-io-cell alarm' +
          on +
          '" title="' +
          esc(row.hint || row.globalvar || "") +
          '">' +
          '<span class="led"></span>' +
          '<span class="addr">' +
          esc(row.key) +
          "</span>" +
          '<span class="desc">' +
          esc(label) +
          "</span></div>"
        );
      })
      .join("");
  }

  function updateIoBits(regs) {
    var PS = global.PLC_STATUS;
    if (!PS || !state.root) return;
    state.root.querySelectorAll("#spxPlcIoBoard .spx-plc-io-cell[data-reg]").forEach(function (cell) {
      var on = PS.getBitValue(regs, cell.getAttribute("data-reg"), parseInt(cell.getAttribute("data-bit"), 10));
      cell.classList.toggle("active", !!on);
    });
  }

  function syncMainPane() {
    if (!state.root) return;
    state.root.querySelectorAll(".spx-plc-io-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === state.mainTab);
    });
    state.root.querySelectorAll(".spx-plc-io-pane").forEach(function (p) {
      p.hidden = p.getAttribute("data-pane") !== state.mainTab;
    });
  }

  async function loadLayout() {
    var PS = await ensureLib();
    if (!PS) throw new Error("PLC_STATUS unavailable");
    var registers = [];
    if (typeof PS.loadRegisterDefinitionsFromServer === "function") {
      var def = await PS.loadRegisterDefinitionsFromServer();
      registers = (def && def.registers) || [];
    } else {
      var cfg = await apiGet("/plc/registers/config");
      var config = (cfg && (cfg.config || cfg.data || cfg)) || {};
      registers = Array.isArray(config) ? config : config.registers || [];
      if (cfg && cfg.success === false) throw new Error(cfg.error || cfg.message || "config failed");
    }
    state.ioLayout = PS.buildIoLayoutFromConfig(registers);
    state.alarmLayout = PS.buildAlarmLayoutFromConfig(registers);
  }

  async function fetchLive() {
    var PS = global.PLC_STATUS;
    if (PS && typeof PS.fetchRegisterValues === "function" && typeof PS.fetchAlarmData === "function") {
      var regs = await PS.fetchRegisterValues();
      var alarm = await PS.fetchAlarmData();
      return {
        regs: regs || {},
        list: (alarm && alarm.list) || [],
        activeObj: (alarm && alarm.activeObj) || {},
      };
    }
    var results = await Promise.all([
      apiGet("/plc/regs"),
      apiGet("/plc/alarm/list").catch(function () {
        return [];
      }),
      apiGet("/plc/alarm").catch(function () {
        return {};
      }),
    ]);
    return {
      regs: results[0] || {},
      list: Array.isArray(results[1]) ? results[1] : (results[1] && results[1].data) || [],
      activeObj: results[2] && results[2].data != null ? results[2].data : results[2] || {},
    };
  }

  async function refresh() {
    if (!state.root || state.busy) return;
    state.busy = true;
    try {
      var PS = await ensureLib();
      var live = await fetchLive();
      var regs = live.regs;
      var list = live.list;
      var activeObj = live.activeObj;

      if (state.mainTab === "io") {
        if (!state.root.querySelector("#spxPlcIoBoard .spx-plc-io-grid")) renderIoBoard();
        updateIoBits(regs);
      } else {
        var regRows = PS.buildAlarmRowsFromLayout(state.alarmLayout, regs) || [];
        var apiRows = PS.buildAlarmListRows(list, activeObj, state.alarmLayout) || [];
        var all = regRows.concat(apiRows);
        var counts = {};
        ALARM_TABS.forEach(function (t) {
          var items = all.filter(function (r) {
            return r.groupKey === t.key;
          });
          var total =
            t.key === "api"
              ? items.length
              : ((state.alarmLayout[t.key] && state.alarmLayout[t.key].bits) || []).length || items.length;
          counts[t.key] = {
            active: items.filter(function (r) {
              return r.active;
            }).length,
            total: total,
          };
        });
        renderAlarmTabs(counts);
        renderAlarmList(all);
      }
      setMsg("");
    } catch (e) {
      console.warn("SpxPlcIo.refresh", e);
      setMsg((e && e.message) || "refresh failed", true);
    } finally {
      state.busy = false;
    }
  }

  function startPoll() {
    stopPoll();
    state.timer = setInterval(function () {
      refresh();
    }, 1000);
  }

  function stopPoll() {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
  }

  function onClick(e) {
    var btn = e.target && e.target.closest("[data-act]");
    if (!btn || !state.root || !state.root.contains(btn)) return;
    var act = btn.getAttribute("data-act");
    if (act === "spx-plc-io-main") {
      state.mainTab = btn.getAttribute("data-tab") || "io";
      syncMainPane();
      if (state.mainTab === "io") renderIoBoard();
      refresh();
      return;
    }
    if (act === "spx-plc-io-plc") {
      state.ioTab = btn.getAttribute("data-tab") || "plc1";
      state.root.querySelectorAll('[data-act="spx-plc-io-plc"]').forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-tab") === state.ioTab);
      });
      renderIoBoard();
      refresh();
      return;
    }
    if (act === "spx-plc-io-alarm") {
      state.alarmTab = btn.getAttribute("data-tab") || "vw6";
      refresh();
    }
  }

  async function mount(hostEl, opts) {
    if (!hostEl) return;
    opts = opts || {};
    unmount();
    state.lang = opts.lang || "zh-CN";
    state.mainTab = "io";
    state.ioTab = "plc1";
    state.alarmTab = "vw6";
    state.root = hostEl;
    hostEl.innerHTML = shellHtml();
    hostEl.onclick = onClick;
    setMsg(zh() ? "加载中…" : "Loading…");
    try {
      await loadLayout();
      if (state.root !== hostEl) return;
      state.ready = true;
      syncMainPane();
      renderIoBoard();
      renderAlarmTabs();
      await refresh();
      if (state.root !== hostEl) return;
      startPoll();
    } catch (e) {
      console.warn("SpxPlcIo.mount", e);
      if (state.root === hostEl) setMsg((e && e.message) || "load failed", true);
    }
  }

  function unmount() {
    stopPoll();
    if (state.root) {
      state.root.onclick = null;
      state.root.innerHTML = "";
    }
    state.root = null;
    state.ready = false;
  }

  global.SpxPlcIo = {
    mount: mount,
    unmount: unmount,
    refresh: refresh,
    stop: stopPoll,
  };
})(window);
