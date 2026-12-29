/**
 * CustomUIV3 放卷系统参数 Tab（本地实现，不嵌入 plc.html）
 * 字段对齐 PublicServer/views/plcconfig.js 四组面板。
 */
(function (global) {
  "use strict";

  var PANELS = {
    systemParameters: {
      title: "系统参数",
      fields: [
        { id: "Unwinding-Correction-Method", label: "放卷纠偏方式", type: "correctionMethod", addr: 110, bit: 0, offLabel: "电缸纠偏", onLabel: "齿轮齿条纠偏" },
        { id: "winding-Correction-Method", label: "收卷纠偏方式", type: "correctionMethod", addr: 110, bit: 1, offLabel: "电缸纠偏", onLabel: "齿轮齿条纠偏" },
        { id: "Is-Rewinding-Correction-Enabled", label: "收卷纠偏是否启用", type: "bit", addr: 110, bit: 2 },
        { id: "Is-Rewinding-Swing-Arm-Enabled", label: "收卷摆杆是否启用", type: "bit", addr: 110, bit: 3 },
        { id: "Is-Weighing-Enabled", label: "称重是否启用", type: "bit", addr: 110, bit: 4 },
        { id: "Unwind-Or-Infeed", label: "放卷/进布架", type: "correctionMethod", addr: 110, bit: 5, offLabel: "放卷", onLabel: "进布架" },
        { id: "Fold-Cloth-Mode", label: "叠布方式", type: "correctionMethod", addr: 110, bit: 6, offLabel: "普通叠布", onLabel: "带蒸汽叠布" },
        { id: "Unwind-Motor-Mode", label: "放卷方式", type: "correctionMethod", addr: 110, bit: 7, offLabel: "普通放卷", onLabel: "双电机放卷" },
        { id: "tension-speed", label: "叠布电机速度系数", type: "float", addr: 50 },
        { id: "fine-tension-amp-plus", label: "张力轴反转张力补偿", type: "float", addr: 89 },
        { id: "label-height", label: "贴标机下降高度", type: "float", addr: 54, unit: "mm" },
        { id: "set-dust-fan-freq", label: "除尘风机频率设置", type: "short", addr: 69, unit: "Hz" },
        { id: "area-light-switch", label: "面阵光源开关控制", type: "shortSwitch", addr: 74 },
      ],
    },
    systemParameters2: {
      title: "系统参数2",
      fields: [
        { id: "coarse-tension-amp-plus1", label: "放卷摆杆设定下限", type: "short", addr: 111 },
        { id: "coarse-tension-amp-minus1", label: "放卷摆杆设定上限", type: "short", addr: 112 },
        { id: "coarse-tension-amp-plus2", label: "放卷摆杆模拟量反馈值", type: "short", addr: 113 },
        { id: "coarse-tension-amp-minus2", label: "收卷摆杆设定下限", type: "short", addr: 114 },
        { id: "coarse-tension-amp-plus3", label: "收卷摆杆设定上限", type: "short", addr: 115 },
        { id: "coarse-tension-amp-minus3", label: "收卷摆杆模拟量反馈值", type: "short", addr: 116 },
        { id: "weight-cal-min", label: "称重标定设定下限", type: "short", addr: 117 },
        { id: "weight-cal-max", label: "称重标定设定上限", type: "short", addr: 118 },
        { id: "weight-meter-fb", label: "称重仪表反馈值", type: "short", addr: 119 },
        { id: "labelstoprange", label: "停机偏移", type: "float", addr: 120 },
      ],
    },
    tensionParameters: {
      title: "张力参数",
      fields: [
        { id: "tension-coef", label: "张力轴正转速度系数", type: "float", addr: 20 },
        { id: "fine-tension-range-plus", label: "张力轴反转速度系数", type: "float", addr: 85 },
        { id: "feed-coef", label: "放卷正转速度系数", type: "float", addr: 23 },
        { id: "fine-tension-range-minus", label: "放卷反转速度系数", type: "float", addr: 87 },
        { id: "feed-coef-2", label: "放卷电机2正转速度系数", type: "float", addr: 101 },
        { id: "feed-coef-2-rev", label: "放卷电机2反转速度系数", type: "float", addr: 103 },
        { id: "feed-speed", label: "收卷正转速度系数", type: "float", addr: 52 },
        { id: "fine-tension-amp-minus", label: "收卷反转速度系数", type: "float", addr: 91 },
        { id: "coarse-tension-range-plus", label: "放卷摆杆反馈值", type: "float", addr: 93 },
        { id: "coarse-tension-range-minus", label: "放卷摆杆设定值", type: "float", addr: 95 },
        { id: "encoder-pulse-center", label: "编码器脉冲长度", type: "float", addr: 72, unit: "mm" },
      ],
    },
    manualControl: {
      title: "收放卷点动控制",
      fields: [
        { id: "unwinding-correction-forward", label: "放卷纠偏正转向右动", type: "bit", addr: 145, bit: 0 },
        { id: "unwinding-correction-reverse", label: "放卷纠偏反转向左动", type: "bit", addr: 145, bit: 1 },
        { id: "winding-correction-forward", label: "收卷纠偏正转向右动", type: "bit", addr: 145, bit: 2 },
        { id: "winding-correction-reverse", label: "收卷纠偏反转向左动", type: "bit", addr: 145, bit: 3 },
      ],
    },
  };

  var PANEL_KEYS = Object.keys(PANELS);

  var state = {
    root: null,
    lang: "zh-CN",
    timer: null,
    busy: false,
    editingId: null,
    activeTab: "quick",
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

  function apiGet(path, query) {
    if (global.SpxApi) {
      if (path === "/plc/regs" && typeof global.SpxApi.getPlcRegs === "function")
        return global.SpxApi.getPlcRegs();
      if (path === "/plc/reg/set" && typeof global.SpxApi.setPlcReg === "function")
        return global.SpxApi.setPlcReg(query.addr, query.value, query.type);
      if (path === "/plc/bit/set" && typeof global.SpxApi.setPlcBit === "function")
        return global.SpxApi.setPlcBit(query.addr, query.value, query.bit, query.type);
      if (typeof global.SpxApi.get === "function" && !query) return global.SpxApi.get(path);
    }
    var q = "";
    if (query) {
      var parts = [];
      Object.keys(query).forEach(function (k) {
        if (query[k] == null) return;
        parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(query[k])));
      });
      if (parts.length) q = "?" + parts.join("&");
    }
    return fetch("/api/v0" + path + q).then(function (r) {
      if (!r.ok) throw new Error(path + " HTTP " + r.status);
      return r.json();
    });
  }

  function writeOk(data) {
    if (data == null) return false;
    if (data === true) return true;
    if (typeof data === "object") {
      if (data.success === 1 || data.success === true) return true;
      if (data.success === 0 || data.success === false) return false;
      return true;
    }
    return !!data;
  }

  function findField(fieldId) {
    for (var i = 0; i < PANEL_KEYS.length; i++) {
      var fields = PANELS[PANEL_KEYS[i]].fields || [];
      for (var j = 0; j < fields.length; j++) {
        if (fields[j].id === fieldId) return fields[j];
      }
    }
    return null;
  }

  function decodeField(field, regs) {
    if (!regs || !field) return undefined;
    var addr = String(field.addr);
    var addr1 = String(field.addr + 1);
    if (regs[addr] === undefined && regs[field.addr] === undefined) return undefined;
    var v0 = regs[addr] != null ? regs[addr] : regs[field.addr];
    var v1 = regs[addr1] != null ? regs[addr1] : regs[field.addr + 1];
    if (field.type === "float") {
      var combined = ((Number(v0) & 0xffff) << 16) | (Number(v1) & 0xffff);
      return new Float32Array(new Uint32Array([combined >>> 0]).buffer)[0];
    }
    if (field.type === "int") {
      return ((Number(v0) & 0xffff) << 16) | (Number(v1) & 0xffff);
    }
    if (field.type === "short") return parseInt(v0, 10);
    if (field.type === "shortSwitch") return Number(v0) !== 0 ? 1 : 0;
    if (field.type === "bit" || field.type === "correctionMethod") {
      return (Number(v0) & (1 << field.bit)) > 0 ? 1 : 0;
    }
    return v0;
  }

  function parseRegs(raw) {
    var data = raw || {};
    if (data.data != null && typeof data.data === "object") data = data.data;
    if (data.regs && typeof data.regs === "object") return data.regs;
    return typeof data === "object" ? data : {};
  }

  function setMsg(text, isErr) {
    var el = state.root && state.root.querySelector("#spxPlcSysMsg");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("err", !!isErr);
    el.classList.toggle("ok", !isErr && !!text);
  }

  function buildCorrection(field) {
    return (
      '<div class="spx-plct-sys-row is-toggle" data-field="' +
      esc(field.id) +
      '">' +
      '<span class="spx-plct-sys-k" title="addr ' +
      field.addr +
      " · bit " +
      field.bit +
      '">' +
      esc(field.label) +
      "</span>" +
      '<div class="spx-plct-sys-ctrl">' +
      '<button type="button" class="spx-plct-sys-seg" data-act="spx-plc-sys-corr" data-field="' +
      esc(field.id) +
      '" data-value="0">' +
      '<span class="seg off active">' +
      esc(field.offLabel || "关") +
      "</span>" +
      '<span class="seg on">' +
      esc(field.onLabel || "开") +
      "</span></button>" +
      '<span class="spx-plct-sys-bitval" data-bitval="' +
      esc(field.id) +
      '">0</span>' +
      "</div></div>"
    );
  }

  function buildBit(field) {
    var tip = field.type === "bit" ? ("addr " + field.addr + " · bit " + field.bit) : ("addr " + field.addr + " · short");
    return (
      '<div class="spx-plct-sys-row is-bit" data-field="' +
      esc(field.id) +
      '">' +
      '<span class="spx-plct-sys-k" title="' +
      tip +
      '">' +
      esc(field.label) +
      "</span>" +
      '<div class="spx-plct-sys-ctrl">' +
      '<label class="spx-plct-switch">' +
      '<input type="checkbox" data-act="spx-plc-sys-bit" data-field="' +
      esc(field.id) +
      '" />' +
      '<span class="spx-plct-slider"></span></label>' +
      "</div></div>"
    );
  }

  function valueStep(field) {
    if (field.type === "float") return 0.1;
    if (field.type === "short" || field.type === "int") return 1;
    return 0.1;
  }

  function buildValue(field) {
    var step = valueStep(field);
    var unitTxt = field.unit ? "[" + field.unit + "]" : "";
    return (
      '<div class="spx-plct-sys-row is-value has-step" data-field="' +
      esc(field.id) +
      '">' +
      '<label class="spx-plct-sys-k" for="spxSys_' +
      esc(field.id) +
      '" title="addr ' +
      field.addr +
      '">' +
      esc(field.label) +
      "</label>" +
      '<button type="button" class="ghost-btn compact spx-plct-nudge" data-act="spx-plc-sys-nudge" data-field="' +
      esc(field.id) +
      '" data-delta="-1" data-step="' +
      step +
      '" aria-label="-">−</button>' +
      '<div class="spx-plct-unit">' +
      '<input type="text" inputmode="decimal" class="spx-plct-inp" id="spxSys_' +
      esc(field.id) +
      '" data-field="' +
      esc(field.id) +
      '" data-type="' +
      esc(field.type) +
      '" data-osk="1" value="" />' +
      "</div>" +
      '<button type="button" class="ghost-btn compact spx-plct-nudge" data-act="spx-plc-sys-nudge" data-field="' +
      esc(field.id) +
      '" data-delta="1" data-step="' +
      step +
      '" aria-label="+">+</button>' +
      '<span class="spx-plct-unit-col">' +
      esc(unitTxt) +
      "</span>" +
      '<button type="button" class="ghost-btn compact spx-plct-apply" data-act="spx-plc-sys-apply" data-field="' +
      esc(field.id) +
      '">' +
      (zh() ? "写入" : "Apply") +
      "</button>" +
      "</div>"
    );
  }

  function buildField(field) {
    if (field.type === "correctionMethod") return buildCorrection(field);
    if (field.type === "bit" || field.type === "shortSwitch") return buildBit(field);
    return buildValue(field);
  }

  function renderPanes() {
    if (!state.root) return;
    PANEL_KEYS.forEach(function (key) {
      var pane = state.root.querySelector('.spx-plct-sys-pane[data-pane="' + key + '"]');
      if (!pane) return;
      var cfg = PANELS[key];
      pane.innerHTML =
        '<div class="spx-plct-sys-fields">' +
        (cfg.fields || []).map(buildField).join("") +
        "</div>";
    });
    var msg = state.root.querySelector("#spxPlcSysMsg");
    if (!msg) {
      msg = document.createElement("div");
      msg.id = "spxPlcSysMsg";
      msg.className = "spx-plct-sys-msg";
      var body = state.root.querySelector(".spx-plct-panel-body.system-body");
      if (body) body.appendChild(msg);
    }
  }

  function setCorrectionUi(fieldId, on) {
    if (!state.root) return;
    var btn = state.root.querySelector(
      '.spx-plct-sys-seg[data-field="' + fieldId + '"]'
    );
    if (!btn) return;
    btn.setAttribute("data-value", on ? "1" : "0");
    btn.classList.toggle("method-on", !!on);
    var off = btn.querySelector(".seg.off");
    var onEl = btn.querySelector(".seg.on");
    if (off) off.classList.toggle("active", !on);
    if (onEl) onEl.classList.toggle("active", !!on);
    var val = state.root.querySelector('[data-bitval="' + fieldId + '"]');
    if (val) val.textContent = on ? "1" : "0";
  }

  function applyValues(processed) {
    if (!state.root) return;
    PANEL_KEYS.forEach(function (key) {
      (PANELS[key].fields || []).forEach(function (field) {
        if (processed[field.id] === undefined) return;
        if (state.editingId === field.id) return;
        if (field.type === "correctionMethod") {
          setCorrectionUi(field.id, parseInt(processed[field.id], 10) === 1);
          return;
        }
        if (field.type === "bit" || field.type === "shortSwitch") {
          var cb = state.root.querySelector(
            'input[data-act="spx-plc-sys-bit"][data-field="' + field.id + '"]'
          );
          if (cb && document.activeElement !== cb) cb.checked = parseInt(processed[field.id], 10) === 1;
          return;
        }
        var inp = state.root.querySelector("#spxSys_" + field.id);
        if (!inp) return;
        var display = processed[field.id];
        if (field.type === "float") display = Number(display).toFixed(2);
        inp.value = display;
      });
    });
  }

  async function writeField(fieldId, value) {
    var field = findField(fieldId);
    if (!field) {
      setMsg("unknown field: " + fieldId, true);
      return false;
    }
    try {
      var res;
      if (field.type === "shortSwitch") {
        var shortVal = value ? 1 : 0;
        if (global.SpxApi && typeof global.SpxApi.setPlcReg === "function") {
          res = await global.SpxApi.setPlcReg(field.addr, shortVal, "short");
        } else {
          res = await apiGet("/plc/reg/set", {
            addr: field.addr,
            value: shortVal,
            type: "short",
          });
        }
      } else if (field.type === "bit" || field.type === "correctionMethod") {
        if (global.SpxApi && typeof global.SpxApi.setPlcBit === "function") {
          res = await global.SpxApi.setPlcBit(field.addr, value, field.bit);
        } else {
          res = await apiGet("/plc/bit/set", {
            addr: field.addr,
            value: value,
            type: "do",
            bit: field.bit,
          });
        }
      } else {
        if (global.SpxApi && typeof global.SpxApi.setPlcReg === "function") {
          res = await global.SpxApi.setPlcReg(field.addr, value, field.type);
        } else {
          res = await apiGet("/plc/reg/set", {
            addr: field.addr,
            value: value,
            type: field.type,
          });
        }
      }
      var ok = writeOk(res);
      setMsg((ok ? (zh() ? "写入成功 " : "OK ") : (zh() ? "写入失败 " : "Fail ")) + field.label + " ← " + value, !ok);
      return ok;
    } catch (e) {
      setMsg((e && e.message) || String(e), true);
      return false;
    }
  }

  async function refresh() {
    if (!state.root || state.busy) return;
    if (!state.activeTab || state.activeTab === "quick") return;
    state.busy = true;
    try {
      var raw = await apiGet("/plc/regs");
      var regs = parseRegs(raw);
      var processed = {};
      PANEL_KEYS.forEach(function (key) {
        (PANELS[key].fields || []).forEach(function (field) {
          var v = decodeField(field, regs);
          if (v !== undefined) processed[field.id] = v;
        });
      });
      applyValues(processed);
    } catch (e) {
      setMsg((e && e.message) || "regs failed", true);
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
    var t = e.target;
    if (!t || !state.root || !state.root.contains(t)) return;
    var btn = t.closest("[data-act]");
    if (!btn || !state.root.contains(btn)) return;
    var act = btn.getAttribute("data-act");
    var fieldId = btn.getAttribute("data-field");
    if (act === "spx-plc-sys-corr") {
      var next = btn.getAttribute("data-value") === "1" ? 0 : 1;
      setCorrectionUi(fieldId, next === 1);
      writeField(fieldId, next);
      return;
    }
    if (act === "spx-plc-sys-nudge") {
      var inpN = state.root.querySelector("#spxSys_" + fieldId);
      if (!inpN) return;
      var field = findField(fieldId);
      var step = Number(btn.getAttribute("data-step")) || valueStep(field || {});
      var delta = Number(btn.getAttribute("data-delta")) || 0;
      var cur = parseFloat(inpN.value);
      if (!Number.isFinite(cur)) cur = 0;
      var nextVal = cur + delta * step;
      if (field && field.type === "short") nextVal = Math.round(nextVal);
      else if (field && field.type === "float") nextVal = Math.round(nextVal * 1000) / 1000;
      else nextVal = Math.round(nextVal * 100) / 100;
      inpN.value = field && field.type === "float" ? nextVal.toFixed(2) : String(nextVal);
      state.editingId = fieldId;
      return;
    }
    if (act === "spx-plc-sys-apply") {
      var inp = state.root.querySelector("#spxSys_" + fieldId);
      if (!inp) return;
      writeField(fieldId, inp.value);
      state.editingId = null;
      return;
    }
  }

  function onChange(e) {
    var t = e.target;
    if (!t || !state.root || !state.root.contains(t)) return;
    if (t.getAttribute("data-act") === "spx-plc-sys-bit") {
      writeField(t.getAttribute("data-field"), t.checked ? 1 : 0);
    }
  }

  function onFocusIn(e) {
    var t = e.target;
    if (t && t.matches && t.matches("input.spx-plct-inp[data-field]")) {
      state.editingId = t.getAttribute("data-field");
    }
  }

  function onFocusOut(e) {
    var t = e.target;
    if (t && t.matches && t.matches("input.spx-plct-inp[data-field]")) {
      if (state.editingId === t.getAttribute("data-field")) state.editingId = null;
    }
  }

  function setActiveTab(tabKey) {
    state.activeTab = tabKey || "quick";
    if (state.activeTab !== "quick") refresh();
  }

  function mount(panelEl, opts) {
    if (!panelEl) return;
    opts = opts || {};
    unmount();
    state.root = panelEl;
    state.lang = opts.lang || "zh-CN";
    state.activeTab = panelEl.getAttribute("data-sys-tab") || "quick";
    renderPanes();
    panelEl.addEventListener("click", onClick);
    panelEl.addEventListener("change", onChange);
    panelEl.addEventListener("focusin", onFocusIn);
    panelEl.addEventListener("focusout", onFocusOut);
    startPoll();
    if (state.activeTab !== "quick") refresh();
  }

  function unmount() {
    stopPoll();
    if (state.root) {
      state.root.removeEventListener("click", onClick);
      state.root.removeEventListener("change", onChange);
      state.root.removeEventListener("focusin", onFocusIn);
      state.root.removeEventListener("focusout", onFocusOut);
    }
    state.root = null;
    state.editingId = null;
    state.busy = false;
  }

  global.SpxPlcSys = {
    mount: mount,
    unmount: unmount,
    setActiveTab: setActiveTab,
    refresh: refresh,
    panels: PANELS,
  };
})(window);
