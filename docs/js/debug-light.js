/**
 * 光源调试（PublicServer/views 旧调试台）
 * 串口页：顶条连接 / 左参数 / 右测试 / 下详细 / 底日志（单屏）
 * 频闪页仍为纵向五段
 *
 * 用法：
 *   DebugLight.mountSerial({ mount: "lightApp", title: "光源调试" });
 *   DebugLight.mountStrobe({ mount: "lightApp", title: "分时频闪光源调试" });
 *
 * 依赖：/api/v0 接口；无外部库。
 */
(function (global) {
  "use strict";

  // ── 基础工具 ──
  function qs(name, fallback) {
    try {
      const v = new URL(location.href).searchParams.get(name);
      return v != null && v !== "" ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  /** 语言：URL ?lang= 优先，其次调试导航栏语言，最后中文 */
  function pageLang() {
    const q = qs("lang", "");
    if (q) return q;
    try {
      if (typeof global.getDebugNavLang === "function") {
        const l = global.getDebugNavLang();
        if (l) return l;
      }
    } catch (_) { /* ignore */ }
    return "zh-CN";
  }

  function isZh() {
    const l = String(pageLang()).toLowerCase();
    return l.indexOf("zh") === 0 || l === "cn";
  }

  function esc(s) {
    if (s == null) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function msg(e) {
    return e && e.message ? e.message : String(e);
  }

  function fmtTime() {
    const d = new Date();
    return d.toLocaleTimeString(isZh() ? "zh-CN" : "en-US", { hour12: false });
  }

  function boolBadge(v) {
    return v
      ? '<span class="dl-badge ok">true</span>'
      : '<span class="dl-badge bad">false</span>';
  }

  let toastTimer = null;
  function toast(text, ms) {
    let el = document.getElementById("dlToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "dlToast";
      el.className = "dl-toast";
      document.body.appendChild(el);
    }
    el.textContent = String(text || "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, ms != null ? ms : 2200);
  }

  function buildUrl(path, query) {
    let url = path;
    if (url.indexOf("/api/") !== 0) url = "/api/v0" + (url.charAt(0) === "/" ? url : "/" + url);
    if (query) {
      const parts = [];
      Object.keys(query).forEach(function (k) {
        if (query[k] == null) return;
        parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(query[k])));
      });
      if (parts.length) url += (url.indexOf("?") >= 0 ? "&" : "?") + parts.join("&");
    }
    return url;
  }

  async function fetchJson(path, query, raw) {
    const res = await fetch(buildUrl(path, query), {
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = { raw: text };
    }
    if (!res.ok) {
      const err = new Error(
        (data && (data.error || data.message || data.raw)) || res.statusText || "HTTP " + res.status
      );
      err.status = res.status;
      err.data = data;
      throw err;
    }
    if (!raw && data && data.success === false) {
      throw new Error(data.error || data.message || "request failed");
    }
    return data || {};
  }

  function getJson(path, query) {
    return fetchJson(path, query, false);
  }

  function getRaw(path, query) {
    return fetchJson(path, query, true);
  }

  function makeLogger(el) {
    const zh = isZh();
    return function log(text, level) {
      if (!el) return;
      const lvl = level === "ok" || level === "err" ? level : "info";
      const tm = fmtTime();
      const msgText = String(text || "");
      if (el.tagName === "TBODY") {
        const label = zh
          ? (lvl === "ok" ? "成功" : lvl === "err" ? "错误" : "信息")
          : lvl.toUpperCase();
        const tr = document.createElement("tr");
        tr.className = lvl;
        tr.innerHTML =
          '<td class="dl-log-lv"><span class="dl-log-tag">' + esc(label) + "</span></td>" +
          '<td class="dl-log-tm">' + esc(tm) + "</td>" +
          '<td class="dl-log-msg">' + esc(msgText) + "</td>";
        el.insertBefore(tr, el.firstChild);
        while (el.children.length > 60) el.removeChild(el.lastChild);
        return;
      }
      const line = document.createElement("div");
      line.className = lvl;
      line.textContent = "[" + tm + "] " + msgText;
      el.insertBefore(line, el.firstChild);
      while (el.children.length > 60) el.removeChild(el.lastChild);
    };
  }

  function startPoll(fn, select, defaultMs) {
    let timer = null;
    function tick() {
      Promise.resolve()
        .then(fn)
        .catch(function () {});
    }
    function restart() {
      if (timer) clearInterval(timer);
      timer = null;
      const ms = select ? parseInt(select.value, 10) : defaultMs != null ? defaultMs : 2000;
      if (ms > 0) timer = setInterval(tick, ms);
    }
    if (select) select.addEventListener("change", restart);
    tick();
    restart();
    return {
      refresh: tick,
      restart: restart,
      stop: function () {
        if (timer) clearInterval(timer);
        timer = null;
      },
    };
  }

  function bindClick(root, map) {
    (root || document).addEventListener("click", function (ev) {
      const t = ev.target.closest("[data-act]");
      if (!t) return;
      const act = t.getAttribute("data-act");
      if (map && typeof map[act] === "function") {
        ev.preventDefault();
        Promise.resolve(map[act](t, ev)).catch(function (e) {
          toast(msg(e));
        });
      }
    });
  }

  function secHead(n, title, hint) {
    return (
      '<h2 class="dl-sec-h"><span class="n">' +
      esc(n) +
      "</span><span>" +
      esc(title) +
      "</span>" +
      (hint ? '<span class="hint">' + esc(hint) + "</span>" : "") +
      "</h2>"
    );
  }

  function card(label, id, extraStyle) {
    return (
      '<div class="dl-card" id="card-' +
      esc(id) +
      '"><div class="k">' +
      esc(label) +
      '</div><div class="v" id="' +
      esc(id) +
      '"' +
      (extraStyle ? ' style="' + extraStyle + '"' : "") +
      ">—</div></div>"
    );
  }

  function advVal(data) {
    return data && data.KeyValue != null ? String(data.KeyValue).trim() : "";
  }

  function configKeys(id) {
    if (id === 1) return { port: "LightPortName", type: "LightDeviceType", baud: "LightBaudRate" };
    if (id === 2) return { port: "LightPortNameTwo", type: "LightDeviceType", baud: "LightBaudRate" };
    if (id === 3)
      return { port: "LightPortNameBottomOne", type: "LightBottomDeviceType", baud: "LightBaudRateBottom" };
    return { port: "LightPortNameBottomTwo", type: "LightBottomDeviceType", baud: "LightBaudRateBottom" };
  }

  const TYPE_LABEL = { 1: "辰科", 2: "沃德普", 3: "众智", 4: "海康" };

  // ═══════════════════════════════════════════════════════════
  // 串口光源（devlight / devlight2）
  // ═══════════════════════════════════════════════════════════
  function kvRow(group, label, control, hidden, desc, dbKey) {
    const keyAttr = dbKey
      ? dbKey.indexOf("@") === 0
        ? ' data-dbkey-kind="' + esc(dbKey.slice(1)) + '"'
        : ' data-dbkey="' + esc(dbKey) + '"'
      : "";
    return (
      '<tr data-kv="' + group + '"' +
      keyAttr +
      (desc ? ' data-desc="' + esc(desc) + '"' : "") +
      (hidden ? " hidden" : "") + ">" +
      '<td class="k">' + label + "</td><td>" + control + "</td></tr>"
    );
  }

  function serialHtml(o) {
    const zh = isZh();
    const title = esc(o.title || (zh ? "串口光源调试" : "Serial light debug"));
    return (
      '<div class="dl-shell dl-work">' +
      '<aside class="dl-col">' +
      '<section class="dl-conn">' +
      '<div class="dl-conn-h"><span class="dl-dot" id="dlConnDot"></span>' +
      '<h1 class="dl-title">' + title + '</h1>' +
      '<span class="dl-conn-state" id="dlConnState">' + (zh ? "未连接" : "Closed") + "</span></div>" +
      '<div class="dl-tree" id="dlDevTree" role="tree">' +
      '<div class="dl-tree-group">' +
      '<div class="dl-tree-branch">' + (zh ? "顶光" : "Top") + "</div>" +
      '<button type="button" class="dl-tree-node on" data-dev="1" role="treeitem" aria-selected="true">' +
      '<span class="dl-dot" id="dlTreeDot1"></span><span class="dl-tree-label">1 ' + (zh ? "顶光" : "Top") + '</span><span class="dl-tree-port" id="dlTreePort1">—</span></button>' +
      '<button type="button" class="dl-tree-node" data-dev="2" role="treeitem" aria-selected="false">' +
      '<span class="dl-dot" id="dlTreeDot2"></span><span class="dl-tree-label">2 ' + (zh ? "顶光2" : "Top 2") + '</span><span class="dl-tree-port" id="dlTreePort2">—</span></button>' +
      "</div>" +
      '<div class="dl-tree-group">' +
      '<div class="dl-tree-branch">' + (zh ? "底光" : "Bottom") + "</div>" +
      '<button type="button" class="dl-tree-node" data-dev="3" role="treeitem" aria-selected="false">' +
      '<span class="dl-dot" id="dlTreeDot3"></span><span class="dl-tree-label">3 ' + (zh ? "底光" : "Bottom") + '</span><span class="dl-tree-port" id="dlTreePort3">—</span></button>' +
      '<button type="button" class="dl-tree-node" data-dev="4" role="treeitem" aria-selected="false">' +
      '<span class="dl-dot" id="dlTreeDot4"></span><span class="dl-tree-label">4 ' + (zh ? "底光2" : "Bottom 2") + '</span><span class="dl-tree-port" id="dlTreePort4">—</span></button>' +
      "</div></div>" +
      '<div class="dl-actions">' +
      '<button type="button" class="dl-btn ok compact" data-act="open">' + (zh ? "打开" : "Open") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="close">' + (zh ? "关闭" : "Close") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="probe">' + (zh ? "探测" : "Probe") + "</button>" +
      "</div>" +
      '<div class="dl-conn-summary" id="dlConnSummary">—</div>' +
      '<p class="dl-msg err" id="dlStrobeWarn" hidden>' +
      (zh ? "检测到分时频闪控制器，请改用频闪光源页。" : "Strobe controller detected. Use the strobe page.") +
      "</p></section>" +

      '<section class="dl-props">' +
      '<div class="dl-props-h"><span>' + (zh ? "参数设置" : "Parameters") + "</span>" +
      '<button type="button" class="dl-btn primary compact" data-act="saveParams">' + (zh ? "保存参数" : "Save") + "</button></div>" +
      '<div class="dl-props-body">' +
      '<nav class="dl-groups">' +
      '<button type="button" class="on" data-kvgroup="conn">' + (zh ? "连接" : "Link") + "</button>" +
      '<button type="button" data-kvgroup="enable">' + (zh ? "启用" : "Enable") + "</button>" +
      '<button type="button" data-kvgroup="auto">' + (zh ? "调光" : "Auto") + "</button>" +
      '<button type="button" data-kvgroup="bright">' + (zh ? "亮度" : "Level") + "</button>" +
      "</nav>" +
      '<div class="dl-kv"><table class="dl-kvtable"><tbody>' +
      kvRow("conn", zh ? "串口" : "Port",
        '<span class="dl-kvctl"><select id="dlPort"></select>' +
        '<button type="button" class="dl-btn compact" data-act="loadPorts">' + (zh ? "刷新" : "Ports") + "</button></span>",
        false, zh ? "选择串口号；修改端口名需重新打开串口后生效。" : "Select serial port; takes effect on reopen.", "@port") +
      kvRow("conn", zh ? "控制器" : "Type",
        o.lockWordop
          ? '<select id="dlDevType" disabled><option value="2" selected>2 ' + (zh ? "沃德普" : "Wordop") + "</option></select>"
          : '<select id="dlDevType">' +
            '<option value="1">1 ' + (zh ? "辰科（不装配）" : "Chenke") + "</option>" +
            '<option value="2" selected>2 ' + (zh ? "沃德普" : "Wordop") + "</option>" +
            '<option value="3">3 ' + (zh ? "众智（不装配）" : "Zhongzhi") + "</option>" +
            '<option value="4">4 ' + (zh ? "海康" : "HK") + "</option></select>",
        false,
        o.lockWordop
          ? (zh ? "沃德普页锁定控制器类型为 2（如需切换型号请前往「串口光源」页）。" : "Wordop page locks controller type to 2 (switch models in Serial Light).")
          : (zh ? "控制器型号（2 沃德普 / 4 海康），修改后需重启程序生效。" : "Controller type; requires restart to apply."),
        "@type") +
      kvRow("conn", zh ? "波特率" : "Baud",
        '<select id="dlBaud"><option value="9600">9600</option><option value="19200" selected>19200</option>' +
        '<option value="38400">38400</option><option value="57600">57600</option><option value="115200">115200</option></select>',
        false, zh ? "仅在串口空闲时用于「探测」；已装配控制器打开时使用固定波特率。" : "Used only when probing a free port.", "@baud") +
      kvRow("conn", zh ? "驱动固定波特率" : "Fixed baud", '<span class="ro" id="cfgFixed">—</span>',
        false, zh ? "驱动打开串口时实际使用的固定波特率（常规 19200，频闪 38400），只读。" : "Fixed baud used when driver opens port (read-only).") +
      kvRow("enable", zh ? "启用光源设置" : "Enable light set",
        '<input type="checkbox" id="swEnableLightSet" />', true,
        zh ? "是否允许程序按配置自动控制光源（0 关闭，1 启用）。" : "Enable automatic light control (0 off, 1 on).", "IsEnableLightSet") +
      kvRow("enable", zh ? "开检前同步" : "Sync before run",
        '<input type="checkbox" id="swSyncHw" checked />', true,
        zh ? "开检前是否同步光源控制器硬件状态（0 否，1 是）。" : "Sync light controller before run (0 no, 1 yes).", "SyncHardwareState") +
      kvRow("enable", zh ? "开灯后等待 ms" : "Settle ms",
        '<input type="number" id="swSettle" min="0" max="5000" step="1" value="200" />', true,
        zh ? "开灯后等待串口命令生效再继续，范围 0～5000 ms。" : "Wait after opening light (0–5000 ms).", "LightOpenSettleMs") +
      kvRow("auto", zh ? "自动调光" : "Auto mode",
        '<input type="checkbox" id="swAutoBright" />', true,
        zh ? "开启后按设定长度自动调节亮度（需同时启用光源设置）。" : "Enable auto brightness mode (0 off, 1 on).", "IsAutoAdjustBrightnessMode") +
      kvRow("auto", zh ? "调光长度 m" : "Length m",
        '<input type="number" id="swAutoLen" min="1" max="9999" step="1" value="5" />', true,
        zh ? "每隔多少米触发一次自动调光，范围 1～9999 m。" : "Interval in meters (1–9999).", "AutoAdjustBrightnessLength") +
      kvRow("auto", zh ? "任务" : "Task",
        '<select id="swAutoTask"><option value="1">1 PI</option><option value="2">2 ' +
        (zh ? "光源二分" : "binary") + "</option></select>", true,
        zh ? "1 为 PI 调节，2 为光源二分调节，修改后需重启生效。" : "1 PI, 2 binary (restart required).", "AutoAdjustBrightnessTask") +
      kvRow("auto", zh ? "任务1调光源" : "Task 1 light",
        '<input type="checkbox" id="swAutoLight" checked />', true,
        zh ? "任务 1 是否自动调整光源亮度（0 否，1 是），重启生效。" : "Adjust light in task 1 (restart required).", "AutoAdjustBrightness_EnableLight") +
      kvRow("auto", zh ? "任务1调曝光" : "Task 1 exposure",
        '<input type="checkbox" id="swAutoCam" />', true,
        zh ? "任务 1 是否同时调整相机曝光（0 否，1 是），重启生效。" : "Adjust exposure in task 1 (restart required).", "AutoAdjustBrightness_EnableCamera") +
      kvRow("bright", zh ? "1 顶光" : "1 Top", '<span class="ro" id="ovB1">—</span>', true,
        zh ? "1 号顶光通道 0 的当前目标亮度（只读）。" : "Target brightness of Top 1 CH0 (read-only).", "LightBrightness") +
      kvRow("bright", zh ? "2 顶光2" : "2 Top 2", '<span class="ro" id="ovB2">—</span>', true,
        zh ? "2 号顶光通道 0 的当前目标亮度（只读）。" : "Target brightness of Top 2 CH0 (read-only).", "LightBrightness2") +
      kvRow("bright", zh ? "3 底光" : "3 Bottom", '<span class="ro" id="ovB3">—</span>', true,
        zh ? "3 号底光通道 0 的当前目标亮度（只读）。" : "Target brightness of Bottom 1 CH0 (read-only).", "LightBrightness3") +
      kvRow("bright", zh ? "4 底光2" : "4 Bottom 2", '<span class="ro" id="ovB4">—</span>', true,
        zh ? "4 号底光通道 0 的当前目标亮度（只读）。" : "Target brightness of Bottom 2 CH0 (read-only).", "LightBrightness4") +
      kvRow("bright", zh ? "调试通道数" : "Debug channels",
        '<input id="dlShowChannels" type="number" min="1" max="16" step="1" placeholder="—" />', true,
        zh ? "仅影响本页右侧「通道表」与通道下拉显示数量（1～16），不写入数据库。" : "UI-only channel count in Channels tab (1–16).", "") +
      '</tbody></table></div></div>' +
      '<div class="dl-kv-desc" id="dlKvDesc">' + (zh ? "点击参数行查看说明" : "Select a row to view description") + "</div>" +
      "</section></aside>" +

      '<section class="dl-main">' +
      '<div class="dl-tests">' +
      '<button type="button" class="dl-btn primary compact" data-act="allOn">' + (zh ? "全部开灯" : "All on") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="allOff">' + (zh ? "全部关灯" : "All off") + "</button>" +
      '<label class="dl-field"><span>' + (zh ? "通道" : "CH") + "</span>" +
      '<select id="dlQuickCh"><option value="0">0</option></select></label>' +
      '<button type="button" class="dl-btn ok compact" data-act="chOn">' + (zh ? "开灯" : "On") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="chOff">' + (zh ? "关灯" : "Off") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="reset">' + (zh ? "复位" : "Reset") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="restore">' + (zh ? "恢复" : "Restore") + "</button>" +
      "</div>" +

      '<section class="dl-detail">' +
      '<div class="dl-tabs">' +
      '<button type="button" class="on" data-tab="channels">' + (zh ? "通道表" : "Channels") + "</button>" +
      '<button type="button" data-tab="probe">' + (zh ? "探测帧" : "Probe") + "</button>" +
      '<button type="button" data-tab="notes">' + (zh ? "调试说明" : "Notes") + "</button>" +
      "</div>" +
      '<div class="dl-panel" data-panel="notes" hidden>' +
      (zh
        ? '<div class="dl-notes">' +
          '<div class="dl-notes-sec"><h3>四路分别存哪一组</h3><ul>' +
          '<li title="LightPortName / LightPortNameTwo / LightDeviceType / LightBaudRate"><strong>1 顶光 / 2 顶光2</strong>：保存串口、控制器类型和波特率。</li>' +
          '<li title="LightPortNameBottomOne / LightPortNameBottomTwo / LightBottomDeviceType / LightBaudRateBottom"><strong>3 底光 / 4 底光2</strong>：保存另一组串口、控制器类型和波特率。</li>' +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>' + (o.lockWordop ? "沃德普控制器行为" : "控制器与装配") + "</h3><ul>" +
          (o.lockWordop
            ? '<li title="2">本页锁定控制器类型为沃德普。要换型号，请用「串口光源」页。</li>' +
              "<li>驱动打开串口固定 19200。沃德普关掉一路时，默认先复位整机。</li>"
            : "<li>类型在程序启动时决定。沃德普和海康会装配。辰科和众智可以保存，但不会装配。</li>" +
              "<li>V1 只创建 <strong>1 号</strong>光源。</li>") +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>开关与调试行为</h3><ul>' +
          "<li><strong>打开</strong>：找到设备后接口固定返回成功，不代表串口一定已经打开。请看左侧状态点和摘要。</li>" +
          "<li><strong>关闭</strong>：先关灯，再释放串口。</li>" +
          '<li title="LightBrightness / IsEnableLightSet"><strong>亮度与测试</strong>：只有通道 0 会写入亮度。本页开关灯测试不受「启用光源设置」限制。</li>' +
          "</ul></div></div>"
        : '<div class="dl-notes">' +
          '<div class="dl-notes-sec"><h3>Config keys</h3><ul>' +
          '<li><strong>1–2 Top</strong>: saves <code>LightPortName</code> / <code>LightPortNameTwo</code>, <code>LightDeviceType</code>, <code>LightBaudRate</code>.</li>' +
          '<li><strong>3–4 Bottom</strong>: saves <code>LightPortNameBottomOne</code> / <code>LightPortNameBottomTwo</code>, <code>LightBottomDeviceType</code>, <code>LightBaudRateBottom</code>.</li>' +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>' + (o.lockWordop ? "Wordop behavior" : "Controller &amp; startup") + "</h3><ul>" +
          (o.lockWordop
            ? "<li>Locked to controller type <code>2 Wordop</code>; use Serial Light to switch models.</li>" +
              "<li>Opens at fixed <code>19200</code> baud; Wordop resets the controller before turning off a channel by default.</li>"
            : "<li>Controller type is resolved at startup (<code>2 Wordop</code>, <code>4 HK</code>).</li>" +
              "<li>V1 creates device <strong>1</strong> only.</li>") +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>Open, close &amp; test</h3><ul>' +
          "<li><strong>Open</strong>: returns success if the device exists, even if the port stayed closed.</li>" +
          "<li><strong>Close</strong>: turns lights off first, then releases the port.</li>" +
          '<li><strong>Brightness</strong>: only CH0 saves to <code>LightBrightness</code>; test buttons ignore <code>IsEnableLightSet</code>.</li>' +
          "</ul></div></div>") +
      "</div>" +
      '<div class="dl-panel" data-panel="channels">' +
      '<div class="dl-table-wrap"><table class="dl-table"><thead><tr>' +
      "<th>" + (zh ? "通道" : "Channel") + "</th><th>" + (zh ? "当前亮度" : "Current") + "</th><th>" +
      (zh ? "目标亮度" : "Target") + "</th><th>" + (zh ? "操作" : "Actions") + "</th>" +
      '</tr></thead><tbody id="dlChannelBody"><tr><td colspan="4" class="dl-hint">' +
      (zh ? "加载中…" : "Loading…") + "</td></tr></tbody></table></div>" +
      "</div>" +
      '<div class="dl-panel" data-panel="probe" hidden>' +
      '<div id="dlProbe">' +
      '<div class="dl-grid">' +
      card(zh ? "探测结果" : "Result", "probeStatus") +
      card(zh ? "探测方式" : "Via", "probeVia") +
      card(zh ? "发送帧" : "Sent", "probeSent", "font-family:Consolas,monospace;font-size:12px") +
      card(zh ? "应答" : "Reply", "probeReply", "font-family:Consolas,monospace;font-size:12px") +
      "</div>" +
      '<p class="dl-msg" id="probeErr"></p>' +
      '<p class="dl-hint">' + (zh ? "尚未探测。用左侧「探测」。设备已占用串口时走设备线程，否则按所选波特率独立打开。" : "No probe yet. Use Probe on the left. A busy port uses the device thread.") + "</p>" +
      "</div></div>" +
      "</section>" +

      '<footer class="dl-logbar">' +
      '<div class="dl-loghead"><span>' + (zh ? "调试日志" : "Log") + "</span>" +
      '<button type="button" class="dl-btn compact" data-act="copyLog">' + (zh ? "复制" : "Copy") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="clearLog">' + (zh ? "清空" : "Clear") + "</button>" +
      '<span class="dl-logmeta">' +
      '<select id="dlPoll" aria-label="' + (zh ? "轮询" : "Poll") + '">' +
      '<option value="0">' + (zh ? "暂停" : "Pause") + "</option>" +
      '<option value="1000">1s</option><option value="2000" selected>2s</option><option value="5000">5s</option>' +
      "</select>" +
      '<button type="button" class="dl-btn compact" data-act="refresh">' + (zh ? "刷新" : "Refresh") + "</button>" +
      '<span id="dlLastUpdate">—</span></span></div>' +
      '<div class="dl-log dl-log-box"><table class="dl-log-table"><thead><tr>' +
      '<th class="dl-log-lv">' + (zh ? "类别" : "Level") + "</th>" +
      '<th class="dl-log-tm">' + (zh ? "时间" : "Time") + "</th>" +
      '<th class="dl-log-msg">' + (zh ? "消息" : "Message") + "</th>" +
      '</tr></thead><tbody id="dlLog"></tbody></table></div>' +
      "</footer></section></div>"
    );
  }

  function mountSerial(opts) {
    const o = opts || {};
    const zh = isZh();
    const root = document.getElementById(o.mount || "lightApp");
    if (!root) return;

    root.innerHTML = serialHtml(o);

    const $ = function (id) {
      return document.getElementById(id);
    };
    function paintLightHints(scope) {
      if (!scope) return;
      scope.querySelectorAll(".dl-kvtable tr[data-kv]").forEach(function (row) {
        const cell = row.querySelector("td.k");
        if (!cell) return;
        const desc = (row.getAttribute("data-desc") || "").replace(/\s+/g, " ").trim();
        const needRestart =
          row.getAttribute("data-restart") === "1" ||
          /重启生效|需重启|需要重启|启动时决定/.test(desc);
        if (needRestart && !cell.querySelector(".dl-restart-badge")) {
          const badge = document.createElement("span");
          badge.className = "dl-restart-badge";
          badge.textContent = isZh() ? "需重启" : "Restart";
          const h = cell.querySelector(".dl-k-hint");
          if (h) cell.insertBefore(badge, h);
          else cell.appendChild(badge);
        }
        if (desc && !cell.querySelector(".dl-k-hint")) {
          const hint = document.createElement("span");
          hint.className = "dl-k-hint";
          hint.textContent = desc.length > 64 ? desc.slice(0, 64) + "…" : desc;
          hint.title = desc;
          cell.appendChild(hint);
        }
      });
    }

    function wireLogCollapse(scope, pageKey) {
      if (!scope) return;
      const bar = scope.querySelector(".dl-logbar");
      if (!bar) return;
      const head = bar.querySelector(".dl-loghead");
      if (!head || head.querySelector('[data-act="toggleDlLog"]')) return;
      const storeKey = "dbg-dl-log-collapsed:" + pageKey;
      const latest = document.createElement("span");
      latest.className = "dl-log-latest";
      const meta = head.querySelector(".dl-logmeta");
      if (meta) head.insertBefore(latest, meta);
      else head.appendChild(latest);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dl-btn compact";
      btn.setAttribute("data-act", "toggleDlLog");
      const zhFlag = isZh();
      function sync(c) {
        bar.classList.toggle("is-collapsed", c);
        btn.textContent = c ? (zhFlag ? "展开" : "Show") : (zhFlag ? "收起" : "Hide");
      }
      let collapsed = false;
      try { collapsed = sessionStorage.getItem(storeKey) === "1"; } catch (_) { /* ignore */ }
      sync(collapsed);
      if (meta) meta.appendChild(btn);
      else head.appendChild(btn);
      btn.addEventListener("click", function () {
        collapsed = !bar.classList.contains("is-collapsed");
        sync(collapsed);
        try { sessionStorage.setItem(storeKey, collapsed ? "1" : "0"); } catch (_) { /* ignore */ }
      });
      const tbody = bar.querySelector("#dlLog");
      if (tbody && window.MutationObserver) {
        new MutationObserver(function () {
          const first = tbody.querySelector("tr");
          if (!first) { latest.textContent = ""; return; }
          const lv = first.querySelector(".dl-log-lv");
          const tm = first.querySelector(".dl-log-tm");
          const ms = first.querySelector(".dl-log-msg");
          const parts = [];
          if (lv) parts.push("[" + lv.textContent.trim() + "]");
          if (tm) parts.push(tm.textContent.trim());
          if (ms) parts.push(ms.textContent.trim());
          latest.textContent = parts.length ? parts.join(" ") : first.textContent.replace(/\s+/g, " ").trim();
          latest.title = latest.textContent;
        }).observe(tbody, { childList: true });
      }
    }

    function cleanLightRowLabel(row) {
      const nameEl = row ? row.querySelector("td.k") : null;
      if (!nameEl) return "";
      const c = nameEl.cloneNode(true);
      c.querySelectorAll(".dl-k-hint, .dl-restart-badge").forEach(function (n) { n.remove(); });
      return c.textContent.trim();
    }

    function bindLightTabMemory(scope, pageKey, tabSwitchFn) {
      const sk = "dbg-dl-tab:" + pageKey;
      try {
        const saved = sessionStorage.getItem(sk);
        if (saved && scope.querySelector('[data-tab="' + saved + '"]')) {
          tabSwitchFn(saved);
        }
      } catch (_) { /* ignore */ }
      scope.querySelectorAll("[data-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          try { sessionStorage.setItem(sk, b.getAttribute("data-tab") || ""); } catch (_) { /* ignore */ }
        });
      });
    }

    const log = makeLogger($("dlLog"));

    let status = {};
    let selectedDevId = 1;
    let channelCount = 1;
    let renderedCount = 0;
    let selectCount = 0;
    let prevOpen = null;

    function devId() {
      return selectedDevId;
    }

    function updateTreeNode(id, isOpen, err, port) {
      const dot = $("dlTreeDot" + id);
      if (dot) dot.className = "dl-dot" + (isOpen ? " ok" : err ? " bad" : "");
      const p = $("dlTreePort" + id);
      if (p && port !== undefined) p.textContent = port || "—";
    }

    function applyStatus(d, gv) {
      status = d || {};
      const name = status.name || "devlight" + devId();
      const prefix = "devices." + name + ".";
      const isOpen = !!status.isOpen;
      const isValid = !!status.isValid;
      const port = status.portname || gv[prefix + "portname"] || "";
      const err = status.lastError || gv[prefix + "lastError"] || "";
      const active = parseInt(status.activeChannelCount, 10);
      const activeCount = Math.max(1, Math.min(16, isNaN(active) ? 1 : active));
      const shownRaw = $("dlShowChannels") ? parseInt($("dlShowChannels").value, 10) : NaN;
      channelCount = shownRaw >= 1 && shownRaw <= 16 ? shownRaw : activeCount;

      const stateEl = $("dlConnState");
      if (stateEl) {
        stateEl.textContent = isOpen ? (zh ? "已连接" : "Open") : err ? (zh ? "异常" : "Error") : (zh ? "未连接" : "Closed");
        stateEl.className = "dl-conn-state" + (isOpen ? " ok" : err ? " err" : "");
      }
      const sumEl = $("dlConnSummary");
      if (sumEl) {
        const parts = [port || "—", activeCount + (zh ? " 路" : " ch")];
        if (!isValid) parts.push(zh ? "串口无效" : "invalid");
        if (err) parts.push(err);
        sumEl.textContent = parts.join(" · ");
        sumEl.className = "dl-conn-summary" + (err || !isValid ? " err" : "");
        sumEl.title = err || "";
      }
      setConnChrome(isOpen, !!err);
      updateTreeNode(devId(), isOpen, !!err, port);

      const isStrobe = String(status.type || "").indexOf("devlight3") === 0;
      $("dlStrobeWarn").hidden = !isStrobe;
      $("cfgFixed").textContent = isStrobe ? "38400" : "19200";

      if (prevOpen !== null && prevOpen !== isOpen) {
        log(isOpen ? (zh ? "串口已打开" : "Port opened") : (zh ? "串口已关闭" : "Port closed"), isOpen ? "ok" : "info");
      }
      prevOpen = isOpen;
      $("dlLastUpdate").textContent = fmtTime();
    }

    function applyStatusError(text) {
      status = {};
      channelCount = 1;
      renderedCount = 0;
      selectCount = 0;
      $("dlChannelBody").innerHTML =
        '<tr><td colspan="4" class="dl-msg err">' + esc(text) + "</td></tr>";
      const stateEl = $("dlConnState");
      if (stateEl) {
        stateEl.textContent = zh ? "异常" : "Error";
        stateEl.className = "dl-conn-state err";
      }
      const sumEl = $("dlConnSummary");
      if (sumEl) {
        sumEl.textContent = text;
        sumEl.className = "dl-conn-summary err";
        sumEl.title = text;
      }
      $("dlStrobeWarn").hidden = true;
      setConnChrome(false, true);
      updateTreeNode(devId(), false, true);
    }

    function setConnChrome(isOpen, err) {
      const dot = $("dlConnDot");
      if (dot) dot.className = "dl-dot" + (isOpen ? " ok" : err ? " bad" : "");
      ["allOn", "allOff", "chOn", "chOff", "reset", "restore"].forEach(function (act) {
        root.querySelectorAll('[data-act="' + act + '"]').forEach(function (btn) {
          btn.disabled = !isOpen;
        });
      });
    }

    function showTab(name) {
      root.querySelectorAll("[data-tab]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-tab") === name);
      });
      root.querySelectorAll("[data-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-panel") !== name;
      });
    }

    function rowDbKey(row) {
      if (!row) return "";
      const kind = row.getAttribute("data-dbkey-kind");
      if (kind) return configKeys(devId())[kind] || "";
      return row.getAttribute("data-dbkey") || "";
    }

    function selectKvRow(row) {
      root.querySelectorAll(".dl-kvtable tr.on").forEach(function (r) { r.classList.remove("on"); });
      const descEl = $("dlKvDesc");
      if (!row) {
        if (descEl) descEl.textContent = zh ? "点击参数行查看说明" : "Select a row to view description";
        return;
      }
      row.classList.add("on");
      if (descEl) {
        const name = cleanLightRowLabel(row);
        const dbKey = rowDbKey(row);
        const desc = row.getAttribute("data-desc") || "—";
        descEl.innerHTML =
          '<div class="dl-kv-meta">' +
          (name ? "<strong>" + esc(name) + "</strong>" : "") +
          (dbKey ? "<code>" + esc(dbKey) + "</code>" : '<span class="dl-kv-nokey">' + (zh ? "无数据库键" : "no DB key") + "</span>") +
          "</div><div>" + esc(desc) + "</div>";
      }
    }

    function showGroup(name) {
      root.querySelectorAll("[data-kvgroup]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-kvgroup") === name);
      });
      let firstRow = null;
      root.querySelectorAll("[data-kv]").forEach(function (row) {
        const hide = row.getAttribute("data-kv") !== name;
        row.hidden = hide;
        if (!hide && !firstRow) firstRow = row;
      });
      selectKvRow(firstRow);
    }

    function applyBrightnessOverview(b) {
      const map = { ovB1: "LightBrightness", ovB2: "LightBrightness2", ovB3: "LightBrightness3", ovB4: "LightBrightness4" };
      Object.keys(map).forEach(function (id) {
        const el = $(id);
        if (!el) return;
        const v = b && b[map[id]];
        el.textContent = v != null && v !== "" ? String(v) : "—";
      });
    }

    async function refreshStatus(silent) {
      const id = devId();
      try {
        const pair = await Promise.all([
          getJson("/devices/light/status", { id: id }),
          getJson("/plc/light/brightness/get").catch(function () { return {}; }),
        ]);
        const d = pair[0];
        applyBrightnessOverview(pair[1]);
        const name = d.name || "devlight" + id;
        let gv = {};
        try {
          gv = (await getJson("/realtime/globalvars", { filterstr: "devices." + name + "." })) || {};
        } catch (_) {
          gv = {};
        }
        applyStatus(d, gv);
        renderChannels(gv);
        syncChannelSelect();
        if (!silent) log(zh ? "状态已刷新" : "Status refreshed", "ok");
        return d;
      } catch (e) {
        applyStatusError(msg(e));
        if (!silent) {
          log((zh ? "刷新失败：" : "Refresh failed: ") + msg(e), "err");
          toast(msg(e));
        }
        throw e;
      }
    }

    function laterRefresh(ms) {
      setTimeout(function () {
        refreshStatus(true).catch(function () {});
      }, ms != null ? ms : 300);
    }

    // ── 通道表 ──
    function applyChannelBrightness(ch, value) {
      if (isNaN(value) || value < 0 || value > 255) {
        log((zh ? "无效亮度：" : "Invalid brightness: ") + String(value), "err");
        toast(zh ? "亮度需在 0–255" : "Brightness must be 0-255");
        return Promise.resolve();
      }
      const active = parseInt(status.activeChannelCount, 10);
      const held = !isNaN(active) && ch >= active;
      return runAction((zh ? "CH" + ch + " 亮度 → " : "CH" + ch + " brightness -> ") + value +
        (held ? (zh ? "。通道不小于活跃数，发送循环不会发出" : ". Above the active count, so it is not sent") : ""), function () {
        return getJson("/devices/light/brightness", { id: devId(), value: value, channel: ch });
      }, 400);
    }

    function buildChannelRows(gv) {
      const name = status.name || "devlight" + devId();
      const prefix = "devices." + name + ".brightness";
      const rows = [];
      for (let i = 0; i < channelCount; i++) {
        const cur = gv[prefix + i];
        const num = cur != null && cur !== "" && !isNaN(parseInt(cur, 10))
          ? Math.max(0, Math.min(255, parseInt(cur, 10)))
          : 0;
        rows.push(
          "<tr>" +
            '<td class="dl-mono">CH' + i + "</td>" +
            '<td class="dl-mono" id="dlChCur' + i + '">' + (cur != null && cur !== "" ? esc(cur) : "—") + "</td>" +
            '<td><div class="dl-bright-ctl">' +
            '<input type="range" id="dlChRange' + i + '" data-ch="' + i + '" min="0" max="255" step="1" value="' + num + '" />' +
            '<input type="number" id="dlChVal' + i + '" data-ch="' + i + '" min="0" max="255" step="1" value="' + num + '" />' +
            "</div></td>" +
            '<td><div class="dl-actions">' +
            '<button type="button" class="dl-btn compact" data-act="chSet" data-ch="' + i + '">' + (zh ? "设置" : "Set") + "</button>" +
            '<button type="button" class="dl-btn ok compact" data-act="chOnCh" data-ch="' + i + '">' + (zh ? "开" : "On") + "</button>" +
            '<button type="button" class="dl-btn danger compact" data-act="chOffCh" data-ch="' + i + '">' + (zh ? "关" : "Off") + "</button>" +
            "</div></td>" +
          "</tr>"
        );
      }
      const tbody = $("dlChannelBody");
      tbody.innerHTML = rows.join("");
      tbody.querySelectorAll('input[type="range"]').forEach(function (rng) {
        const ch = parseInt(rng.getAttribute("data-ch"), 10);
        rng.addEventListener("input", function () {
          const numEl = $("dlChVal" + ch);
          if (numEl) numEl.value = rng.value;
        });
        rng.addEventListener("change", function () {
          applyChannelBrightness(ch, parseInt(rng.value, 10));
        });
      });
      tbody.querySelectorAll('input[type="number"]').forEach(function (numEl) {
        const ch = parseInt(numEl.getAttribute("data-ch"), 10);
        numEl.addEventListener("input", function () {
          const v = parseInt(numEl.value, 10);
          const rng = $("dlChRange" + ch);
          if (rng && !isNaN(v)) rng.value = String(Math.max(0, Math.min(255, v)));
        });
      });
    }

    function renderChannels(gv) {
      if (renderedCount !== channelCount) {
        buildChannelRows(gv || {});
        renderedCount = channelCount;
        return;
      }
      const name = status.name || "devlight" + devId();
      const prefix = "devices." + name + ".brightness";
      for (let i = 0; i < channelCount; i++) {
        const cell = $("dlChCur" + i);
        if (!cell) continue;
        const cur = gv[prefix + i];
        cell.textContent = cur != null && cur !== "" ? String(cur) : "—";
      }
    }

    function syncChannelSelect() {
      const sel = $("dlQuickCh");
      if (!sel || selectCount === channelCount) return;
      const cur = sel.value;
      const opts = [];
      for (let i = 0; i < channelCount; i++) opts.push('<option value="' + i + '">CH ' + i + "</option>");
      sel.innerHTML = opts.join("");
      if (cur !== "" && parseInt(cur, 10) < channelCount) sel.value = cur;
      selectCount = channelCount;
    }

    // ── 串口配置 ──
    function ensurePortOption(port, selectId) {
      if (!port) return;
      const sel = $(selectId || "dlPort");
      const exists = Array.prototype.some.call(sel.options, function (op) {
        return op.value === port;
      });
      if (!exists) {
        const op = document.createElement("option");
        op.value = port;
        op.textContent = port;
        sel.appendChild(op);
      }
    }

    async function loadPorts() {
      try {
        const data = await getJson("/devices/light/ports");
        const list = (data && data.ports) || [];
        const cur = $("dlPort").value;
        const opts = ['<option value="">' + (zh ? "（未配置）" : "(none)") + "</option>"];
        list.forEach(function (p) {
          const name = p.portName || "";
          const desc = p.description || p.manufacturer || "";
          opts.push('<option value="' + esc(name) + '">' + esc(name + (desc ? " · " + desc : "")) + "</option>");
        });
        $("dlPort").innerHTML = opts.join("");
        if (cur) ensurePortOption(cur);
        $("dlPort").value = cur || "";
      } catch (e) {
        log((zh ? "读取串口失败：" : "List ports failed: ") + msg(e), "err");
      }
    }

    function renderConfigCards(port, type, baud) {
      if ($("cfgPort")) $("cfgPort").textContent = port || (zh ? "未配置" : "none");
      if ($("cfgType")) $("cfgType").textContent = TYPE_LABEL[type] || String(type || "—");
      if ($("cfgBaud")) $("cfgBaud").textContent = baud || "—";
      if ($("cfgFixed")) $("cfgFixed").textContent = String(status.type || "").indexOf("devlight3") === 0 ? "38400" : "19200";
    }

    async function loadConfig() {
      const k = configKeys(devId());
      try {
        const vals = await Promise.all([
          getJson("/settings/advanced/get", { key: k.port }).catch(function () { return {}; }),
          getJson("/settings/advanced/get", { key: k.type }).catch(function () { return {}; }),
          getJson("/settings/advanced/get", { key: k.baud }).catch(function () { return {}; }),
        ]);
        const port = advVal(vals[0]);
        const type = o.lockWordop ? "2" : (advVal(vals[1]) || "2");
        const baud = advVal(vals[2]) || "19200";
        ensurePortOption(port);
        $("dlPort").value = port || "";
        const typeSel = $("dlDevType");
        if (!o.lockWordop && !typeSel.querySelector('option[value="' + type + '"]')) {
          const op = document.createElement("option");
          op.value = type;
          op.textContent = TYPE_LABEL[type] || type;
          typeSel.appendChild(op);
        }
        typeSel.value = o.lockWordop ? "2" : type;
        $("dlBaud").value = baud;
        renderConfigCards(port, type, baud);
        log((zh ? "配置 " : "Config ") + k.port + "=" + (port || "-") + " " + k.type + "=" + type + " " + k.baud + "=" + baud, "info");
      } catch (e) {
        log((zh ? "读取配置失败：" : "Load config failed: ") + msg(e), "err");
      }
    }

    async function saveConfig() {
      const k = configKeys(devId());
      const port = ($("dlPort").value || "").trim();
      const type = $("dlDevType").value;
      const baud = $("dlBaud").value;
      if (!port) {
        toast(zh ? "请选择串口" : "Select a port");
        return;
      }
      try {
        await getJson("/settings/advanced/set", { key: k.port, val: port, remark: zh ? "光源串口" : "light port", source: "debug-light" });
        await getJson("/settings/advanced/set", { key: k.type, val: type, remark: zh ? "光源控制器类型" : "light controller type", source: "debug-light" });
        await getJson("/settings/advanced/set", { key: k.baud, val: baud, remark: zh ? "光源波特率" : "light baud", source: "debug-light" });
        await getJson("/settings/reload").catch(function () { return null; });
        renderConfigCards(port, type, baud);
        log((zh ? "已保存串口参数：" : "Config saved: ") + port + " · " + (TYPE_LABEL[type] || type) + " · " + baud, "ok");
        toast(zh ? "已保存。端口名重新打开串口才换。类型要重启才换控制器。已装配控制器仍固定 19200。下拉波特率只在串口空闲的探测里使用" : "Saved. Reopen for the port name. Restart to change type. Assembled controllers stay at 19200. The selected baud is used only when probing a free port");
      } catch (e) {
        log((zh ? "保存失败：" : "Save failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    // ── 端口探测 ──
    async function doProbe() {
      const id = devId();
      const port = ($("dlPort").value || "").trim() || status.portname || "";
      const type = $("dlDevType").value;
      const baud = $("dlBaud").value;
      if (!port) {
        toast(zh ? "请先选择串口" : "Select a port first");
        return;
      }
      log((zh ? "端口探测 " : "Probe ") + port + " type=" + type + " baud=" + baud + " …", "info");
      try {
        const q = await getRaw("/devices/light/porttest", { id: id, port: port, type: type, baud: baud });
        renderProbe(q);
      } catch (e) {
        renderProbe({ success: false, error: msg(e) });
      }
    }

    function renderProbe(q) {
      const ok = q && q.success !== false;
      $("dlProbe").hidden = false;
      $("probeStatus").innerHTML = ok ? '<span class="dl-badge ok">OK</span>' : '<span class="dl-badge bad">FAIL</span>';
      $("probeVia").textContent = q && q.via === "device" ? (zh ? "设备串口" : "device port") : zh ? "独立探测" : "standalone";
      $("probeSent").textContent = (q && q.sent) || "—";
      $("probeReply").textContent = (q && q.reply) || (zh ? "（无应答）" : "(no reply)");
      $("probeErr").className = "dl-msg " + (ok ? "ok" : "err");
      $("probeErr").textContent = (q && q.error) || "";
      $("card-probeStatus").classList.toggle("ok", ok);
      $("card-probeStatus").classList.toggle("warn", !ok);
      if (ok) log((zh ? "探测成功，应答：" : "Probe OK, reply: ") + ((q && q.reply) || "-"), "ok");
      else log((zh ? "探测失败：" : "Probe failed: ") + ((q && q.error) || "-"), "err");
      showTab("probe");
    }

    // ── 动作 ──
    function channelOf(btn, fallbackId) {
      const v = btn && btn.getAttribute("data-ch");
      return v != null ? parseInt(v, 10) : parseInt($(fallbackId || "dlQuickCh").value, 10) || 0;
    }

    async function runAction(label, fn, delay) {
      try {
        await fn();
        log(label, "ok");
        toast(label);
        laterRefresh(delay != null ? delay : 300);
      } catch (e) {
        log(label + " " + (zh ? "失败：" : "failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    async function saveParams() {
      const port = ($("dlPort").value || "").trim();
      const type = $("dlDevType").value;
      const baud = $("dlBaud").value;
      const len = parseInt($("swAutoLen").value, 10);
      const settle = parseInt($("swSettle").value, 10);
      if (!len || len < 1 || len > 9999) {
        toast(zh ? "调光长度需在 1～9999 米" : "Length must be 1–9999 m");
        return;
      }
      if (isNaN(settle) || settle < 0 || settle > 5000) {
        toast(zh ? "等待需在 0～5000 ms" : "Settle must be 0–5000 ms");
        return;
      }
      const activeGroup = root.querySelector("[data-kvgroup].on");
      const isConnGroup = activeGroup && activeGroup.getAttribute("data-kvgroup") === "conn";
      if (isConnGroup && !port) {
        toast(zh ? "请选择串口" : "Select a port");
        return;
      }
      try {
        const reqs = [];
        if (port) {
          const k = configKeys(devId());
          reqs.push(
            getJson("/settings/advanced/set", { key: k.port, val: port, remark: zh ? "光源串口" : "light port", source: "debug-light" }),
            getJson("/settings/advanced/set", { key: k.type, val: type, remark: zh ? "光源控制器类型" : "light controller type", source: "debug-light" }),
            getJson("/settings/advanced/set", { key: k.baud, val: baud, remark: zh ? "光源波特率" : "light baud", source: "debug-light" })
          );
        }
        reqs.push(
          getJson("/settings/advanced/set", { key: "IsEnableLightSet", val: $("swEnableLightSet").checked ? "1" : "0", remark: "是否启用光源设置" }),
          getJson("/settings/advanced/set", { key: "SyncHardwareState", val: $("swSyncHw").checked ? "1" : "0", remark: "开检前同步光源控制器硬件状态 0:否 1:是" }),
          getJson("/settings/advanced/set", { key: "LightOpenSettleMs", val: String(settle), remark: "打开光源后等待串口命令生效再继续，单位ms" }),
          getJson("/settings/advanced/set", { key: "IsAutoAdjustBrightnessMode", val: $("swAutoBright").checked ? "1" : "0", remark: "是否启用自动调光" }),
          getJson("/settings/advanced/set", { key: "AutoAdjustBrightnessLength", val: String(len), remark: "自动调整亮度长度 单位m" }),
          getJson("/settings/advanced/set", { key: "AutoAdjustBrightnessTask", val: $("swAutoTask").value === "2" ? "2" : "1", remark: "自动亮度调节任务" }),
          getJson("/settings/advanced/set", { key: "AutoAdjustBrightness_EnableLight", val: $("swAutoLight").checked ? "1" : "0", remark: "自动亮度调节是否调整光源，0：否 1：是" }),
          getJson("/settings/advanced/set", { key: "AutoAdjustBrightness_EnableCamera", val: $("swAutoCam").checked ? "1" : "0", remark: "自动亮度调节是否调整相机，0：否 1：是" })
        );
        await Promise.all(reqs);
        await getJson("/settings/reload").catch(function () { return null; });
        if (port) renderConfigCards(port, type, baud);
        log(zh ? "参数已保存" : "Parameters saved", "ok");
        toast(zh ? "参数已保存" : "Parameters saved");
      } catch (e) {
        log((zh ? "保存失败：" : "Save failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    bindClick(root, {
      loadPorts: loadPorts,
      reloadConfig: function () {
        return loadConfig().then(loadPorts);
      },
      saveConfig: saveConfig,
      saveParams: saveParams,
      refresh: function () {
        return refreshStatus(false);
      },
      open: async function () {
        const wasOpen = !!status.isOpen;
        try {
          await getJson("/devices/light/turnon", { id: devId() });
          const d = await refreshStatus(true);
          const open = !!(d && d.isOpen);
          const err = (d && d.lastError) || "";
          let text;
          if (!open) text = (zh ? "已调用打开，串口没有打开" : "Open was called, but the port is closed") + (err ? "：" + err : "");
          else if (wasOpen) text = zh ? "串口本来就开着，这次没有重新探测" : "Port was already open; no new probe";
          else if (err) text = (zh ? "串口已打开，探测或开灯有错误：" : "Port opened, with an error: ") + err;
          else text = zh ? "串口已打开，并已对活跃通道开灯" : "Port opened and active channels turned on";
          log(text, open ? "ok" : "err");
          toast(text);
        } catch (e) {
          log((zh ? "打开失败：" : "Open failed: ") + msg(e), "err");
          toast(msg(e));
        }
      },
      close: async function () {
        if (!window.confirm(zh ? "关闭串口会先关灯再释放串口，确认？" : "Closing turns lights off and releases the port. Continue?")) return;
        try {
          await getJson("/devices/light/turnoff", { id: devId() });
          const d = await refreshStatus(true);
          const open = !!(d && d.isOpen);
          const text = open
            ? (zh ? "已调用关闭，串口仍开着" : "Close was called, but the port is still open")
            : (zh ? "已关闭。先关灯再释放串口" : "Closed. Lights off, then the port is released");
          log(text, open ? "err" : "ok");
          toast(text);
        } catch (e) {
          log((zh ? "关闭失败：" : "Close failed: ") + msg(e), "err");
          toast(msg(e));
        }
      },
      tryconnect: async function () {
        try {
          await getJson("/devices/light/tryconnect", { id: devId() });
          await new Promise(function (r) { setTimeout(r, 500); });
          const d = await refreshStatus(true);
          const err = (d && d.lastError) || "";
          const open = !!(d && d.isOpen);
          if (!open) log(zh ? "测试连接没有打开串口。串口未开时只记下错误" : "Test connect does not open the port", "err");
          else if (err) log((zh ? "已发送读通道 0 的帧，设备报错 " : "Channel 0 read sent, error ") + err, "err");
          else log(zh ? "串口已开，读通道 0 有应答。海康也发这一帧" : "Port was open and channel 0 replied. HK uses the same frame", "ok");
        } catch (e) {
          log((zh ? "测试连接失败：" : "Connect test failed: ") + msg(e), "err");
          toast(msg(e));
        }
      },
      probe: doProbe,
      allOn: function () {
        return runAction(zh ? "已对每个活跃通道调用开。海康每次都是整机开" : "On called once per active channel. HK turns the whole controller on each time", function () {
          return getJson("/devices/light/all", { id: devId(), status: 1 });
        }, 400);
      },
      allOff: function () {
        if (!window.confirm(zh ? "对每个活跃通道调用关？沃德普缺省会在每一路之前复位整机。海康每次都是整机关。" : "Call off once per active channel? Wordop resets the controller before each channel by default. HK turns the whole controller off each time.")) return;
        return runAction(zh ? "已对每个活跃通道调用关" : "Off called once per active channel", function () {
          return getJson("/devices/light/all", { id: devId(), status: 0 });
        }, 400);
      },
      chOn: function () {
        const ch = channelOf(null, "dlQuickCh");
        return sendChannel(ch, 1);
      },
      chOff: function () {
        const ch = channelOf(null, "dlQuickCh");
        return sendChannel(ch, 0);
      },
      chOnCh: function (btn) {
        return sendChannel(channelOf(btn), 1);
      },
      chOffCh: function (btn) {
        return sendChannel(channelOf(btn), 0);
      },
      chSet: function (btn) {
        const ch = channelOf(btn);
        const input = $("dlChVal" + ch);
        const value = input ? parseInt(input.value, 10) : NaN;
        return applyChannelBrightness(ch, value);
      },
      reset: function () {
        if (!window.confirm(zh ? "确认复位光源控制器？" : "Reset light controller?")) return;
        return runAction(zh ? "已排队复位。接口不等待帧是否发出" : "Reset queued. The API does not wait for the frame", function () {
          return getJson("/devices/light/reset", { id: devId() });
        }, 700);
      },
      restore: function () {
        return runAction(zh ? "已排队恢复。到设备线程后才看复位应答，重发的是内存亮度" : "Restore queued. Replay uses in-memory brightness after the reset reply", function () {
          return getJson("/devices/light/restore", { id: devId() });
        }, 700);
      },
      clearLog: function () {
        $("dlLog").innerHTML = "";
      },
      copyLog: function () {
        const text = $("dlLog") ? $("dlLog").innerText : "";
        if (navigator.clipboard && text) navigator.clipboard.writeText(text).then(function () { toast(zh ? "已复制日志" : "Log copied"); });
      },
    });

    function sendChannel(ch, statusValue) {
      return runAction(
        (zh
          ? "CH" + ch + (statusValue ? " 已调用开。海康忽略通道，整机开。" : " 已调用关。沃德普缺省先复位整机。海康忽略通道，整机关。")
          : "CH" + ch + (statusValue ? " on called" : " off called")),
        function () {
          return getJson("/devices/light/channel", { id: devId(), channel: ch, status: statusValue });
        },
        400
      );
    }

    root.querySelectorAll("#dlDevTree [data-dev]").forEach(function (node) {
      node.addEventListener("click", function () {
        const nextId = parseInt(node.getAttribute("data-dev"), 10) || 1;
        if (nextId === selectedDevId) return;
        selectedDevId = nextId;
        root.querySelectorAll("#dlDevTree [data-dev]").forEach(function (n) {
          const on = n === node;
          n.classList.toggle("on", on);
          n.setAttribute("aria-selected", on ? "true" : "false");
        });
        renderedCount = 0;
        selectCount = 0;
        prevOpen = null;
        selectKvRow(root.querySelector(".dl-kvtable tr.on"));
        refreshStatus(true).catch(function () {});
        loadConfig();
      });
    });
    $("dlShowChannels").addEventListener("change", function () {
      renderedCount = 0;
      selectCount = 0;
      refreshStatus(true).catch(function () {});
    });

    function saveLightAdv(key, val, remark, okText) {
      getJson("/settings/advanced/set", { key: key, val: val, remark: remark }).then(function () {
        return getJson("/settings/reload").catch(function () { return null; });
      }).then(function () {
        log(okText, "ok");
      }).catch(function (e) {
        log((zh ? "保存失败：" : "Save failed: ") + key + " " + msg(e), "err");
      });
    }
    $("swEnableLightSet").addEventListener("change", function () {
      const on = this.checked;
      saveLightAdv("IsEnableLightSet", on ? "1" : "0", "是否启用光源设置",
        on ? (zh ? "已启用光源设置" : "Light set enabled") : (zh ? "已关闭光源设置" : "Light set disabled"));
    });
    $("swAutoBright").addEventListener("change", function () {
      const on = this.checked;
      saveLightAdv("IsAutoAdjustBrightnessMode", on ? "1" : "0", "是否启用自动调光",
        on ? (zh ? "已启用自动调光" : "Auto brightness on") : (zh ? "已关闭自动调光" : "Auto brightness off"));
    });
    $("swAutoLen").addEventListener("change", function () {
      const n = parseInt(this.value, 10);
      if (!n || n < 1 || n > 9999) {
        log(zh ? "调光长度需在 1～9999 米" : "Length must be 1–9999 m", "err");
        return;
      }
      saveLightAdv("AutoAdjustBrightnessLength", String(n), "自动调整亮度长度 单位m",
        (zh ? "调光长度已保存 " : "Adjust length saved ") + n + " m");
    });
    getJson("/settings/advanced/get", { key: "IsEnableLightSet" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      $("swEnableLightSet").checked = av === "1" || av.toLowerCase() === "true";
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "IsAutoAdjustBrightnessMode" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      $("swAutoBright").checked = av === "1" || av.toLowerCase() === "true";
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "AutoAdjustBrightnessLength" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      if (av) $("swAutoLen").value = av;
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "AutoAdjustBrightnessTask" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      $("swAutoTask").value = av === "2" ? "2" : "1";
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "AutoAdjustBrightness_EnableLight" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      $("swAutoLight").checked = av === "" || av === "1" || av.toLowerCase() === "true";
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "AutoAdjustBrightness_EnableCamera" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      $("swAutoCam").checked = av === "1" || av.toLowerCase() === "true";
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "SyncHardwareState" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      $("swSyncHw").checked = av === "" || av === "1" || av.toLowerCase() === "true";
    }).catch(function () {});
    getJson("/settings/advanced/get", { key: "LightOpenSettleMs" }).then(function (a) {
      const av = a && a.KeyValue != null ? String(a.KeyValue).trim() : "";
      if (av) $("swSettle").value = av;
    }).catch(function () {});
    $("swSyncHw").addEventListener("change", function () {
      const on = this.checked;
      saveLightAdv("SyncHardwareState", on ? "1" : "0", "开检前同步光源控制器硬件状态 0:否 1:是",
        on ? (zh ? "开检将同步光源" : "Sync on") : (zh ? "开检不再同步光源" : "Sync off"));
    });
    $("swSettle").addEventListener("change", function () {
      const n = parseInt(this.value, 10);
      if (isNaN(n) || n < 0 || n > 5000) {
        log(zh ? "等待需在 0～5000 ms" : "Settle must be 0–5000 ms", "err");
        return;
      }
      saveLightAdv("LightOpenSettleMs", String(n), "打开光源后等待串口命令生效再继续，单位ms",
        (zh ? "开灯等待已保存 " : "Settle saved ") + n + " ms");
    });
    $("swAutoTask").addEventListener("change", function () {
      const v = this.value === "2" ? "2" : "1";
      saveLightAdv("AutoAdjustBrightnessTask", v, "自动亮度调节任务",
        (zh ? "调光任务已保存为 " : "Adjust task saved as ") + v + (zh ? "，重启后生效" : ", restart required"));
    });
    $("swAutoLight").addEventListener("change", function () {
      const on = this.checked;
      saveLightAdv("AutoAdjustBrightness_EnableLight", on ? "1" : "0", "自动亮度调节是否调整光源，0：否 1：是",
        (on ? (zh ? "任务 1 将调整光源" : "Task 1 will adjust light")
            : (zh ? "任务 1 不调整光源" : "Task 1 will not adjust light")) +
          (zh ? "，重启后生效" : ", restart required"));
    });
    $("swAutoCam").addEventListener("change", function () {
      const on = this.checked;
      saveLightAdv("AutoAdjustBrightness_EnableCamera", on ? "1" : "0", "自动亮度调节是否调整相机，0：否 1：是",
        (on ? (zh ? "任务 1 将调整曝光" : "Task 1 will adjust exposure")
            : (zh ? "任务 1 不调整曝光" : "Task 1 will not adjust exposure")) +
          (zh ? "，重启后生效" : ", restart required"));
    });

    root.querySelectorAll("[data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        showTab(b.getAttribute("data-tab"));
      });
    });
    root.querySelectorAll("[data-kvgroup]").forEach(function (b) {
      b.addEventListener("click", function () {
        showGroup(b.getAttribute("data-kvgroup"));
      });
    });
    root.querySelectorAll(".dl-kvtable tr").forEach(function (row) {
      row.addEventListener("click", function () {
        selectKvRow(row);
      });
    });
    selectKvRow(root.querySelector('.dl-kvtable tr[data-kv="conn"]'));
    paintLightHints(root);
    wireLogCollapse(root, o.lockWordop ? "wordop" : "serial");
    bindLightTabMemory(root, o.lockWordop ? "wordop" : "serial", showTab);

    loadPorts().then(loadConfig);
    [1, 2, 3, 4].forEach(function (id) {
      if (id === selectedDevId) return;
      getJson("/devices/light/status", { id: id }).then(function (d) {
        updateTreeNode(id, !!(d && d.isOpen), !!(d && d.lastError), d && d.portname);
      }).catch(function () {
        updateTreeNode(id, false, false, "");
      });
    });
    refreshStatus(true).catch(function () {});
    startPoll(function () {
      return refreshStatus(true);
    }, $("dlPoll"), 2000);
  }

  // ═══════════════════════════════════════════════════════════
  // 分时频闪（devlight3）
  // ═══════════════════════════════════════════════════════════
  function strobeHtml(o) {
    const zh = isZh();
    const title = esc(o.title || (zh ? "分时频闪光源调试" : "Strobe light debug"));
    return (
      '<div class="dl-shell dl-work">' +
      '<aside class="dl-col">' +
      '<section class="dl-conn">' +
      '<div class="dl-conn-h"><span class="dl-dot" id="dlConnDot"></span>' +
      '<h1 class="dl-title">' + title + '</h1>' +
      '<span class="dl-conn-state" id="dlConnState">' + (zh ? "未连接" : "Closed") + "</span></div>" +
      '<div class="dl-dev-item">' +
      '<span class="dl-dev-name" id="dlDevName" title="devlight3">频闪光源 · 编号 1</span>' +
      '<span class="dl-dev-sub" id="dlDevPort">—</span>' +
      "</div>" +
      '<div class="dl-actions">' +
      '<button type="button" class="dl-btn ok compact" data-act="open">' + (zh ? "打开" : "Open") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="close">' + (zh ? "关闭" : "Close") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="connect">' + (zh ? "测试" : "Test") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="probe">' + (zh ? "探测" : "Probe") + "</button>" +
      "</div>" +
      '<div class="dl-conn-summary" id="dlConnSummary">—</div>' +
      "</section>" +

      '<section class="dl-props">' +
      '<div class="dl-props-h"><span>' + (zh ? "参数设置" : "Parameters") + "</span>" +
      '<button type="button" class="dl-btn primary compact" data-act="saveParams">' + (zh ? "保存参数" : "Save") + "</button></div>" +
      '<div class="dl-props-body">' +
      '<nav class="dl-groups">' +
      '<button type="button" class="on" data-kvgroup="conn">' + (zh ? "连接" : "Link") + "</button>" +
      '<button type="button" data-kvgroup="enable">' + (zh ? "启用" : "Enable") + "</button>" +
      '<button type="button" data-kvgroup="auto">' + (zh ? "调光" : "Auto") + "</button>" +
      "</nav>" +
      '<div class="dl-kv"><table class="dl-kvtable"><tbody>' +
      kvRow("conn", zh ? "串口" : "Port",
        '<span class="dl-kvctl"><select id="dlPort"></select>' +
        '<button type="button" class="dl-btn compact" data-act="loadPorts">' + (zh ? "刷新" : "Ports") + "</button></span>",
        false, zh ? "选择频闪控制器串口；切换串口请先点「关闭」，保存参数后再点「打开」。" : "Select strobe port; close, save, then open to switch ports.", "@strobePort") +
      kvRow("conn", zh ? "固定波特率" : "Fixed baud", '<span class="ro">38400</span>',
        false, zh ? "分时频闪打开串口固定使用 38400，不读取波特率设置（只读）。" : "Strobe opens at fixed 38400 baud (read-only).") +
      kvRow("conn", zh ? "设备名 / 类型" : "Device", '<span class="ro" id="stDevInfo">—</span>',
        false, zh ? "分时机型固定创建 1 号频闪光源，不区分光源类型（只读）。" : "V1Sp always creates devlight3 (ID 1) (read-only).") +
      kvRow("enable", zh ? "启用光源设置" : "Enable light set",
        '<input type="checkbox" id="swEnableLightSet" />', true,
        zh ? "与检测设置页共用，两项均为 1 才自动调光（0 关闭，1 启用）。" : "Shared with detection settings (0 off, 1 on).", "IsEnableLightSet") +
      kvRow("enable", zh ? "开检前同步" : "Sync before run",
        '<input type="checkbox" id="swSyncHw" checked />', true,
        zh ? "开检前是否同步光源控制器硬件状态（缺省开，下次开检生效）。" : "Sync controller hardware state before run.", "SyncHardwareState") +
      kvRow("enable", zh ? "开检前重置采集" : "Reset stream",
        '<input type="checkbox" id="swResetCam" />', true,
        zh ? "只对实现了 resetStream 的分时相机停流、清缓冲并重新武装（缺省关）。" : "Reset strobe camera stream before run.", "ResetCameraStream") +
      kvRow("enable", zh ? "开灯后等待 ms" : "Settle ms",
        '<input type="number" id="swSettle" min="0" max="5000" step="1" value="200" />', true,
        zh ? "开灯后等待串口命令生效再继续，缺省 200 ms（0～5000 ms）。" : "Wait after opening light (0–5000 ms).", "LightOpenSettleMs") +
      kvRow("auto", zh ? "自动调光" : "Auto mode",
        '<input type="checkbox" id="swAutoBright" />', true,
        zh ? "开启后按设定长度自动调节亮度（需同时启用光源设置）。" : "Enable auto brightness mode.", "IsAutoAdjustBrightnessMode") +
      kvRow("auto", zh ? "调光长度 m" : "Length m",
        '<input type="number" id="swAutoLen" min="1" max="9999" step="1" value="5" />', true,
        zh ? "每隔多少米触发一次自动调光，缺省 5 m（1～9999 m）。" : "Interval in meters (1–9999).", "AutoAdjustBrightnessLength") +
      '</tbody></table></div></div>' +
      '<div class="dl-kv-desc" id="dlKvDesc">' + (zh ? "点击参数行查看说明" : "Select a row to view description") + "</div>" +
      "</section></aside>" +

      '<section class="dl-main">' +
      '<div class="dl-tests">' +
      '<label class="dl-field"><span>' + (zh ? "通道" : "CH") + "</span>" +
      '<select id="dlQuickCh"><option value="0">CH 0</option><option value="1">CH 1</option><option value="2">CH 2</option><option value="3">CH 3</option></select></label>' +
      '<button type="button" class="dl-btn ok compact" data-act="chOn">' + (zh ? "开灯" : "On") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="chOff">' + (zh ? "关灯" : "Off") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="offAll">' + (zh ? "全部关闭" : "All off") + "</button>" +
      '<button type="button" class="dl-btn danger compact" data-act="reset">' + (zh ? "重置" : "Reset") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="restore">' + (zh ? "恢复" : "Restore") + "</button>" +
      "</div>" +

      '<section class="dl-detail">' +
      '<div class="dl-tabs">' +
      '<button type="button" class="on" data-tab="channels">' + (zh ? "通道时序" : "Channels") + "</button>" +
      '<button type="button" data-tab="probe">' + (zh ? "探测与报文" : "Probe") + "</button>" +
      '<button type="button" data-tab="notes">' + (zh ? "调试说明" : "Notes") + "</button>" +
      "</div>" +
      '<div class="dl-panel" data-panel="notes" hidden>' +
      (zh
        ? '<div class="dl-notes">' +
          '<div class="dl-notes-sec"><h3>连接与串口</h3><ul>' +
          '<li title="devlight3 / LightPortName">分时机型固定创建 1 号频闪光源，读取顶光串口，打开时固定 38400。</li>' +
          "<li><strong>在线切换串口</strong>：先点左上「关闭」放开旧串口，再选新串口并点「保存参数」，然后点「打开」，最后点「探测」看有没有应答。</li>" +
          "<li><strong>探测</strong>：只有串口已经打开才执行，避免空闲时误发探测帧，改掉控制器参数。</li>" +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>通道与时序规则</h3><ul>' +
          "<li>只有通道 0 和通道 1 有效。通道 2 和通道 3 下发时，亮度和时间都写 0。</li>" +
          "<li>亮度 0 到 255 存在目标里，线上实际亮度是 0 或 1。拖动滑动条或点「设亮度」，按亮度换算时间。点「按档」先把时间收到 0 到 255，再换算。</li>" +
          '<li title="Light3LineMinTime / Light3LineMaxTime">点「设参数」时，时间 0 保持 0。其他时间限制在最短和最长之间，默认 1 到 600，单位是 0.1 微秒。</li>' +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>开关与系统参数</h3><ul>' +
          "<li><strong>开/关/重置/恢复</strong>：开灯保留已经有的正时间，否则亮度用 1，时间按 50 档换算。关和重置把通道 0、通道 1 设成亮度 1、时间 0。恢复下发内存里的当前快照。</li>" +
          '<li title="IsEnableLightSet">本页通道按钮不受「启用光源设置」限制。系统参数到下一次开检才生效。</li>' +
          "</ul></div></div>"
        : '<div class="dl-notes">' +
          '<div class="dl-notes-sec"><h3>Connection &amp; port</h3><ul>' +
          '<li>V1Sp creates <code>devlight3</code> (ID 1) on <code>LightPortName</code> at fixed <code>38400</code> baud.</li>' +
          "<li><strong>Switch port online</strong>: click Close → select new port &amp; Save → click Open → click Probe.</li>" +
          "<li><strong>Probe</strong> runs only while the device holds the port open.</li>" +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>Channels &amp; timing</h3><ul>' +
          '<li>Only <code>CH0</code> and <code>CH1</code> are enabled; <code>CH2</code>/<code>CH3</code> always send 0.</li>' +
          '<li>Brightness slider/Set derives time from 0–255; Map clamps time to 0–255; Set both clamps non-zero time into <code>Light3LineMinTime</code>–<code>Light3LineMaxTime</code>.</li>' +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>Switch &amp; restore</h3><ul>' +
          "<li>Off/Reset sets CH0/CH1 brightness target to 1 and time to 0; Restore replays the in-memory snapshot.</li>" +
          "</ul></div></div>") +
      "</div>" +
      '<div class="dl-panel" data-panel="channels">' +
      '<div class="dl-table-wrap"><table class="dl-table"><thead><tr>' +
      "<th>" + (zh ? "通道" : "CH") + "</th>" +
      "<th>" + (zh ? "当前值" : "Current") + "</th>" +
      "<th>" + (zh ? "亮度 (0–255)" : "Brightness") + "</th>" +
      "<th>" + (zh ? "时间" : "Time") + "</th>" +
      "<th>" + (zh ? "操作" : "Actions") + "</th>" +
      '</tr></thead><tbody id="dlChannelBody"></tbody></table></div>' +
      "</div>" +
      '<div class="dl-panel" data-panel="probe" hidden>' +
      '<div class="dl-grid" style="margin-bottom:8px">' +
      card(zh ? "最近指令" : "Last command", "stLastCmd", "font-family:Consolas,monospace;font-size:12px") +
      card(zh ? "最近应答" : "Last response", "stLastResp", "font-family:Consolas,monospace;font-size:12px") +
      "</div>" +
      '<div id="dlProbe" hidden>' +
      '<div class="dl-grid">' +
      card(zh ? "探测结果" : "Probe result", "probeStatus") +
      card(zh ? "探测方式" : "Probe via", "probeVia") +
      card(zh ? "发送帧" : "Sent", "probeSent", "font-family:Consolas,monospace;font-size:12px") +
      card(zh ? "应答" : "Reply", "probeReply", "font-family:Consolas,monospace;font-size:12px") +
      "</div>" +
      '<p class="dl-msg" id="probeErr"></p>' +
      "</div>" +
      '<p class="dl-hint">' + (zh ? "点击左上「探测」执行串口帧探测（仅设备已打开串口时允许）。" : "Use Probe on the left when the port is open.") + "</p>" +
      "</div>" +
      "</section>" +

      '<footer class="dl-logbar">' +
      '<div class="dl-loghead"><span>' + (zh ? "调试日志" : "Log") + "</span>" +
      '<button type="button" class="dl-btn compact" data-act="copyLog">' + (zh ? "复制" : "Copy") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="clearLog">' + (zh ? "清空" : "Clear") + "</button>" +
      '<span class="dl-logmeta">' +
      '<select id="dlPoll" aria-label="' + (zh ? "轮询" : "Poll") + '">' +
      '<option value="0">' + (zh ? "暂停" : "Pause") + "</option>" +
      '<option value="1000">1s</option><option value="2000" selected>2s</option><option value="5000">5s</option>' +
      "</select>" +
      '<button type="button" class="dl-btn compact" data-act="refresh">' + (zh ? "刷新" : "Refresh") + "</button>" +
      '<span id="dlLastUpdate">—</span></span></div>' +
      '<div class="dl-log dl-log-box"><table class="dl-log-table"><thead><tr>' +
      '<th class="dl-log-lv">' + (zh ? "类别" : "Level") + "</th>" +
      '<th class="dl-log-tm">' + (zh ? "时间" : "Time") + "</th>" +
      '<th class="dl-log-msg">' + (zh ? "消息" : "Message") + "</th>" +
      '</tr></thead><tbody id="dlLog"></tbody></table></div>' +
      "</footer></section></div>"
    );
  }

  function mountStrobe(opts) {
    const o = opts || {};
    const zh = isZh();
    const root = document.getElementById(o.mount || "lightApp");
    if (!root) return;

    root.innerHTML = strobeHtml(o);

    const $ = function (id) {
      return document.getElementById(id);
    };
    function paintLightHints(scope) {
      if (!scope) return;
      scope.querySelectorAll(".dl-kvtable tr[data-kv]").forEach(function (row) {
        const cell = row.querySelector("td.k");
        if (!cell) return;
        const desc = (row.getAttribute("data-desc") || "").replace(/\s+/g, " ").trim();
        const needRestart =
          row.getAttribute("data-restart") === "1" ||
          /重启生效|需重启|需要重启|启动时决定/.test(desc);
        if (needRestart && !cell.querySelector(".dl-restart-badge")) {
          const badge = document.createElement("span");
          badge.className = "dl-restart-badge";
          badge.textContent = isZh() ? "需重启" : "Restart";
          const h = cell.querySelector(".dl-k-hint");
          if (h) cell.insertBefore(badge, h);
          else cell.appendChild(badge);
        }
        if (desc && !cell.querySelector(".dl-k-hint")) {
          const hint = document.createElement("span");
          hint.className = "dl-k-hint";
          hint.textContent = desc.length > 64 ? desc.slice(0, 64) + "…" : desc;
          hint.title = desc;
          cell.appendChild(hint);
        }
      });
    }

    function wireLogCollapse(scope, pageKey) {
      if (!scope) return;
      const bar = scope.querySelector(".dl-logbar");
      if (!bar) return;
      const head = bar.querySelector(".dl-loghead");
      if (!head || head.querySelector('[data-act="toggleDlLog"]')) return;
      const storeKey = "dbg-dl-log-collapsed:" + pageKey;
      const latest = document.createElement("span");
      latest.className = "dl-log-latest";
      const meta = head.querySelector(".dl-logmeta");
      if (meta) head.insertBefore(latest, meta);
      else head.appendChild(latest);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dl-btn compact";
      btn.setAttribute("data-act", "toggleDlLog");
      const zhFlag = isZh();
      function sync(c) {
        bar.classList.toggle("is-collapsed", c);
        btn.textContent = c ? (zhFlag ? "展开" : "Show") : (zhFlag ? "收起" : "Hide");
      }
      let collapsed = false;
      try { collapsed = sessionStorage.getItem(storeKey) === "1"; } catch (_) { /* ignore */ }
      sync(collapsed);
      if (meta) meta.appendChild(btn);
      else head.appendChild(btn);
      btn.addEventListener("click", function () {
        collapsed = !bar.classList.contains("is-collapsed");
        sync(collapsed);
        try { sessionStorage.setItem(storeKey, collapsed ? "1" : "0"); } catch (_) { /* ignore */ }
      });
      const tbody = bar.querySelector("#dlLog");
      if (tbody && window.MutationObserver) {
        new MutationObserver(function () {
          const first = tbody.querySelector("tr");
          if (!first) { latest.textContent = ""; return; }
          const lv = first.querySelector(".dl-log-lv");
          const tm = first.querySelector(".dl-log-tm");
          const ms = first.querySelector(".dl-log-msg");
          const parts = [];
          if (lv) parts.push("[" + lv.textContent.trim() + "]");
          if (tm) parts.push(tm.textContent.trim());
          if (ms) parts.push(ms.textContent.trim());
          latest.textContent = parts.length ? parts.join(" ") : first.textContent.replace(/\s+/g, " ").trim();
          latest.title = latest.textContent;
        }).observe(tbody, { childList: true });
      }
    }

    function cleanLightRowLabel(row) {
      const nameEl = row ? row.querySelector("td.k") : null;
      if (!nameEl) return "";
      const c = nameEl.cloneNode(true);
      c.querySelectorAll(".dl-k-hint, .dl-restart-badge").forEach(function (n) { n.remove(); });
      return c.textContent.trim();
    }

    function bindLightTabMemory(scope, pageKey, tabSwitchFn) {
      const sk = "dbg-dl-tab:" + pageKey;
      try {
        const saved = sessionStorage.getItem(sk);
        if (saved && scope.querySelector('[data-tab="' + saved + '"]')) {
          tabSwitchFn(saved);
        }
      } catch (_) { /* ignore */ }
      scope.querySelectorAll("[data-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          try { sessionStorage.setItem(sk, b.getAttribute("data-tab") || ""); } catch (_) { /* ignore */ }
        });
      });
    }

    const log = makeLogger($("dlLog"));

    let status = {};
    let prevOpen = null;

    function advValSafe(data) {
      return data && data.KeyValue != null ? String(data.KeyValue).trim() : "";
    }

    function cfgKey(id) {
      if (id === 1) return "LightPortName";
      if (id === 2) return "LightPortNameTwo";
      if (id === 3) return "LightPortNameBottomOne";
      return "LightPortNameBottomTwo";
    }

    function rowDbKey(row) {
      if (!row) return "";
      const kind = row.getAttribute("data-dbkey-kind");
      if (kind === "strobePort") return cfgKey(parseInt(status.id, 10) || 1);
      return row.getAttribute("data-dbkey") || "";
    }

    function selectKvRow(row) {
      root.querySelectorAll(".dl-kvtable tr.on").forEach(function (r) { r.classList.remove("on"); });
      const descEl = $("dlKvDesc");
      if (!row) {
        if (descEl) descEl.textContent = zh ? "点击参数行查看说明" : "Select a row to view description";
        return;
      }
      row.classList.add("on");
      if (descEl) {
        const name = cleanLightRowLabel(row);
        const dbKey = rowDbKey(row);
        const desc = row.getAttribute("data-desc") || "—";
        descEl.innerHTML =
          '<div class="dl-kv-meta">' +
          (name ? "<strong>" + esc(name) + "</strong>" : "") +
          (dbKey ? "<code>" + esc(dbKey) + "</code>" : '<span class="dl-kv-nokey">' + (zh ? "无数据库键" : "no DB key") + "</span>") +
          "</div><div>" + esc(desc) + "</div>";
      }
    }

    function showTab(name) {
      root.querySelectorAll("[data-tab]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-tab") === name);
      });
      root.querySelectorAll("[data-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-panel") !== name;
      });
    }

    function showGroup(name) {
      root.querySelectorAll("[data-kvgroup]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-kvgroup") === name);
      });
      let firstRow = null;
      root.querySelectorAll("[data-kv]").forEach(function (row) {
        const hide = row.getAttribute("data-kv") !== name;
        row.hidden = hide;
        if (!hide && !firstRow) firstRow = row;
      });
      selectKvRow(firstRow);
    }

    function setConnChrome(isOpen, err) {
      const dot = $("dlConnDot");
      if (dot) dot.className = "dl-dot" + (isOpen ? " ok" : err ? " bad" : "");
      ["chOn", "chOff", "offAll", "reset", "restore"].forEach(function (act) {
        root.querySelectorAll('[data-act="' + act + '"]').forEach(function (btn) {
          btn.disabled = !isOpen;
        });
      });
    }

    async function getAdv(key) {
      try {
        return await getJson("/settings/advanced/get", { key: key });
      } catch (_) {
        return {};
      }
    }

    async function loadToggles() {
      const a = await getAdv("IsEnableLightSet");
      const b = await getAdv("IsAutoAdjustBrightnessMode");
      const c = await getAdv("AutoAdjustBrightnessLength");
      const sync = await getAdv("SyncHardwareState");
      const reset = await getAdv("ResetCameraStream");
      const settle = await getAdv("LightOpenSettleMs");
      const av = advValSafe(a);
      const bv = advValSafe(b);
      const cv = advValSafe(c);
      const sv = advValSafe(sync);
      const rv = advValSafe(reset);
      const tv = advValSafe(settle);
      $("swEnableLightSet").checked = av === "1" || av.toLowerCase() === "true";
      $("swAutoBright").checked = bv === "1" || bv.toLowerCase() === "true";
      if (cv) $("swAutoLen").value = cv;
      $("swSyncHw").checked = sv === "" || sv === "1" || sv.toLowerCase() === "true";
      $("swResetCam").checked = rv === "1" || rv.toLowerCase() === "true";
      if (tv) $("swSettle").value = tv;
    }

    async function saveToggle(el, key) {
      try {
        await getJson("/settings/advanced/set", { key: key, val: el.checked ? "1" : "0", remark: key, source: "debug-light3" });
        await getJson("/settings/reload").catch(function () { return null; });
        log(key + " → " + (el.checked ? 1 : 0), "ok");
      } catch (e) {
        log("save " + key + ": " + msg(e), "err");
        toast(msg(e));
      }
    }

    function ensurePortOption(port) {
      if (!port) return;
      const sel = $("dlPort");
      const exists = Array.prototype.some.call(sel.options, function (op) {
        return op.value === port;
      });
      if (!exists) {
        const op = document.createElement("option");
        op.value = port;
        op.textContent = port;
        sel.appendChild(op);
      }
    }

    async function loadPorts() {
      try {
        const data = await getJson("/devices/light/ports");
        const list = (data && data.ports) || [];
        const cur = $("dlPort").value;
        const opts = ['<option value="">' + (zh ? "（未配置）" : "(none)") + "</option>"];
        list.forEach(function (p) {
          const name = p.portName || "";
          const desc = p.description || p.manufacturer || "";
          opts.push('<option value="' + esc(name) + '">' + esc(name + (desc ? " · " + desc : "")) + "</option>");
        });
        $("dlPort").innerHTML = opts.join("");
        if (cur) ensurePortOption(cur);
        $("dlPort").value = cur || "";
      } catch (e) {
        log((zh ? "读取串口失败：" : "List ports failed: ") + msg(e), "err");
      }
    }

    async function loadConfig() {
      const key = cfgKey(parseInt(status.id, 10) || 1);
      const raw = await getAdv(key);
      const port = advValSafe(raw);
      ensurePortOption(port);
      $("dlPort").value = port || "";
      log((zh ? "串口配置 " : "Port config ") + key + "=" + (port || "-"), "info");
    }

    async function saveConfig() {
      const id = parseInt(status.id, 10) || 1;
      if (id < 1 || id > 4) {
        toast(zh ? "设备 ID 不支持设置串口" : "Device id not supported");
        return;
      }
      const key = cfgKey(id);
      const port = ($("dlPort").value || "").trim();
      if (!port) {
        toast(zh ? "请选择串口" : "Select a port");
        return;
      }
      try {
        await getJson("/settings/advanced/set", { key: key, val: port, remark: zh ? "频闪光源串口" : "strobe light port", source: "debug-light3" });
        await getJson("/settings/reload").catch(function () { return null; });
        log(key + " → " + port, "ok");
        toast(zh ? "已保存。若当前串口已打开，请先关闭再重新打开以切换端口" : "Saved. Close and reopen the port to apply a new port name");
      } catch (e) {
        log((zh ? "保存失败：" : "Save failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    async function saveParams() {
      const id = parseInt(status.id, 10) || 1;
      const port = ($("dlPort").value || "").trim();
      const len = parseInt($("swAutoLen").value, 10);
      const settle = parseInt($("swSettle").value, 10);
      if (!len || len < 1 || len > 9999) {
        toast(zh ? "调光长度需在 1～9999 米" : "Length must be 1–9999 m");
        return;
      }
      if (isNaN(settle) || settle < 0 || settle > 5000) {
        toast(zh ? "等待需在 0～5000 ms" : "Settle must be 0–5000 ms");
        return;
      }
      const activeGroup = root.querySelector("[data-kvgroup].on");
      const isConnGroup = activeGroup && activeGroup.getAttribute("data-kvgroup") === "conn";
      if (isConnGroup && !port) {
        toast(zh ? "请选择串口" : "Select a port");
        return;
      }
      try {
        const reqs = [];
        if (port && id >= 1 && id <= 4) {
          reqs.push(getJson("/settings/advanced/set", {
            key: cfgKey(id),
            val: port,
            remark: zh ? "频闪光源串口" : "strobe light port",
            source: "debug-light3"
          }));
        }
        reqs.push(
          getJson("/settings/advanced/set", { key: "IsEnableLightSet", val: $("swEnableLightSet").checked ? "1" : "0", remark: "是否启用光源设置", source: "debug-light3" }),
          getJson("/settings/advanced/set", { key: "SyncHardwareState", val: $("swSyncHw").checked ? "1" : "0", remark: "开检前同步光源控制器硬件状态 0:否 1:是", source: "debug-light3" }),
          getJson("/settings/advanced/set", { key: "ResetCameraStream", val: $("swResetCam").checked ? "1" : "0", remark: "开检前重置分时相机采集流 0:否 1:是", source: "debug-light3" }),
          getJson("/settings/advanced/set", { key: "LightOpenSettleMs", val: String(settle), remark: "打开光源后等待串口命令生效再继续，单位ms", source: "debug-light3" }),
          getJson("/settings/advanced/set", { key: "IsAutoAdjustBrightnessMode", val: $("swAutoBright").checked ? "1" : "0", remark: "是否启用自动调光", source: "debug-light3" }),
          getJson("/settings/advanced/set", { key: "AutoAdjustBrightnessLength", val: String(len), remark: "自动调整亮度长度 单位m", source: "debug-light3" })
        );
        await Promise.all(reqs);
        await getJson("/settings/reload").catch(function () { return null; });
        log(zh ? "参数已保存" : "Parameters saved", "ok");
        toast(zh ? "参数已保存" : "Parameters saved");
      } catch (e) {
        log((zh ? "保存失败：" : "Save failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    function applyStatus(d) {
      status = d || {};
      const open = !!status.isOpen;
      const valid = !!status.isValid;
      const err = status.lastError || "";
      const port = status.portname || "";
      const devName = status.name || "devlight3";
      const devIdNum = status.id != null ? String(status.id) : "1";

      $("dlDevName").textContent = (zh ? "频闪光源" : devName) + (zh ? " · 编号 " : " · ID ") + devIdNum;
      $("dlDevName").title = devName;
      $("dlDevPort").textContent = port || "—";
      $("stDevInfo").textContent = devName + (status.type ? " / " + status.type : "");
      $("stLastCmd").textContent = status.lastCommand || "—";
      $("stLastResp").textContent = status.lastResponse || "—";

      const stateEl = $("dlConnState");
      if (stateEl) {
        stateEl.textContent = open ? (zh ? "已连接" : "Open") : err ? (zh ? "异常" : "Error") : (zh ? "未连接" : "Closed");
        stateEl.className = "dl-conn-state" + (open ? " ok" : err ? " err" : "");
      }
      const sumEl = $("dlConnSummary");
      if (sumEl) {
        const parts = [port || "—", "38400"];
        if (!valid) parts.push(zh ? "串口无效" : "invalid");
        if (err) parts.push(err);
        sumEl.textContent = parts.join(" · ");
        sumEl.className = "dl-conn-summary" + (err || !valid ? " err" : "");
        sumEl.title = err || "";
      }
      setConnChrome(open, !!err);

      const channels = status.channels || {};
      for (let i = 0; i < 4; i++) {
        const ch = channels[String(i)] || channels[i] || {};
        const b = ch.brightness != null ? String(ch.brightness) : "—";
        const t = ch.time != null ? String(ch.time) : "—";
        const cur = $("dlCur" + i);
        if (cur) cur.textContent = "B:" + b + " T:" + t;
        const bi = $("dlB" + i);
        const br = $("dlBRange" + i);
        const ti = $("dlT" + i);
        if (bi && br && document.activeElement !== bi && document.activeElement !== br && ch.brightness != null) {
          const clamped = Math.max(0, Math.min(255, parseInt(ch.brightness, 10) || 0));
          bi.value = String(ch.brightness);
          br.value = String(clamped);
        }
        if (ti && document.activeElement !== ti && ch.time != null) ti.value = String(ch.time);
      }

      if (prevOpen !== null && prevOpen !== open) {
        log(open ? (zh ? "串口已打开" : "Port opened") : (zh ? "串口已关闭" : "Port closed"), open ? "ok" : "info");
      }
      prevOpen = open;
      $("dlLastUpdate").textContent = fmtTime();
    }

    async function refreshStatus(silent) {
      try {
        const d = await getJson("/devices/light3/status");
        applyStatus(d);
        if (!silent) log(zh ? "状态已刷新" : "Status refreshed", "ok");
        return d;
      } catch (e) {
        const stateEl = $("dlConnState");
        if (stateEl) {
          stateEl.textContent = zh ? "异常" : "Error";
          stateEl.className = "dl-conn-state err";
        }
        const sumEl = $("dlConnSummary");
        if (sumEl) {
          sumEl.textContent = msg(e);
          sumEl.className = "dl-conn-summary err";
          sumEl.title = msg(e);
        }
        setConnChrome(false, true);
        if (!silent) {
          log((zh ? "刷新失败：" : "Refresh failed: ") + msg(e), "err");
          toast(msg(e));
        }
        throw e;
      }
    }

    function laterRefresh(ms) {
      setTimeout(function () {
        refreshStatus(true).catch(function () {});
      }, ms != null ? ms : 400);
    }

    function applyStrobeBrightness(ch, value) {
      if (isNaN(value) || value < 0 || value > 255) {
        log(zh ? "无效亮度" : "Invalid brightness", "err");
        toast(zh ? "亮度需在 0–255" : "Brightness must be 0-255");
        return Promise.resolve();
      }
      return runAction((zh ? "CH" + ch + " 亮度 → " : "CH" + ch + " brightness -> ") + value, function () {
        return getJson("/devices/light3/brightness/set", { channel: ch, brightness: value });
      });
    }

    function buildChannels() {
      const rows = [];
      for (let i = 0; i < 4; i++) {
        rows.push(
          "<tr>" +
            '<td class="dl-mono">CH' + i + (i >= 2 ? (zh ? " (固定0)" : " (0)") : "") + "</td>" +
            '<td class="dl-mono" id="dlCur' + i + '">B:— T:—</td>' +
            '<td><div class="dl-bright-ctl">' +
            '<input type="range" id="dlBRange' + i + '" data-ch="' + i + '" min="0" max="255" step="1" value="0" />' +
            '<input type="number" id="dlB' + i + '" data-ch="' + i + '" min="0" max="255" step="1" value="0" />' +
            "</div></td>" +
            '<td><div class="dl-time-ctl">' +
            '<input type="number" id="dlT' + i + '" min="0" step="1" value="0" />' +
            '<button type="button" class="dl-btn compact" data-act="setT" data-ch="' + i + '">' + (zh ? "按档" : "Map") + "</button>" +
            "</div></td>" +
            '<td><div class="dl-actions">' +
            '<button type="button" class="dl-btn compact" data-act="setB" data-ch="' + i + '">' + (zh ? "设亮度" : "Set B") + "</button>" +
            '<button type="button" class="dl-btn compact" data-act="setP" data-ch="' + i + '">' + (zh ? "设参数" : "Set") + "</button>" +
            '<button type="button" class="dl-btn ok compact" data-act="onCh" data-ch="' + i + '">' + (zh ? "开" : "On") + "</button>" +
            '<button type="button" class="dl-btn danger compact" data-act="offCh" data-ch="' + i + '">' + (zh ? "关" : "Off") + "</button>" +
            "</div></td>" +
          "</tr>"
        );
      }
      const tbody = $("dlChannelBody");
      tbody.innerHTML = rows.join("");
      tbody.querySelectorAll('input[type="range"]').forEach(function (rng) {
        const ch = parseInt(rng.getAttribute("data-ch"), 10);
        rng.addEventListener("input", function () {
          const numEl = $("dlB" + ch);
          if (numEl) numEl.value = rng.value;
        });
        rng.addEventListener("change", function () {
          applyStrobeBrightness(ch, parseInt(rng.value, 10));
        });
      });
      tbody.querySelectorAll('input[id^="dlB"]').forEach(function (numEl) {
        if (numEl.type !== "number") return;
        const ch = parseInt(numEl.getAttribute("data-ch"), 10);
        numEl.addEventListener("input", function () {
          const v = parseInt(numEl.value, 10);
          const rng = $("dlBRange" + ch);
          if (rng && !isNaN(v)) rng.value = String(Math.max(0, Math.min(255, v)));
        });
      });
    }

    function chOf(btn) {
      const v = btn && btn.getAttribute("data-ch");
      return v != null ? parseInt(v, 10) : parseInt($("dlQuickCh").value, 10) || 0;
    }

    async function doProbe() {
      const id = parseInt(status.id, 10) || 1;
      const port = status.portname || "";
      if (!status.isOpen || !port) {
        toast(zh ? "串口未打开，已跳过独立探测" : "Port not open; probe skipped");
        log(zh ? "端口探测跳过：串口未打开" : "Probe skipped: port not open", "info");
        return;
      }
      log((zh ? "端口探测 " : "Probe ") + port + " type=3 baud=38400 …", "info");
      try {
        const q = await getRaw("/devices/light/porttest", {
          id: id,
          port: port,
          type: 3,
          baud: 38400,
          deviceOnly: 1,
        });
        renderProbe(q);
      } catch (e) {
        renderProbe({ success: false, error: msg(e) });
      }
    }

    function renderProbe(q) {
      const ok = q && q.success !== false;
      $("dlProbe").hidden = false;
      $("probeStatus").innerHTML = ok ? '<span class="dl-badge ok">OK</span>' : '<span class="dl-badge bad">FAIL</span>';
      $("probeVia").textContent = q && q.via === "device" ? (zh ? "设备串口" : "device port") : zh ? "独立探测" : "standalone";
      $("probeSent").textContent = (q && q.sent) || "—";
      $("probeReply").textContent = (q && q.reply) || (zh ? "（无应答）" : "(no reply)");
      $("probeErr").className = "dl-msg " + (ok ? "ok" : "err");
      $("probeErr").textContent = (q && q.error) || "";
      $("card-probeStatus").classList.toggle("ok", ok);
      $("card-probeStatus").classList.toggle("warn", !ok);
      if (ok) log((zh ? "探测成功，应答：" : "Probe OK, reply: ") + ((q && q.reply) || "-"), "ok");
      else log((zh ? "探测失败：" : "Probe failed: ") + ((q && q.error) || "-"), "err");
      showTab("probe");
    }

    async function runAction(label, fn, delay) {
      try {
        await fn();
        log(label, "ok");
        toast(label);
        laterRefresh(delay != null ? delay : 400);
      } catch (e) {
        log(label + " " + (zh ? "失败：" : "failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    bindClick(root, {
      loadPorts: loadPorts,
      reloadConfig: function () {
        return loadConfig().then(loadPorts);
      },
      saveConfig: saveConfig,
      saveParams: saveParams,
      refresh: function () {
        return refreshStatus(false);
      },
      open: async function () {
        const wasOpen = !!status.isOpen;
        try {
          const q = await getRaw("/devices/light3/open");
          const d = await refreshStatus(true);
          const open = !!(d && d.isOpen);
          const err = (q && (q.error || q.lastError)) || (d && d.lastError) || "";
          const port = (d && d.portname) || (q && q.portname) || "";
          let text;
          if (!open) text = (zh ? "打开失败" : "Open failed") + (err ? "：" + err : "");
          else if (wasOpen) text = zh ? "串口本来就开着；若需切换串口请先点「关闭」" : "Port was already open; close first to switch";
          else text = (zh ? "串口已打开：" : "Port opened: ") + (port || "—");
          log(text, open ? "ok" : "err");
          toast(text);
        } catch (e) {
          log((zh ? "打开失败：" : "Open failed: ") + msg(e), "err");
          toast(msg(e));
        }
      },
      close: async function () {
        if (!window.confirm(zh ? "关闭串口会停止发送队列并释放串口，确认？" : "Close serial port and stop send queue?")) return;
        try {
          const q = await getRaw("/devices/light3/close");
          const d = await refreshStatus(true);
          const open = !!(d && d.isOpen);
          const text = open
            ? (zh ? "已调用关闭，串口仍开着" : "Close was called, but the port is still open")
            : (zh ? "串口已关闭，可保存新串口后重新打开" : "Port closed; save a new port and reopen");
          log(text, open ? "err" : "ok");
          toast(text);
          if (q && q.error && open) log(q.error, "err");
        } catch (e) {
          log((zh ? "关闭失败：" : "Close failed: ") + msg(e), "err");
          toast(msg(e));
        }
      },
      connect: async function () {
        try {
          await getJson("/devices/light3/tryconnect");
          await new Promise(function (r) { setTimeout(r, 500); });
          const d = await refreshStatus(true);
          const err = (d && d.lastError) || "";
          const open = !!(d && d.isOpen);
          if (!open || err) log((zh ? "测试连接未确认串口。接口固定成功，未开时会先尝试打开：" : "Connect test did not confirm the port: ") + (err || (zh ? "串口仍未开" : "still closed")), "err");
          else log(zh ? "已把当前参数命令放进发送队列，没有等待应答" : "Current command was queued. No reply is waited for", "ok");
        } catch (e) {
          log((zh ? "测试连接失败：" : "Connect test failed: ") + msg(e), "err");
          toast(msg(e));
        }
      },
      probe: doProbe,
      chOn: function () {
        return chAction(chOf(null), 1);
      },
      chOff: function () {
        return chAction(chOf(null), 0);
      },
      onCh: function (btn) {
        return chAction(chOf(btn), 1);
      },
      offCh: function (btn) {
        return chAction(chOf(btn), 0);
      },
      offAll: function () {
        if (!window.confirm(zh ? "对 CH0–CH3 各发一次关？CH0、CH1 会把时间写成 0，亮度目标写成 1。" : "Send off to CH0–CH3? CH0 and CH1 set time 0 and brightness target 1.")) return;
        return runAction(zh ? "已对 CH0–CH3 调用关" : "Off called for CH0–CH3", function () {
          const jobs = [];
          for (let i = 0; i < 4; i++) jobs.push(getJson("/devices/light3/turnoff", { channel: i }));
          return Promise.all(jobs);
        }, 500);
      },
      reset: function () {
        if (!window.confirm(zh ? "重置会把 CH0、CH1 的亮度目标写成 1、时间写成 0，CH2、CH3 写成 0，再由发送定时器下发。" : "Reset sets CH0/CH1 brightness target to 1 and time to 0. CH2/CH3 become 0.")) return;
        return runAction(zh ? "已排队。到设备线程后才改目标并启动发送定时器" : "Reset queued. Targets change on the device thread", function () {
          return getJson("/devices/light3/reset");
        }, 700);
      },
      restore: function () {
        return runAction(zh ? "已排队恢复。到设备线程后才按下发当前快照" : "Restore queued. The snapshot is sent on the device thread", function () {
          return getJson("/devices/light3/restore");
        }, 700);
      },
      setB: function (btn) {
        const ch = chOf(btn);
        const value = parseInt($("dlB" + ch).value, 10);
        return applyStrobeBrightness(ch, value);
      },
      setT: function (btn) {
        const ch = chOf(btn);
        const value = parseInt($("dlT" + ch).value, 10);
        if (isNaN(value) || value < 0) {
          log(zh ? "无效时间" : "Invalid time", "err");
          toast(zh ? "时间不能为负。大于 255 会先按 255 再换算" : "Time cannot be negative. Above 255 is clamped to 255 before mapping");
          return;
        }
        const mappedFrom = value > 255 ? 255 : value;
        return runAction((zh ? "CH" + ch + " 时间先按 " : "CH" + ch + " time clamped to ") + mappedFrom + (zh ? " 换算" : " then mapped"), function () {
          return getJson("/devices/light3/time/set", { channel: ch, time: value });
        });
      },
      setP: function (btn) {
        const ch = chOf(btn);
        const b = parseInt($("dlB" + ch).value, 10);
        const t = parseInt($("dlT" + ch).value, 10);
        if (isNaN(b) || b < 0 || b > 255 || isNaN(t) || t < 0) {
          log(zh ? "参数无效：亮度 0–255，时间不能为负。时间 0 保持 0，其它收到最小到最大发光时间" : "Invalid params: brightness 0-255, time cannot be negative", "err");
          toast(zh ? "亮度需在 0–255，时间不能为负" : "Brightness must be 0-255 and time cannot be negative");
          return;
        }
        return runAction((zh ? "CH" + ch + " 参数 B:" : "CH" + ch + " params B:") + b + " T:" + t, function () {
          return getJson("/devices/light3/params/set", { channel: ch, brightness: b, time: t });
        });
      },
      clearLog: function () {
        $("dlLog").innerHTML = "";
      },
      copyLog: function () {
        const text = $("dlLog") ? $("dlLog").innerText : "";
        if (navigator.clipboard && text) navigator.clipboard.writeText(text).then(function () { toast(zh ? "已复制日志" : "Log copied"); });
      },
    });

    function chAction(ch, statusValue) {
      return runAction(
        zh
          ? "CH" + ch + (statusValue ? " 已调用开。CH2、CH3 会写成 0。CH0、CH1 若已下发时间大于 0 则不改数值，否则亮度目标写成 1、时间按档 50 换算。" : " 已调用关。CH0、CH1 亮度目标写成 1、时间写成 0。")
          : "CH" + ch + (statusValue ? " on called" : " off called"),
        function () {
          return getJson("/devices/light3/" + (statusValue ? "turnon" : "turnoff"), { channel: ch });
        }
      );
    }

    $("swEnableLightSet").addEventListener("change", function () {
      saveToggle(this, "IsEnableLightSet");
    });
    $("swAutoBright").addEventListener("change", function () {
      saveToggle(this, "IsAutoAdjustBrightnessMode");
    });
    $("swSyncHw").addEventListener("change", function () {
      const on = this.checked;
      getJson("/settings/advanced/set", {
        key: "SyncHardwareState",
        val: on ? "1" : "0",
        remark: "开检前同步光源控制器硬件状态 0:否 1:是",
        source: "debug-light3"
      }).then(function () { log(on ? (zh ? "开检将同步光源" : "Sync on") : (zh ? "开检不再同步光源" : "Sync off"), "ok"); })
        .catch(function (e) { log("save SyncHardwareState: " + msg(e), "err"); });
    });
    $("swResetCam").addEventListener("change", function () {
      const on = this.checked;
      getJson("/settings/advanced/set", {
        key: "ResetCameraStream",
        val: on ? "1" : "0",
        remark: "开检前重置分时相机采集流 0:否 1:是",
        source: "debug-light3"
      }).then(function () { log(on ? (zh ? "开检将重置分时采集" : "Reset on") : (zh ? "开检不重置采集" : "Reset off"), "ok"); })
        .catch(function (e) { log("save ResetCameraStream: " + msg(e), "err"); });
    });
    $("swSettle").addEventListener("change", function () {
      const n = parseInt(this.value, 10);
      if (isNaN(n) || n < 0 || n > 5000) {
        log(zh ? "等待需在 0～5000 ms" : "Settle must be 0–5000 ms", "err");
        return;
      }
      getJson("/settings/advanced/set", {
        key: "LightOpenSettleMs",
        val: String(n),
        remark: "打开光源后等待串口命令生效再继续，单位ms",
        source: "debug-light3"
      }).then(function () { log((zh ? "开灯等待已保存 " : "Settle saved ") + n + " ms", "ok"); })
        .catch(function (e) { log("save LightOpenSettleMs: " + msg(e), "err"); });
    });
    $("swAutoLen").addEventListener("change", function () {
      const n = parseInt(this.value, 10);
      if (!n || n < 1 || n > 9999) {
        log(zh ? "调光长度需在 1～9999 米" : "Length must be 1–9999 m", "err");
        return;
      }
      getJson("/settings/advanced/set", {
        key: "AutoAdjustBrightnessLength",
        val: String(n),
        remark: "自动调整亮度长度 单位m",
        source: "debug-light3"
      }).then(function () {
        return getJson("/settings/reload").catch(function () { return null; });
      }).then(function () {
        log((zh ? "调光长度已保存 " : "Adjust length saved ") + n + " m", "ok");
      }).catch(function (e) {
        log("save AutoAdjustBrightnessLength: " + msg(e), "err");
      });
    });

    root.querySelectorAll("[data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        showTab(b.getAttribute("data-tab"));
      });
    });
    root.querySelectorAll("[data-kvgroup]").forEach(function (b) {
      b.addEventListener("click", function () {
        showGroup(b.getAttribute("data-kvgroup"));
      });
    });
    root.querySelectorAll(".dl-kvtable tr").forEach(function (row) {
      row.addEventListener("click", function () {
        selectKvRow(row);
      });
    });
    selectKvRow(root.querySelector('.dl-kvtable tr[data-kv="conn"]'));
    paintLightHints(root);
    wireLogCollapse(root, "strobe");
    bindLightTabMemory(root, "strobe", showTab);

    buildChannels();
    loadToggles();
    loadPorts();
    refreshStatus(true)
      .then(loadConfig)
      .catch(function () {
        return loadConfig();
      });
    startPoll(function () {
      return refreshStatus(true);
    }, $("dlPoll"), 2000);
  }

  // ═══════════════════════════════════════════════════════════
  // 停机超时关光源（stop_timeout_light）
  // ═══════════════════════════════════════════════════════════
  function stopTimeoutHtml(o) {
    const zh = isZh();
    const title = esc(o.title || (zh ? "停机超时任务配置" : "Stop timeout task config"));
    return (
      '<div class="dl-shell dl-work">' +
      '<aside class="dl-col">' +
      '<section class="dl-conn">' +
      '<div class="dl-conn-h"><span class="dl-dot" id="dlConnDot"></span>' +
      '<h1 class="dl-title">' + title + '</h1>' +
      '<span class="dl-conn-state" id="dlConnState">—</span></div>' +
      '<div class="dl-dev-item">' +
      '<span class="dl-dev-name" title="LightTimeoutTask">' + (zh ? "停机超时关灯" : "LightTimeoutTask") + "</span>" +
      '<span class="dl-dev-sub" id="stLightBadge">—</span>' +
      "</div>" +
      '<div class="dl-actions">' +
      '<button type="button" class="dl-btn ok compact" data-act="toggleEnable" id="btnToggleEnable">' + (zh ? "启用/停用" : "Toggle") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="reload">' + (zh ? "重新读取" : "Reload") + "</button>" +
      "</div>" +
      '<div class="dl-conn-summary" id="dlConnSummary">—</div>' +
      "</section>" +

      '<section class="dl-props">' +
      '<div class="dl-props-h"><span>' + (zh ? "参数设置" : "Parameters") + "</span>" +
      '<button type="button" class="dl-btn primary compact" data-act="saveParams">' + (zh ? "保存参数" : "Save") + "</button></div>" +
      '<div class="dl-props-body">' +
      '<nav class="dl-groups">' +
      '<button type="button" class="on" data-kvgroup="policy">' + (zh ? "策略" : "Policy") + "</button>" +
      '<button type="button" data-kvgroup="link">' + (zh ? "关联" : "Link") + "</button>" +
      "</nav>" +
      '<div class="dl-kv"><table class="dl-kvtable"><tbody>' +
      kvRow("policy", zh ? "启用任务" : "Enable task",
        '<input type="checkbox" id="stEnable" />', false,
        zh ? "0 不关灯并清掉计时，1 才计时。任务每轮读取，键不存在按 0，保存后下一次轮询生效。" : "0 disables and clears timer; 1 enables.", "LightTimeoutTask.Enable") +
      kvRow("policy", zh ? "超时时间 s" : "Timeout s",
        '<input type="number" id="stTimeoutSec" min="1" max="600" step="1" value="60" />', false,
        zh ? "停机持续超过该秒数后关闭光源，缺省 60，接口保存限幅 1～600；计时起点不因改秒数重来。" : "Seconds before turning light off (1–600).", "LightTimeoutTask.TimeoutSec") +
      kvRow("policy", zh ? "轮询间隔 ms" : "Poll ms",
        '<input type="number" id="stPollMs" min="100" max="5000" step="50" value="500" />', false,
        zh ? "下一轮睡眠用新间隔，缺省 500，接口保存限幅 100～5000 ms。" : "Task poll sleep interval (100–5000 ms).", "LightTimeoutTask.PollMs") +
      kvRow("link", zh ? "继续验布清标记" : "Clear flag on run",
        '<input type="checkbox" id="stAutoClose" />', true,
        zh ? "会写入系统参数，但当前继续验布固定清标记（函数直接返回 true，不读这个键）。" : "Saved to system settings; resume currently clears flag unconditionally.", "IsEnableLightAutoClose") +
      kvRow("link", zh ? "实时推送" : "Auto push",
        '<input type="checkbox" id="stAutoPush" checked />', true,
        zh ? "开启后拖动「运行与快调」滑块或修改策略参数时自动防抖（200 ms）写入。" : "Auto-save 200ms after slider/input change (UI only).", "") +
      '</tbody></table></div></div>' +
      '<div class="dl-kv-desc" id="dlKvDesc">' + (zh ? "点击参数行查看说明" : "Select a row to view description") + "</div>" +
      "</section></aside>" +

      '<section class="dl-main">' +
      '<div class="dl-tests">' +
      '<button type="button" class="dl-btn primary compact" data-act="saveParams">' + (zh ? "保存参数" : "Save") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="reload">' + (zh ? "重新读取" : "Reload") + "</button>" +
      '<a class="dl-btn compact dl-btn-link" href="./debuglight.html">' + (zh ? "串口光源" : "Serial light") + "</a>" +
      '<a class="dl-btn compact dl-btn-link" href="./debuglight3.html">' + (zh ? "频闪光源" : "Strobe") + "</a>" +
      "</div>" +

      '<section class="dl-detail">' +
      '<div class="dl-tabs">' +
      '<button type="button" class="on" data-tab="runtime">' + (zh ? "运行与快调" : "Runtime") + "</button>" +
      '<button type="button" data-tab="notes">' + (zh ? "调试说明" : "Notes") + "</button>" +
      "</div>" +
      '<div class="dl-panel" data-panel="notes" hidden>' +
      (zh
        ? '<div class="dl-notes">' +
          '<div class="dl-notes-sec"><h3>触发条件</h3><ul>' +
          '<li title="machine_state / IsStop / TimeoutSec">启用后，验布中或暂停中并且已经停机，或者空闲但灯还亮着，超过设定秒数就关灯。</li>' +
          "<li>刚启动时空闲开灯，先不计时。</li>" +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>恢复与关联光源</h3><ul>' +
          "<li>这个任务不单独占串口，关灯走当前已经打开的光源。串口和点灯调试用上方的快捷入口。</li>" +
          '<li title="IsEnableLightAutoClose">继续验布时固定清掉超时关灯标记，不看这个开关。</li>' +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>参数生效规则</h3><ul>' +
          '<li title="TimeoutSec">参数每轮都重新读取，下一次轮询就生效，不用重启。改超时秒数不会把已经累计的停机计时清零。</li>' +
          "</ul></div></div>"
        : '<div class="dl-notes">' +
          '<div class="dl-notes-sec"><h3>Trigger conditions</h3><ul>' +
          '<li>Turns off lights when <code>machine_state</code> is 1 or 2 and <code>IsStop</code>, or idle with lights still on, beyond <code>TimeoutSec</code>.</li>' +
          "<li>Idle lights on right after startup do not start the timer.</li>" +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>Linked light devices</h3><ul>' +
          "<li>Does not hold its own serial port; uses already-opened light devices.</li>" +
          '<li>Resuming inspection clears the timeout-off flag unconditionally regardless of <code>IsEnableLightAutoClose</code>.</li>' +
          "</ul></div>" +
          '<div class="dl-notes-sec"><h3>Apply behavior</h3><ul>' +
          "<li>Task reloads parameters every poll cycle; no restart required.</li>" +
          "</ul></div></div>") +
      "</div>" +
      '<div class="dl-panel" data-panel="runtime">' +
      '<div class="dl-grid">' +
      card(zh ? "光源已关闭" : "Light off", "rtLightOff") +
      card(zh ? "已停机时长" : "Stopped", "rtStopped") +
      card("machine_state", "rtState") +
      card("IsStop", "rtIsStop") +
      card("CurrentY", "rtCurrentY") +
      "</div>" +
      '<div class="dl-progress-wrap">' +
      '<div class="dl-progress-head"><span>' + (zh ? "停机计时进度" : "Timeout progress") + '</span><span id="rtProgressText">0.0 s / 60 s</span></div>' +
      '<div class="dl-progress-bar"><div class="dl-progress-fill" id="rtProgressFill"></div></div>' +
      "</div>" +
      '<div class="dl-table-wrap" style="margin-top:8px"><table class="dl-table"><thead><tr>' +
      "<th>" + (zh ? "策略项" : "Parameter") + "</th>" +
      "<th>" + (zh ? "快速调节" : "Quick slider") + "</th>" +
      "</tr></thead><tbody>" +
      '<tr><td>' + (zh ? "超时时间 (1–600 s)" : "Timeout (1–600 s)") + '</td><td><div class="dl-bright-ctl">' +
      '<input type="range" id="rtTimeoutRange" min="1" max="600" step="1" value="60" />' +
      '<span class="dl-mono" id="rtTimeoutLabel" style="width:64px;text-align:right">60 s</span></div></td></tr>' +
      '<tr><td>' + (zh ? "轮询间隔 (100–5000 ms)" : "Poll (100–5000 ms)") + '</td><td><div class="dl-bright-ctl">' +
      '<input type="range" id="rtPollRange" min="100" max="5000" step="50" value="500" />' +
      '<span class="dl-mono" id="rtPollLabel" style="width:64px;text-align:right">500 ms</span></div></td></tr>' +
      "</tbody></table></div>" +
      "</div>" +
      "</section>" +

      '<footer class="dl-logbar">' +
      '<div class="dl-loghead"><span>' + (zh ? "调试日志" : "Log") + "</span>" +
      '<button type="button" class="dl-btn compact" data-act="copyLog">' + (zh ? "复制" : "Copy") + "</button>" +
      '<button type="button" class="dl-btn compact" data-act="clearLog">' + (zh ? "清空" : "Clear") + "</button>" +
      '<span class="dl-logmeta">' +
      '<select id="dlPoll" aria-label="' + (zh ? "轮询" : "Poll") + '">' +
      '<option value="0">' + (zh ? "暂停" : "Pause") + "</option>" +
      '<option value="1000" selected>1s</option><option value="2000">2s</option><option value="5000">5s</option>' +
      "</select>" +
      '<button type="button" class="dl-btn compact" data-act="refresh">' + (zh ? "刷新" : "Refresh") + "</button>" +
      '<span id="dlLastUpdate">—</span></span></div>' +
      '<div class="dl-log dl-log-box"><table class="dl-log-table"><thead><tr>' +
      '<th class="dl-log-lv">' + (zh ? "类别" : "Level") + "</th>" +
      '<th class="dl-log-tm">' + (zh ? "时间" : "Time") + "</th>" +
      '<th class="dl-log-msg">' + (zh ? "消息" : "Message") + "</th>" +
      '</tr></thead><tbody id="dlLog"></tbody></table></div>' +
      "</footer></section></div>"
    );
  }

  function mountStopTimeout(opts) {
    const o = opts || {};
    const zh = isZh();
    const root = document.getElementById(o.mount || "lightApp");
    if (!root) return;

    root.innerHTML = stopTimeoutHtml(o);

    const $ = function (id) {
      return document.getElementById(id);
    };
    const log = makeLogger($("dlLog"));

    function paintLightHints(scope) {
      if (!scope) return;
      scope.querySelectorAll(".dl-kvtable tr[data-kv]").forEach(function (row) {
        const cell = row.querySelector("td.k");
        if (!cell) return;
        const desc = (row.getAttribute("data-desc") || "").replace(/\s+/g, " ").trim();
        const needRestart =
          row.getAttribute("data-restart") === "1" ||
          /重启生效|需重启|需要重启|启动时决定/.test(desc);
        if (needRestart && !cell.querySelector(".dl-restart-badge")) {
          const badge = document.createElement("span");
          badge.className = "dl-restart-badge";
          badge.textContent = isZh() ? "需重启" : "Restart";
          const h = cell.querySelector(".dl-k-hint");
          if (h) cell.insertBefore(badge, h);
          else cell.appendChild(badge);
        }
        if (desc && !cell.querySelector(".dl-k-hint")) {
          const hint = document.createElement("span");
          hint.className = "dl-k-hint";
          hint.textContent = desc.length > 64 ? desc.slice(0, 64) + "…" : desc;
          hint.title = desc;
          cell.appendChild(hint);
        }
      });
    }

    function wireLogCollapse(scope, pageKey) {
      if (!scope) return;
      const bar = scope.querySelector(".dl-logbar");
      if (!bar) return;
      const head = bar.querySelector(".dl-loghead");
      if (!head || head.querySelector('[data-act="toggleDlLog"]')) return;
      const storeKey = "dbg-dl-log-collapsed:" + pageKey;
      const latest = document.createElement("span");
      latest.className = "dl-log-latest";
      const meta = head.querySelector(".dl-logmeta");
      if (meta) head.insertBefore(latest, meta);
      else head.appendChild(latest);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dl-btn compact";
      btn.setAttribute("data-act", "toggleDlLog");
      const zhFlag = isZh();
      function sync(c) {
        bar.classList.toggle("is-collapsed", c);
        btn.textContent = c ? (zhFlag ? "展开" : "Show") : (zhFlag ? "收起" : "Hide");
      }
      let collapsed = false;
      try { collapsed = sessionStorage.getItem(storeKey) === "1"; } catch (_) { /* ignore */ }
      sync(collapsed);
      if (meta) meta.appendChild(btn);
      else head.appendChild(btn);
      btn.addEventListener("click", function () {
        collapsed = !bar.classList.contains("is-collapsed");
        sync(collapsed);
        try { sessionStorage.setItem(storeKey, collapsed ? "1" : "0"); } catch (_) { /* ignore */ }
      });
      const tbody = bar.querySelector("#dlLog");
      if (tbody && window.MutationObserver) {
        new MutationObserver(function () {
          const first = tbody.querySelector("tr");
          if (!first) { latest.textContent = ""; return; }
          const lv = first.querySelector(".dl-log-lv");
          const tm = first.querySelector(".dl-log-tm");
          const ms = first.querySelector(".dl-log-msg");
          const parts = [];
          if (lv) parts.push("[" + lv.textContent.trim() + "]");
          if (tm) parts.push(tm.textContent.trim());
          if (ms) parts.push(ms.textContent.trim());
          latest.textContent = parts.length ? parts.join(" ") : first.textContent.replace(/\s+/g, " ").trim();
          latest.title = latest.textContent;
        }).observe(tbody, { childList: true });
      }
    }

    function cleanLightRowLabel(row) {
      const nameEl = row ? row.querySelector("td.k") : null;
      if (!nameEl) return "";
      const c = nameEl.cloneNode(true);
      c.querySelectorAll(".dl-k-hint, .dl-restart-badge").forEach(function (n) { n.remove(); });
      return c.textContent.trim();
    }

    function bindLightTabMemory(scope, pageKey, tabSwitchFn) {
      const sk = "dbg-dl-tab:" + pageKey;
      try {
        const saved = sessionStorage.getItem(sk);
        if (saved && scope.querySelector('[data-tab="' + saved + '"]')) {
          tabSwitchFn(saved);
        }
      } catch (_) { /* ignore */ }
      scope.querySelectorAll("[data-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          try { sessionStorage.setItem(sk, b.getAttribute("data-tab") || ""); } catch (_) { /* ignore */ }
        });
      });
    }

    let saveTimer = null;
    let lastData = {};

    function selectKvRow(row) {
      root.querySelectorAll(".dl-kvtable tr.on").forEach(function (r) { r.classList.remove("on"); });
      const descEl = $("dlKvDesc");
      if (!row) {
        if (descEl) descEl.textContent = zh ? "点击参数行查看说明" : "Select a row to view description";
        return;
      }
      row.classList.add("on");
      if (descEl) {
        const name = cleanLightRowLabel(row);
        const dbKey = row.getAttribute("data-dbkey") || "";
        const desc = row.getAttribute("data-desc") || "—";
        descEl.innerHTML =
          '<div class="dl-kv-meta">' +
          (name ? "<strong>" + esc(name) + "</strong>" : "") +
          (dbKey ? "<code>" + esc(dbKey) + "</code>" : '<span class="dl-kv-nokey">' + (zh ? "无数据库键" : "no DB key") + "</span>") +
          "</div><div>" + esc(desc) + "</div>";
      }
    }

    function showTab(name) {
      root.querySelectorAll("[data-tab]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-tab") === name);
      });
      root.querySelectorAll("[data-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-panel") !== name;
      });
    }

    function showGroup(name) {
      root.querySelectorAll("[data-kvgroup]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-kvgroup") === name);
      });
      let firstRow = null;
      root.querySelectorAll("[data-kv]").forEach(function (row) {
        const hide = row.getAttribute("data-kv") !== name;
        row.hidden = hide;
        if (!hide && !firstRow) firstRow = row;
      });
      selectKvRow(firstRow);
    }

    function clampInt(val, min, max, fallback) {
      const n = parseInt(val, 10);
      if (isNaN(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    }

    function syncSlidersFromInputs() {
      const t = clampInt($("stTimeoutSec").value, 1, 600, 60);
      const p = clampInt($("stPollMs").value, 100, 5000, 500);
      $("rtTimeoutRange").value = String(t);
      $("rtTimeoutLabel").textContent = t + " s";
      $("rtPollRange").value = String(p);
      $("rtPollLabel").textContent = p + " ms";
    }

    function applyFormData(data) {
      const en = Number(data && data.Enable) === 1;
      const ac = Number(data && data.IsEnableLightAutoClose) === 1;
      const t = clampInt(data && data.TimeoutSec, 1, 600, 60);
      const p = clampInt(data && data.PollMs, 100, 5000, 500);
      $("stEnable").checked = en;
      $("stAutoClose").checked = ac;
      $("stTimeoutSec").value = String(t);
      $("stPollMs").value = String(p);
      syncSlidersFromInputs();
    }

    function applyRuntime(data) {
      lastData = data || {};
      const enabled = Number(lastData.Enable) === 1;
      const lightOff = Number(lastData.lightOffByStopTimeout) === 1;
      const stoppedMs = Number(lastData.stoppedMs || 0);
      const stoppedSec = stoppedMs / 1000;
      const threshold = clampInt(lastData.TimeoutSec, 1, 600, clampInt($("stTimeoutSec").value, 1, 600, 60));
      const pollMs = clampInt(lastData.PollMs, 100, 5000, clampInt($("stPollMs").value, 100, 5000, 500));
      const machineState = lastData.machine_state != null ? String(lastData.machine_state) : "—";
      const isStop = !!lastData.IsStop;

      const dot = $("dlConnDot");
      if (dot) dot.className = "dl-dot" + (enabled ? " ok" : "");
      const stateEl = $("dlConnState");
      if (stateEl) {
        stateEl.textContent = enabled ? (zh ? "已启用" : "Enabled") : (zh ? "已停用" : "Disabled");
        stateEl.className = "dl-conn-state" + (enabled ? " ok" : "");
      }
      const toggleBtn = $("btnToggleEnable");
      if (toggleBtn) {
        toggleBtn.textContent = enabled ? (zh ? "停用" : "Disable") : (zh ? "启用" : "Enable");
        toggleBtn.className = "dl-btn compact " + (enabled ? "danger" : "ok");
      }
      const badge = $("stLightBadge");
      if (badge) {
        badge.textContent = lightOff ? (zh ? "已超时关灯" : "Timed out") : (zh ? "未超时关灯" : "Active");
      }

      const sumEl = $("dlConnSummary");
      if (sumEl) {
        sumEl.textContent = (zh ? "已停机 " : "Stopped ") + stoppedSec.toFixed(1) + "s / " + threshold + "s · " + pollMs + "ms";
        sumEl.className = "dl-conn-summary" + (lightOff ? " err" : "");
        sumEl.title = "";
      }

      $("rtLightOff").textContent = lightOff ? (zh ? "是" : "Yes") : (zh ? "否" : "No");
      $("card-rtLightOff").classList.toggle("warn", lightOff);
      $("card-rtLightOff").classList.toggle("ok", !lightOff);
      $("rtStopped").textContent = stoppedSec.toFixed(1) + " s";
      $("rtState").textContent = machineState;
      $("card-rtState").classList.toggle("ok", machineState === "1");
      $("rtIsStop").innerHTML = boolBadge(isStop);
      $("card-rtIsStop").classList.toggle("warn", isStop);
      $("card-rtIsStop").classList.toggle("ok", !isStop);
      $("rtCurrentY").textContent = lastData.CurrentY != null ? String(lastData.CurrentY) : "—";

      const pct = Math.max(0, Math.min(100, (stoppedSec / threshold) * 100));
      $("rtProgressText").textContent = stoppedSec.toFixed(1) + " s / " + threshold + " s";
      const fill = $("rtProgressFill");
      if (fill) {
        fill.style.width = pct.toFixed(1) + "%";
        fill.classList.toggle("warn", lightOff || pct >= 100);
      }
      $("dlLastUpdate").textContent = fmtTime();
    }

    function applyError(text) {
      const dot = $("dlConnDot");
      if (dot) dot.className = "dl-dot bad";
      const stateEl = $("dlConnState");
      if (stateEl) {
        stateEl.textContent = zh ? "异常" : "Error";
        stateEl.className = "dl-conn-state err";
      }
      const sumEl = $("dlConnSummary");
      if (sumEl) {
        sumEl.textContent = text;
        sumEl.className = "dl-conn-summary err";
        sumEl.title = text;
      }
    }

    async function loadAll(silent) {
      try {
        const data = await getRaw("/stop_timeout_light");
        applyFormData(data);
        applyRuntime(data);
        if (!silent) log(zh ? "参数与状态已读取" : "Loaded config & runtime", "ok");
        return data;
      } catch (e) {
        applyError(msg(e));
        log((zh ? "读取失败：" : "Load failed: ") + msg(e), "err");
        if (!silent) toast(msg(e));
        throw e;
      }
    }

    async function refreshRuntime(silent) {
      try {
        const data = await getRaw("/stop_timeout_light");
        applyRuntime(data);
        if (!silent) log(zh ? "状态已刷新" : "Runtime refreshed", "ok");
        return data;
      } catch (e) {
        applyError(msg(e));
        if (!silent) {
          log((zh ? "刷新失败：" : "Refresh failed: ") + msg(e), "err");
          toast(msg(e));
        }
        throw e;
      }
    }

    async function saveAll(silentToast) {
      const timeoutSec = clampInt($("stTimeoutSec").value, 1, 600, 60);
      const pollMs = clampInt($("stPollMs").value, 100, 5000, 500);
      $("stTimeoutSec").value = String(timeoutSec);
      $("stPollMs").value = String(pollMs);
      syncSlidersFromInputs();

      const payload = {
        Enable: $("stEnable").checked ? "1" : "0",
        IsEnableLightAutoClose: $("stAutoClose").checked ? "1" : "0",
        TimeoutSec: String(timeoutSec),
        PollMs: String(pollMs),
      };
      try {
        await getRaw("/stop_timeout_light/set", payload);
        log((zh ? "参数已保存：Enable=" : "Saved: Enable=") + payload.Enable + " Timeout=" + timeoutSec + "s Poll=" + pollMs + "ms", "ok");
        if (!silentToast) toast(zh ? "参数已保存" : "Parameters saved");
        await refreshRuntime(true).catch(function () {});
      } catch (e) {
        applyError(msg(e));
        log((zh ? "保存失败：" : "Save failed: ") + msg(e), "err");
        toast(msg(e));
      }
    }

    function queueSave() {
      if (!$("stAutoPush").checked) return;
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        saveAll(true);
      }, 200);
    }

    bindClick(root, {
      reload: function () {
        return loadAll(false);
      },
      refresh: function () {
        return refreshRuntime(false);
      },
      saveParams: function () {
        return saveAll(false);
      },
      toggleEnable: function () {
        $("stEnable").checked = !$("stEnable").checked;
        return saveAll(false);
      },
      clearLog: function () {
        $("dlLog").innerHTML = "";
      },
      copyLog: function () {
        const text = $("dlLog") ? $("dlLog").innerText : "";
        if (navigator.clipboard && text) navigator.clipboard.writeText(text).then(function () { toast(zh ? "已复制日志" : "Log copied"); });
      },
    });

    $("rtTimeoutRange").addEventListener("input", function () {
      $("stTimeoutSec").value = this.value;
      $("rtTimeoutLabel").textContent = this.value + " s";
      queueSave();
    });
    $("rtPollRange").addEventListener("input", function () {
      $("stPollMs").value = this.value;
      $("rtPollLabel").textContent = this.value + " ms";
      queueSave();
    });
    $("stTimeoutSec").addEventListener("input", function () {
      syncSlidersFromInputs();
    });
    $("stTimeoutSec").addEventListener("change", function () {
      syncSlidersFromInputs();
      queueSave();
    });
    $("stPollMs").addEventListener("input", function () {
      syncSlidersFromInputs();
    });
    $("stPollMs").addEventListener("change", function () {
      syncSlidersFromInputs();
      queueSave();
    });
    $("stEnable").addEventListener("change", function () {
      queueSave();
    });
    $("stAutoClose").addEventListener("change", function () {
      queueSave();
    });
    $("stAutoPush").addEventListener("change", function () {
      log(this.checked ? (zh ? "实时推送已开启" : "Auto push on") : (zh ? "实时推送已关闭" : "Auto push off"), "info");
    });

    root.querySelectorAll("[data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        showTab(b.getAttribute("data-tab"));
      });
    });
    root.querySelectorAll("[data-kvgroup]").forEach(function (b) {
      b.addEventListener("click", function () {
        showGroup(b.getAttribute("data-kvgroup"));
      });
    });
    root.querySelectorAll(".dl-kvtable tr").forEach(function (row) {
      row.addEventListener("click", function () {
        selectKvRow(row);
      });
    });
    selectKvRow(root.querySelector('.dl-kvtable tr[data-kv="policy"]'));
    paintLightHints(root);
    wireLogCollapse(root, "stoptimeout");
    bindLightTabMemory(root, "stoptimeout", showTab);

    loadAll(true).catch(function () {});
    startPoll(function () {
      return refreshRuntime(true);
    }, $("dlPoll"), 1000);
  }

  global.DebugLight = {
    isZh: isZh,
    mountSerial: mountSerial,
    mountStrobe: mountStrobe,
    mountStopTimeout: mountStopTimeout,
  };
})(window);
