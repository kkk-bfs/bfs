/**
 * 通用设备调试单屏壳（PublicServer/views）
 * 支撑：左上连接/设备树 + 左下分组 key-value + 数据库 Key 说明 + 中间 Tab（默认调试说明）+ 右下三列日志
 */
(function (global) {
  "use strict";

  function esc(s) {
    if (s == null) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtTime() {
    const d = new Date();
    return d.toLocaleTimeString("zh-CN", { hour12: false });
  }

  let toastTimer = null;
  function toast(text, ms) {
    let el = document.getElementById("dsToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "dsToast";
      el.className = "ds-toast";
      document.body.appendChild(el);
    }
    el.textContent = String(text || "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, ms != null ? ms : 2200);
  }

  async function getAdv(key) {
    const res = await fetch("/api/v0/settings/advanced/get?key=" + encodeURIComponent(key), {
      credentials: "same-origin",
    });
    return res.json();
  }

  async function setAdv(key, val, remark) {
    const q = new URLSearchParams({ key: key, val: String(val), remark: remark || "" });
    const res = await fetch("/api/v0/settings/advanced/set?" + q.toString(), {
      credentials: "same-origin",
    });
    return res.json();
  }

  async function reloadSettings() {
    try {
      await fetch("/api/v0/settings/reload", { credentials: "same-origin" });
    } catch (_) {
      /* ignore */
    }
  }

  function ddValueOf(el) {
    if (el.type === "checkbox") return el.checked ? "1" : "0";
    return el.value;
  }

  async function saveAllDdKeys(root, opts) {
    const o = opts || {};
    const scope = root || document;
    const nodes = scope.querySelectorAll("[data-dd-key]");
    if (!nodes.length) return { ok: true, count: 0, errors: [] };

    const errors = [];
    const reqs = Array.prototype.map.call(nodes, function (el) {
      const key = el.getAttribute("data-dd-key");
      const remark = el.getAttribute("data-dd-remark") || key;
      const val = ddValueOf(el);
      return setAdv(key, val, remark)
        .then(function (res) {
          if (res && res.success === false) {
            errors.push(key + ": " + (res.message || res.error || "保存失败"));
          }
        })
        .catch(function (e) {
          errors.push(key + ": " + (e && e.message ? e.message : String(e)));
        });
    });

    await Promise.all(reqs);
    if (o.reload !== false) await reloadSettings();
    return { ok: errors.length === 0, count: nodes.length, errors: errors };
  }

  function startPoll(fn, selectEl, defaultMs) {
    let timer = null;
    function tick() {
      Promise.resolve()
        .then(fn)
        .catch(function () {});
    }
    function restart() {
      if (timer) clearInterval(timer);
      timer = null;
      const ms = selectEl ? parseInt(selectEl.value, 10) : defaultMs != null ? defaultMs : 2000;
      if (ms > 0) timer = setInterval(tick, ms);
    }
    if (selectEl) selectEl.addEventListener("change", restart);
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

  function init(rootOrEl, opts) {
    const o = opts || {};
    const root =
      typeof rootOrEl === "string"
        ? document.getElementById(rootOrEl)
        : rootOrEl || document;

    const logEl = root.querySelector("#dsLog") || document.getElementById("dsLog");
    const descEl = root.querySelector("#dsKvDesc") || document.getElementById("dsKvDesc");
    const logbarEl = root.querySelector(".ds-logbar") || document.querySelector(".ds-logbar");
    let logLatestEl = null;

    function updateLogLatest(text) {
      if (logLatestEl) logLatestEl.textContent = text ? String(text) : "";
    }

    function setupLogCollapse() {
      if (!logbarEl) return;
      const head = logbarEl.querySelector(".ds-loghead");
      if (!head || head.querySelector('[data-ds-act="toggleLog"]')) return;
      const storeKey = "dbg-ds-log-collapsed:" + location.pathname;
      logLatestEl = document.createElement("span");
      logLatestEl.className = "ds-log-latest";
      const meta = head.querySelector(".ds-logmeta");
      if (meta) head.insertBefore(logLatestEl, meta);
      else head.appendChild(logLatestEl);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ds-btn compact";
      btn.setAttribute("data-ds-act", "toggleLog");
      function syncBtn(collapsed) {
        logbarEl.classList.toggle("is-collapsed", collapsed);
        btn.textContent = collapsed ? "展开" : "收起";
      }
      let collapsed = false;
      try { collapsed = sessionStorage.getItem(storeKey) === "1"; } catch (_) { /* ignore */ }
      syncBtn(collapsed);
      if (meta) meta.appendChild(btn);
      else head.appendChild(btn);
      btn.addEventListener("click", function () {
        collapsed = !logbarEl.classList.contains("is-collapsed");
        syncBtn(collapsed);
        try { sessionStorage.setItem(storeKey, collapsed ? "1" : "0"); } catch (_) { /* ignore */ }
      });
    }

    function log(text, level) {
      if (!logEl) return;
      const lvl = level === "ok" || level === "err" ? level : "info";
      const tm = fmtTime();
      const msgText = String(text || "");
      updateLogLatest("[" + tm + "] " + msgText);
      if (logEl.tagName === "TBODY") {
        const label = lvl === "ok" ? "成功" : lvl === "err" ? "错误" : "信息";
        const tr = document.createElement("tr");
        tr.className = lvl;
        tr.innerHTML =
          '<td class="ds-log-lv"><span class="ds-log-tag">' + esc(label) + "</span></td>" +
          '<td class="ds-log-tm">' + esc(tm) + "</td>" +
          '<td class="ds-log-msg">' + esc(msgText) + "</td>";
        logEl.insertBefore(tr, logEl.firstChild);
        while (logEl.children.length > 80) logEl.removeChild(logEl.lastChild);
        return;
      }
      const line = document.createElement("div");
      line.className = lvl;
      line.textContent = "[" + tm + "] " + msgText;
      logEl.insertBefore(line, logEl.firstChild);
      while (logEl.children.length > 80) logEl.removeChild(logEl.lastChild);
    }

    function setConn(mode, stateText, summaryText) {
      const dot = root.querySelector("#dsConnDot") || document.getElementById("dsConnDot");
      const st = root.querySelector("#dsConnState") || document.getElementById("dsConnState");
      const sum = root.querySelector("#dsConnSummary") || document.getElementById("dsConnSummary");
      if (dot) {
        dot.className = "ds-dot" + (mode === "ok" ? " ok" : mode === "err" ? " bad" : mode === "busy" ? " busy" : "");
      }
      if (st && stateText !== undefined) {
        st.textContent = stateText;
        st.className = "ds-conn-state" + (mode === "ok" ? " ok" : mode === "err" ? " err" : mode === "busy" ? " busy" : "");
      }
      if (sum && summaryText !== undefined) {
        sum.textContent = summaryText || "—";
        sum.className = "ds-conn-summary" + (mode === "err" ? " err" : "");
        sum.title = summaryText || "";
      }
    }

    function setUpdated() {
      const el = root.querySelector("#dsLastUpdate") || document.getElementById("dsLastUpdate");
      if (el) el.textContent = fmtTime();
    }

    function tabStorageKey() {
      try {
        const u = new URL(location.href);
        ["theme", "spxPreset", "spxAccent", "spxFontPx", "lang", "debugEmbed", "hideNavbar"].forEach(function (k) {
          u.searchParams.delete(k);
        });
        return "dbg-ds-tab:" + u.pathname + (u.search ? u.search : "");
      } catch (_) {
        return "dbg-ds-tab:" + location.pathname;
      }
    }

    function showTab(name) {
      root.querySelectorAll("[data-ds-tab]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-ds-tab") === name);
      });
      root.querySelectorAll("[data-ds-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-ds-panel") !== name;
      });
      try {
        if (name) sessionStorage.setItem(tabStorageKey(), name);
      } catch (_) { /* ignore */ }
      if (typeof o.onTabChange === "function") {
        o.onTabChange(name);
      }
    }

    function activatePreferredTab() {
      const buttons = Array.prototype.filter.call(root.querySelectorAll("[data-ds-tab]"), function (b) {
        return !b.hidden;
      });
      if (!buttons.length) return "";
      const names = buttons.map(function (b) { return b.getAttribute("data-ds-tab"); });
      let stored = "";
      try { stored = sessionStorage.getItem(tabStorageKey()) || ""; } catch (_) { /* ignore */ }
      let name = stored && names.indexOf(stored) >= 0 ? stored : "";
      if (!name) {
        const live = buttons.find(function (b) { return b.getAttribute("data-ds-tab") !== "notes"; });
        name = live ? live.getAttribute("data-ds-tab") : names[0];
      }
      showTab(name);
      return name;
    }

    function rowLabel(row) {
      const nameEl = row ? row.querySelector("td.k") : null;
      if (!nameEl) return "";
      const clone = nameEl.cloneNode(true);
      clone.querySelectorAll(".ds-k-hint, .ds-restart-badge").forEach(function (n) { n.remove(); });
      return clone.textContent.trim();
    }

    function paintRowHints() {
      root.querySelectorAll(".ds-kvtable tr[data-ds-kv]").forEach(function (row) {
        const cell = row.querySelector("td.k");
        if (!cell) return;
        const needRestart =
          row.getAttribute("data-restart") === "1" ||
          !!row.querySelector('[data-dd-restart="1"]') ||
          /重启生效|需重启|需要重启/.test(row.getAttribute("data-desc") || "");
        if (needRestart && !cell.querySelector(".ds-restart-badge")) {
          const badge = document.createElement("span");
          badge.className = "ds-restart-badge";
          badge.textContent = "需重启";
          const hintNode = cell.querySelector(".ds-k-hint");
          if (hintNode) cell.insertBefore(badge, hintNode);
          else cell.appendChild(badge);
        }
        if (!cell.querySelector(".ds-k-hint")) {
          const rawDesc = (row.getAttribute("data-desc") || "").replace(/\s+/g, " ").trim();
          if (rawDesc) {
            const hint = document.createElement("span");
            hint.className = "ds-k-hint";
            hint.textContent = rawDesc.length > 64 ? rawDesc.slice(0, 64) + "…" : rawDesc;
            hint.title = rawDesc;
            cell.appendChild(hint);
          }
        }
      });
    }

    function resolveRowDbKey(row) {
      if (!row) return "";
      if (typeof o.resolveDbKey === "function") {
        const k = o.resolveDbKey(row);
        if (k) return k;
      }
      const direct = row.getAttribute("data-dbkey");
      if (direct) return direct;
      const dd = row.querySelector("[data-dd-key]");
      return dd ? dd.getAttribute("data-dd-key") || "" : "";
    }

    function selectKvRow(row) {
      root.querySelectorAll(".ds-kvtable tr.on").forEach(function (r) {
        r.classList.remove("on");
      });
      if (!descEl) return;
      if (!row) {
        descEl.textContent = "点击一行查看数据库键名与功能说明";
        return;
      }
      row.classList.add("on");
      const name = rowLabel(row);
      const dbKey = resolveRowDbKey(row);
      const desc = row.getAttribute("data-desc") || "—";
      descEl.innerHTML =
        '<div class="ds-kv-meta">' +
        (name ? "<strong>" + esc(name) + "</strong>" : "") +
        (dbKey
          ? "<code>" + esc(dbKey) + "</code>"
          : '<span class="ds-kv-nokey">无数据库键</span>') +
        "</div><div>" + esc(desc) + "</div>";
    }

    function showGroup(name) {
      root.querySelectorAll("[data-ds-group]").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-ds-group") === name);
      });
      let firstRow = null;
      root.querySelectorAll("tr[data-ds-kv]").forEach(function (row) {
        const hide = row.getAttribute("data-ds-kv") !== name;
        row.hidden = hide;
        if (!hide && !firstRow) firstRow = row;
      });
      selectKvRow(firstRow);
      if (typeof o.onGroupChange === "function") {
        o.onGroupChange(name);
      }
    }

    root.querySelectorAll("[data-ds-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        showTab(b.getAttribute("data-ds-tab"));
      });
    });

    root.querySelectorAll("[data-ds-group]").forEach(function (b) {
      b.addEventListener("click", function () {
        showGroup(b.getAttribute("data-ds-group"));
      });
    });

    root.addEventListener("click", function (ev) {
      const row = ev.target.closest(".ds-kvtable tr[data-ds-kv]");
      if (row && root.contains(row)) {
        selectKvRow(row);
      }
      const actBtn = ev.target.closest("[data-ds-act]");
      if (!actBtn || !root.contains(actBtn)) return;
      const act = actBtn.getAttribute("data-ds-act");
      if (act === "clearLog" && logEl) {
        logEl.innerHTML = "";
        updateLogLatest("");
      } else if (act === "copyLog" && logEl) {
        const text = logEl.innerText || "";
        if (navigator.clipboard && text) {
          navigator.clipboard.writeText(text).then(function () {
            toast("已复制日志");
          });
        }
      } else if (act === "saveParams") {
        if (typeof o.onSaveParams === "function") {
          Promise.resolve(o.onSaveParams()).catch(function (e) {
            const msg = e && e.message ? e.message : String(e);
            log("保存失败：" + msg, "err");
            toast(msg);
          });
        } else {
          saveAllDdKeys(root).then(function (r) {
            if (r.ok) {
              log("参数已保存（" + r.count + " 项）", "ok");
              toast("参数已保存");
            } else {
              log("部分参数保存失败：" + r.errors.join("；"), "err");
              toast("部分参数保存失败");
            }
          });
        }
      }
    });

    const firstGroupBtn = root.querySelector("[data-ds-group].on") || root.querySelector("[data-ds-group]");
    if (firstGroupBtn) {
      showGroup(firstGroupBtn.getAttribute("data-ds-group"));
    } else {
      selectKvRow(root.querySelector(".ds-kvtable tr[data-ds-kv]:not([hidden])"));
    }

    setupLogCollapse();
    paintRowHints();
    activatePreferredTab();

    const kvTable = root.querySelector(".ds-kvtable");
    if (kvTable && global.MutationObserver) {
      const hintWatch = new MutationObserver(function () {
        paintRowHints();
      });
      hintWatch.observe(kvTable, { childList: true, subtree: true });
    }

    return {
      showTab: showTab,
      activatePreferredTab: activatePreferredTab,
      showGroup: showGroup,
      selectKvRow: selectKvRow,
      log: log,
      setConn: setConn,
      setUpdated: setUpdated,
      toast: toast,
    };
  }

  global.DebugShell = {
    esc: esc,
    fmtTime: fmtTime,
    toast: toast,
    getAdv: getAdv,
    setAdv: setAdv,
    reloadSettings: reloadSettings,
    saveAllDdKeys: saveAllDdKeys,
    startPoll: startPoll,
    init: init,
  };
})(window);
