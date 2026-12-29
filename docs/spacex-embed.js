/**
 * CEF 嵌入弹窗启动：?embedPopup=<key>&lang=zh-CN
 * 关闭走 CallBridge.invoke('close')；支持 QCef broadcastEvent setEmbedPopup 页内切换
 */
(function (global) {
  "use strict";

  function qs(name) {
    try {
      return new URLSearchParams(location.search).get(name);
    } catch (_) {
      const m = location.search.match(new RegExp("[?&]" + name + "=([^&]*)"));
      return m ? decodeURIComponent(m[1]) : null;
    }
  }

  /** 弹窗打开分段耗时 → Qt SpxPopupPerf（phase: ctxLoaded|bootDone） */
  function notifyPopupPerf(phase, extra) {
    try {
      if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
        const tag =
          (extra != null && String(extra) !== "" ? String(extra) : "") +
          (typeof performance !== "undefined" && performance.now
            ? " navMs=" + Math.round(performance.now())
            : "");
        global.CallBridge.invoke("popupPerf", String(phase || "boot"), tag);
      }
    } catch (_) { /* ignore */ }
  }

  function closeNative(code) {
    try {
      if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
        global.CallBridge.invoke("close", code == null ? 0 : code);
        return;
      }
    } catch (_) { /* ignore */ }
    try {
      global.close();
    } catch (_) { /* ignore */ }
  }

  // CustomUI erpinput 的 saveForm 是 await fetch 返回后才 invoke("close")。
  // 点击处理函数在 await 处返回，渲染进程先把鼠标 ACK 发回去，关窗才落在这次点击之外。
  // setTimeout 会被 CEF 等 ACK 的嵌套循环提前跑掉，invoke 和 hide 仍卡在同一次点击里。
  function yieldPastMouseAck() {
    return fetch("/api/v0/__spx_yield", { method: "GET", cache: "no-store" }).catch(function () {});
  }

  function fallbackCtx(lang) {
    return {
      lang: lang || "zh-CN",
      // 字段名与 preview/spacex-main.html state 对齐
      state: {
        lang: lang || "zh-CN",
        speed: 0,
        widthCm: 0,
        lengthM: 0,
        targetM: 100,
        tension: 0,
        fabricTension: 0,
        rollTension: 0,
        swingAmplitude: 0,
        unwind: 0,
        colorDiff: 0,
        weightKg: 0,
        weightGrossKg: 0,
        weightNetKg: 0,
        recentWeights: [],
        cpu: 0,
        gpu: 0,
        machineState: 0,
        alarm: 0,
        alarmMsg: "",
        alarmList: [],
        history: [],
        artificalRois: [],
        artificalRoiId: null,
        artificalMode: "rect",
        artificalRoiSeq: 1,
        artificalImgType: 0,
        artificalLabelModal: false,
        artificalLabelFilter: "",
        artificalConfirm: null,
        artificalConfirmId: null,
        typePicker: { open: false, source: "", targetId: null, filter: "", pending: null },
        editSelectedId: null,
        editConfirm: null,
        netWidth: { measuring: false, last: 0 },
        recordsUi: {
          panel: "sheets",
          enableDyeing: true,
          enableRunStat: true,
          dyeingUrl: "http://localhost:1234/views/bfslotreport",
          runStatUrl: "http://localhost:1234/views/bfsrunstat",
          filter: 0,
          queryType: 0,
          queryValue: "",
          queryDate: "",
          queryDate2: "",
          page: 1,
          totalLengthM: 0,
          cols: [],
          availableCols: [],
          settingsOpen: false,
          draftCols: null,
          settingsQuery: "",
          settingsActiveIdx: -1,
        },
      },
      sheet: {
        lotNo: "-",
        rollNo: "-",
        checkId: "-",
        fabricName: "-",
        fabricColor: "-",
        userName: "",
      },
      defects: [],
      aidedDefects: [],
      fourPoints: { total: 0, per100: 0 },
      history: [],
      about: {
        version: "-",
        buildTime: "-",
        gitInfo: "-",
        machineProject: 0,
        machineSerial: "-",
        erpFactory: "-",
        installDate: "-",
        testMode: 0,
        isAdmin: false,
      },
    };
  }

  function toast(msg) {
    let el = document.getElementById("spxEmbedToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "spxEmbedToast";
      el.className = "spx-embed-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg || "";
    el.hidden = !msg;
    if (msg) {
      clearTimeout(toast._t);
      toast._t = setTimeout(() => {
        el.hidden = true;
      }, 2200);
    }
  }

  function resolvePopupKey() {
    const fromQs = qs("embedPopup");
    if (fromQs) return fromQs;
    try {
      if (global.__SPX_EMBED_POPUP__) return String(global.__SPX_EMBED_POPUP__);
    } catch (_) { /* ignore */ }
    const body = document.body;
    if (body && body.getAttribute) {
      const d = body.getAttribute("data-popup");
      if (d) return d;
    }
    return "about";
  }

  /** 应用 V3 主题：URL ?spxPreset=&spxAccent= 或原生 hot-reload 注入 */
  function applySpxThemeVars(vars) {
    if (!vars || typeof vars !== "object") return;
    const root = document.documentElement;
    if (!root || !root.style) return;
    window.__spxLastThemeVars = vars;
    const map = {
      "--space-black": vars.canvas || vars.spaceBlack,
      "--spectral": vars.ink || vars.spectral,
      "--muted": vars.muted,
      "--ghost-surface": vars.ghostSurface,
      "--ghost-border": vars.ghostBorder,
      "--ghost-border-strong": vars.ghostBorderStrong || vars.ghostBorder,
      "--panel-border": vars.panelBorder,
      "--overlay": vars.overlay,
      "--hud-panel": vars.hudPanel,
      "--hud-panel-hover": vars.accentSoft,
      "--accent": vars.accent,
      "--accent-soft": vars.accentSoft,
      "--progress-fill": vars.accent || vars.progressFill,
      "--progress-track": vars.progressTrack,
      "--ok": vars.ok,
      "--warn": vars.warn,
      "--bad": vars.bad,
      "--ink-rgb": vars.inkRgb,
      "--panel-rgb": vars.panelRgb,
      "--accent-rgb": vars.accentRgb,
      "--ok-rgb": vars.okRgb,
      "--warn-rgb": vars.warnRgb,
      "--bad-rgb": vars.badRgb,
    };
    const hexRgb = (hex) => {
      const m = String(hex || "").trim().replace("#", "");
      if (m.length !== 6) return "";
      const n = parseInt(m, 16);
      if (!Number.isFinite(n)) return "";
      return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
    };
    if (!map["--ink-rgb"]) map["--ink-rgb"] = hexRgb(map["--spectral"]);
    if (!map["--accent-rgb"]) map["--accent-rgb"] = hexRgb(map["--accent"]);
    if (!map["--ok-rgb"]) map["--ok-rgb"] = hexRgb(map["--ok"]);
    if (!map["--warn-rgb"]) map["--warn-rgb"] = hexRgb(map["--warn"]);
    if (!map["--bad-rgb"]) map["--bad-rgb"] = hexRgb(map["--bad"]);
    if (!map["--panel-rgb"]) map["--panel-rgb"] = hexRgb(map["--space-black"]);
    Object.keys(map).forEach((k) => {
      if (map[k]) root.style.setProperty(k, map[k]);
    });
    const canvas = vars.canvas || vars.spaceBlack || "";
    let themeId = String(vars.preset || "").toLowerCase();
    if (!themeId || themeId === "ops") {
      const hex = String(canvas).replace("#", "");
      if (hex.length === 6) {
        const n = parseInt(hex, 16);
        if (Number.isFinite(n)) {
          const r = (n >> 16) & 255;
          const g = (n >> 8) & 255;
          const b = n & 255;
          themeId = r + g + b > 420 ? "light" : "dark";
        }
      }
      if (!themeId) themeId = "dark";
    }
    if (themeId === "launch") themeId = "high_contrast";
    try {
      root.setAttribute("data-spx-theme", themeId);
    } catch (_) { /* ignore */ }
    if (canvas) {
      try {
        root.style.background = canvas;
        document.body.style.background = canvas;
      } catch (_) { /* ignore */ }
    }
    const ink = vars.ink || vars.spectral || "";
    if (ink) {
      try {
        root.style.color = ink;
        document.body.style.color = ink;
      } catch (_) { /* ignore */ }
    }
    const scheme = themeId === "light" ? "light" : "dark";
    try {
      root.style.colorScheme = scheme;
      document.body.style.colorScheme = scheme;
    } catch (_) { /* ignore */ }
    try {
      document.querySelectorAll(".spx-embed-shell, .spx-embed-root, .spx-popup-shell, .spx-popup-body").forEach(function (el) {
        if (canvas) el.style.background = canvas;
        if (ink) el.style.color = ink;
      });
    } catch (_) { /* ignore */ }
    try {
      const fontPx = window.__spxBaseFontPx;
      document.querySelectorAll("iframe.spx-debug-frame, iframe.spx-plct-frame").forEach(function (frame) {
        const w = frame.contentWindow;
        if (!w) return;
        try {
          if (typeof w.__spxApplyThemeVars === "function") w.__spxApplyThemeVars(vars);
          else w.postMessage({ type: "spx-theme", vars: vars, fontPx: fontPx }, "*");
          if (fontPx != null && typeof w.__spxApplyFontScale === "function") w.__spxApplyFontScale(fontPx);
        } catch (_) {
          try {
            w.postMessage({ type: "spx-theme", vars: vars, fontPx: fontPx }, "*");
          } catch (e) { /* ignore */ }
        }
      });
    } catch (_) { /* ignore */ }
  }

  /**
   * 密集弹窗（内容多）：疵点设置 / 设置 / 调试 / unwind
   * 基准字号相对 SPX_POPUP_FONT_PX 小 1px。
   * 检验单新建/编辑与主界面同级字号，便于现场辨认（不再 dense）。
   */
  function isDensePopupKey() {
    return false;
  }

  /**
   * 弹窗字号阶梯：全弹窗统一相对 SPX_POPUP_FONT_PX（默认 13）
   * 与主界面 HUD 对齐：xs=P-1 / sm=P / md=P+1 / lg=P+2 / xl=P+3 / brand=P+4
   */
  function applySpxFontScale(basePx) {
    const root = document.documentElement;
    if (!root || !root.style) return;
    let base = Number(basePx);
    if (!Number.isFinite(base)) base = Number(qs("spxFontPx") || 13);
    if (!Number.isFinite(base)) base = 13;
    base = Math.max(10, Math.min(24, Math.round(base)));
    window.__spxBaseFontPx = base;

    const p = base;
    window.__spxLastFontPx = p;
    window.__spxDenseFont = false;
    const px = (n) => Math.max(9, n) + "px";
    root.style.setProperty("--fs-xs", px(p - 1));
    root.style.setProperty("--fs-sm", px(p));
    root.style.setProperty("--fs-md", px(p + 1));
    root.style.setProperty("--fs-lg", px(p + 2));
    root.style.setProperty("--fs-xl", px(p + 3));
    root.style.setProperty("--fs-brand", px(p + 4));
    try {
      document.body.style.fontSize = px(p);
      document.body.classList.remove("spx-popup-dense");
    } catch (_) { /* ignore */ }
    try {
      document.querySelectorAll("iframe.spx-debug-frame, iframe.spx-plct-frame").forEach(function (frame) {
        const w = frame.contentWindow;
        if (!w) return;
        try {
          if (typeof w.__spxApplyFontScale === "function") w.__spxApplyFontScale(base);
          else w.postMessage({ type: "spx-theme", fontPx: base }, "*");
        } catch (_) {
          try {
            w.postMessage({ type: "spx-theme", fontPx: base }, "*");
          } catch (e) { /* ignore */ }
        }
      });
    } catch (_) { /* ignore */ }
  }

  window.__spxApplyThemeVars = applySpxThemeVars;
  window.__spxApplyFontScale = applySpxFontScale;
  window.__spxIsDensePopupKey = isDensePopupKey;

  function accentRgb(hex) {
    const m = String(hex || "").trim().replace("#", "");
    if (m.length !== 6) return null;
    const n = parseInt(m, 16);
    if (!Number.isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function normalizeSpxPreset(raw) {
    const p = String(raw || "dark").toLowerCase();
    if (p === "light" || p === "day" || p === "white") return "light";
    if (
      p === "high_contrast" ||
      p === "high-contrast" ||
      p === "hc" ||
      p === "contrast" ||
      p === "launch" ||
      p === "black"
    )
      return "high_contrast";
    return "dark"; // dark / ops / 缺省
  }

  function themeFromQuery() {
    const preset = normalizeSpxPreset(qs("spxPreset"));
    let accent = String(qs("spxAccent") || "").trim();
    if (accent && accent.charAt(0) !== "#") accent = "#" + accent;
    const presets = {
      dark: {
        canvas: "#0B0E12",
        ink: "#C9D0DC",
        muted: "#8B93A7",
        ghostSurface: "rgba(201,208,220,0.06)",
        ghostBorder: "rgba(201,208,220,0.16)",
        panelBorder: "#2A3140",
        overlay: "rgba(11,14,18,0.55)",
        hudPanel: "rgba(14,18,26,0.88)",
        accent: "#5B8CFF",
        accentSoft: "rgba(91,140,255,0.18)",
        progressTrack: "rgba(201,208,220,0.14)",
        ok: "#3DDC97",
        warn: "#E0B84A",
        bad: "#E85A5C",
      },
      light: {
        canvas: "#F4F6FA",
        ink: "#1A1F2A",
        muted: "#5A6478",
        ghostSurface: "rgba(26,31,42,0.04)",
        ghostBorder: "rgba(26,31,42,0.12)",
        panelBorder: "#D0D5DE",
        overlay: "rgba(244,246,250,0.72)",
        hudPanel: "rgba(255,255,255,0.92)",
        accent: "#3B6FE8",
        accentSoft: "rgba(59,111,232,0.16)",
        progressTrack: "rgba(26,31,42,0.12)",
        ok: "#1FA971",
        warn: "#C9971A",
        bad: "#D64545",
      },
      high_contrast: {
        canvas: "#000000",
        ink: "#FFFFFF",
        muted: "#C8CDD8",
        ghostSurface: "rgba(255,255,255,0.10)",
        ghostBorder: "rgba(255,255,255,0.36)",
        panelBorder: "#6A7388",
        overlay: "rgba(0,0,0,0.55)",
        hudPanel: "rgba(8,10,14,0.96)",
        accent: "#7EB0FF",
        accentSoft: "rgba(126,176,255,0.22)",
        progressTrack: "rgba(255,255,255,0.22)",
        ok: "#3DDC97",
        warn: "#E0B84A",
        bad: "#E85A5C",
      },
    };
    // 旧 URL ops/launch 仍可解析
    presets.ops = presets.dark;
    presets.launch = presets.high_contrast;
    const base = presets[preset] || presets.dark;
    const out = Object.assign({ preset: preset }, base);
    if (accent && /^#[0-9A-Fa-f]{6}$/.test(accent)) {
      out.accent = accent.toUpperCase();
      const rgb = accentRgb(accent);
      if (rgb) out.accentSoft = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.18)`;
    }
    return out;
  }

  async function boot() {
    const bootT0 =
      typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    const lang = qs("lang") || "zh-CN";
    const key = resolvePopupKey();
    document.documentElement.lang = lang.startsWith("zh") ? "zh-CN" : "en";
    document.body.classList.add("spx-embed");
    if (document.body && !document.body.getAttribute("data-popup"))
      document.body.setAttribute("data-popup", key);
    if (document.body && (qs("embedded") === "1" || (global.self && global.top && global.self !== global.top))) {
      document.body.classList.add("spx-sub-embed");
    }

    // 主题 / 字号：优先 URL 参数（与 SpxPopupHost / SpxTheme 对齐）
    try {
      applySpxThemeVars(themeFromQuery());
      applySpxFontScale(qs("spxFontPx") || 13, { key: key });
    } catch (e) {
      console.warn("applySpxThemeVars", e);
    }

    // 接收父页（如 records.html）的主题与语言同步消息
    try {
      global.addEventListener("message", function (ev) {
        const d = ev && ev.data;
        if (!d || d.type !== "spx-sync") return;
        try {
          if (d.preset || d.accent) {
            const base = themeFromQuery();
            if (d.preset) base.preset = d.preset;
            if (d.accent) base.accent = d.accent;
            applySpxThemeVars(base);
          }
        } catch (_) { /* ignore */ }
        if (d.lang && String(d.lang) !== lang) {
          lang = String(d.lang);
          if (liveCtx) liveCtx.lang = lang;
          if (defectPopupHostRef && typeof defectPopupHostRef.refresh === "function") {
            defectPopupHostRef.refresh([key], { force: true });
          }
        }
        if (d.query && typeof d.query === "object") {
          if (key === "dyeing" && typeof applyDyeingQueryParams === "function") {
            const ui = ensureDyeingUi();
            if (applyDyeingQueryParams(ui, d.query)) loadDyeingLots(defectPopupHostRef);
          } else if (key === "runstat" && typeof applyRunstatQueryParams === "function") {
            const ui = ensureRunstatUi();
            if (applyRunstatQueryParams(ui, d.query)) loadRunstatData(defectPopupHostRef);
          }
        }
      });
    } catch (_) { /* ignore */ }

    // V3 弹窗禁用右键菜单（与 WebView2 AreDefaultContextMenusEnabled=false 双保险）
    try {
      document.addEventListener(
        "contextmenu",
        function (e) {
          e.preventDefault();
        },
        true
      );
    } catch (_) {
      /* ignore */
    }

    let liveCtx = fallbackCtx(lang);
    liveCtx.lang = lang;
    let lastDetailSelectedId = null;

    // 疵点详情/编辑：?selectedId= / ?editSelectedId= 保证开页对接 /api/edit_defect/*
    function applySelectedIdFromQs() {
      if (!liveCtx.state) liveCtx.state = {};
      const editRaw = qs("editSelectedId");
      const selRaw = qs("selectedId");
      const raw = editRaw != null && editRaw !== "" ? editRaw : selRaw;
      if (raw == null || raw === "") return;
      const id = Number(raw);
      if (!Number.isFinite(id)) return;
      liveCtx.state.selectedId = id;
      liveCtx.state.editSelectedId = id;
    }
    applySelectedIdFromQs();

    // 新建拦截跳转：?filter=2 → 检验记录「未检验」（缺省参数不改默认 tab）
    function applyRecordsFilterFromQs() {
      const raw = qs("filter");
      if (raw == null || raw === "") return;
      const f = Number(raw);
      if (!Number.isFinite(f)) return;
      if (!liveCtx.state) liveCtx.state = {};
      if (!liveCtx.state.recordsUi) liveCtx.state.recordsUi = {};
      liveCtx.state.recordsUi.filter = f;
      liveCtx.state.recordsUi.page = 1;
    }
    applyRecordsFilterFromQs();

    // 所有弹窗默认不走 buildCtx(full)。full 会并行打 light/list、camera/list 等，
    // 易在光源锁或 QJsonObject::isEmpty 崩。各页用专用 ensure*/load* 补数据。
    const needFull = false;
    if (global.SpxApi) {
      try {
        liveCtx = await global.SpxApi.buildCtx(liveCtx, { full: needFull });
        liveCtx.lang = lang;
        if (key === "login" && typeof global.SpxApi.ensureLoginData === "function") {
          liveCtx = await global.SpxApi.ensureLoginData(liveCtx);
          liveCtx.lang = lang;
        }
        if (key === "plc" && typeof global.SpxApi.ensurePlcFastData === "function") {
          liveCtx = await global.SpxApi.ensurePlcFastData(liveCtx);
          liveCtx.lang = lang;
        }
        if ((key === "unwind" || key === "hardwareDebug")
            && typeof global.SpxApi.ensureUnwindPlcData === "function") {
          liveCtx = await global.SpxApi.ensureUnwindPlcData(liveCtx);
          liveCtx.lang = lang;
        }
        if (key === "camera" && typeof global.SpxApi.ensureCameraData === "function") {
          liveCtx = await global.SpxApi.ensureCameraData(liveCtx);
          liveCtx.lang = lang;
        }
        if (key === "light" && typeof global.SpxApi.ensureLightData === "function") {
          liveCtx = await global.SpxApi.ensureLightData(liveCtx);
          liveCtx.lang = lang;
        }
        // cpu/gpu：非 full 时不会拉 /performance，补序列（也可等 Qt 注入）
        if ((key === "cpu" || key === "gpu")
            && typeof global.SpxApi.ensurePerfHistory === "function") {
          liveCtx = await global.SpxApi.ensurePerfHistory(liveCtx);
          liveCtx.lang = lang;
        }
        // 重量：补毛/净重 + 最近 10 卷
        if (key === "weight" && typeof global.SpxApi.ensureWeightData === "function") {
          liveCtx = await global.SpxApi.ensureWeightData(liveCtx);
          liveCtx.lang = lang;
        }
        // 关于：补版本字段 + 本地更新说明.md
        if (key === "about" && typeof global.SpxApi.ensureAboutInfo === "function") {
          liveCtx = await global.SpxApi.ensureAboutInfo(liveCtx);
          liveCtx.lang = lang;
        }
      } catch (e) {
        console.warn("SpxApi.buildCtx failed", e);
      }
      // buildCtx 可能冲掉 recordsUi / selectedId，再应用一次 URL 参数
      applyRecordsFilterFromQs();
      applySelectedIdFromQs();
      if (key === "systemSettings") {
        try {
          liveCtx = await global.SpxApi.loadSystemSettingsUi(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("loadSystemSettingsUi", e);
          liveCtx.settingsLoaded = false;
        }
      }
      if (key === "widthSensor" && typeof global.SpxApi.ensureWidthSensorData === "function") {
        try {
          liveCtx = await global.SpxApi.ensureWidthSensorData(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("ensureWidthSensorData", e);
          liveCtx.settingsLoaded = false;
        }
      }
      const apiMs = Math.round(
        (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()) - bootT0
      );
      notifyPopupPerf("ctxLoaded", "apiMs=" + apiMs + " full=" + needFull);
    }

    async function reloadDefectSettingsUi(clothType, opts) {
      if (!global.SpxApi) return;
      liveCtx = await global.SpxApi.loadDefectSettingsUi(liveCtx, clothType, opts);
      liveCtx.lang = lang;
    }

    // 布种切换串行：快速连点只保留最新目标，避免并发 LoadAllPara/写 SelectedCloth 打崩 SQLite
    let defectClothSwitchBusy = false;
    let defectClothSwitchPending = null;
    let defectClothSwitchToken = 0;
    // switchDefectClothSerialized 定义早于 SpxPopupHost 创建，用 ref 避免 popupHost is not defined
    let defectPopupHostRef = null;

    function markDefectClothTabUi(clothId, loading) {
      const id = clothId != null ? String(clothId) : "";
      document.querySelectorAll(".spx-defect-cloth-tab").forEach((t) => {
        t.classList.toggle("active", id !== "" && t.getAttribute("data-cloth") === id);
        if (loading) t.setAttribute("aria-busy", "true");
        else t.removeAttribute("aria-busy");
      });
      const hid = document.getElementById("popDefectCloth");
      if (hid && id) hid.value = id;
      const bar = document.querySelector(".spx-defect-cloth-side") || document.querySelector(".spx-defect-cloth-bar");
      if (bar) bar.classList.toggle("is-loading", !!loading);
    }

    function rebuildDefectSettingsPopup() {
      const h = defectPopupHostRef;
      if (h && typeof h.rebuild === "function") h.rebuild();
    }

    async function switchDefectClothSerialized(clothId) {
      if (clothId == null || String(clothId) === "") return;
      defectClothSwitchPending = String(clothId);
      if (defectClothSwitchBusy) return;
      defectClothSwitchBusy = true;
      try {
        while (defectClothSwitchPending != null) {
          const target = defectClothSwitchPending;
          defectClothSwitchPending = null;
          const token = ++defectClothSwitchToken;
          markDefectClothTabUi(target, true);
          // 立刻清掉表格旧数据并重建，避免 Tab 已切但表仍是上一布种
          if (liveCtx.defectSettingsUi) {
            liveCtx.defectSettingsUi = Object.assign({}, liveCtx.defectSettingsUi, {
              clothId: target,
              defects: [],
              loaded: false,
            });
          }
          rebuildDefectSettingsPopup();
          try {
            await reloadDefectSettingsUi(target, { skipCloths: true });
            if (token !== defectClothSwitchToken) continue;
            // 若串行期间又点了别的布种，丢弃本次结果
            if (defectClothSwitchPending != null) continue;
            rebuildDefectSettingsPopup();
            requestAnimationFrame(() => {
              const tab = document.querySelector(".spx-defect-cloth-tab.active");
              if (tab && typeof tab.scrollIntoView === "function") {
                try {
                  tab.scrollIntoView({ inline: "nearest", block: "nearest" });
                } catch (_) { /* ignore */ }
              }
              markDefectClothTabUi(
                liveCtx && liveCtx.defectSettingsUi ? liveCtx.defectSettingsUi.clothId : target,
                false
              );
            });
          } catch (e) {
            console.warn("switchDefectCloth", e);
            markDefectClothTabUi(
              liveCtx && liveCtx.defectSettingsUi ? liveCtx.defectSettingsUi.clothId : "",
              false
            );
            rebuildDefectSettingsPopup();
          }
        }
      } finally {
        defectClothSwitchBusy = false;
        // 收尾期间又有新点击：再跑一轮
        if (defectClothSwitchPending != null) {
          switchDefectClothSerialized(defectClothSwitchPending);
        }
      }
    }

    // 疵点设置弹窗：开页先拉布种 + 当前参数（不进 1.5s 轮询，避免冲掉编辑）
    if (key === "defectSettings" && global.SpxApi) {
      try {
        await reloadDefectSettingsUi();
      } catch (e) {
        console.warn("loadDefectSettingsUi", e);
      }
    }

    async function reloadRecordsUi(opts) {
      if (!global.SpxApi || typeof global.SpxApi.loadRecordsUi !== "function") return;
      liveCtx = await global.SpxApi.loadRecordsUi(liveCtx, opts || { loadAvailable: true });
      liveCtx.lang = lang;
    }

    // 检验记录：开页拉列配置 + 列表，并按高度适配行数
    if (key === "records" && global.SpxApi) {
      try {
        await reloadRecordsUi({
          loadAvailable: true,
          reloadSheets: true,
          query: { limit: 800, offset: 0 },
        });
        // reload 可能冲掉 URL ?filter=；新建拦截跳转依赖 filter=2（未检验）
        applyRecordsFilterFromQs();
      } catch (e) {
        console.warn("loadRecordsUi", e);
      }
    }

    function readQueryObj(src) {
      if (src && typeof src === "object") return src;
      const out = {};
      try {
        new URLSearchParams(location.search).forEach((v, k) => {
          out[k] = v;
        });
      } catch (_) { /* ignore */ }
      return out;
    }

    function applyDyeingQueryParams(ui, src) {
      const p = readQueryObj(src);
      const pick = (...keys) => {
        for (const k of keys) {
          if (p[k] != null && String(p[k]).trim() !== "") return String(p[k]).trim();
        }
        return null;
      };
      let changed = false;
      const sd = pick("startdate", "startDate", "from");
      const ed = pick("enddate", "endDate", "to");
      const lot = pick("lotnumber", "lotNo", "vatNo", "lot");
      const fab = pick("clothname", "fabricName", "fabric");
      const col = pick("color");
      if (sd !== null && sd !== ui.startDate) { ui.startDate = sd; changed = true; }
      if (ed !== null && ed !== ui.endDate) { ui.endDate = ed; changed = true; }
      if (lot !== null) {
        if (lot !== ui.lotNo) { ui.lotNo = lot; changed = true; }
        if (lot !== ui.preferredVat) { ui.preferredVat = lot; changed = true; }
      }
      if (fab !== null && fab !== ui.fabricName) { ui.fabricName = fab; changed = true; }
      if (col !== null && col !== ui.color) { ui.color = col; changed = true; }
      return changed;
    }

    function applyRunstatQueryParams(ui, src) {
      const p = readQueryObj(src);
      const pick = (...keys) => {
        for (const k of keys) {
          if (p[k] != null && String(p[k]).trim() !== "") return String(p[k]).trim();
        }
        return null;
      };
      let changed = false;
      const ed = pick("enddate", "endDate", "to");
      if (ed !== null && ed !== ui.endDate) { ui.endDate = ed; changed = true; }
      const daysRaw = pick("days");
      if (daysRaw !== null) {
        const days = Math.max(1, Math.min(365, Math.floor(Number(daysRaw) || 0)));
        if (days >= 1) {
          const base = ui.endDate ? new Date(ui.endDate + "T00:00:00") : new Date();
          if (!Number.isNaN(base.getTime())) {
            const st = new Date(base.getTime());
            st.setDate(base.getDate() - (days - 1));
            const sdAuto =
              st.getFullYear() +
              "-" +
              String(st.getMonth() + 1).padStart(2, "0") +
              "-" +
              String(st.getDate()).padStart(2, "0");
            if (sdAuto !== ui.startDate) { ui.startDate = sdAuto; changed = true; }
          }
        }
      }
      const sd = pick("startdate", "startDate", "from");
      if (sd !== null && sd !== ui.startDate) { ui.startDate = sd; changed = true; }
      return changed;
    }

    function ensureDyeingUi() {
      if (!liveCtx.state) liveCtx.state = {};
      if (!liveCtx.state.dyeingUi) {
        liveCtx.state.dyeingUi = {
          startDate: "",
          endDate: "",
          lotNo: "",
          fabricName: "",
          color: "",
          preferredVat: "",
          lots: [],
          selectedVat: "",
          detail: null,
          loadingLots: false,
          loadingDetail: false,
          error: "",
        };
        applyDyeingQueryParams(liveCtx.state.dyeingUi);
      }
      return liveCtx.state.dyeingUi;
    }

    function ensureRunstatUi() {
      if (!liveCtx.state) liveCtx.state = {};
      if (!liveCtx.state.runstatUi) {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 6);
        const fmt = (d) =>
          d.getFullYear() +
          "-" +
          String(d.getMonth() + 1).padStart(2, "0") +
          "-" +
          String(d.getDate()).padStart(2, "0");
        liveCtx.state.runstatUi = {
          startDate: fmt(start),
          endDate: fmt(end),
          items: [],
          summary: {},
          status: "loading",
        };
        applyRunstatQueryParams(liveCtx.state.runstatUi);
      }
      return liveCtx.state.runstatUi;
    }

    function normalizeLotDetailItem(raw) {
      const defectsRaw = Array.isArray(raw && raw.defects) ? raw.defects : [];
      const defects = defectsRaw.map((item) => ({
        name: String((item && (item.name || item.defectName || item.Title)) || "").trim(),
        type: Number((item && (item.type || item.DefectType)) || 0) || 0,
        count: Number((item && (item.count || item.defectCount)) || 0) || 0,
      }));
      const defectCountFromList = defects.reduce((sum, d) => sum + d.count, 0);
      const rollStatsRaw = Array.isArray(raw && raw.rollStats) ? raw.rollStats : [];
      const rollStats = rollStatsRaw.map((item) => ({
        rollNo: String((item && (item.rollNo || item.RollNumber || item.rollnumber)) || ""),
        length: Number((item && (item.length || item.ClothLength)) || 0) || 0,
        deductPoints: Number((item && (item.deductPoints || item.TotalPoints)) || 0) || 0,
        grade1Count: Number((item && (item.grade1Count || item.Grade1Number)) || 0) || 0,
        grade2Count: Number((item && (item.grade2Count || item.Grade2Number)) || 0) || 0,
        grade3Count: Number((item && (item.grade3Count || item.Grade3Number)) || 0) || 0,
        grade4Count: Number((item && (item.grade4Count || item.Grade4Number)) || 0) || 0,
      }));
      return {
        vatNo: String((raw && (raw.vatNo || raw.lotnumber || raw.lotNumber)) || ""),
        inspectDate: String((raw && (raw.inspectDate || raw.starttime || raw.StartTime)) || ""),
        fabricName: String((raw && (raw.fabricName || raw.clothname || raw.ClothName)) || ""),
        color: String((raw && (raw.color || raw.Color)) || ""),
        machineNo: String((raw && (raw.machineNo || raw.machineno || raw.MachineNo)) || "-"),
        totalLength: Number((raw && (raw.totalLength || raw.clothlength || raw.ClothLength)) || 0) || 0,
        defectCount: Number((raw && raw.defectCount) || 0) || defectCountFromList,
        passRate: Number((raw && raw.passRate) || 0) || 0,
        scorePer100m: Number((raw && raw.scorePer100m) || 0) || 0,
        defects,
        rollStats,
      };
    }

    async function loadDyeingDetail(vatNo, hostRef) {
      const ui = ensureDyeingUi();
      const refresh = () => {
        const h = hostRef || defectPopupHostRef;
        if (h && typeof h.refresh === "function") h.refresh(["dyeing"], { force: true });
      };
      ui.selectedVat = String(vatNo || "");
      ui.loadingDetail = true;
      ui.detail = null;
      refresh();
      try {
        const res = await global.SpxApi.getLotReport(vatNo, lang);
        ui.detail = normalizeLotDetailItem((res && res.item) || res || {});
      } catch (e) {
        console.warn("loadDyeingDetail", e);
        ui.detail = null;
      } finally {
        ui.loadingDetail = false;
        refresh();
      }
    }

    async function loadDyeingLots(hostRef) {
      const ui = ensureDyeingUi();
      const refresh = () => {
        const h = hostRef || defectPopupHostRef;
        if (h && typeof h.refresh === "function") h.refresh(["dyeing"], { force: true });
      };
      if (!global.SpxApi || typeof global.SpxApi.getLotNumbers !== "function") return;
      ui.loadingLots = true;
      ui.error = "";
      refresh();
      try {
        const q = {};
        if (ui.startDate) q.startdate = ui.startDate;
        if (ui.endDate) q.enddate = ui.endDate;
        if (ui.lotNo) q.lotnumber = ui.lotNo;
        if (ui.fabricName) q.clothname = ui.fabricName;
        if (ui.color) q.color = ui.color;
        const json = await global.SpxApi.getLotNumbers(q);
        const list = Array.isArray(json) ? json : (json && Array.isArray(json.items) ? json.items : []);
        ui.lots = list
          .map((raw) => ({
            vatNo: String((raw && (raw.vatNo || raw.lotnumber || raw.lotNumber)) || ""),
            inspectDate: String((raw && (raw.inspectDate || raw.starttime || raw.StartTime)) || ""),
            fabricName: String((raw && (raw.fabricName || raw.clothname || raw.ClothName)) || ""),
            color: String((raw && (raw.color || raw.Color)) || ""),
          }))
          .filter((x) => x.vatNo);
        ui.loadingLots = false;
        if (ui.lots.length) {
          const pref = String(ui.preferredVat || "").trim();
          const match = pref && ui.lots.find((x) => x.vatNo === pref);
          await loadDyeingDetail(match ? match.vatNo : ui.lots[0].vatNo, hostRef);
        } else {
          ui.selectedVat = "";
          ui.detail = null;
          refresh();
        }
      } catch (e) {
        console.warn("loadDyeingLots", e);
        ui.loadingLots = false;
        ui.lots = [];
        ui.selectedVat = "";
        ui.detail = null;
        ui.error = lang.startsWith("zh") ? "加载失败" : "Load failed";
        refresh();
      }
    }

    async function loadRunstatData(hostRef) {
      const ui = ensureRunstatUi();
      const refresh = () => {
        const h = hostRef || defectPopupHostRef;
        if (h && typeof h.refresh === "function") h.refresh(["runstat"], { force: true });
      };
      if (!global.SpxApi || typeof global.SpxApi.getDailyRunStat !== "function") return;
      ui.status = "loading";
      refresh();
      try {
        const q = {};
        if (ui.startDate) q.startdate = ui.startDate;
        if (ui.endDate) q.enddate = ui.endDate;
        const data = await global.SpxApi.getDailyRunStat(q);
        ui.items = Array.isArray(data && data.items) ? data.items : [];
        ui.summary = (data && data.summary) || {};
        const hasRoll = ui.items.some((r) => Number(r && r.rollCount) > 0);
        ui.status = hasRoll ? "ok" : "empty";
      } catch (e) {
        console.warn("loadRunstatData", e);
        ui.items = [];
        ui.summary = {};
        ui.status = "failed";
      }
      refresh();
    }

    if (key === "dyeing" && global.SpxApi) {
      ensureDyeingUi();
      loadDyeingLots(null);
    }
    if (key === "runstat" && global.SpxApi) {
      ensureRunstatUi();
      loadRunstatData(null);
    }

    // 人工添加 / 编辑：开页拉 get_params + 列表/拼图
    if ((key === "artificalAddDefect" || key === "defectAdd") && global.SpxApi) {
      try {
        liveCtx = await global.SpxApi.loadAddDefectUi(liveCtx);
        liveCtx.lang = lang;
      } catch (e) {
        console.warn("loadAddDefectUi", e);
      }
    }
    if ((key === "artificalEditDefect" || key === "defectEdit") && global.SpxApi) {
      try {
        applySelectedIdFromQs();
        liveCtx = await global.SpxApi.loadEditDefectUi(liveCtx);
        liveCtx.lang = lang;
      } catch (e) {
        console.warn("loadEditDefectUi", e);
      }
    }
    // 疵点详情：补 localImgBase64 缩略图（对接 /api/edit_defect/get_defects）
    if (key === "defectDetail" && global.SpxApi && typeof global.SpxApi.loadDefectDetailUi === "function") {
      try {
        applySelectedIdFromQs();
        liveCtx = await global.SpxApi.loadDefectDetailUi(liveCtx);
        liveCtx.lang = lang;
        lastDetailSelectedId = liveCtx.state && liveCtx.state.selectedId;
      } catch (e) {
        console.warn("loadDefectDetailUi", e);
      }
    }

    // 贴标弹窗：开页拉 DetectionResultQueue 队首批次
    if (key === "defectAidedSelection" && global.SpxApi) {
      try {
        liveCtx = await global.SpxApi.loadAidedDefectsUi(liveCtx);
        liveCtx.lang = lang;
      } catch (e) {
        console.warn("loadAidedDefectsUi", e);
      }
    }

    /** 对齐 V1 DefectAidedSelection 定时器：非贴标中若启动/已走布 → 自动跳过关窗 */
    let aidedStartWatchTimer = null;
    let aidedStartWatchRunning = false;

    function stopAidedStartWatch() {
      if (aidedStartWatchTimer) {
        clearInterval(aidedStartWatchTimer);
        aidedStartWatchTimer = null;
      }
      aidedStartWatchRunning = false;
      // 保留 __spxAidedPopupHostRef：贴标中会停表，底栏「启动」注入仍需引用
    }

    function aidedAllList() {
      if (!Array.isArray(liveCtx.aidedDefectsAll)) liveCtx.aidedDefectsAll = [];
      if (!liveCtx.state) liveCtx.state = {};
      if (liveCtx.state.aidedShowAll == null) liveCtx.state.aidedShowAll = false;
      return liveCtx.aidedDefectsAll;
    }

    function syncAidedVisible() {
      const all = aidedAllList();
      // 一律按 X 升序（多路线也不按 line），避免 toggle 后顺序乱掉
      all.sort((a, b) => {
        if (a.x !== b.x) return a.x - b.x;
        return Number(a.id) - Number(b.id);
      });
      liveCtx.aidedDefects = liveCtx.state.aidedShowAll ? all.slice() : all.filter((c) => !c.filtered);
      return liveCtx.aidedDefects;
    }

    function aidedList() {
      return syncAidedVisible();
    }

    function refreshAidedView(popupHost) {
      syncAidedVisible();
      if (popupHost && typeof popupHost.refresh === "function")
        popupHost.refresh(["defectAidedSelection"], { force: true });
    }

    async function readAidedStartProbe() {
      const out = { currentY: 0, isStop: true, labelState: 1, startSeq: 0 };
      if (!global.SpxApi) return out;
      try {
        const raw = await global.SpxApi.getRealStatus();
        const st = (raw && raw.data && typeof raw.data === "object") ? raw.data : (raw || {});
        out.currentY = Number(st.current_y != null ? st.current_y : (st.CurrentY || 0)) || 0;
        const stopRaw = st.isstop != null ? st.isstop : st.IsStop;
        out.isStop = !(stopRaw === false || stopRaw === 0 || stopRaw === "0" || stopRaw === "false");
        out.labelState = Number(st.label_state != null ? st.label_state : (st.LabelState != null ? st.LabelState : 1));
      } catch (e) {
        console.warn("aided start probe status", e);
      }
      try {
        const gv = await global.SpxApi.getGlobalVar("global.plc.physicalStartForwardedSeq");
        const v = gv && (gv.value != null ? gv.value : gv.data && gv.data.value);
        out.startSeq = Number(v) || 0;
      } catch (e) {
        console.warn("aided start probe seq", e);
      }
      return out;
    }

    async function ackAidedSignals() {
      if (!global.SpxApi) return;
      await global.SpxApi.setGlobalVar("signal.defectaidedselection", "true");
      await global.SpxApi.setGlobalVar("signal.defectaidedselection.direct_close", "false");
      await global.SpxApi.setGlobalVar("signal.show.defectaidedselection", "false");
    }

    /** 启动跳过：忽略全部 → skip(ismove) → 关窗（贴标进行中不调用） */
    async function runAidedAutoSkipByStart(popupHost) {
      const zh = lang.startsWith("zh");
      if (!liveCtx.state) liveCtx.state = {};
      if (liveCtx.state.aidedBusy) return;
      liveCtx.state.aidedBusy = true;
      stopAidedStartWatch();
      aidedAllList().forEach((c) => { c.selected = false; });
      refreshAidedView(popupHost);
      const btn = (popupHost.bodyEl || document).querySelector('[data-act="aided-confirm"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = zh ? "启动跳过…" : "Start skip…";
      }
      try {
        try { await ackAidedSignals(); } catch (e) { console.warn("ackAidedSignals", e); }
        if (global.SpxApi) await global.SpxApi.beginLabellingSkip(true);
        toast(zh ? "已启动，跳过贴标继续验布" : "Started, skip labelling");
        liveCtx.state.aidedBusy = false;
        popupHost.closeWithResult(1);
      } catch (e) {
        console.warn("aided auto-skip by start", e);
        liveCtx.state.aidedBusy = false;
        refreshAidedView(popupHost);
        toast(zh ? "启动跳过失败，请手动跳过" : "Auto-skip failed, skip manually");
      }
    }

    /** Qt 底栏「启动」注入入口（贴标中 aidedBusy 时直接忽略） */
    global.__spxAidedAutoSkipByStart = function () {
      if (global.__spxAidedPopupHostRef)
        runAidedAutoSkipByStart(global.__spxAidedPopupHostRef);
    };

    async function startAidedStartWatch(popupHost) {
      stopAidedStartWatch();
      if (!global.SpxApi || !popupHost) return;
      global.__spxAidedPopupHostRef = popupHost;
      const probe0 = await readAidedStartProbe();
      if (!liveCtx.state) liveCtx.state = {};
      liveCtx.state.aidedOpenCurrentY = probe0.currentY;
      liveCtx.state.aidedOpenStartSeq = probe0.startSeq;
      liveCtx.state.aidedOpenIsStop = probe0.isStop;
      aidedStartWatchRunning = true;
      aidedStartWatchTimer = setInterval(async () => {
        if (!aidedStartWatchRunning) return;
        if (liveCtx.state && liveCtx.state.aidedBusy) return;
        if (popupHost.activeKey && popupHost.activeKey !== "defectAidedSelection") {
          stopAidedStartWatch();
          return;
        }
        try {
          // 优先 Qt 直推快照（UI 启动会立刻改 isStop）；HTTP 作物理启动 seq / Y 兜底
          let isStop = true;
          let currentY = Number(liveCtx.state.aidedOpenCurrentY) || 0;
          let labelState = 1;
          let startSeq = Number(liveCtx.state.aidedOpenStartSeq) || 0;
          const native = global.__spxNativeLive && global.__spxNativeLive.state;
          if (native) {
            if (native.isStop != null) isStop = !!native.isStop;
            if (native.plcY != null) currentY = Number(native.plcY) || currentY;
          }
          const probe = await readAidedStartProbe();
          if (!native || native.isStop == null) isStop = probe.isStop;
          if (!native || native.plcY == null) currentY = probe.currentY;
          labelState = probe.labelState;
          startSeq = probe.startSeq;

          const openY = Number(liveCtx.state.aidedOpenCurrentY) || 0;
          const openSeq = Number(liveCtx.state.aidedOpenStartSeq) || 0;
          // 对齐 V1：仅物理启动转发 seq，或停机解除且 Y 已走过开窗位置
          // （勿用「IsStop 变 false」单独判断：开窗瞬间快照滞后会误跳过关窗）
          const physicalStart = startSeq > openSeq;
          const movedWhileRunning =
            !isStop && Number(labelState) === 1 && currentY > openY;
          if (!physicalStart && !movedWhileRunning) return;
          console.log("aided auto-skip by start", {
            physicalStart: physicalStart,
            movedWhileRunning: movedWhileRunning,
            cy: currentY,
            openY: openY,
            seq: startSeq,
            openSeq: openSeq,
          });
          await runAidedAutoSkipByStart(popupHost);
        } catch (e) {
          console.warn("aided start watch", e);
        }
      }, 120);
    }

    /** 强制重绘检验记录，并按表格可视高度适配单页行数 */
    function refreshRecordsView(popupHost) {
      const hostRef = popupHost;
      if (!hostRef || typeof hostRef.refresh !== "function") return;
      hostRef.refresh(["records"], { force: true });
      try {
        if (!liveCtx.state) liveCtx.state = {};
        if (!liveCtx.state.recordsUi) liveCtx.state.recordsUi = {};
        const ui = liveCtx.state.recordsUi;
        const wrap = hostRef.bodyEl && hostRef.bodyEl.querySelector(".spx-records-table-wrap");
        const table = wrap && wrap.querySelector("table");
        if (!wrap || !table) return;
        const thead = table.querySelector("thead");
        const row = table.querySelector("tbody tr");
        const wrapH = wrap.clientHeight || 0;
        const headH = thead ? thead.offsetHeight : 36;
        const rowH = row && row.offsetHeight > 8 ? row.offsetHeight : 36;
        if (wrapH < 80 || rowH <= 0) return;
        const n = Math.max(3, Math.min(40, Math.floor((wrapH - headH - 2) / rowH)));
        if (ui.pageSize !== n) {
          ui.pageSize = n;
          const pages = Math.max(1, Math.ceil((Number(ui._lastTotal) || 0) / Math.max(1, n)));
          if ((Number(ui.page) || 1) > pages) ui.page = pages;
          hostRef.refresh(["records"], { force: true });
        }
      } catch (_) { /* ignore */ }
    }

    const host = new global.SpxPopupHost({
      getCtx: () => liveCtx,
      onAction: async (act, popupKey, popupHost) => {
        defectPopupHostRef = popupHost || host;
        popupHost._actEl = popupHost._actEl || null;
        // 所有弹窗 data-act 操作按钮写操作日志（Common.db / debugoperations）
        // 创建按钮的日志和建单请求都改到点击返回之后再发，避免 fetch 卡在鼠标确认里。
        try {
          if (act && act !== "sheet-create" && global.SpxApi && typeof global.SpxApi.logUiOp === "function") {
            const el = popupHost._actEl;
            const extra = el
              ? [
                  el.getAttribute("data-id"),
                  el.getAttribute("data-filter"),
                  el.getAttribute("data-page"),
                ]
                  .filter((x) => x != null && String(x) !== "")
                  .join(",")
              : "";
            global.SpxApi.logUiOp(
              String(act),
              extra,
              "CustomUIV3/" + String(popupKey || "embed")
            );
          }
        } catch (_) { /* ignore */ }
        try {
          if (act === "login-logout") {
            const msgEl = document.getElementById("popLoginMsg");
            if (msgEl) {
              msgEl.className = "spx-login-msg";
              msgEl.textContent = lang.startsWith("zh") ? "登出中..." : "Signing out...";
            }
            if (global.SpxApi) {
              await global.SpxApi.logout();
              liveCtx = await global.SpxApi.buildCtx(liveCtx);
              liveCtx.lang = lang;
            }
            if (msgEl) {
              msgEl.className = "spx-login-msg ok";
              msgEl.textContent = lang.startsWith("zh") ? "已登出" : "Logged out";
            }
            toast(lang.startsWith("zh") ? "已登出" : "Logged out");
            popupHost.closeWithResult(1);
            return;
          }
          if (act === "login-add-user") {
            const nameEl = document.getElementById("popLoginAddName");
            const noEl = document.getElementById("popLoginAddNo");
            const msgEl = document.getElementById("popLoginMsg");
            const name = nameEl ? String(nameEl.value || "").trim() : "";
            const inspectorNo = noEl ? String(noEl.value || "").trim() : "";
            const zh = lang.startsWith("zh");
            if (!name || !inspectorNo) {
              const err = zh ? "请填写姓名和工号" : "Name and ID required";
              if (msgEl) {
                msgEl.className = "spx-login-msg err";
                msgEl.textContent = err;
              }
              toast(err);
              return;
            }
            if (msgEl) {
              msgEl.className = "spx-login-msg";
              msgEl.textContent = zh ? "正在添加..." : "Adding...";
            }
            try {
              if (global.SpxApi) {
                await global.SpxApi.addUser(name, inspectorNo);
                const raw = await global.SpxApi.listUsers();
                const users = Array.isArray(raw) ? raw : (raw && raw.data) || [];
                liveCtx.users = users.map((u) => ({
                  id: u.ID != null ? u.ID : u.id,
                  name: String((u.Name || u.name || u.InspectorNo || u.inspectorNo || "")).trim(),
                  inspectorNo: String((u.InspectorNo || u.inspectorNo || "")).trim(),
                })).filter((u) => !!u.name);
                if (typeof popupHost.refreshLoginUsers === "function") {
                  popupHost.refreshLoginUsers(liveCtx.users, name);
                }
              }
              if (nameEl) nameEl.value = "";
              if (noEl) noEl.value = "";
              if (typeof popupHost.closeLoginAddPanel === "function") popupHost.closeLoginAddPanel();
              if (msgEl) {
                msgEl.className = "spx-login-msg ok";
                msgEl.textContent = zh ? "已新增操作员" : "Operator added";
              }
              toast(zh ? "已新增操作员" : "Operator added");
            } catch (e) {
              const err = (e && e.message) || (zh ? "添加失败" : "Add failed");
              if (msgEl) {
                msgEl.className = "spx-login-msg err";
                msgEl.textContent = err;
              }
              toast(err);
            }
            return;
          }
          if (act === "login-del-user") {
            const msgEl = document.getElementById("popLoginMsg");
            const zh = lang.startsWith("zh");
            const id = popupHost && popupHost._loginDelId;
            const delName = (popupHost && popupHost._loginDelName) || "";
            if (!id) {
              if (typeof popupHost.closeLoginConfirm === "function") popupHost.closeLoginConfirm();
              return;
            }
            if (msgEl) {
              msgEl.className = "spx-login-msg";
              msgEl.textContent = zh ? "正在删除..." : "Deleting...";
            }
            try {
              if (global.SpxApi) {
                await global.SpxApi.deleteUser(id);
                const raw = await global.SpxApi.listUsers();
                const users = Array.isArray(raw) ? raw : (raw && raw.data) || [];
                liveCtx.users = users.map((u) => ({
                  id: u.ID != null ? u.ID : u.id,
                  name: String((u.Name || u.name || u.InspectorNo || u.inspectorNo || "")).trim(),
                  inspectorNo: String((u.InspectorNo || u.inspectorNo || "")).trim(),
                })).filter((u) => !!u.name);
                const userEl = document.getElementById("popLoginUser");
                const keep = userEl && userEl.value !== delName ? userEl.value : "";
                if (typeof popupHost.refreshLoginUsers === "function") {
                  popupHost.refreshLoginUsers(liveCtx.users, keep);
                }
              }
              if (typeof popupHost.closeLoginConfirm === "function") popupHost.closeLoginConfirm();
              if (msgEl) {
                msgEl.className = "spx-login-msg ok";
                msgEl.textContent = zh ? "已删除操作员" : "Operator deleted";
              }
              toast(zh ? "已删除操作员" : "Operator deleted");
            } catch (e) {
              const err = (e && e.message) || (zh ? "删除失败" : "Delete failed");
              if (msgEl) {
                msgEl.className = "spx-login-msg err";
                msgEl.textContent = err;
              }
              toast(err);
            }
            return;
          }
          if (act === "login-ok") {
            const typeEl = document.getElementById("popLoginType");
            const userEl = document.getElementById("popLoginUser");
            const passEl = document.getElementById("popLoginPass") || document.getElementById("popLoginPwd");
            const msgEl = document.getElementById("popLoginMsg");
            const isAdmin = typeEl && typeEl.value === "admin";
            // 后台：username=admin + 密码 → 管理员；其它用户名无需密码
            const username = isAdmin ? "admin" : (userEl ? userEl.value : "");
            const password = isAdmin ? (passEl ? passEl.value : "") : "";
            if (msgEl) {
              msgEl.className = "spx-login-msg";
              msgEl.textContent = lang.startsWith("zh") ? "登录中..." : "Signing in...";
            }
            if (!username) {
              const err = lang.startsWith("zh")
                ? (isAdmin ? "请输入管理员密码" : "请选择操作员")
                : (isAdmin ? "Enter admin password" : "Select an operator");
              if (msgEl) {
                msgEl.className = "spx-login-msg err";
                msgEl.textContent = err;
              }
              toast(err);
              return;
            }
            if (isAdmin && !password) {
              const err = lang.startsWith("zh") ? "请输入管理员密码" : "Enter admin password";
              if (msgEl) {
                msgEl.className = "spx-login-msg err";
                msgEl.textContent = err;
              }
              toast(err);
              return;
            }
            try {
              if (global.SpxApi) {
                await global.SpxApi.login(username, password);
                liveCtx = await global.SpxApi.buildCtx(liveCtx);
                liveCtx.lang = lang;
              }
              if (msgEl) {
                msgEl.className = "spx-login-msg ok";
                msgEl.textContent = lang.startsWith("zh") ? "登录成功" : "Login OK";
              }
              toast(lang.startsWith("zh") ? "登录成功" : "Login OK");
              popupHost.closeWithResult(1);
            } catch (e) {
              const err = (e && e.message) || (lang.startsWith("zh") ? "登录失败" : "Login failed");
              if (msgEl) {
                msgEl.className = "spx-login-msg err";
                msgEl.textContent = err;
              }
              toast(err);
            }
            return;
          }
          if (act === "settings-live") {
            // 系统设置单项即时写入（对齐幅宽传感器 live）
            const el = popupHost._actEl;
            let inp = el;
            if (inp && !(inp.matches && inp.matches("[data-setting-key]"))) {
              inp =
                (inp.closest && inp.closest("[data-setting-key]")) ||
                (inp.closest &&
                  inp.closest("[data-settings-step]") &&
                  inp.closest("[data-settings-step]").querySelector("input[data-setting-key]")) ||
                null;
            }
            if (!inp || !global.SpxApi) return;
            let key = inp.getAttribute("data-setting-key");
            if (!key) return;
            const control = inp.getAttribute("data-setting-control") || "";
            let val =
              control === "toggle"
                ? inp.checked
                  ? "1"
                  : "0"
                : String(inp.value ?? "").trim();
            // 数值空串不落库（Number("")===0），避免步进/失焦竞态把参数清零
            if (control === "number") {
              const numRaw = String(val || "").trim().replace(",", ".");
              if (numRaw === "" || !Number.isFinite(Number(numRaw))) {
                const init = inp.getAttribute("data-setting-init");
                if (init != null && init !== "") inp.value = init;
                return;
              }
            }
            // 语言控件：对外键映射为 CurrentLanguage
            const persistKey = key === "__lang" ? "CurrentLanguage" : key;
            if (key.charAt(0) === "_" && key !== "__lang") return;
            const msgEl = document.getElementById("popSettingsMsg");
            const label =
              inp.getAttribute("data-remark") ||
              persistKey;
            if (liveCtx.settingsValues && String(liveCtx.settingsValues[persistKey]) === val) {
              if (msgEl) {
                msgEl.className = "spx-msg ok";
                msgEl.textContent = lang.startsWith("zh")
                  ? `${label} 无变化`
                  : `${label} unchanged`;
              }
              return;
            }
            try {
              if (msgEl) {
                msgEl.className = "spx-msg";
                msgEl.textContent = lang.startsWith("zh") ? "正在保存…" : "Saving…";
              }
              await global.SpxApi.updateAdvancedSettings({
                key: persistKey,
                val: val,
                source: "CustomUIV3-systemSettings",
              });
              if (!liveCtx.settingsValues) liveCtx.settingsValues = {};
              liveCtx.settingsValues[persistKey] = val;
              inp.setAttribute("data-setting-init", control === "toggle" ? val : String(inp.value ?? "").trim());
              if (persistKey === "CurrentLanguage") {
                const L = String(val).replace("_", "-");
                liveCtx.lang = L.indexOf("zh") === 0 ? "zh-CN" : L;
              }
              try {
                await global.SpxApi.reloadSettings();
              } catch (e) {
                console.warn("reloadSettings", e);
              }
              // 主题/字号等：通知原生尽快重载（关窗时也会再刷一次）
              try {
                if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                  global.CallBridge.invoke("systemSettingChanged", persistKey, val);
                }
              } catch (_) { /* ignore */ }
              if (persistKey === "CurrentLanguage" && popupHost && typeof popupHost.refresh === "function") {
                popupHost.refresh(["systemSettings"], { force: true });
              }
              const freshMsgEl = document.getElementById("popSettingsMsg");
              const curLang = String((liveCtx && liveCtx.lang) || lang || "");
              if (freshMsgEl) {
                freshMsgEl.className = "spx-msg ok";
                freshMsgEl.textContent = curLang.startsWith("zh")
                  ? `${label} 已保存`
                  : `${label} saved`;
              }
            } catch (e) {
              console.warn("settings-live", e);
              if (control === "toggle") {
                inp.checked = val === "1" ? false : true;
              } else {
                const init = inp.getAttribute("data-setting-init");
                if (init != null) inp.value = init;
              }
              if (msgEl) {
                msgEl.className = "spx-msg err";
                msgEl.textContent = lang.startsWith("zh") ? "写入失败" : "Save failed";
              }
              toast(lang.startsWith("zh") ? "设置保存失败" : "Save failed");
            }
            return;
          }
          if (act === "settings-save") {
            const payload =
              typeof global.spxCollectSettingsPayload === "function" ? global.spxCollectSettingsPayload() : {};
            const msgEl = document.getElementById("popSettingsMsg");
            if (msgEl) msgEl.textContent = lang.startsWith("zh") ? "正在保存…" : "Saving...";
            if (global.SpxApi) {
              await global.SpxApi.updateAdvancedSettings(payload, liveCtx.settingsValues || null);
              try {
                await global.SpxApi.reloadSettings();
              } catch (e) {
                console.warn("reloadSettings", e);
              }
              try {
                liveCtx = await global.SpxApi.loadSystemSettingsUi(liveCtx);
                liveCtx.lang = (payload.CurrentLanguage || liveCtx.lang || lang);
              } catch (e) {
                console.warn("loadSystemSettingsUi", e);
              }
            }
            if (payload.CurrentLanguage) liveCtx.lang = payload.CurrentLanguage;
            toast(lang.startsWith("zh") ? "已保存" : "Saved");
            popupHost.closeWithResult(1);
            return;
          }
          if (act === "ws-margin-live" || act === "ws-setting-live") {
            // 幅宽传感器参数即时写入：边距 / 开关 / 视觉检测方法
            const el = popupHost._actEl;
            let inp = null;
            if (el) {
              if (el.matches && el.matches("[data-setting-key]")) inp = el;
              else if (el.closest) {
                const wrap = el.closest("[data-ws-step], .spx-ws-toggle, .spx-ws-field");
                inp = wrap ? wrap.querySelector("[data-setting-key]") : null;
              }
            }
            if (!inp || !global.SpxApi) return;
            const key = inp.getAttribute("data-setting-key");
            if (!key) return;
            const control = inp.getAttribute("data-setting-control") || "";
            const val =
              control === "toggle"
                ? inp.checked
                  ? "1"
                  : "0"
                : String(inp.value ?? "").trim();
            const msgEl = document.getElementById("wsSaveMsg");
            const labelOf = () => {
              if (key === "DistanceToLeftEdge") return lang.startsWith("zh") ? "左边距" : "Left";
              if (key === "DistanceToRightEdge") return lang.startsWith("zh") ? "右边距" : "Right";
              if (key === "IsEnableWidthDetectorEdge")
                return lang.startsWith("zh") ? "传感器跟随布边" : "Sensor follow";
              if (key === "IsEnableImageWidth")
                return lang.startsWith("zh") ? "视觉幅宽测量" : "Vision measure";
              if (key === "IsEnabledShowEdge")
                return lang.startsWith("zh") ? "显示边距线" : "Show edge";
              if (key === "IsEnabledPinhole")
                return lang.startsWith("zh") ? "双针孔布边" : "Pinhole";
              if (key === "DetectEdgeMode")
                return lang.startsWith("zh") ? "视觉检测方法" : "Edge mode";
              return key;
            };
            if (liveCtx.settingsValues && String(liveCtx.settingsValues[key]) === val) {
              if (msgEl) {
                msgEl.className = "spx-msg ok";
                msgEl.textContent =
                  key === "DistanceToLeftEdge" || key === "DistanceToRightEdge"
                    ? `${labelOf()} ${val} mm`
                    : `${labelOf()} ${control === "toggle" ? (val === "1" ? "ON" : "OFF") : val}`;
              }
              // 内存已一致时仍刷一次顶栏，避免芯片滞后
              try {
                if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                  global.CallBridge.invoke("widthSensorChanged", key, val);
                }
              } catch (_) { /* ignore */ }
              return;
            }
            const remark = inp.getAttribute("data-remark") || "";
            try {
              await global.SpxApi.updateAdvancedSettings({
                key: key,
                val: val,
                remark: remark,
                source: "CustomUIV3-widthSensor",
              });
              if (!liveCtx.settingsValues) liveCtx.settingsValues = {};
              liveCtx.settingsValues[key] = val;
              inp.setAttribute("data-setting-init", val);
              // 立刻通知原生刷新顶栏幅宽芯片 L/R（裁剪边距）
              try {
                if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                  global.CallBridge.invoke("widthSensorChanged", key, val);
                }
              } catch (e) {
                console.warn("widthSensorChanged", e);
              }
              if (msgEl) {
                msgEl.className = "spx-msg ok";
                msgEl.textContent =
                  key === "DistanceToLeftEdge" || key === "DistanceToRightEdge"
                    ? `${labelOf()} ${val} mm`
                    : lang.startsWith("zh")
                      ? `${labelOf()} 已保存`
                      : `${labelOf()} saved`;
              }
            } catch (e) {
              console.warn(act, e);
              if (control === "toggle") {
                // 写失败回滚 UI，避免看起来已开实际未落库
                inp.checked = val === "1" ? false : true;
              }
              if (msgEl) {
                msgEl.className = "spx-msg err";
                msgEl.textContent = lang.startsWith("zh") ? "写入失败" : "Save failed";
              }
            }
            return;
          }
          if (act === "widthsensor-save") {
            const payload =
              typeof global.spxCollectSettingsPayload === "function" ? global.spxCollectSettingsPayload() : {};
            const msgEl = document.getElementById("wsSaveMsg");
            if (msgEl) {
              msgEl.className = "spx-msg";
              msgEl.textContent = lang.startsWith("zh") ? "正在保存…" : "Saving...";
            }
            if (global.SpxApi) {
              await global.SpxApi.updateAdvancedSettings(payload, liveCtx.settingsValues || null);
              try {
                await global.SpxApi.reloadSettings();
              } catch (e) {
                console.warn("reloadSettings", e);
              }
              try {
                liveCtx = await global.SpxApi.ensureWidthSensorData(liveCtx);
                liveCtx.lang = lang;
              } catch (e) {
                console.warn("reload widthSensor ctx", e);
              }
            }
            if (msgEl) {
              msgEl.className = "spx-msg ok";
              msgEl.textContent = lang.startsWith("zh") ? "已保存" : "Saved";
            }
            toast(lang.startsWith("zh") ? "已保存" : "Saved");
            popupHost.refresh(["widthSensor"]);
            return;
          }
          if (act === "widthsensor-refresh") {
            if (global.SpxApi) {
              try {
                const plcRaw = await global.SpxApi.getPlcStatus();
                const st =
                  plcRaw && plcRaw.data != null && typeof plcRaw.data === "object"
                    ? plcRaw.data
                    : plcRaw || {};
                const fmt = (v) => {
                  const n = Number(v);
                  return Number.isFinite(n) ? n.toFixed(1) : "—";
                };
                const set = (id, v) => {
                  const el = document.getElementById(id);
                  if (el) el.textContent = fmt(v);
                };
                set("wsLiveFabric", st.fabric_width);
                set("wsLivePlc", st.plc_fabric_width != null ? st.plc_fabric_width : st.fabric_width);
                set("wsLiveLeft", st.width_sensor_left);
                set("wsLiveRight", st.width_sensor_right);
                if (liveCtx.state) {
                  liveCtx.state.plc = Object.assign({}, liveCtx.state.plc || {}, st);
                  if (st.fabric_width != null) liveCtx.state.widthCm = Number(st.fabric_width);
                }
                toast(lang.startsWith("zh") ? "已刷新" : "Refreshed");
              } catch (e) {
                console.warn("widthsensor-refresh", e);
                toast(lang.startsWith("zh") ? "刷新失败" : "Refresh failed");
              }
            }
            return;
          }
          // 新建检验单：只走 /erp/postcreatesheet。await 让出这次点击，关窗不再进主界面写库。
          if (act === "sheet-create") {
            if (popupHost._sheetCreating) return;
            const val = (id) => {
              const el = document.getElementById(id);
              return el ? String(el.value || "").trim() : "";
            };
            const emptyEl = document.getElementById("popEmptySheet");
            const isEmpty = !!(emptyEl && (emptyEl.checked || emptyEl.value === "1"));
            const payload = {
              isemptysheet: isEmpty ? 1 : 0,
              LotNumber: val("popLot"),
              RollNumber: val("popRoll"),
              Color: val("popColor"),
              ClothName: val("popFabric"),
              FabricBarCode: val("popBarcode"),
            };
            const len = val("popTarget");
            if (len) payload.Length = len;
            if (!isEmpty && !payload.LotNumber && !payload.ClothName && !payload.FabricBarCode) {
              const err = lang.startsWith("zh") ? "请填写缸号/布料或扫描条码" : "Fill lot/fabric or scan barcode";
              toast(err);
              return;
            }
            popupHost._sheetCreating = true;
            const createEl = popupHost._actEl;
            if (createEl) {
              createEl.disabled = true;
              createEl.classList.add("busy");
            }
            const unlockCreate = function () {
              popupHost._sheetCreating = false;
              if (createEl) {
                createEl.disabled = false;
                createEl.classList.remove("busy");
              }
            };
            // 与 CustomUI erpinput.saveForm 相同：await fetch 让出这次点击，
            // 鼠标确认返回后再 invoke("close")。点击监听本身不等待这个 Promise。
            try {
              if (global.SpxApi) await global.SpxApi.createSheet(payload);
              if (global.SpxApi && typeof global.SpxApi.logUiOp === "function") {
                global.SpxApi.logUiOp("sheet-create", "", "CustomUIV3/" + String(popupKey || "embed"));
              }
              popupHost.closeWithResult(1);
            } catch (e) {
              console.warn("sheet-create", e);
              unlockCreate();
              toast((e && e.message) || (lang.startsWith("zh") ? "创建失败" : "Create failed"));
            }
            return;
          }
          if (act === "sheet-save") {
            // 修改当前检验单：postupdatesheet（不新建单号）
            const val = (id) => {
              const el = document.getElementById(id);
              return el ? String(el.value || "").trim() : "";
            };
            const payload = {
              LotNumber: val("popLot"),
              RollNumber: val("popRoll"),
              Color: val("popColor"),
              ClothName: val("popFabric"),
              FabricBarCode: val("popBarcode"),
              barcode: val("popBarcode"),
            };
            const len = val("popTarget");
            if (len) payload.Length = len;
            if (global.SpxApi) {
              try {
                if (typeof global.SpxApi.updateSheet === "function")
                  await global.SpxApi.updateSheet(payload);
                else
                  await global.SpxApi.createSheet(Object.assign({ isemptysheet: 0 }, payload));
              } catch (e) {
                console.warn("sheet-save", e);
                toast((e && e.message) || (lang.startsWith("zh") ? "保存失败" : "Save failed"));
                return;
              }
            }
            toast(lang.startsWith("zh") ? "已保存" : "Saved");
            popupHost.closeWithResult(1);
            return;
          }
          if (act === "bc-clear") {
            const bc = document.getElementById("popBarcode");
            if (bc) {
              bc.value = "";
              bc.focus();
            }
            return;
          }
          // 结检：await /realtime/stop_yes|stop_no，成功后再关窗。不在主界面跑结检遮罩。
          if (act === "finish-yes") {
            if (popupHost._finishClosing) return;
            popupHost._finishClosing = true;
            const yesEl =
              popupHost._actEl ||
              (popupHost.bodyEl && popupHost.bodyEl.querySelector('[data-act="finish-yes"]'));
            const noEl =
              popupHost.bodyEl && popupHost.bodyEl.querySelector('[data-act="finish-no"]');
            if (yesEl) {
              yesEl.disabled = true;
              yesEl.classList.add("busy");
            }
            if (noEl) noEl.disabled = true;
            toast(lang.startsWith("zh") ? "正在结束检验单…" : "Finishing sheet…");
            try {
              if (global.SpxApi) await global.SpxApi.stopYes();
              toast(lang.startsWith("zh") ? "结检成功，请点「新建」开新单" : "Sheet finished");
              popupHost.closeWithResult(1);
            } catch (e) {
              console.warn("finish-yes", e);
              popupHost._finishClosing = false;
              if (yesEl) {
                yesEl.disabled = false;
                yesEl.classList.remove("busy");
              }
              if (noEl) noEl.disabled = false;
              toast((e && e.message) || (lang.startsWith("zh") ? "结束失败" : "Finish failed"));
            }
            return;
          }
          if (act === "finish-no") {
            if (popupHost._finishClosing) return;
            popupHost._finishClosing = true;
            const noEl =
              popupHost._actEl ||
              (popupHost.bodyEl && popupHost.bodyEl.querySelector('[data-act="finish-no"]'));
            const yesEl =
              popupHost.bodyEl && popupHost.bodyEl.querySelector('[data-act="finish-yes"]');
            if (noEl) {
              noEl.disabled = true;
              noEl.classList.add("busy");
            }
            if (yesEl) yesEl.disabled = true;
            try {
              if (global.SpxApi) await global.SpxApi.stopNo();
              popupHost.closeWithResult(0);
            } catch (e) {
              console.warn("finish-no", e);
              popupHost._finishClosing = false;
              if (noEl) {
                noEl.disabled = false;
                noEl.classList.remove("busy");
              }
              if (yesEl) yesEl.disabled = false;
              toast((e && e.message) || (lang.startsWith("zh") ? "结束失败" : "Finish failed"));
            }
            return;
          }
          if (act === "nocloth-cancel") {
            if (global.SpxApi) {
              try { await global.SpxApi.noclothCancel(); } catch (e) { console.warn("noclothCancel", e); }
            }
            popupHost.closeWithResult(0);
            return;
          }
          if (act === "plc-apply" || act === "plc-live") {
            const actEl = popupHost && popupHost._actEl;
            const target =
              (actEl && actEl.id) ||
              (actEl && actEl.getAttribute && actEl.getAttribute("data-target")) ||
              "";
            // 未拉到设定值、或首屏抑制窗口内：禁止下发，避免重建/误触把 0 写入 PLC
            if (!(liveCtx && liveCtx.state && liveCtx.state.plcFastReady)) return;
            if (
              act === "plc-live" &&
              popupHost &&
              popupHost._plcSuppressLiveUntil &&
              Date.now() < popupHost._plcSuppressLiveUntil
            ) {
              return;
            }
            if (global.SpxApi) {
              await global.SpxApi.applyPlcFromDom(
                act === "plc-live" && target ? { target: target } : undefined
              );
            }
            const msg = document.getElementById("popPlcMsg");
            if (msg) {
              msg.textContent = lang.startsWith("zh") ? "已写入 PLC" : "Written to PLC";
              msg.className = "spx-plc-msg ok";
            }
            if (act === "plc-apply") {
              toast("PLC");
              popupHost.closeWithResult(1);
            }
            return;
          }
          if (act === "plct-cmd" || act === "plct-toggle" || act === "plct-hold-down" || act === "plct-hold-up" || act === "plct-apply" || act === "plct-nudge" || act === "plct-movex" || act === "plct-label-test") {
            const el = popupHost._actEl;
            const msg = document.getElementById("popPlcTestMsg");
            const setMsg = (ok, text) => {
              if (!msg) return;
              msg.textContent = text;
              msg.className = ok ? "spx-plct-msg ok" : "spx-plct-msg muted";
            };
            try {
              if (act === "plct-cmd" && el) {
                const cmd = el.getAttribute("data-cmd");
                if (cmd && global.SpxApi) await global.SpxApi.plcCommand(cmd);
                setMsg(true, lang.startsWith("zh") ? `已发送 ${cmd || ""}` : `Sent ${cmd || ""}`);
              } else if (act === "plct-toggle" && el) {
                const on = el.getAttribute("data-on");
                const off = el.getAttribute("data-off");
                const cmd = el.checked ? on : off;
                if (cmd && global.SpxApi) await global.SpxApi.plcCommand(cmd);
                setMsg(true, lang.startsWith("zh") ? `已发送 ${cmd || ""}` : `Sent ${cmd || ""}`);
              } else if (act === "plct-hold-down" && el) {
                const press = el.getAttribute("data-press");
                if (press && global.SpxApi) await global.SpxApi.plcCommand(press);
              } else if (act === "plct-hold-up" && el) {
                const release = el.getAttribute("data-release") || "XZZero";
                if (global.SpxApi) await global.SpxApi.plcCommand(release);
              } else if (act === "plct-nudge" && el) {
                const field = el.getAttribute("data-field");
                const delta = Number(el.getAttribute("data-delta")) || 0;
                const step = Number(el.getAttribute("data-step")) || 0.001;
                const inp = field ? document.getElementById(field) : null;
                if (inp) {
                  const cur = Number(String(inp.value || "").trim());
                  const base = Number.isFinite(cur) ? cur : 0;
                  const stepStr = String(step);
                  const decimals = stepStr.includes(".") ? stepStr.split(".")[1].length : 0;
                  const next = Math.round((base + delta * step) * Math.pow(10, decimals)) / Math.pow(10, decimals);
                  inp.value = decimals > 0 ? next.toFixed(decimals) : String(next);
                  inp.dataset.userEdited = "1";
                  if (global.SpxApi) await global.SpxApi.applyPlcTestField(field);
                  setMsg(true, lang.startsWith("zh")
                    ? `已写入 ${inp.value}`
                    : `Wrote ${inp.value}`);
                }
              } else if (act === "plct-apply" && el) {
                const field = el.getAttribute("data-field");
                if (field && global.SpxApi) await global.SpxApi.applyPlcTestField(field);
                setMsg(true, lang.startsWith("zh") ? "参数已写入" : "Param written");
              } else if (act === "plct-label-test" && global.SpxApi) {
                // 贴标测试：下发停机Y + 贴标X，再通知贴标
                await global.SpxApi.applyPlcTestField("plctHalt");
                await global.SpxApi.applyPlcTestField("plctLblX");
                await global.SpxApi.plcCommand("Labelling");
                setMsg(true, lang.startsWith("zh") ? "已下发并测试贴标" : "Params sent / labelling test");
              } else if (act === "plct-movex" && global.SpxApi) {
                // 对齐 PLCTest::slot_MoveX：先写贴标X，再 Labelling
                await global.SpxApi.applyPlcTestField("plctLblX");
                await global.SpxApi.plcCommand("Labelling");
                setMsg(true, lang.startsWith("zh") ? "已移动 X / 通知贴标" : "Move X / Labelling");
              }
            } catch (e) {
              console.warn(act, e);
              setMsg(false, lang.startsWith("zh") ? "PLC 命令失败" : "PLC command failed");
            }
            return;
          }
          if (act === "alarm-refresh" || act === "alarm-clear" || act === "alarm-reset" || act === "alarm-zero") {
            const setAlarmMsg = (ok, text) => {
              const el = document.getElementById("popAlarmMsg");
              if (!el) return;
              const msg = String(text || "");
              el.className = "spx-msg spx-alarm-feedback " + (ok ? "ok" : "err");
              el.textContent = msg;
              if (msg) el.removeAttribute("hidden");
              else el.setAttribute("hidden", "");
            };
            let statusText = "";
            try {
              if ((act === "alarm-reset" || act === "alarm-zero") && global.SpxApi) {
                const el = popupHost._actEl;
                const cmd =
                  (el && el.getAttribute("data-cmd")) ||
                  (act === "alarm-reset" ? "Reset" : "Zero");
                if (act === "alarm-zero") {
                  const ok =
                    global.SpxUi && typeof global.SpxUi.confirm === "function"
                      ? await global.SpxUi.confirm(
                          lang.startsWith("zh")
                            ? "确认执行回零？将复位码长/位置等相关轴。"
                            : "Confirm machine zero? Length/position axes will be reset.",
                          {
                            title: lang.startsWith("zh") ? "回零确认" : "Confirm Zero",
                            danger: true,
                            okText: lang.startsWith("zh") ? "回零" : "Zero",
                          }
                        )
                      : false;
                  if (!ok) {
                    setAlarmMsg(true, lang.startsWith("zh") ? "已取消回零" : "Zero cancelled");
                    return;
                  }
                }
                setAlarmMsg(true, lang.startsWith("zh") ? `正在发送 ${cmd}…` : `Sending ${cmd}...`);
                await global.SpxApi.plcCommand(cmd);
                statusText =
                  act === "alarm-reset"
                    ? lang.startsWith("zh")
                      ? "已发送复位"
                      : "Reset sent"
                    : lang.startsWith("zh")
                      ? "已发送回零"
                      : "Zero sent";
                toast(statusText);
                // 稍等 PLC 清报警后再刷新列表
                await new Promise((r) => setTimeout(r, 400));
              }
              if (global.SpxApi) {
                liveCtx = await global.SpxApi.buildCtx(liveCtx);
                liveCtx.lang = lang;
              }
              if (typeof popupHost.refresh === "function") popupHost.refresh(["alarm"], { force: true });
              else if (typeof popupHost.open === "function") popupHost.open("alarm");
              if (act === "alarm-refresh" || act === "alarm-clear") {
                statusText = lang.startsWith("zh") ? "已刷新" : "Refreshed";
                toast(lang.startsWith("zh") ? "已刷新报警" : "Alarms refreshed");
              }
              if (statusText) setAlarmMsg(true, statusText);
            } catch (e) {
              console.warn(act, e);
              const fail =
                act === "alarm-reset" || act === "alarm-zero"
                  ? lang.startsWith("zh")
                    ? "命令失败"
                    : "Command failed"
                  : lang.startsWith("zh")
                    ? "刷新失败"
                    : "Refresh failed";
              toast(fail);
              setAlarmMsg(false, fail);
            }
            return;
          }
          if (act === "cam-refresh" || act === "cam-auto" || act === "cam-save" || act === "cam-tab" || act === "cam-select") {
            const zhCam = lang.startsWith("zh");
            function selectedCamName() {
              const activeTab = document.querySelector('.spx-cam-tab.active[data-act="cam-tab"]');
              if (activeTab && activeTab.getAttribute("data-cam"))
                return activeTab.getAttribute("data-cam");
              const preview = document.getElementById("popCamPreview");
              if (preview && preview.getAttribute("data-cam")) return preview.getAttribute("data-cam");
              if (liveCtx.state && liveCtx.state.selectedCamName) return String(liveCtx.state.selectedCamName);
              const cams = (liveCtx.state && liveCtx.state.cameras) || [];
              return cams.length ? String(cams[0].name || "") : "";
            }
            function syncCamCtxFromDom() {
              if (!liveCtx.state) liveCtx.state = {};
              const prev = Array.isArray(liveCtx.state.cameras) ? liveCtx.state.cameras : [];
              const inputs = document.querySelectorAll("input.popCamExp");
              if (!inputs.length) return;
              const byName = {};
              prev.forEach((c) => {
                if (c && c.name) byName[String(c.name)] = Object.assign({}, c);
              });
              inputs.forEach((inp) => {
                const name = inp.getAttribute("data-cam") || "";
                if (!name) return;
                const exp = Number(inp.value) || 0;
                if (byName[name]) byName[name].exposure = exp;
                else byName[name] = { name: name, exposure: exp };
              });
              liveCtx.state.cameras = Object.keys(byName).map((k) => byName[k]);
            }
            async function refreshCamImage(name) {
              const camName = name || selectedCamName();
              const img = document.getElementById("popCamImg");
              const meta = document.getElementById("popCamMeta");
              const preview = document.getElementById("popCamPreview");
              if (preview && camName) preview.setAttribute("data-cam", camName);
              if (!camName || !global.SpxApi) return;
              const url =
                global.SpxApi.cameraCurrentImageUrl(camName) +
                "&_t=" +
                Date.now();
              if (img) {
                img.hidden = false;
                img.onload = () => {
                  img.hidden = false;
                };
                img.onerror = () => {
                  img.hidden = true;
                };
                img.src = url;
              }
              if (meta) {
                const nameEl = document.getElementById("popCamMetaName");
                const framesEl = document.getElementById("popCamFrames");
                const frames =
                  liveCtx.state && liveCtx.state.camFrames != null ? liveCtx.state.camFrames : "—";
                if (nameEl) nameEl.textContent = camName;
                if (framesEl) framesEl.textContent = String(frames);
                else meta.textContent = camName + " · frames " + frames;
              }
            }
            try {
              if (act === "cam-tab" || act === "cam-select") {
                const el = popupHost._actEl;
                const name =
                  (el && el.getAttribute("data-cam")) ||
                  (el && el.getAttribute("data-cam-name")) ||
                  selectedCamName();
                if (liveCtx.state) liveCtx.state.selectedCamName = name;
                await refreshCamImage(name);
                return;
              }
              if (act === "cam-refresh") {
                if (global.SpxApi) {
                  try {
                    const raw = await global.SpxApi.getCameraList();
                    const camsRaw = Array.isArray(raw) ? raw : (raw && raw.data) || [];
                    // 就地更新曝光输入，避免整页 remount 打断自动刷新
                    if (Array.isArray(camsRaw) && camsRaw.length) {
                      const mapped = camsRaw.map((c) => ({
                        name: String((c && c.name) || ""),
                        exposure: Number((c && (c.exposure != null ? c.exposure : c.Exposure)) || 0),
                      }));
                      mapped.forEach((c) => {
                        if (!c.name) return;
                        document.querySelectorAll("input.popCamExp").forEach((inp) => {
                          if (inp.getAttribute("data-cam") === c.name && c.exposure > 0)
                            inp.value = String(c.exposure);
                        });
                      });
                      if (liveCtx.state) {
                        const prev = Array.isArray(liveCtx.state.cameras) ? liveCtx.state.cameras : [];
                        liveCtx.state.cameras = prev.map((p) => {
                          const hit = mapped.find((m) => m.name === p.name);
                          return hit ? Object.assign({}, p, { exposure: hit.exposure || p.exposure }) : p;
                        });
                      }
                    }
                  } catch (_) { /* ignore list refresh */ }
                }
                await refreshCamImage();
                toast(zhCam ? "已刷新相机" : "Camera refreshed");
                return;
              }
              if (act === "cam-auto") {
                const btn = document.getElementById("popCamAutoBtn") || popupHost._actEl;
                const running = !!(popupHost._camAutoTimer);
                if (running) {
                  clearInterval(popupHost._camAutoTimer);
                  popupHost._camAutoTimer = null;
                  if (btn) btn.classList.remove("active");
                  toast(zhCam ? "已停止自动刷新" : "Auto refresh off");
                  return;
                }
                await refreshCamImage();
                popupHost._camAutoTimer = setInterval(() => {
                  refreshCamImage().catch(() => {});
                }, 1000);
                if (btn) btn.classList.add("active");
                toast(zhCam ? "自动刷新中" : "Auto refresh on");
                return;
              }
              if (act === "cam-save") {
                if (!(liveCtx.about && liveCtx.about.isAdmin)) {
                  toast(zhCam ? "非管理员不能修改参数" : "Admin required to edit");
                  return;
                }
                syncCamCtxFromDom();
                const inputs = Array.from(document.querySelectorAll("input.popCamExp:not([disabled])"));
                if (!inputs.length) {
                  toast(zhCam ? "无曝光参数可写" : "No exposure to save");
                  return;
                }
                if (!global.SpxApi) throw new Error("SpxApi missing");
                const results = [];
                for (const inp of inputs) {
                  const name = inp.getAttribute("data-cam") || "";
                  const us = Number(inp.value) || 0;
                  if (!name || us <= 0) continue;
                  const r = await global.SpxApi.setCameraExposure(name, us);
                  const applied = !(r && r.success === false);
                  const appliedUs =
                    r && r.exposure != null ? Number(r.exposure) : us;
                  if (appliedUs > 0) inp.value = String(appliedUs);
                  results.push({ name: name, ok: applied });
                }
                syncCamCtxFromDom();
                const failed = results.filter((x) => !x.ok);
                if (failed.length) {
                  toast(
                    zhCam
                      ? "部分曝光写入失败（驱动可能不支持）"
                      : "Some exposure writes failed"
                  );
                } else {
                  toast(zhCam ? "曝光已保存" : "Exposure saved");
                }
                return;
              }
            } catch (e) {
              console.warn(act, e);
              toast(zhCam ? "相机操作失败" : "Camera action failed");
            }
            return;
          }
          if (act === "light-apply" || act === "light-preset" || act === "light-live" || act === "light-auto") {
            function syncLightCtxFromDom(selectedColor) {
              if (!liveCtx.state) liveCtx.state = {};
              if (selectedColor) liveCtx.state.selectedColor = selectedColor;
              const sliders = document.querySelectorAll('[data-act="light-slider"]');
              const next = [];
              sliders.forEach((s) => {
                const id = Number(s.getAttribute("data-id"));
                const v = Number(s.value) || 0;
                if (!Number.isFinite(id)) return;
                next.push({ id: id, v: v, name: "L" + id });
                if (id === 1) liveCtx.state.lightBrightness = v;
              });
              if (next.length) {
                const prev = Array.isArray(liveCtx.state.lights) ? liveCtx.state.lights : [];
                liveCtx.state.lights = next.map((L) => {
                  const old = prev.find((p) => Number(p.id) === L.id);
                  return old ? Object.assign({}, old, { v: L.v }) : L;
                });
              }
            }
            try {
              const el = popupHost._actEl;
              const grid = document.querySelector(".spx-color-grid");
              const selectedColor =
                (el && el.getAttribute("data-color")) ||
                (grid && grid.getAttribute("data-selected-color")) ||
                (liveCtx.state && liveCtx.state.selectedColor) ||
                "";
              if (act === "light-auto") {
                if (!global.SpxApi || !el) return;
                const on = !!el.checked;
                // 先乐观更新 UI，再写库；避免 await 期间被旧快照冲掉
                if (!liveCtx.state) liveCtx.state = {};
                liveCtx.state.lightAuto = on;
                liveCtx.state.lightAutoStickyUntil = Date.now() + 2500;
                if (Array.isArray(liveCtx.state.lights)) {
                  liveCtx.state.lights = liveCtx.state.lights.map((L) =>
                    Object.assign({}, L, { auto: on })
                  );
                }
                const row = el.closest(".spx-light-auto-row");
                if (row) row.setAttribute("data-auto", on ? "1" : "0");
                const ico = row && row.querySelector(".spx-light-auto-ico");
                const lab = el.closest(".spx-switch");
                if (lab) {
                  lab.title = lang.startsWith("zh") ? (on ? "开" : "关") : on ? "On" : "Off";
                }
                if (ico) {
                  ico.title = lang.startsWith("zh")
                    ? on
                      ? "自动调光"
                      : "手动调光"
                    : on
                      ? "Auto"
                      : "Manual";
                }
                el.disabled = true;
                try {
                  await global.SpxApi.setLightAutoAdjust(on);
                  el.checked = on;
                  if (row) row.setAttribute("data-auto", on ? "1" : "0");
                  // 通知宿主立刻刷顶栏 AUTO/MAN（不等下一轮 poll）
                  if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                    try {
                      global.CallBridge.invoke("lightAutoChanged", on ? 1 : 0);
                    } catch (_) { /* ignore */ }
                  }
                  toast(
                    lang.startsWith("zh")
                      ? on
                        ? "已开启自动调光"
                        : "已关闭自动调光"
                      : on
                        ? "Auto light on"
                        : "Auto light off"
                  );
                } catch (e) {
                  // 写入失败：回滚开关
                  el.checked = !on;
                  liveCtx.state.lightAuto = !on;
                  liveCtx.state.lightAutoStickyUntil = Date.now() + 800;
                  if (Array.isArray(liveCtx.state.lights)) {
                    liveCtx.state.lights = liveCtx.state.lights.map((L) =>
                      Object.assign({}, L, { auto: !on })
                    );
                  }
                  if (row) row.setAttribute("data-auto", !on ? "1" : "0");
                  if (lab) {
                    lab.title = lang.startsWith("zh")
                      ? !on
                        ? "开"
                        : "关"
                      : !on
                        ? "On"
                        : "Off";
                  }
                  if (ico) {
                    ico.title = lang.startsWith("zh")
                      ? !on
                        ? "自动调光"
                        : "手动调光"
                      : !on
                        ? "Auto"
                        : "Manual";
                  }
                  throw e;
                } finally {
                  el.disabled = false;
                }
                return;
              }
              if (act === "light-preset") {
                const preset = {
                  color: (el && el.getAttribute("data-color")) || selectedColor,
                  brightness: el ? Number(el.getAttribute("data-v")) : 0,
                  brightnessBottom:
                    el && el.getAttribute("data-v2") != null
                      ? Number(el.getAttribute("data-v2"))
                      : undefined,
                };
                if (global.SpxApi) await global.SpxApi.applyLightColorPreset(preset);
                syncLightCtxFromDom(preset.color || "");
                toast(lang.startsWith("zh") ? "已按布色设置亮度" : "Brightness set by color");
                return;
              }
              if (act === "light-live") {
                if (!global.SpxApi || !el) return;
                const id = el.getAttribute("data-id");
                if (id == null) return;
                await global.SpxApi.setLightBrightness(id, el.value, selectedColor || undefined);
                syncLightCtxFromDom(selectedColor || "");
                return;
              }
              if (global.SpxApi) await global.SpxApi.applyLightFromDom({ color: selectedColor || undefined });
              syncLightCtxFromDom(selectedColor || "");
              toast(lang.startsWith("zh") ? "光源已应用" : "Light applied");
              if (act === "light-apply") popupHost.closeWithResult(1);
            } catch (e) {
              console.warn(act, e);
              toast(lang.startsWith("zh") ? "光源设置失败" : "Light set failed");
            }
            return;
          }
          // ── defectAidedSelection 贴标辅助选择 ──
          if (popupKey === "defectAidedSelection" || act.indexOf("aided-") === 0) {
            // 全图缩放由 SpxPopupHost._toolApi 处理
            if (act === "aided-zoom" || act === "aided-zoom-reset") return;
            const all = aidedAllList();
            const visible = aidedList();
            const idAttr = popupHost._actEl && popupHost._actEl.getAttribute("data-id");
            const aid = idAttr != null ? Number(idAttr) : NaN;
            const findCard = () => all.find((c) => Number(c.id) === aid);
            const isAidedBusy = () => !!(liveCtx.state && liveCtx.state.aidedBusy);

            if (act === "aided-toggle") {
              if (isAidedBusy()) return;
              const c = findCard();
              if (c) c.selected = !c.selected;
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-select") {
              if (isAidedBusy()) return;
              const c = findCard();
              if (c) c.selected = true;
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-ignore") {
              if (isAidedBusy()) return;
              const c = findCard();
              if (c) c.selected = false;
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-toggle-filter") {
              if (isAidedBusy()) return;
              liveCtx.state.aidedShowAll = !liveCtx.state.aidedShowAll;
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-show-valid") {
              if (isAidedBusy()) return;
              liveCtx.state.aidedShowAll = false;
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-show-all") {
              if (isAidedBusy()) return;
              liveCtx.state.aidedShowAll = true;
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-select-all") {
              if (isAidedBusy()) return;
              visible.forEach((c) => { c.selected = true; });
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-ignore-all") {
              if (isAidedBusy()) return;
              visible.forEach((c) => { c.selected = false; });
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-ignore-other") {
              if (isAidedBusy()) return;
              visible.forEach((c) => {
                if (Number(c.id) !== aid) c.selected = false;
              });
              refreshAidedView(popupHost);
              return;
            }
            if (act === "aided-prev" || act === "aided-next") {
              return;
            }
            if (act === "aided-confirm") {
              const zh = lang.startsWith("zh");
              // 有选中→贴标；无选中=跳过并继续启动验布
              // 必须：先显示贴标中并保持弹窗 → 等 BeginLabeling 完成 → 再关窗继续验布
              if (isAidedBusy()) return;
              const selected = all.filter((c) => c.selected).map((c) => c.id);
              const labeling = selected.length > 0;
              liveCtx.state.aidedBusy = true;

              // 立即改按钮文案（不等整页 refresh），保证用户能看到「贴标中…」
              const paintBusy = () => {
                const root = (popupHost.bodyEl || document).querySelector(".spx-aided");
                if (root) root.classList.add("is-busy");
                const btn = (popupHost.bodyEl || document).querySelector('[data-act="aided-confirm"]');
                if (btn) {
                  btn.disabled = true;
                  btn.textContent = labeling
                    ? (zh ? "贴标中…" : "Labeling…")
                    : (zh ? "处理中…" : "Working…");
                }
                (popupHost.bodyEl || document).querySelectorAll(
                  ".spx-aided-side .ghost-btn, .spx-aided-side .run-btn"
                ).forEach((b) => { b.disabled = true; });
              };
              paintBusy();
              refreshAidedView(popupHost);
              paintBusy();
              // 让出一帧，确保 CEF 先画出「贴标中」再发起阻塞式贴标请求
              await new Promise((r) => {
                try {
                  requestAnimationFrame(() => setTimeout(r, 80));
                } catch (_) {
                  setTimeout(r, 80);
                }
              });

              try {
                if (global.SpxApi) {
                  if (labeling) {
                    stopAidedStartWatch(); // 贴标进行中：禁止「启动跳过」抢关窗
                    toast(zh ? "正在贴标，请稍候…" : "Labeling, please wait…");
                    await global.SpxApi.beginLabellingStart(selected);
                    try { await ackAidedSignals(); } catch (e) { console.warn("setGlobalVar defectaided", e); }
                    // 勿用 /realtime/start（start_continue_detect）：cy≈当前站 ty 时会走
                    // 「cy>ty → 停在 cy+AllowableTicketOffset」只挪几十 mm 就停，像没续检。
                    // 用 resume → continue_detect：清过近队首、写下站 ty、Continue。
                    try {
                      if (typeof global.SpxApi.resume === "function") await global.SpxApi.resume();
                      else if (typeof global.SpxApi.start === "function") await global.SpxApi.start();
                    } catch (e) {
                      console.warn("resume after labelling", e);
                    }
                  } else {
                    stopAidedStartWatch();
                    try { await ackAidedSignals(); } catch (e) { console.warn("setGlobalVar defectaided", e); }
                    await global.SpxApi.beginLabellingSkip(true);
                  }
                }
                toast(zh
                  ? (labeling ? "贴标完成，继续验布" : "已跳过，继续验布")
                  : (labeling ? "Labeled, resume" : "Skipped, resume"));
                liveCtx.state.aidedBusy = false;
                popupHost.closeWithResult(1);
              } catch (e) {
                console.warn("aided-confirm", e);
                liveCtx.state.aidedBusy = false;
                refreshAidedView(popupHost);
                // 贴标失败后恢复启动跳过监视
                if (popupHost.activeKey === "defectAidedSelection") startAidedStartWatch(popupHost);
                const msg = (e && (e.message || (e.data && (e.data.error || e.data.msg)))) || "";
                toast(zh
                  ? ((labeling ? "贴标失败：" : "跳过失败：") + (msg || "请检查后重试"))
                  : ((labeling ? "Label failed: " : "Skip failed: ") + (msg || "Retry")));
              }
              return;
            }
          }

          if (act === "nocloth-ok" || act === "nocloth-confirm" || act === "nocloth-yes") {
            // 无布确认：noclothalarm=true
            if (global.SpxApi) await global.SpxApi.noclothConfirm(true);
            popupHost.closeWithResult(1);
            return;
          }
          if (act === "nocloth-no") {
            // 断布/非无布：noclothalarm=false 清除标记后继续
            if (global.SpxApi) {
              try { await global.SpxApi.noclothConfirm(false); } catch (e) { console.warn(e); }
            }
            popupHost.closeWithResult(2);
            return;
          }
          if (act === "weight-save") {
            const g = document.getElementById("popWeightGross");
            const n = document.getElementById("popWeightNet");
            if (global.SpxApi) {
              if (g) await global.SpxApi.setWeight(g.value, "gross");
              if (n) await global.SpxApi.setWeight(n.value, "net");
              try { await global.SpxApi.weightConfirm(); } catch (e) { console.warn("weightConfirm", e); }
            }
            toast(lang.startsWith("zh") ? "重量已保存" : "Weight saved");
            popupHost.closeWithResult(1);
            return;
          }
          // 疵点设置：保存 / 刷新 / 切布种（对接 /settings/defectsettings/*）
          if (act === "defect-settings-save" || (act === "defect-save" && popupKey === "defectSettings")) {
            if (!global.SpxApi) {
              toast(lang.startsWith("zh") ? "无 API" : "No API");
              return;
            }
            const result = await global.SpxApi.saveDefectSettingsFromDom();
            if (result.fail) {
              toast(
                lang.startsWith("zh")
                  ? `保存完成: 成功 ${result.ok}, 失败 ${result.fail}`
                  : `Saved ${result.ok}, failed ${result.fail}`
              );
            } else {
              toast(lang.startsWith("zh") ? "疵点设置已保存" : "Defect settings saved");
            }
            await reloadDefectSettingsUi(result.clothId);
            if (typeof popupHost.rebuild === "function") popupHost.rebuild();
            return;
          }
          if (act === "defect-settings-refresh" || act === "defect-refresh") {
            if (global.SpxApi) {
              try {
                await global.SpxApi.refreshDefectSettings();
              } catch (e) {
                console.warn("refreshDefectSettings", e);
              }
              const clothEl = document.getElementById("popDefectCloth");
              await reloadDefectSettingsUi(clothEl ? clothEl.value : undefined);
              if (typeof popupHost.rebuild === "function") popupHost.rebuild();
            }
            toast(lang.startsWith("zh") ? "已刷新" : "Refreshed");
            return;
          }
          if (act === "defect-settings-cloth") {
            const actEl = popupHost._actEl;
            const clothEl = document.getElementById("popDefectCloth");
            const clothId =
              (actEl && actEl.getAttribute("data-cloth")) ||
              (clothEl ? clothEl.value : "") ||
              "";
            if (!clothId) return;
            const prevId =
              liveCtx && liveCtx.defectSettingsUi && liveCtx.defectSettingsUi.clothId != null
                ? String(liveCtx.defectSettingsUi.clothId)
                : "";
            const pendingId = defectClothSwitchPending != null ? String(defectClothSwitchPending) : "";
            // 已是当前布种且没有排队中的其它目标，忽略
            if (String(clothId) === prevId && !defectClothSwitchBusy && !pendingId) return;
            if (String(clothId) === prevId && defectClothSwitchBusy && (!pendingId || pendingId === String(clothId)))
              return;
            if (global.SpxApi) await switchDefectClothSerialized(clothId);
            return;
          }
          if (act === "defect-settings-cloth-add-ok") {
            const nameEl = document.getElementById("popDefectClothName");
            const okBtn = document.getElementById("popDefectClothAddOk");
            const name = nameEl ? String(nameEl.value || "").trim() : "";
            const setModalMsg = (text, kind) => {
              if (typeof popupHost.setDefectClothAddMsg === "function") {
                popupHost.setDefectClothAddMsg(text, kind);
              }
            };
            if (!name) {
              const msg = lang.startsWith("zh") ? "请输入布料名称" : "Enter cloth name";
              setModalMsg(msg, "err");
              toast(msg);
              if (nameEl) {
                try { nameEl.focus(); } catch (_) { /* ignore */ }
              }
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.addCloth !== "function") {
              const msg = lang.startsWith("zh") ? "无 API" : "No API";
              setModalMsg(msg, "err");
              toast(msg);
              return;
            }
            if (okBtn && okBtn.disabled) return;
            if (okBtn) okBtn.disabled = true;
            setModalMsg(lang.startsWith("zh") ? "正在添加…" : "Adding...", "");
            try {
              const addResult = await global.SpxApi.addCloth(name, 0);
              if (addResult && addResult.success === false) {
                throw new Error((addResult && addResult.message) || "add failed");
              }
              const returnedId =
                addResult && (addResult.ClothID != null ? addResult.ClothID : addResult.clothId);
              await reloadDefectSettingsUi();
              let createdId = returnedId;
              if (createdId == null || createdId === "") {
                const cloths =
                  (liveCtx && liveCtx.defectSettingsUi && liveCtx.defectSettingsUi.cloths) || [];
                let created = null;
                for (let i = 0; i < cloths.length; i++) {
                  const c = cloths[i];
                  if (!c || String(c.name) !== name) continue;
                  if (!created || Number(c.id) > Number(created.id)) created = c;
                }
                if (created && created.id != null) createdId = created.id;
              }
              if (createdId != null && createdId !== "") {
                await reloadDefectSettingsUi(createdId);
              }
              if (typeof popupHost.rebuild === "function") popupHost.rebuild();
              toast(lang.startsWith("zh") ? "布料已新增" : "Cloth added");
            } catch (e) {
              console.warn("addCloth", e);
              const errText =
                (e && e.message && e.message !== "add failed" ? e.message : "") ||
                (lang.startsWith("zh") ? "新增布料失败" : "Add cloth failed");
              setModalMsg(errText, "err");
              toast(lang.startsWith("zh") ? "新增布料失败" : "Add cloth failed");
            } finally {
              if (okBtn && okBtn.isConnected) okBtn.disabled = false;
            }
            return;
          }
          if (act === "defect-settings-reset-denied") {
            toast(lang.startsWith("zh") ? "重置默认参数需要管理员登录" : "Admin required to reset defaults");
            return;
          }
          if (act === "defect-settings-reset-ok") {
            const setModalMsg = (text, kind) => {
              if (typeof popupHost.setDefectResetMsg === "function") {
                popupHost.setDefectResetMsg(text, kind);
              }
            };
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              const msg = lang.startsWith("zh") ? "重置默认参数需要管理员登录" : "Admin required to reset defaults";
              setModalMsg(msg, "err");
              toast(msg);
              return;
            }
            const passEl = document.getElementById("popDefectResetPass");
            const okBtn = document.getElementById("popDefectResetOk");
            const password = passEl ? String(passEl.value || "").trim() : "";
            if (!password) {
              const msg = lang.startsWith("zh") ? "请输入管理员密码" : "Enter admin password";
              setModalMsg(msg, "err");
              toast(msg);
              if (passEl) {
                try { passEl.focus(); } catch (_) { /* ignore */ }
              }
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.resetDefectSettings !== "function") {
              const msg = lang.startsWith("zh") ? "无 API" : "No API";
              setModalMsg(msg, "err");
              toast(msg);
              return;
            }
            if (okBtn && okBtn.disabled) return;
            if (okBtn) okBtn.disabled = true;
            setModalMsg(lang.startsWith("zh") ? "正在重置…" : "Resetting...", "");
            const clothEl = document.getElementById("popDefectCloth");
            const clothId = clothEl ? clothEl.value : undefined;
            try {
              await global.SpxApi.resetDefectSettings(clothId, password);
              await reloadDefectSettingsUi(clothId);
              if (typeof popupHost.rebuild === "function") popupHost.rebuild();
              toast(lang.startsWith("zh") ? "已重置为默认参数" : "Reset to default parameters");
            } catch (e) {
              console.warn("resetDefectSettings", e);
              const errText =
                (e && e.message && e.message !== "request failed" ? e.message : "") ||
                (lang.startsWith("zh") ? "重置默认参数失败" : "Reset failed");
              setModalMsg(errText, "err");
              toast(errText);
            } finally {
              if (okBtn && okBtn.isConnected) okBtn.disabled = false;
            }
            return;
          }
          if (act === "defect-settings-custom-denied") {
            toast(lang.startsWith("zh") ? "自定义疵点需要管理员登录" : "Admin required for custom types");
            return;
          }
          if (act === "defect-settings-custom") {
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              toast(lang.startsWith("zh") ? "自定义疵点需要管理员登录" : "Admin required for custom types");
              if (typeof popupHost._showDefectCustomModal === "function") {
                popupHost._showDefectCustomModal(false);
              }
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.getDefectCatalog !== "function") {
              if (typeof popupHost.setDefectCustomMsg === "function") {
                popupHost.setDefectCustomMsg(lang.startsWith("zh") ? "无 API" : "No API", "err");
              }
              return;
            }
            if (typeof popupHost.setDefectCustomMsg === "function") {
              popupHost.setDefectCustomMsg(lang.startsWith("zh") ? "正在加载…" : "Loading…", "");
            }
            try {
              const data = await global.SpxApi.getDefectCatalog();
              const rows = Array.isArray(data) ? data : Array.isArray(data && data.data) ? data.data : [];
              if (typeof popupHost.renderDefectCustomCatalog === "function") {
                popupHost.renderDefectCustomCatalog(rows);
              }
              if (typeof popupHost.setDefectCustomMsg === "function") {
                popupHost.setDefectCustomMsg(
                  lang.startsWith("zh") ? `已加载 ${rows.length} 项` : `Loaded ${rows.length}`,
                  "ok"
                );
              }
            } catch (e) {
              console.warn("getDefectCatalog", e);
              if (typeof popupHost.setDefectCustomMsg === "function") {
                popupHost.setDefectCustomMsg(lang.startsWith("zh") ? "加载失败" : "Load failed", "err");
              }
            }
            return;
          }
          if (act === "defect-settings-custom-save") {
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              toast(lang.startsWith("zh") ? "自定义疵点需要管理员登录" : "Admin required for custom types");
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.updateDefectType !== "function") {
              toast(lang.startsWith("zh") ? "无 API" : "No API");
              return;
            }
            const changes =
              typeof popupHost.collectDefectCustomChanges === "function"
                ? popupHost.collectDefectCustomChanges()
                : [];
            if (!changes.length) {
              if (typeof popupHost.setDefectCustomMsg === "function") {
                popupHost.setDefectCustomMsg(lang.startsWith("zh") ? "没有修改" : "No changes", "");
              }
              return;
            }
            if (typeof popupHost.setDefectCustomMsg === "function") {
              popupHost.setDefectCustomMsg(
                lang.startsWith("zh") ? `正在保存 ${changes.length} 项…` : `Saving ${changes.length}…`,
                ""
              );
            }
            let ok = 0;
            let fail = 0;
            for (let i = 0; i < changes.length; i++) {
              try {
                const result = await global.SpxApi.updateDefectType(changes[i]);
                if (result && result.success === false) fail += 1;
                else ok += 1;
              } catch (e) {
                fail += 1;
                console.warn("updateDefectType", changes[i] && changes[i].defectid, e);
              }
            }
            if (typeof popupHost.setDefectCustomMsg === "function") {
              popupHost.setDefectCustomMsg(
                lang.startsWith("zh")
                  ? `保存完成：成功 ${ok}${fail ? `，失败 ${fail}` : ""}`
                  : `Saved ${ok}${fail ? `, failed ${fail}` : ""}`,
                fail ? "err" : "ok"
              );
            }
            toast(
              lang.startsWith("zh")
                ? `自定义疵点已保存（${ok}${fail ? `/${fail} 失败` : ""}）`
                : `Custom types saved (${ok}${fail ? `/${fail} failed` : ""})`
            );
            if (ok > 0) {
              let rows = [];
              try {
                const data = await global.SpxApi.getDefectCatalog();
                rows = Array.isArray(data) ? data : Array.isArray(data && data.data) ? data.data : [];
              } catch (e) {
                console.warn("reload custom defects", e);
              }
              try {
                if (global.SpxApi.refreshDefectSettings) await global.SpxApi.refreshDefectSettings();
              } catch (e) {
                console.warn("refreshDefectSettings after custom", e);
              }
              const clothEl = document.getElementById("popDefectCloth");
              await reloadDefectSettingsUi(clothEl ? clothEl.value : undefined);
              if (typeof popupHost.rebuild === "function") popupHost.rebuild();
              if (typeof popupHost._showDefectCustomModal === "function") {
                popupHost._showDefectCustomModal(true);
              }
              if (typeof popupHost.renderDefectCustomCatalog === "function") {
                popupHost.renderDefectCustomCatalog(rows);
              }
              if (typeof popupHost.setDefectCustomMsg === "function") {
                popupHost.setDefectCustomMsg(
                  lang.startsWith("zh")
                    ? `保存完成：成功 ${ok}${fail ? `，失败 ${fail}` : ""}`
                    : `Saved ${ok}${fail ? `, failed ${fail}` : ""}`,
                  fail ? "err" : "ok"
                );
              }
            }
            return;
          }
          if (act === "defect-save" || act === "defect-add-ok") {
            const titleEl = document.getElementById("popDefTitle") || document.getElementById("popDefectTitle");
            const xEl = document.getElementById("popDefX") || document.getElementById("popDefectX");
            const yEl = document.getElementById("popDefY") || document.getElementById("popDefectY");
            const payload = {
              title: titleEl ? titleEl.value : "",
              x: xEl ? xEl.value : 0,
              y: yEl ? yEl.value : 0,
            };
            if (global.SpxApi) await global.SpxApi.addDefect(payload);
            toast(lang.startsWith("zh") ? "疵点已提交" : "Defect saved");
            popupHost.closeWithResult(1);
            return;
          }

          // ── artificalAddDefect / artificalEditDefect ──
          function refreshArt(toolKey) {
            if (typeof popupHost.rebuild === "function") popupHost.rebuild();
            else if (typeof popupHost._initTool === "function") {
              const k = toolKey || popupKey || "artificalAddDefect";
              requestAnimationFrame(() => popupHost._initTool(k));
            }
          }
          function artState() {
            if (!liveCtx.state) liveCtx.state = {};
            const s = liveCtx.state;
            if (!Array.isArray(s.artificalRois)) s.artificalRois = [];
            if (s.artificalRoiSeq == null) s.artificalRoiSeq = 1;
            return s;
          }
          if (act === "art-mode") {
            const mode = popupHost._actEl && popupHost._actEl.getAttribute("data-mode");
            if (mode) artState().artificalMode = mode;
            refreshArt();
            return;
          }
          if (act === "art-imgtype") {
            const t = popupHost._actEl && Number(popupHost._actEl.getAttribute("data-imgtype"));
            if (Number.isFinite(t)) {
              artState().artificalImgType = t;
              if (popupHost._toolApi && typeof popupHost._toolApi.clearImageCache === "function") {
                popupHost._toolApi.clearImageCache();
              }
              if (global.SpxApi && typeof global.SpxApi.loadAddDefectUi === "function") {
                try {
                  liveCtx = await global.SpxApi.loadAddDefectUi(liveCtx, t);
                  liveCtx.lang = lang;
                } catch (e) {
                  console.warn("art-imgtype reload", e);
                }
              }
            }
            refreshArt();
            return;
          }
          if (act === "art-roi-add") {
            const p = popupHost._pendingRoi;
            popupHost._pendingRoi = null;
            if (!p) return;
            const s = artState();
            const id = s.artificalRoiSeq++;
            // 对齐原 HTML：先挂 pending ROI，选类型后再真正写入列表
            s.artificalPendingRoi = { id, x: p.x, y: p.y, w: p.w, h: p.h, label: "" };
            s.artificalRoiId = id;
            s.artificalLabelModal = true;
            s.typePicker = {
              open: true,
              source: "add",
              targetId: id,
              filter: s.artificalLabelFilter || "",
              pending: { kind: "newRoi" },
            };
            refreshArt();
            return;
          }
          if (act === "art-roi-select") {
            const rid = popupHost._actEl && Number(popupHost._actEl.getAttribute("data-roi-id"));
            if (Number.isFinite(rid)) artState().artificalRoiId = rid;
            refreshArt();
            return;
          }
          if (act === "art-roi-del") {
            const s = artState();
            s.artificalConfirm = "delete";
            s.artificalConfirmId = Number(popupHost._actEl && popupHost._actEl.getAttribute("data-id"));
            refreshArt();
            return;
          }
          if (act === "art-ticket") {
            const s = artState();
            const id = Number(popupHost._actEl && popupHost._actEl.getAttribute("data-id"));
            s.artificalConfirm = "ticket";
            s.artificalConfirmId = id;
            s.artificalRoiId = id;
            refreshArt();
            return;
          }
          function closeTypePicker(s, opts) {
            const st = s || (liveCtx.state = liveCtx.state || {});
            st.artificalLabelModal = false;
            if (!(opts && opts.keepPending)) st.artificalPendingRoi = null;
            st.typePicker = {
              open: false,
              source: "",
              targetId: null,
              filter: (st.typePicker && st.typePicker.filter) || "",
              pending: null,
            };
          }
          function openTypePicker(source, targetId, extra) {
            if (!liveCtx.state) liveCtx.state = {};
            const s = liveCtx.state;
            s.typePicker = Object.assign({
              open: true,
              source: source || "",
              targetId: targetId != null ? targetId : null,
              filter: (s.typePicker && s.typePicker.filter) || s.artificalLabelFilter || "",
              pending: null,
            }, extra || {});
            if (source === "add") s.artificalLabelModal = true;
          }
          if (act === "type-open" || act === "art-label-open") {
            const src = (popupHost._actEl && popupHost._actEl.getAttribute("data-source"))
              || (act === "art-label-open" ? "add" : "");
            const tid = popupHost._actEl && popupHost._actEl.getAttribute("data-id");
            if (src === "add") {
              const s = artState();
              if (s.artificalRoiId == null && !s.artificalPendingRoi) {
                toast(lang.startsWith("zh") ? "请先选择 ROI" : "Select a ROI first");
                return;
              }
              openTypePicker("add", s.artificalRoiId);
              refreshArt();
              return;
            }
            if (src === "edit") {
              const s = editState();
              const id = s.editSelectedId != null ? s.editSelectedId : s.selectedId;
              if (id == null) {
                toast(lang.startsWith("zh") ? "未选择疵点" : "No defect selected");
                return;
              }
              openTypePicker("edit", id);
              refreshArt("artificalEditDefect");
              return;
            }
            if (src === "aided") {
              if (liveCtx.state && liveCtx.state.aidedBusy) return;
              const id = tid != null ? Number(tid) : NaN;
              if (!Number.isFinite(id)) return;
              openTypePicker("aided", id);
              refreshAidedView(popupHost);
              return;
            }
            return;
          }
          if (act === "type-close" || act === "art-label-close") {
            const s = liveCtx.state || {};
            const src = (s.typePicker && s.typePicker.source) || "";
            // 新建 ROI 未选类型就关闭：丢弃 pending
            if (src === "add" && s.artificalPendingRoi) {
              s.artificalPendingRoi = null;
              s.artificalRoiId = null;
            }
            closeTypePicker(s);
            if (src === "edit") refreshArt("artificalEditDefect");
            else if (src === "aided") refreshAidedView(popupHost);
            else refreshArt();
            return;
          }
          if (act === "type-filter" || act === "art-label-filter") {
            const g = (popupHost._actEl && popupHost._actEl.getAttribute("data-group")) || "";
            if (!liveCtx.state) liveCtx.state = {};
            if (!liveCtx.state.typePicker) liveCtx.state.typePicker = { open: true, source: "add", filter: "" };
            liveCtx.state.typePicker.filter = g;
            liveCtx.state.artificalLabelFilter = g;
            const src = liveCtx.state.typePicker.source || "add";
            if (src === "edit") refreshArt("artificalEditDefect");
            else if (src === "aided") refreshAidedView(popupHost);
            else refreshArt();
            return;
          }
          if (act === "type-pick" || act === "art-label") {
            const el = popupHost._actEl;
            const lab = el && (el.getAttribute("data-label") || el.getAttribute("data-value"));
            const defectId = el && (el.getAttribute("data-id") || "");
            const value = el && (el.getAttribute("data-value") || lab || "");
            if (!liveCtx.state) liveCtx.state = {};
            const tp = liveCtx.state.typePicker || { source: "add" };
            const src = tp.source || "add";
            if (src === "add") {
              const s = artState();
              const pending = s.artificalPendingRoi;
              if (pending) {
                pending.label = lab || value || "";
                pending.defectId = defectId || "";
                s.artificalRois.push(pending);
                s.artificalRoiId = pending.id;
                s.artificalPendingRoi = null;
                closeTypePicker(s);
                refreshArt();
                toast(lang.startsWith("zh")
                  ? `ROI-${pending.id} 已添加，标签: ${pending.label || "—"}`
                  : `ROI-${pending.id} added, label: ${pending.label || "—"}`);
                return;
              }
              const roi = s.artificalRois.find((r) => r.id === (tp.targetId != null ? tp.targetId : s.artificalRoiId));
              if (!roi) {
                toast(lang.startsWith("zh") ? "请先选择 ROI" : "Select a ROI first");
                return;
              }
              if (lab) roi.label = lab;
              if (defectId) roi.defectId = defectId;
              closeTypePicker(s);
              refreshArt();
              return;
            }
            if (src === "edit") {
              const s = editState();
              const id = tp.targetId != null ? tp.targetId : (s.editSelectedId != null ? s.editSelectedId : s.selectedId);
              const d = findEditDefect(id);
              if (!d) {
                toast(lang.startsWith("zh") ? "未选择疵点" : "No defect selected");
                return;
              }
              const nextTitle = value || lab || "";
              const nextId = defectId || "";
              const currentId = d.defectID || d.defectId || "";
              // 以 DefectID 判断是否真的切换类型；仅老数据无 ID 时才比较名称
              const sameType = (nextId || currentId)
                ? (!!nextId && nextId === currentId)
                : (!!nextTitle && (nextTitle === (d.titleRaw || "") || nextTitle === (d.title || "")));
              if (sameType) {
                closeTypePicker(s);
                refreshArt("artificalEditDefect");
                toast(lang.startsWith("zh") ? "类型未变更" : "Type unchanged");
                return;
              }
              s.editPendingType = { id: id, title: nextTitle, defectID: nextId, display: lab || nextTitle };
              s.editConfirm = "type";
              closeTypePicker(s);
              refreshArt("artificalEditDefect");
              return;
            }
            if (src === "aided") {
              const all = aidedAllList();
              const card = all.find((c) => Number(c.id) === Number(tp.targetId));
              if (!card) {
                closeTypePicker(liveCtx.state);
                refreshAidedView(popupHost);
                return;
              }
              const nextTitle = lab || value || card.title;
              const nextId = defectId || card.defectId || "";
              card.title = nextTitle;
              card.defectId = nextId;
              card.selected = true;
              try {
                if (global.SpxApi && typeof global.SpxApi.updateDetectionType === "function") {
                  await global.SpxApi.updateDetectionType({
                    index: card.id,
                    type: nextTitle,
                    defectid: nextId,
                  });
                }
              } catch (e) {
                console.warn("updateDetectionType", e);
              }
              closeTypePicker(liveCtx.state);
              refreshAidedView(popupHost);
              toast(lang.startsWith("zh") ? `已改类型: ${nextTitle}` : `Type: ${nextTitle}`);
              return;
            }
            return;
          }
          if (act === "art-clear") {
            const s = artState();
            if (!s.artificalRois.length) return;
            s.artificalConfirm = "clear";
            s.artificalConfirmId = null;
            refreshArt();
            return;
          }
          if (act === "art-deselect") {
            const s = artState();
            s.artificalRoiId = null;
            s.artificalPendingRoi = null;
            s.artificalLabelModal = false;
            if (s.typePicker) s.typePicker.open = false;
            refreshArt();
            return;
          }
          if (act === "art-finish") {
            const s = artState();
            if (!s.artificalRois.length) {
              toast(lang.startsWith("zh") ? "请至少框选一个 ROI" : "Draw at least one ROI");
              return;
            }
            if (s.artificalRois.some((r) => !r.label)) {
              toast(lang.startsWith("zh") ? "请为每个 ROI 选择标签" : "Label every ROI");
              return;
            }
            s.artificalConfirm = "finish";
            s.artificalConfirmId = null;
            refreshArt();
            return;
          }
          if (act === "art-confirm-cancel") {
            const s = artState();
            s.artificalConfirm = null;
            s.artificalConfirmId = null;
            refreshArt();
            return;
          }
          if (act === "art-confirm-ok") {
            const s = artState();
            const kind = s.artificalConfirm;
            const cid = s.artificalConfirmId;
            s.artificalConfirm = null;
            s.artificalConfirmId = null;
            if (kind === "clear") {
              s.artificalRois = [];
              s.artificalRoiId = null;
              refreshArt();
              toast(lang.startsWith("zh") ? "已清空" : "Cleared");
              return;
            }
            if (kind === "delete") {
              s.artificalRois = s.artificalRois.filter((r) => r.id !== cid);
              if (s.artificalRoiId === cid) s.artificalRoiId = null;
              refreshArt();
              return;
            }
            if (kind === "ticket") {
              const roi = s.artificalRois.find((r) => r.id === cid);
              if (!roi) {
                refreshArt();
                return;
              }
              const board = s.artificalBoard || {};
              try {
                if (global.SpxApi && typeof global.SpxApi.postLabelTicket === "function") {
                  const result = await global.SpxApi.postLabelTicket({
                    imgx: roi.x,
                    imgy: roi.y,
                    imgw: roi.w,
                    imgh: roi.h,
                    defectType: roi.label || "",
                    imagePath: board.imagePath || "",
                    imgtype: s.artificalImgType || 0,
                    simulated: !!board.simulated,
                  });
                  const tx = result && result.tx != null ? Number(result.tx).toFixed(1) : "?";
                  refreshArt();
                  toast(lang.startsWith("zh") ? `贴标成功，X=${tx}` : `Labeled, X=${tx}`);
                } else {
                  refreshArt();
                  toast(lang.startsWith("zh") ? `贴标已触发，X=${Number(roi.x).toFixed(0)}` : `Labeling, X=${Number(roi.x).toFixed(0)}`);
                }
              } catch (e) {
                console.warn("art-ticket", e);
                refreshArt();
                toast((e && e.message) || String(e));
              }
              return;
            }
            if (kind === "finish") {
              const saving = document.getElementById("spxArtSaving");
              if (saving) saving.hidden = false;
              try {
                if (global.SpxApi && typeof global.SpxApi.postAddDefects === "function") {
                  const board = s.artificalBoard || {};
                  let imagePath = board.imagePath || "";
                  // post_add_defects 要求 imagePath 非空；缺路径时再拉一次列表头 Bm-Image-Name
                  if (!imagePath && typeof global.SpxApi.getAddDefectImageList === "function") {
                    try {
                      const pack = await global.SpxApi.getAddDefectImageList(s.artificalImgType || 0);
                      imagePath = (pack && pack.imagePath) || "";
                      if (imagePath) board.imagePath = imagePath;
                    } catch (_) { /* ignore */ }
                  }
                  if (!imagePath) {
                    throw new Error(lang.startsWith("zh")
                      ? "漏检保存目录为空，请确认相机拼图已就绪"
                      : "Missed-image path empty; ensure mosaic is ready");
                  }
                  let blobs = [];
                  if (popupHost._toolApi && typeof popupHost._toolApi.exportRoiBlobs === "function") {
                    try {
                      blobs = await popupHost._toolApi.exportRoiBlobs(s.artificalRois);
                    } catch (cropErr) {
                      console.warn("exportRoiBlobs", cropErr);
                    }
                  }
                  await global.SpxApi.postAddDefects({
                    rois: s.artificalRois.map((r) => ({
                      x: r.x,
                      y: r.y,
                      w: r.w,
                      h: r.h,
                      label: r.label || "",
                    })),
                    blobs: blobs,
                    imagePath: imagePath,
                    imageWidth: board.imageWidth || 0,
                    imgType: s.artificalImgType || 0,
                    simulated: !!board.simulated,
                  });
                } else if (global.SpxApi && typeof global.SpxApi.addDefect === "function") {
                  await global.SpxApi.addDefect({ rois: s.artificalRois });
                }
              } catch (e) {
                console.warn("art-finish", e);
                if (saving) saving.hidden = true;
                toast((e && e.message) || String(e));
                refreshArt();
                return;
              }
              const n = s.artificalRois.length;
              s.artificalRois = [];
              s.artificalRoiId = null;
              toast(lang.startsWith("zh") ? `已保存 ${n} 个漏检` : `Saved ${n} defects`);
              popupHost.closeWithResult(1);
              return;
            }
            refreshArt();
            return;
          }

          // ── artificalEditDefect（对齐 artifical_edit_defect → /api/edit_defect/*）──
          function editState() {
            if (!liveCtx.state) liveCtx.state = {};
            const s = liveCtx.state;
            if (!Array.isArray(s.editDefects)) s.editDefects = [];
            if (!Array.isArray(liveCtx.defects)) liveCtx.defects = s.editDefects.slice();
            return s;
          }
          function editDefectList() {
            const s = editState();
            if (Array.isArray(s.editDefects) && s.editDefects.length) return s.editDefects;
            return liveCtx.defects || [];
          }
          function findEditDefect(id) {
            return editDefectList().find((x) => Number(x.id) === Number(id)) || null;
          }
          if (act === "edit-select") {
            const id = popupHost._pendingEditId != null
              ? popupHost._pendingEditId
              : Number(popupHost._actEl && popupHost._actEl.getAttribute("data-id"));
            popupHost._pendingEditId = null;
            if (!Number.isFinite(id)) return;
            const s = editState();
            s.editSelectedId = id;
            s.selectedId = id;
            refreshArt("artificalEditDefect");
            return;
          }
          async function applyEditTypeChange(d, title, defectID, display) {
            const id = d.id;
            const saving = document.getElementById("spxEditSaving");
            if (saving) saving.hidden = false;
            try {
              if (global.SpxApi && typeof global.SpxApi.postEditUpdateType === "function") {
                await global.SpxApi.postEditUpdateType({ id: d.id, title: title, defectID: defectID });
              } else if (global.SpxApi && typeof global.SpxApi.updateDefect === "function") {
                await global.SpxApi.updateDefect({ id: d.id, title: title, defectID: defectID });
              }
              if (global.SpxApi && typeof global.SpxApi.loadEditDefectUi === "function") {
                liveCtx = await global.SpxApi.loadEditDefectUi(liveCtx);
                liveCtx.lang = lang;
                if (liveCtx.state) {
                  liveCtx.state.editSelectedId = id;
                  liveCtx.state.selectedId = id;
                }
              } else {
                d.title = display || title;
                d.defectID = defectID || d.defectID;
              }
              if (saving) saving.hidden = true;
              return true;
            } catch (e) {
              console.warn("edit-type", e);
              if (saving) saving.hidden = true;
              toast((e && e.message) || String(e));
              return false;
            }
          }
          if (act === "edit-save") {
            const s = editState();
            const id = s.editSelectedId != null ? s.editSelectedId : s.selectedId;
            const d = findEditDefect(id);
            if (!d) {
              toast(lang.startsWith("zh") ? "未选择疵点" : "No defect selected");
              return;
            }
            const nameEl = document.getElementById("spxEditTypeName");
            const idEl = document.getElementById("spxEditTypeId");
            const title = nameEl ? nameEl.value : (d.titleRaw || d.title || "");
            const defectID = idEl ? idEl.value : (d.defectID || "");
            const display = title;
            const currentId = String(d.defectID || d.defectId || "");
            const nextId = String(defectID || "");
            // 只按 DefectID 判断类型是否变化，不再用显示名比较（同名词典会误判未变更）
            const typeChanged = (currentId || nextId)
              ? nextId !== currentId
              : !!(title && title !== (d.titleRaw || "") && title !== (d.title || ""));
            if (!typeChanged) {
              toast(lang.startsWith("zh") ? "类型未变更" : "Type unchanged");
              return;
            }
            const ok = await applyEditTypeChange(d, title, defectID, display);
            if (!ok) {
              refreshArt("artificalEditDefect");
              return;
            }
            refreshArt("artificalEditDefect");
            toast(lang.startsWith("zh") ? "已保存" : "Saved");
            return;
          }
          if (act === "edit-delete") {
            editState().editConfirm = "delete";
            refreshArt("artificalEditDefect");
            return;
          }
          if (act === "edit-finish") {
            editState().editConfirm = "finish";
            refreshArt("artificalEditDefect");
            return;
          }
          if (act === "edit-confirm-cancel") {
            const s = editState();
            s.editConfirm = null;
            s.editPendingType = null;
            refreshArt("artificalEditDefect");
            return;
          }
          if (act === "edit-confirm-ok") {
            const s = editState();
            const kind = s.editConfirm;
            s.editConfirm = null;
            if (kind === "type") {
              const pending = s.editPendingType;
              s.editPendingType = null;
              if (!pending) {
                refreshArt("artificalEditDefect");
                return;
              }
              const d = findEditDefect(pending.id);
              if (!d) {
                toast(lang.startsWith("zh") ? "未选择疵点" : "No defect selected");
                refreshArt("artificalEditDefect");
                return;
              }
              const ok = await applyEditTypeChange(d, pending.title, pending.defectID, pending.display);
              refreshArt("artificalEditDefect");
              if (ok) toast(lang.startsWith("zh") ? "类型已更新" : "Type updated");
              return;
            }
            if (kind === "delete") {
              const id = s.editSelectedId != null ? s.editSelectedId : s.selectedId;
              if (!findEditDefect(id)) {
                toast(lang.startsWith("zh") ? "未选择疵点" : "No defect selected");
                refreshArt("artificalEditDefect");
                return;
              }
              const saving = document.getElementById("spxEditSaving");
              if (saving) saving.hidden = false;
              try {
                if (global.SpxApi && typeof global.SpxApi.postEditDelete === "function") {
                  await global.SpxApi.postEditDelete({ id: id });
                } else if (global.SpxApi && typeof global.SpxApi.deleteDefect === "function") {
                  await global.SpxApi.deleteDefect(id);
                }
                if (global.SpxApi && typeof global.SpxApi.loadEditDefectUi === "function") {
                  liveCtx = await global.SpxApi.loadEditDefectUi(liveCtx);
                  liveCtx.lang = lang;
                } else {
                  const next = editDefectList().filter((x) => Number(x.id) !== Number(id));
                  liveCtx.defects = next;
                  if (liveCtx.state) liveCtx.state.editDefects = next;
                }
              } catch (e) {
                console.warn("edit-delete", e);
                if (saving) saving.hidden = true;
                toast((e && e.message) || String(e));
                refreshArt("artificalEditDefect");
                return;
              }
              if (saving) saving.hidden = true;
              const list = editDefectList();
              if (!list.length) {
                toast(lang.startsWith("zh") ? "已删除，列表为空" : "Deleted — list empty");
                popupHost.closeWithResult(1);
                return;
              }
              s.editSelectedId = list[0].id;
              s.selectedId = s.editSelectedId;
              if (liveCtx.state) {
                liveCtx.state.editSelectedId = s.editSelectedId;
                liveCtx.state.selectedId = s.selectedId;
              }
              refreshArt("artificalEditDefect");
              toast(lang.startsWith("zh") ? "已删除" : "Deleted");
              return;
            }
            if (kind === "finish") {
              toast(lang.startsWith("zh") ? "编辑完成" : "Edit finished");
              popupHost.closeWithResult(1);
              return;
            }
            refreshArt("artificalEditDefect");
            return;
          }

          // ── artificalAddWidth（对齐 artifical_add_width：重测 / 保存）──
          if (act === "width-reset") {
            if (popupHost._toolApi && typeof popupHost._toolApi.reset === "function") {
              popupHost._toolApi.reset();
            }
            return;
          }
          if (act === "width-save") {
            if (!popupHost._toolApi || typeof popupHost._toolApi.save !== "function") {
              toast(lang.startsWith("zh") ? "测量未就绪" : "Measure not ready");
              return;
            }
            try {
              const result = await popupHost._toolApi.save();
              if (liveCtx.state) {
                liveCtx.state.netWidth = Object.assign({}, liveCtx.state.netWidth || {}, {
                  last: result && result.width != null ? result.width : liveCtx.state.netWidth && liveCtx.state.netWidth.last,
                  width: result && result.width,
                  left: result && result.left,
                  right: result && result.right,
                });
                if (result && result.width != null) liveCtx.state.widthCm = Number(result.width);
              }
              toast(
                lang.startsWith("zh")
                  ? `净幅宽 ${Number(result.width).toFixed(1)} cm`
                  : `Net width ${Number(result.width).toFixed(1)} cm`
              );
              popupHost.closeWithResult(1);
            } catch (e) {
              toast((e && e.message) || String(e));
            }
            return;
          }

          // ── DetectionRecords ──
          function recordsUi() {
            if (!liveCtx.state) liveCtx.state = {};
            if (!liveCtx.state.recordsUi) liveCtx.state.recordsUi = {};
            return liveCtx.state.recordsUi;
          }
          function refreshRecords() {
            refreshRecordsView(popupHost);
          }
          const DEFAULT_FILTER_KEYS = ["checkid", "lotnumber", "orderseries", "date", "daterange", "color"];
          const FILTER_FIELD_MAP = {
            checkid: "CheckID",
            lotnumber: "LotNumber",
            orderseries: "OrderSeries",
            color: "Color",
            clothname: "ClothName",
            rollnumber: "RollNumber",
            specification: "Specification",
            customer: "Customer",
            inspector: "Inspector",
            standardname: "StandardName",
            defectlibraryname: "DefectLibraryName",
            fabricbarcode: "FabricBarCode",
            source: "Source",
            remarks: "Remarks",
            conclusion: "Conclusion",
          };
          function resolveQueryKey(qt) {
            if (qt == null || qt === "") return "checkid";
            const low = String(qt).trim().toLowerCase();
            if (/^\d+$/.test(low)) return DEFAULT_FILTER_KEYS[Number(low)] || "checkid";
            return low;
          }
          function filterFieldName(key, ui) {
            if (FILTER_FIELD_MAP[key]) return FILTER_FIELD_MAP[key];
            const extras = ui && Array.isArray(ui.extraFilterKeys) ? ui.extraFilterKeys : [];
            const hit = extras.find((x) => String((x && (x.FieldName || x.fieldName || x.name)) || "").trim().toLowerCase() === key);
            return (hit && (hit.FieldName || hit.fieldName || hit.name)) || key;
          }
          function buildRecordsQuery() {
            const ui = recordsUi();
            const q = { limit: 800, offset: 0 };
            // 已检验：API 精确 IsFinished=1；未检验含 0/2，API 仅单值，改前端筛
            if (ui.filter === 1) q.isfinished = 1;
            const qk = resolveQueryKey(ui.queryType);
            const val = String(ui.queryValue || "").trim();
            if (qk === "date") {
              if (ui.queryDate) q.StartTime = ui.queryDate;
            } else if (qk === "daterange") {
              if (ui.queryDate) q.startdate = ui.queryDate;
              if (ui.queryDate2) q.enddate = ui.queryDate2;
            } else if (val) {
              const field = filterFieldName(qk, ui);
              if (field) q[field] = val;
            }
            return q;
          }
          async function reloadRecordsFiltered() {
            if (!global.SpxApi || typeof global.SpxApi.loadRecordsUi !== "function") return;
            try {
              liveCtx = await global.SpxApi.loadRecordsUi(liveCtx, {
                loadAvailable: false,
                loadChrome: false,
                reloadSheets: true,
                query: buildRecordsQuery(),
              });
              liveCtx.lang = lang;
            } catch (e) {
              console.warn("reloadRecordsFiltered", e);
            }
          }
          function recordsColSuffix(name) {
            const s = String(name || "").trim();
            const dot = s.lastIndexOf(".");
            return (dot >= 0 ? s.slice(dot + 1) : s).trim().toLowerCase();
          }
          function recordsColsMatch(a, b) {
            return recordsColSuffix(a) === recordsColSuffix(b);
          }
          function ensureDraftCols(ui) {
            if (!Array.isArray(ui.draftCols) || !ui.draftCols.length) {
              ui.draftCols = (Array.isArray(ui.cols) && ui.cols.length ? ui.cols : []).slice();
            }
            return ui.draftCols;
          }
          function parseFilterKeys(raw) {
            const tokens = Array.isArray(raw)
              ? raw
              : String(raw || "").split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
            const out = [];
            const seen = {};
            tokens.forEach((tok) => {
              const low = String(tok).toLowerCase();
              const key = /^\d+$/.test(low) ? (DEFAULT_FILTER_KEYS[Number(low)] || "") : low;
              if (key && !seen[key]) { seen[key] = 1; out.push(key); }
            });
            return out.length ? out : DEFAULT_FILTER_KEYS.slice();
          }
          function ensureDraftFilterCols(ui) {
            if (!Array.isArray(ui.draftFilterCols) || !ui.draftFilterCols.length) {
              ui.draftFilterCols = parseFilterKeys(ui.filterColsRaw);
            }
            return ui.draftFilterCols;
          }
          function syncAutoExportDraftFromDom(ui) {
            const en = document.getElementById("popRecAutoEnable");
            const p = document.getElementById("popRecAutoPath");
            const m = document.getElementById("popRecAutoMode");
            const iv = document.getElementById("popRecAutoInterval");
            const tm = document.getElementById("popRecAutoTimes");
            const fmt = document.getElementById("popRecAutoFormat");
            if (!en && !p && !m && !iv && !tm && !fmt) return;
            const cur = Object.assign(
              { enable: false, path: "", mode: "interval", intervalMin: 15, times: "08:00,12:00,17:00", format: "csv" },
              ui.draftAutoExport || ui.autoExport || {}
            );
            if (en) cur.enable = !!en.checked;
            if (p) cur.path = String(p.value || "").trim();
            if (m) cur.mode = m.value === "fixed" ? "fixed" : "interval";
            if (iv) cur.intervalMin = Math.max(1, Math.min(1440, parseInt(iv.value, 10) || 15));
            if (tm) cur.times = String(tm.value || "").trim();
            if (fmt) cur.format = fmt.value === "xls" ? "xls" : "csv";
            ui.draftAutoExport = cur;
          }

          if (act === "rec-panel") {
            const panel = popupHost._actEl
              ? String(popupHost._actEl.getAttribute("data-panel") || "sheets")
              : "sheets";
            const ui = recordsUi();
            ui.panel = panel === "dyeing" || panel === "runstat" ? panel : "sheets";
            // DOM 切换已在 SpxPopupHost 处理；此处仅同步状态，避免强制重建冲掉 iframe
            return;
          }
          if (act === "rec-filter") {
            const f = popupHost._actEl ? Number(popupHost._actEl.getAttribute("data-filter")) : 0;
            const ui = recordsUi();
            ui.filter = Number.isFinite(f) ? f : 0;
            ui.page = 1;
            await reloadRecordsFiltered();
            refreshRecords();
            return;
          }
          if (act === "rec-query-type") {
            const sel = document.getElementById("popRecQueryType");
            recordsUi().queryType = sel ? resolveQueryKey(sel.value) : "checkid";
            refreshRecords();
            return;
          }
          if (act === "rec-search") {
            const ui = recordsUi();
            const v = document.getElementById("popRecQueryValue");
            const d1 = document.getElementById("popRecDate");
            const d2 = document.getElementById("popRecDate2");
            const qt = document.getElementById("popRecQueryType");
            if (qt) ui.queryType = resolveQueryKey(qt.value);
            if (v) ui.queryValue = v.value || "";
            if (d1) ui.queryDate = d1.value || "";
            if (d2) ui.queryDate2 = d2.value || "";
            ui.page = 1;
            await reloadRecordsFiltered();
            refreshRecords();
            toast(lang.startsWith("zh") ? "已查询" : "Searched");
            return;
          }
          if (act === "rec-page") {
            const p = popupHost._actEl ? Number(popupHost._actEl.getAttribute("data-page")) : 1;
            recordsUi().page = Math.max(1, p || 1);
            refreshRecords();
            return;
          }
          if (act === "rec-jump") {
            const inp = document.getElementById("popRecJump");
            recordsUi().page = Math.max(1, Number(inp && inp.value) || 1);
            refreshRecords();
            return;
          }
          function findRecordRow(id, checkId) {
            const rows = Array.isArray(liveCtx.recordRows) ? liveCtx.recordRows : [];
            const sid = id != null ? String(id) : "";
            const cid = checkId != null ? String(checkId) : "";
            return rows.find((r) => (sid && String(r.id) === sid) || (cid && String(r.checkId) === cid)) || null;
          }
          function resolveExternalUrl(u) {
            const raw = String(u || "").trim();
            if (!raw) return "";
            if (/^https?:\/\//i.test(raw)) return raw;
            try {
              if (typeof location !== "undefined" && /^https?:$/i.test(String(location.protocol || "")) && location.origin) {
                return location.origin + (raw.charAt(0) === "/" ? raw : "/" + raw);
              }
            } catch (_) { /* ignore */ }
            return "http://127.0.0.1:1234" + (raw.charAt(0) === "/" ? raw : "/" + raw);
          }
          function openExternalUrl(u) {
            const target = resolveExternalUrl(u);
            if (!target) return;
            try {
              if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                global.CallBridge.invoke("openUrl", target);
                return;
              }
            } catch (_) { /* fallthrough */ }
            try { window.open(target, "_blank", "noopener,noreferrer"); } catch (_) { /* ignore */ }
          }
          function recordPayloadForPrint(row) {
            if (!row) return {};
            const payload = {};
            const src = Object.assign({}, row.fields || {}, row.raw || {});
            Object.keys(src).forEach((k) => {
              if (!k || k !== k.trim()) return;
              // 只带可读字段名（去表前缀），避免重复
              const suffix = k.indexOf(".") >= 0 ? k.slice(k.lastIndexOf(".") + 1) : k;
              if (!suffix || suffix.toLowerCase() === suffix && suffix !== k) {
                // keep camel/original when already suffix
              }
              if (payload[suffix] == null) payload[suffix] = src[k];
            });
            if (payload.CheckID == null && row.checkId) payload.CheckID = row.checkId;
            if (payload.ID == null && row.id != null) payload.ID = row.id;
            if (payload.LotNumber == null && row.lot) payload.LotNumber = row.lot;
            if (payload.RollNumber == null && row.roll) payload.RollNumber = row.roll;
            if (payload.OrderSeries == null && row.style) payload.OrderSeries = row.style;
            if (payload.Color == null && row.color) payload.Color = row.color;
            if (payload.ClothName == null && row.fabric) payload.ClothName = row.fabric;
            if (payload.Length == null && row.lengthM != null) payload.Length = row.lengthM;
            if (payload.Inspector == null && row.inspector) payload.Inspector = row.inspector;
            if (payload.Conclusion == null && row.conclusion) payload.Conclusion = row.conclusion;
            return payload;
          }

          function buildRecordsExportFileName(ui, zh) {
            const d = new Date();
            const pad = (n) => String(n).padStart(2, "0");
            const ts =
              d.getFullYear() +
              pad(d.getMonth() + 1) +
              pad(d.getDate()) +
              "_" +
              pad(d.getHours()) +
              pad(d.getMinutes()) +
              pad(d.getSeconds());
            const parts = [ts];
            const f = Number(ui.filter) || 0;
            parts.push(
              f === 1
                ? (zh ? "已检验" : "Finished")
                : f === 2
                  ? (zh ? "未检验" : "Unfinished")
                  : (zh ? "全部" : "All")
            );
            const qk = resolveQueryKey(ui.queryType);
            const val = String(ui.queryValue || "").trim();
            const d1 = String(ui.queryDate || "").trim();
            const d2 = String(ui.queryDate2 || "").trim();
            if (qk === "date" && d1) parts.push((zh ? "日期_" : "Date_") + d1);
            else if (qk === "daterange" && (d1 || d2)) parts.push((zh ? "日期_" : "Date_") + (d1 || "") + "_" + (d2 || ""));
            else if (val) parts.push(filterFieldName(qk, ui) + "_" + val);
            const raw = parts
              .join("_")
              .replace(/[\\/:*?"<>|\s]+/g, "_")
              .replace(/_+/g, "_")
              .replace(/^_+|_+$/g, "");
            return (raw || ts) + ".xls";
          }

          function blobToBase64(blob) {
            return new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                const res = String(reader.result || "");
                const idx = res.indexOf(",");
                resolve(idx >= 0 ? res.slice(idx + 1) : res);
              };
              reader.onerror = () => reject(reader.error || new Error("Read blob failed"));
              reader.readAsDataURL(blob);
            });
          }

          function chooseExportFolderNative(defaultFileName) {
            return new Promise((resolve) => {
              let settled = false;
              const timer = setTimeout(() => {
                if (!settled) {
                  settled = true;
                  resolve("");
                }
              }, 120000);
              global.__spxResolveExportFolder = (dir) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(String(dir || "").trim());
              };
              global.CallBridge.invoke("chooseExportFolder", String(defaultFileName || ""));
            });
          }

          function saveExportFileNative(dir, fileName, base64) {
            return new Promise((resolve, reject) => {
              let settled = false;
              const timer = setTimeout(() => {
                if (!settled) {
                  settled = true;
                  reject(new Error("Save timeout"));
                }
              }, 30000);
              global.__spxResolveSaveExport = (ok, savedPath, errMsg) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                if (ok) resolve(String(savedPath || ""));
                else reject(new Error(errMsg || "Save failed"));
              };
              global.CallBridge.invoke("saveExportFile", String(dir || ""), String(fileName || ""), String(base64 || ""));
            });
          }

          if (act === "rec-export") {
            const zh = lang.startsWith("zh");
            if (!global.SpxApi || typeof global.SpxApi.exportSheets !== "function") {
              toast(zh ? "API 不可用" : "API unavailable");
              return;
            }
            const ui = recordsUi();
            const qk = resolveQueryKey(ui.queryType);
            const defaultFileName = buildRecordsExportFileName(ui, zh);
            const body = {
              querytype: qk === "daterange" ? "date" : qk,
              queryvalue: qk === "date" || qk === "daterange" ? (ui.queryDate || "") : (ui.queryValue || ""),
              // 未检验含 0/2，导出接口仅单值，未检验时不传 isfinished
              isfinished: ui.filter === 1 ? "1" : "",
              filename: defaultFileName,
            };
            if (qk === "daterange") {
              body.queryvalue2 = ui.queryDate2 || "";
            }
            try {
              const hasNativeBridge = !!(global.CallBridge && typeof global.CallBridge.invoke === "function");
              if (hasNativeBridge) {
                const dir = await chooseExportFolderNative(defaultFileName);
                if (!dir) {
                  toast(zh ? "已取消导出" : "Export cancelled");
                  return;
                }
                toast(zh ? "正在导出…" : "Exporting...");
                const ret = await global.SpxApi.exportSheets(body);
                const b64 = await blobToBase64(ret.blob);
                const savedPath = await saveExportFileNative(dir, defaultFileName, b64);
                toast(zh ? `已导出: ${savedPath || defaultFileName}` : `Exported: ${savedPath || defaultFileName}`);
                return;
              }
              if (typeof global.showDirectoryPicker === "function") {
                let dirHandle;
                try {
                  dirHandle = await global.showDirectoryPicker({ mode: "readwrite" });
                } catch (pickErr) {
                  if (pickErr && pickErr.name === "AbortError") {
                    toast(zh ? "已取消导出" : "Export cancelled");
                    return;
                  }
                  throw pickErr;
                }
                toast(zh ? "正在导出…" : "Exporting...");
                const ret = await global.SpxApi.exportSheets(body);
                const fileHandle = await dirHandle.getFileHandle(defaultFileName, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(ret.blob);
                await writable.close();
                toast(zh ? `已导出: ${defaultFileName}` : `Exported: ${defaultFileName}`);
                return;
              }
              toast(zh ? "正在导出…" : "Exporting...");
              const ret = await global.SpxApi.exportSheets(body);
              const blobUrl = URL.createObjectURL(ret.blob);
              const a = document.createElement("a");
              a.href = blobUrl;
              a.download = defaultFileName;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
              toast(zh ? `导出完成: ${defaultFileName}` : `Exported: ${defaultFileName}`);
            } catch (e) {
              console.warn("rec-export", e);
              toast((e && e.message) || (zh ? "导出失败" : "Export failed"));
            }
            return;
          }
          if (act === "rec-total-len") {
            const zh = lang.startsWith("zh");
            const ui = recordsUi();
            try {
              if (global.SpxApi && typeof global.SpxApi.getSheets === "function") {
                const q = { limit: 5000, offset: 0 };
                if (ui.filter === 1) q.isfinished = 1;
                const sheetsRaw = await global.SpxApi.getSheets(q);
                const sheets = Array.isArray(sheetsRaw)
                  ? sheetsRaw
                  : (sheetsRaw && (sheetsRaw.data || sheetsRaw.rows || sheetsRaw.list)) || [];
                let sum = 0;
                (sheets || []).forEach((r) => {
                  if (ui.filter === 2) {
                    const fin = Number(r && (r.IsFinished != null ? r.IsFinished : r.isfinished));
                    if (fin === 1) return;
                  }
                  const v = Number(
                    (r && (r.Length != null ? r.Length : r.length != null ? r.length : 0)) || 0
                  );
                  if (Number.isFinite(v)) sum += v;
                });
                ui.totalLengthM = sum;
                if (liveCtx.state) liveCtx.state.todayM = sum;
              } else {
                ui.totalLengthM = liveCtx.state && liveCtx.state.todayM != null ? liveCtx.state.todayM : ui.totalLengthM;
              }
            } catch (e) {
              console.warn("rec-total-len", e);
              ui.totalLengthM = liveCtx.state && liveCtx.state.todayM != null ? liveCtx.state.todayM : ui.totalLengthM;
            }
            refreshRecords();
            toast(
              zh
                ? `检验长度 ${Number(ui.totalLengthM || 0).toFixed(0)} m`
                : `Length ${Number(ui.totalLengthM || 0).toFixed(0)} m`
            );
            return;
          }
          if (act === "rec-order") {
            const zh = lang.startsWith("zh");
            const el = popupHost._actEl;
            const finished = el && el.getAttribute("data-finished") === "1";
            const checkId = (el && (el.getAttribute("data-checkid") || el.textContent)) || "";
            const id = el && el.getAttribute("data-id");
            const row = findRecordRow(id, checkId);
            const cid = String((row && row.checkId) || checkId || "").trim();
            if (!cid) {
              toast(zh ? "检验单号为空" : "Empty check ID");
              return;
            }
            if (finished) {
              if (!global.SpxApi || typeof global.SpxApi.openSheetReport !== "function") {
                toast(zh ? "API 不可用" : "API unavailable");
                return;
              }
              toast(zh ? "正在打开报告…" : "Opening report...");
              try {
                const ret = await global.SpxApi.openSheetReport(cid, (pdfUrl) => {
                  recordsUi().pdfModal = { checkId: cid, url: pdfUrl };
                  refreshRecords();
                });
                if (ret && ret.reviewPending) {
                  toast(zh ? "人工复核尚未完成，暂不能查看报告" : "Review pending; report unavailable");
                  return;
                }
                toast(
                  ret && ret.generated
                    ? (zh ? "已生成并打开报告" : "Report generated")
                    : (zh ? "已打开报告" : "Report opened")
                );
              } catch (e) {
                console.warn("rec-order report", e);
                toast((e && e.message) || (zh ? "打开报告失败" : "Open report failed"));
              }
              return;
            }
            // 检验此单
            if (!global.SpxApi || typeof global.SpxApi.selectCheckId !== "function") {
              toast(zh ? "API 不可用" : "API unavailable");
              return;
            }
            try {
              await global.SpxApi.selectCheckId(cid);
              toast(zh ? `已选择检验单 ${cid}` : `Selected ${cid}`);
              popupHost.closeWithResult(1);
            } catch (e) {
              console.warn("rec-order select", e);
              toast((e && e.message) || (zh ? "选择检验单失败" : "Select sheet failed"));
            }
            return;
          }
          if (act === "rec-pdf-close") {
            recordsUi().pdfModal = null;
            refreshRecords();
            return;
          }
          if (act === "rec-pdf-external") {
            const el = popupHost._actEl;
            const url = (el && el.getAttribute("data-url")) || (recordsUi().pdfModal && recordsUi().pdfModal.url) || "";
            const cid = (el && el.getAttribute("data-checkid")) || (recordsUi().pdfModal && recordsUi().pdfModal.checkId) || "";
            if (cid && global.CallBridge && typeof global.CallBridge.invoke === "function") {
              try {
                global.CallBridge.invoke("openPdfFile", cid, resolveExternalUrl(url));
                return;
              } catch (_) { /* fallthrough */ }
            }
            if (url) openExternalUrl(url);
            return;
          }
          if (act === "dyeing-search") {
            const readVal = (id) => {
              const el = document.getElementById(id);
              return el ? String(el.value || "") : "";
            };
            const ui = ensureDyeingUi();
            ui.startDate = readVal("popDyeStart");
            ui.endDate = readVal("popDyeEnd");
            ui.lotNo = readVal("popDyeLot").trim();
            ui.fabricName = readVal("popDyeFabric").trim();
            ui.color = readVal("popDyeColor").trim();
            ui.preferredVat = ui.lotNo;
            await loadDyeingLots(popupHost);
            return;
          }
          if (act === "dyeing-reset") {
            const ui = ensureDyeingUi();
            ui.startDate = "";
            ui.endDate = "";
            ui.lotNo = "";
            ui.fabricName = "";
            ui.color = "";
            ui.preferredVat = "";
            await loadDyeingLots(popupHost);
            return;
          }
          if (act === "dyeing-select") {
            const el = popupHost._actEl;
            const vat = el && el.getAttribute("data-vat");
            if (vat) await loadDyeingDetail(vat, popupHost);
            return;
          }
          if (act === "runstat-query") {
            const readVal = (id) => {
              const el = document.getElementById(id);
              return el ? String(el.value || "") : "";
            };
            const ui = ensureRunstatUi();
            ui.startDate = readVal("popRunstatStart");
            ui.endDate = readVal("popRunstatEnd");
            await loadRunstatData(popupHost);
            return;
          }
          if (act === "runstat-range") {
            const el = popupHost._actEl;
            const days = Math.max(1, Math.min(365, Number(el && el.getAttribute("data-days")) || 7));
            const ui = ensureRunstatUi();
            const end = new Date();
            const start = new Date();
            start.setDate(end.getDate() - (days - 1));
            const fmt = (d) =>
              d.getFullYear() +
              "-" +
              String(d.getMonth() + 1).padStart(2, "0") +
              "-" +
              String(d.getDate()).padStart(2, "0");
            ui.endDate = fmt(end);
            ui.startDate = fmt(start);
            await loadRunstatData(popupHost);
            return;
          }
          if (act === "rec-checkid") {
            const zh = lang.startsWith("zh");
            const el = popupHost._actEl;
            const checkId = (el && (el.getAttribute("data-checkid") || el.textContent)) || "";
            const id = el && el.getAttribute("data-id");
            const row = findRecordRow(id, checkId);
            const cid = String((row && row.checkId) || checkId || "").trim();
            if (!cid) {
              toast(zh ? "检验单号为空" : "Empty check ID");
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.getSheetReport !== "function") {
              toast(zh ? "API 不可用" : "API unavailable");
              return;
            }
            try {
              const pack = await global.SpxApi.getSheetReport(cid);
              const defects = (pack && (pack.defects || (pack.report && pack.report.defects))) || [];
              const list = Array.isArray(defects) ? defects : [];
              let normal = 0;
              let missed = 0;
              let ignored = 0;
              list.forEach((d) => {
                const t = Number(
                  d && (d.DefectType != null ? d.DefectType : d.defectType != null ? d.defectType : 0)
                );
                if (t === 1) missed += 1;
                else if (t === 2) ignored += 1;
                else normal += 1;
              });
              const count = list.length;
              if (!count) {
                toast(zh ? `${cid}：无疵点` : `${cid}: no defects`);
                return;
              }
              const checkRate = ((normal / (normal + missed || 1)) * 100).toFixed(1);
              const missedRate = ((missed / (normal + missed || 1)) * 100).toFixed(1);
              const ignoreRate = ((ignored / count) * 100).toFixed(1);
              const msg = zh
                ? `${cid}\n检出 ${normal} / 漏检 ${missed} / 误检 ${ignored}\n检出率 ${checkRate}%  漏检率 ${missedRate}%  误检率 ${ignoreRate}%`
                : `${cid}\nOK ${normal} / Miss ${missed} / False ${ignored}\nDetect ${checkRate}%  Miss ${missedRate}%  False ${ignoreRate}%`;
              if (global.SpxUi && typeof global.SpxUi.alert === "function") {
                await global.SpxUi.alert(msg, { title: zh ? "疵点统计" : "Defect stats" });
              } else {
                toast(msg.replace(/\n/g, " · "));
              }
            } catch (e) {
              console.warn("rec-checkid", e);
              toast((e && e.message) || (zh ? "统计失败" : "Stats failed"));
            }
            return;
          }
          if (act === "rec-print") {
            const zh = lang.startsWith("zh");
            const el = popupHost._actEl;
            const checkId = (el && el.getAttribute("data-checkid")) || "";
            const id = el && el.getAttribute("data-id");
            const row = findRecordRow(id, checkId);
            const payload = recordPayloadForPrint(row);
            if (!payload.CheckID) {
              toast(zh ? "缺少检验单号，无法打印" : "Missing CheckID");
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.printSheetLabel !== "function") {
              toast(zh ? "API 不可用" : "API unavailable");
              return;
            }
            toast(zh ? "正在打印标签…" : "Printing...");
            try {
              const ret = await global.SpxApi.printSheetLabel(payload);
              const ok = !!(ret && (ret.success === true || ret.code === 200));
              const msg = (ret && (ret.msg || ret.message)) || "";
              toast(
                ok
                  ? (zh ? "打印成功" : "Print OK") + (msg ? " · " + msg : "")
                  : (zh ? "打印失败" : "Print failed") + (msg ? " · " + msg : "")
              );
            } catch (e) {
              console.warn("rec-print", e);
              toast((e && e.message) || (zh ? "打印失败" : "Print failed"));
            }
            return;
          }
          if (act === "rec-settings") {
            const ui = recordsUi();
            ui.settingsOpen = !ui.settingsOpen;
            if (ui.settingsOpen) {
              ui.settingsTab = ui.settingsTab || "filter";
              ui.draftCols = (Array.isArray(ui.cols) ? ui.cols : []).slice();
              ui.draftFilterCols = parseFilterKeys(ui.filterColsRaw);
              ui.draftAutoExport = Object.assign(
                { enable: false, path: "", mode: "interval", intervalMin: 15, times: "08:00,12:00,17:00", format: "csv" },
                ui.autoExport || {}
              );
              ui.settingsActiveIdx = -1;
              ui.settingsFilterActiveIdx = -1;
              ui.settingsQuery = "";
              try {
                await reloadRecordsUi({ loadAvailable: true });
                liveCtx.state.recordsUi = Object.assign({}, liveCtx.state.recordsUi || {}, {
                  settingsOpen: true,
                  settingsTab: ui.settingsTab,
                  draftCols: ui.draftCols,
                  draftFilterCols: parseFilterKeys(liveCtx.state.recordsUi && liveCtx.state.recordsUi.filterColsRaw),
                  draftAutoExport: Object.assign(
                    { enable: false, path: "", mode: "interval", intervalMin: 15, times: "08:00,12:00,17:00", format: "csv" },
                    (liveCtx.state.recordsUi && liveCtx.state.recordsUi.autoExport) || ui.draftAutoExport
                  ),
                  settingsActiveIdx: -1,
                  settingsFilterActiveIdx: -1,
                  settingsQuery: "",
                });
              } catch (e) {
                console.warn("rec-settings load", e);
              }
            }
            refreshRecords();
            return;
          }
          if (act === "rec-settings-tab") {
            const ui = recordsUi();
            syncAutoExportDraftFromDom(ui);
            const tab = popupHost._actEl ? String(popupHost._actEl.getAttribute("data-tab") || "filter") : "filter";
            ui.settingsTab = tab === "columns" || tab === "auto" ? tab : "filter";
            refreshRecords();
            return;
          }
          if (act === "rec-filter-col-select") {
            const idx = popupHost._actEl ? Number(popupHost._actEl.getAttribute("data-index")) : -1;
            recordsUi().settingsFilterActiveIdx = Number.isFinite(idx) ? idx : -1;
            refreshRecords();
            return;
          }
          if (act === "rec-filter-col-toggle") {
            const el = popupHost._actEl;
            const key = String((el && el.getAttribute("data-key")) || "").trim().toLowerCase();
            if (!key) return;
            const box = el.matches && el.matches("input[type='checkbox']")
              ? el
              : (el.querySelector && el.querySelector("input[type='checkbox']"));
            const ui = recordsUi();
            const draft = ensureDraftFilterCols(ui);
            const idx = draft.indexOf(key);
            const wantOn = box ? !!box.checked : idx < 0;
            if (wantOn) {
              if (idx < 0) draft.push(key);
            } else {
              if (draft.length <= 1) {
                if (box) box.checked = true;
                toast(lang.startsWith("zh") ? "至少保留 1 个筛选项" : "Keep at least 1 filter");
                return;
              }
              if (idx >= 0) draft.splice(idx, 1);
            }
            ui.draftFilterCols = draft;
            refreshRecords();
            return;
          }
          if (act === "rec-filter-col-remove") {
            const idx = popupHost._actEl ? Number(popupHost._actEl.getAttribute("data-index")) : -1;
            const ui = recordsUi();
            const draft = ensureDraftFilterCols(ui);
            if (draft.length <= 1) {
              toast(lang.startsWith("zh") ? "至少保留 1 个筛选项" : "Keep at least 1 filter");
              return;
            }
            if (idx >= 0 && idx < draft.length) {
              draft.splice(idx, 1);
              ui.draftFilterCols = draft;
              if (ui.settingsFilterActiveIdx === idx) ui.settingsFilterActiveIdx = -1;
              else if (ui.settingsFilterActiveIdx > idx) ui.settingsFilterActiveIdx -= 1;
              refreshRecords();
            }
            return;
          }
          if (
            act === "rec-filter-col-top" ||
            act === "rec-filter-col-bottom" ||
            act === "rec-filter-col-up" ||
            act === "rec-filter-col-down"
          ) {
            const ui = recordsUi();
            const draft = ensureDraftFilterCols(ui);
            let idx = ui.settingsFilterActiveIdx != null ? Number(ui.settingsFilterActiveIdx) : -1;
            if (idx < 0 || idx >= draft.length) return;
            const item = draft.splice(idx, 1)[0];
            if (act === "rec-filter-col-top") idx = 0;
            else if (act === "rec-filter-col-bottom") idx = draft.length;
            else if (act === "rec-filter-col-up") idx = Math.max(0, idx - 1);
            else idx = Math.min(draft.length, idx + 1);
            draft.splice(idx, 0, item);
            ui.draftFilterCols = draft;
            ui.settingsFilterActiveIdx = idx;
            refreshRecords();
            return;
          }
          if (act === "rec-auto-mode") {
            const ui = recordsUi();
            syncAutoExportDraftFromDom(ui);
            refreshRecords();
            return;
          }
          if (act === "rec-auto-browse") {
            const ui = recordsUi();
            syncAutoExportDraftFromDom(ui);
            if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
              const dir = await chooseExportFolderNative("");
              if (dir) {
                if (!ui.draftAutoExport) ui.draftAutoExport = Object.assign({}, ui.autoExport || {});
                ui.draftAutoExport.path = dir;
                refreshRecords();
              }
            } else {
              toast(lang.startsWith("zh") ? "请在输入框填写导出目录" : "Enter export folder path");
            }
            return;
          }
          if (act === "rec-col-close") {
            const ui = recordsUi();
            ui.settingsOpen = false;
            ui.draftCols = null;
            ui.draftFilterCols = null;
            ui.draftAutoExport = null;
            ui.settingsActiveIdx = -1;
            ui.settingsFilterActiveIdx = -1;
            refreshRecords();
            return;
          }
          if (act === "rec-col-search") {
            const inp = document.getElementById("popRecColSearch");
            recordsUi().settingsQuery = inp ? String(inp.value || "") : "";
            refreshRecords();
            return;
          }
          if (act === "rec-col-select") {
            const idx = popupHost._actEl ? Number(popupHost._actEl.getAttribute("data-index")) : -1;
            recordsUi().settingsActiveIdx = Number.isFinite(idx) ? idx : -1;
            refreshRecords();
            return;
          }
          if (act === "rec-col-toggle") {
            const el = popupHost._actEl;
            const col = el && el.getAttribute("data-column");
            if (!col) return;
            const box = el.matches && el.matches("input[type='checkbox']")
              ? el
              : (el.querySelector && el.querySelector("input[type='checkbox']"));
            if (box && box.disabled) {
              toast(lang.startsWith("zh") ? "前 4 列不可移除" : "First 4 columns are fixed");
              return;
            }
            const ui = recordsUi();
            const draft = ensureDraftCols(ui);
            const FIXED = 4;
            const idx = draft.findIndex((c) => recordsColsMatch(c, col));
            // label 点击后 checkbox 已切换；以当前 checked / 是否已选判定
            const wantOn = box ? !!box.checked : idx < 0;
            if (wantOn) {
              if (idx < 0) draft.push(col);
            } else {
              if (idx >= 0 && idx < FIXED) {
                if (box) box.checked = true;
                toast(lang.startsWith("zh") ? "前 4 列不可移除" : "First 4 columns are fixed");
                return;
              }
              if (idx >= 0) draft.splice(idx, 1);
            }
            ui.draftCols = draft;
            refreshRecords();
            return;
          }
          if (act === "rec-col-remove") {
            const idx = popupHost._actEl ? Number(popupHost._actEl.getAttribute("data-index")) : -1;
            const ui = recordsUi();
            const draft = ensureDraftCols(ui);
            if (idx < 4) {
              toast(lang.startsWith("zh") ? "前 4 列不可移除" : "First 4 columns are fixed");
              return;
            }
            if (idx >= 0 && idx < draft.length) {
              draft.splice(idx, 1);
              ui.draftCols = draft;
              if (ui.settingsActiveIdx === idx) ui.settingsActiveIdx = -1;
              else if (ui.settingsActiveIdx > idx) ui.settingsActiveIdx -= 1;
              refreshRecords();
            }
            return;
          }
          if (act === "rec-col-top" || act === "rec-col-bottom" || act === "rec-col-up" || act === "rec-col-down") {
            const ui = recordsUi();
            const draft = ensureDraftCols(ui);
            const FIXED = 4;
            let idx = ui.settingsActiveIdx != null ? Number(ui.settingsActiveIdx) : -1;
            if (idx < FIXED || idx >= draft.length) return;
            const item = draft.splice(idx, 1)[0];
            if (act === "rec-col-top") idx = FIXED;
            else if (act === "rec-col-bottom") idx = draft.length;
            else if (act === "rec-col-up") idx = Math.max(FIXED, idx - 1);
            else idx = Math.min(draft.length, idx + 1);
            draft.splice(idx, 0, item);
            ui.draftCols = draft;
            ui.settingsActiveIdx = idx;
            refreshRecords();
            return;
          }
          if (act === "rec-col-save") {
            const ui = recordsUi();
            syncAutoExportDraftFromDom(ui);
            const draft = ensureDraftCols(ui).map((c) => String(c || "").trim()).filter(Boolean);
            const filterKeys = ensureDraftFilterCols(ui).map((k) => String(k || "").trim()).filter(Boolean);
            const autoCfg = Object.assign(
              { enable: false, path: "", mode: "interval", intervalMin: 15, times: "08:00,12:00,17:00", format: "csv" },
              ui.draftAutoExport || ui.autoExport || {}
            );
            const msg = document.getElementById("popRecColMsg");
            const zh = lang.startsWith("zh");
            if (!draft.length) {
              if (msg) {
                msg.className = "spx-msg err";
                msg.textContent = zh ? "请至少选择一列" : "Select at least one column";
              }
              toast(zh ? "请至少选择一列" : "Select at least one column");
              return;
            }
            if (!filterKeys.length) {
              if (msg) {
                msg.className = "spx-msg err";
                msg.textContent = zh ? "请至少保留一个筛选项" : "Select at least one filter";
              }
              toast(zh ? "请至少保留一个筛选项" : "Select at least one filter");
              return;
            }
            if (!global.SpxApi || typeof global.SpxApi.setSheetColumns !== "function") {
              if (msg) {
                msg.className = "spx-msg err";
                msg.textContent = zh ? "API 不可用，无法写库" : "API unavailable";
              }
              toast(zh ? "API 不可用，无法写库" : "API unavailable");
              return;
            }
            if (msg) {
              msg.className = "spx-msg";
              msg.textContent = zh ? "正在保存到数据库…" : "Saving to database...";
            }
            try {
              const ret = await global.SpxApi.setSheetColumns(draft);
              const savedCols = (ret && Array.isArray(ret.saved) && ret.saved.length)
                ? ret.saved
                : draft.slice();
              if (typeof global.SpxApi.saveRecordsFilterCols === "function") {
                await global.SpxApi.saveRecordsFilterCols(filterKeys);
              }
              if (typeof global.SpxApi.saveAutoExportSettings === "function") {
                await global.SpxApi.saveAutoExportSettings(autoCfg);
              }
              ui.cols = savedCols.slice();
              ui.filterColsRaw = filterKeys.join(",");
              ui.autoExport = autoCfg;
              ui.draftCols = null;
              ui.draftFilterCols = null;
              ui.draftAutoExport = null;
              ui.settingsOpen = false;
              ui.settingsActiveIdx = -1;
              ui.settingsFilterActiveIdx = -1;
              try {
                await reloadRecordsUi({ loadAvailable: true, reloadSheets: true });
                liveCtx.state.recordsUi = Object.assign({}, liveCtx.state.recordsUi || {}, {
                  cols: (liveCtx.state.recordsUi && liveCtx.state.recordsUi.cols && liveCtx.state.recordsUi.cols.length)
                    ? liveCtx.state.recordsUi.cols
                    : savedCols,
                  filterColsRaw: ui.filterColsRaw,
                  autoExport: autoCfg,
                  settingsOpen: false,
                  draftCols: null,
                  draftFilterCols: null,
                  draftAutoExport: null,
                  settingsActiveIdx: -1,
                  settingsFilterActiveIdx: -1,
                });
              } catch (e) {
                console.warn("reload after save columns", e);
                liveCtx.state.recordsUi = Object.assign({}, liveCtx.state.recordsUi || {}, {
                  cols: savedCols,
                  filterColsRaw: ui.filterColsRaw,
                  autoExport: autoCfg,
                  settingsOpen: false,
                  draftCols: null,
                  draftFilterCols: null,
                  draftAutoExport: null,
                });
              }
              toast(zh ? "设置已保存" : "Settings saved");
              refreshRecords();
            } catch (e) {
              console.warn("setSheetColumns", e);
              const errText = (e && e.message) || (zh ? "保存失败" : "Save failed");
              if (msg) {
                msg.className = "spx-msg err";
                msg.textContent = errText;
              }
              toast(errText);
            }
            return;
          }

          // slot_show 类确认：回传 result，宿主执行业务
          if (
            act === "empty-sheet-yes" ||
            act === "clothfinish-yes" ||
            act === "loop-yes" ||
            act === "cloth-finish-ok" ||
            act === "mid-sample-ok" ||
            act === "width-sample-ok" ||
            act === "colordiff-ok"
          ) {
            popupHost.closeWithResult(1);
            return;
          }
          if (act === "clothfinish-no" || act === "loop-no" || act === "exit-no") {
            popupHost.closeWithResult(0);
            return;
          }
          if (act === "exit-yes") {
            popupHost.closeWithResult(1);
            return;
          }
          const openExternal = (url) => {
            const raw = String(url || "").trim();
            if (!raw) return;
            const target = /^https?:\/\//i.test(raw)
              ? raw
              : ((typeof location !== "undefined" && /^https?:$/i.test(String(location.protocol || "")) && location.origin
                ? location.origin
                : "http://127.0.0.1:1234") + (raw.charAt(0) === "/" ? raw : "/" + raw));
            try {
              if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                global.CallBridge.invoke("openUrl", target);
                return;
              }
            } catch (_) { /* fallthrough */ }
            window.open(target, "_blank", "noopener,noreferrer");
          };
          const zhAbout = lang.startsWith("zh");

          if (act === "about-open-home") {
            // 对齐 About::slots_openCefView：浏览器打开本地服务主页
            const base = (global.SpxApi && global.SpxApi.base) || "";
            openExternal((base || "http://127.0.0.1:1234") + "/newviews/home");
            toast(zhAbout ? "已打开主页" : "Home opened");
            return;
          }
          if (act === "about-log-export") {
            // 对齐 ApiDebug::open_today_log_file：打开当日日志文件
            if (global.SpxApi) {
              await global.SpxApi.openTodayLog();
            }
            toast(zhAbout ? "已打开日志" : "Log opened");
            return;
          }
          if (act === "about-plc-debug") {
            const base = (global.SpxApi && global.SpxApi.base) || "";
            openExternal((base || "http://127.0.0.1:1234") + "/newviews/plctool");
            toast(zhAbout ? "已打开 PLC 调试" : "PLC Debug opened");
            return;
          }
          if (act === "about-stat") {
            if (global.SpxApi) {
              await global.SpxApi.sendStatMsg();
            }
            toast(zhAbout ? "执行统计成功" : "Stats sent");
            return;
          }
          if (act === "about-upload") {
            if (global.SpxApi) {
              await global.SpxApi.aboutUpload();
            }
            toast(zhAbout ? "上传数据成功" : "Upload ok");
            return;
          }
          if (act === "about-check-update") {
            const password =
              global.SpxUi && typeof global.SpxUi.prompt === "function"
                ? await global.SpxUi.prompt(
                    zhAbout ? "请输入更新密码" : "Enter update password",
                    {
                      title: zhAbout ? "检查更新" : "Check update",
                      password: true,
                      defaultValue: "",
                    }
                  )
                : null;
            if (password == null) return;
            const data = global.SpxApi
              ? await global.SpxApi.aboutCheckUpdate(password)
              : null;
            if (!data) {
              toast(zhAbout ? "检查更新失败" : "Check update failed");
              return;
            }
            if (data.error && !data.hasUpdate) {
              toast(String(data.error));
              return;
            }
            if (!data.hasUpdate) {
              toast(
                zhAbout
                  ? `当前已是最新版本（${data.currentVersion || "-"}）`
                  : `Already latest (${data.currentVersion || "-"})`
              );
              return;
            }
            const notes = String(data.releaseNotes || "").slice(0, 400);
            const ok =
              global.SpxUi && typeof global.SpxUi.confirm === "function"
                ? await global.SpxUi.confirm(
                    zhAbout
                      ? `发现新版本 ${data.latestVersion}（当前 ${data.currentVersion}）\n\n${notes}\n\n是否打开下载？`
                      : `New version ${data.latestVersion} (current ${data.currentVersion})\n\n${notes}\n\nOpen download?`,
                    { title: zhAbout ? "检查更新" : "Check update" }
                  )
                : false;
            if (ok && data.downloadUrl) {
              openExternal(String(data.downloadUrl));
              toast(zhAbout ? "已打开下载链接" : "Download opened");
            }
            return;
          }
          if (act === "about-report-bug") {
            try {
              if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
                global.CallBridge.invoke("reportBug");
                return;
              }
            } catch (_) { /* fallthrough */ }
            const base = (global.SpxApi && global.SpxApi.base) || "";
            openExternal((base || "http://127.0.0.1:1234") + "/views/debugissue");
            toast(zhAbout ? "已打开问题页" : "Issue page opened");
            return;
          }
          if (act === "about-erp-factory") {
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              toast(zhAbout ? "需要管理员登录" : "Admin required");
              return;
            }
            if (!global.SpxApi) {
              toast(zhAbout ? "API 不可用" : "API unavailable");
              return;
            }
            const pack = await global.SpxApi.aboutErpFolders();
            const folders = (pack && Array.isArray(pack.folders)) ? pack.folders : [];
            const current = (pack && pack.current) || "";
            if (!folders.length) {
              toast(zhAbout ? "ERP 目录下没有可选文件夹" : "No ERP folders");
              return;
            }
            const clearLabel = zhAbout ? "（空 / 不指定）" : "(empty / clear)";
            const options = [clearLabel].concat(folders);
            const picked =
              global.SpxUi && typeof global.SpxUi.select === "function"
                ? await global.SpxUi.select(
                    zhAbout
                      ? `当前：${current || "（空）"}\n选择 ERP 厂家目录`
                      : `Current: ${current || "(empty)"}\nSelect ERP factory folder`,
                    options,
                    {
                      title: zhAbout ? "ERP 厂家" : "ERP factory",
                      defaultValue: current || clearLabel,
                    }
                  )
                : null;
            if (picked == null) return;
            const folder = picked === clearLabel ? "" : String(picked).trim();
            if (folder && folders.indexOf(folder) < 0) {
              toast(zhAbout ? "无效的厂家目录" : "Invalid folder");
              return;
            }
            const ret = await global.SpxApi.aboutSetErpFolder(folder);
            if (!liveCtx.about) liveCtx.about = {};
            liveCtx.about.erpFactory = folder || "-";
            const el = document.getElementById("aboutErpFactory");
            if (el) el.textContent = folder || "-";
            toast((ret && ret.msg) || (zhAbout ? "已设置 ERP 厂家" : "ERP folder set"));
            return;
          }
          if (act === "about-erp-pull") {
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              toast(zhAbout ? "需要管理员登录" : "Admin required");
              return;
            }
            if (!global.SpxApi) {
              toast(zhAbout ? "API 不可用" : "API unavailable");
              return;
            }
            let factory = String((liveCtx.about && liveCtx.about.erpFactory) || "").trim();
            if (!factory || factory === "-") {
              // 未配置厂家时：优先云端工厂列表，回退本地目录
              let options = [];
              try {
                const cloud = await global.SpxApi.erpinterfaceCloudFactories();
                const rows = (cloud && Array.isArray(cloud.factories)) ? cloud.factories : [];
                options = rows
                  .map((r) => String((r && r.factory) || "").trim())
                  .filter((n) => n && n.toLowerCase() !== "views");
              } catch (_) { /* fallthrough */ }
              if (!options.length) {
                const pack = await global.SpxApi.aboutErpFolders();
                options = (pack && Array.isArray(pack.folders)) ? pack.folders.slice() : [];
              }
              if (!options.length) {
                toast(zhAbout ? "没有可更新的 ERP 厂家" : "No ERP factory available");
                return;
              }
              const picked =
                global.SpxUi && typeof global.SpxUi.select === "function"
                  ? await global.SpxUi.select(
                      zhAbout
                        ? "当前未设置 ERP 厂家，请选择要更新的接口目录"
                        : "No ERP factory set — select one to update",
                      options,
                      { title: zhAbout ? "更新 ERP 接口" : "Update ERP interface" }
                    )
                  : null;
              if (picked == null) return;
              factory = String(picked).trim();
              if (!factory) return;
              // 顺带写入当前厂家，避免下次再选
              try {
                await global.SpxApi.aboutSetErpFolder(factory);
                if (!liveCtx.about) liveCtx.about = {};
                liveCtx.about.erpFactory = factory;
                const el = document.getElementById("aboutErpFactory");
                if (el) el.textContent = factory;
              } catch (_) { /* 仍可继续 pull */ }
            }
            const ok =
              global.SpxUi && typeof global.SpxUi.confirm === "function"
                ? await global.SpxUi.confirm(
                    zhAbout
                      ? `从云端同步厂家「${factory}」的 ERP 接口文件到本地？\n（覆盖本地同路径差异文件）`
                      : `Pull ERP interface files for "${factory}" from cloud to local?\n(Overwrite differing local files)`,
                    { title: zhAbout ? "更新 ERP 接口" : "Update ERP interface" }
                  )
                : false;
            if (!ok) return;
            toast(zhAbout ? `正在同步 ${factory} …` : `Syncing ${factory}…`);
            let ret = null;
            try {
              ret = await global.SpxApi.erpinterfaceCloudPull(factory, { dryRun: false });
            } catch (err) {
              // pull 在部分失败时 success=false，仍可能带 written/skipped/failed
              ret = err && err.data ? err.data : null;
              if (!ret) throw err;
            }
            const written = Number((ret && ret.written) || 0);
            const skipped = Number((ret && ret.skipped) || 0);
            const failed = Number((ret && ret.failed) || 0);
            const msg = zhAbout
              ? `接口已同步：更新 ${written}，跳过 ${skipped}，失败 ${failed}`
              : `Synced: updated ${written}, skipped ${skipped}, failed ${failed}`;
            toast(msg);
            if (failed > 0) {
              if (global.SpxUi && typeof global.SpxUi.alert === "function") {
                await global.SpxUi.alert(msg, { title: zhAbout ? "更新 ERP 接口" : "Update ERP interface" });
              }
            }
            return;
          }
          if (act === "about-edit-project") {
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              toast(zhAbout ? "需要管理员登录" : "Admin required");
              return;
            }
            if (!global.SpxApi) {
              toast(zhAbout ? "API 不可用" : "API unavailable");
              return;
            }
            const pack = await global.SpxApi.aboutProjectList();
            const projects = (pack && Array.isArray(pack.projects)) ? pack.projects : [];
            if (!projects.length) {
              toast(zhAbout ? "没有可选机型" : "No machine projects");
              return;
            }
            const current = pack.current != null
              ? String(pack.current)
              : String((liveCtx.about && liveCtx.about.machineProject) || "");
            const labelOf = (p) => {
              const t = p && p.type != null ? String(p.type) : "";
              const d = String((p && (p.description || p.name)) || "").trim();
              return d ? `${t} — ${d}` : t;
            };
            const options = projects.map(labelOf).filter(Boolean);
            const currentLabel =
              options.find((s) => s === current || s.startsWith(`${current} —`) || s.startsWith(`${current} `))
              || current;
            const picked =
              global.SpxUi && typeof global.SpxUi.select === "function"
                ? await global.SpxUi.select(
                    zhAbout
                      ? `当前：${current || "-"}\n选择 MachineProject（重启后生效）`
                      : `Current: ${current || "-"}\nSelect MachineProject (restart to apply)`,
                    options,
                    {
                      title: zhAbout ? "选择机型" : "Select machine project",
                      defaultValue: currentLabel,
                    }
                  )
                : null;
            if (picked == null) return;
            const m = String(picked).match(/^(\d+)\b/);
            if (!m) {
              toast(zhAbout ? "无效的机型" : "Invalid project");
              return;
            }
            const project = m[1];
            if (project === current) {
              toast(zhAbout ? "机型未变化" : "Project unchanged");
              return;
            }
            const ret = await global.SpxApi.aboutSetProject(project);
            const saved = ret && ret.project != null ? String(ret.project) : project;
            if (!liveCtx.about) liveCtx.about = {};
            liveCtx.about.machineProject = saved;
            const el = document.getElementById("aboutMachineProject");
            if (el) el.textContent = saved;
            toast((ret && ret.msg) || (zhAbout ? "机型已更新，重启后生效" : "Project updated; restart to apply"));
            return;
          }
          if (act === "about-edit-serial") {
            if (!(liveCtx.about && liveCtx.about.isAdmin)) {
              toast(zhAbout ? "需要管理员登录" : "Admin required");
              return;
            }
            if (!global.SpxApi) {
              toast(zhAbout ? "API 不可用" : "API unavailable");
              return;
            }
            const currentSerial = String(
              (liveCtx.about && liveCtx.about.machineSerial) || ""
            ).trim();
            const next =
              global.SpxUi && typeof global.SpxUi.prompt === "function"
                ? await global.SpxUi.prompt(
                    zhAbout ? "请输入新的机器序列号" : "Enter new machine serial",
                    {
                      title: zhAbout ? "修改序列号" : "Edit serial",
                      defaultValue: currentSerial === "-" ? "" : currentSerial,
                      placeholder: zhAbout ? "例如 AI02-FDT-2200" : "e.g. AI02-FDT-2200",
                    }
                  )
                : null;
            if (next == null) return;
            const serial = String(next).trim();
            if (!serial) {
              toast(zhAbout ? "序列号不能为空" : "Serial required");
              return;
            }
            if (serial === currentSerial) {
              toast(zhAbout ? "序列号未变化" : "Serial unchanged");
              return;
            }
            const ret = await global.SpxApi.aboutSetSerial(serial);
            const saved = (ret && (ret.serial || ret.machineSerial)) || serial;
            if (!liveCtx.about) liveCtx.about = {};
            liveCtx.about.machineSerial = saved;
            const el = document.getElementById("aboutMachineSerial");
            if (el) el.textContent = saved;
            toast((ret && ret.msg) || (zhAbout ? "序列号已更新" : "Serial updated"));
            return;
          }
          if (String(act || "").startsWith("about-")) {
            toast(act);
            return;
          }
        } catch (err) {
          console.error(act, err);
          toast((err && err.message) || String(err));
        }
      },
    });
    defectPopupHostRef = host;

    // CEF 窗体本身即弹窗壳：铺满视口、无遮罩；关闭走原生
    const origClose = host.close.bind(host);
    host.closeWithResult = function (code) {
      stopAidedStartWatch();
      global.__spxAidedPopupHostRef = null;
      if (host._camAutoTimer) {
        clearInterval(host._camAutoTimer);
        host._camAutoTimer = null;
      }
      origClose();
      closeNative(code == null ? 0 : code);
    };
    host.close = function () {
      host.closeWithResult(0);
    };

    host.openEmbed = function (popupKey, opts) {
      if (!popupKey) return;
      // Qt 复用壳时只调 openEmbed，会跳过 onSetEmbed 的参数加载。先拉数再画。
      if (!(opts && opts.skipLoad)) {
        onSetEmbed(popupKey);
        return;
      }
      // 快速连点：合并到最后一次，避免 buildBody/_initTool 重入抛错
      if (this._embedSwitching) {
        this._embedPendingKey = popupKey;
        return;
      }
      this._embedSwitching = true;
      this._embedPendingKey = null;
      const prevClose = this.close;
      try {
        if (popupKey !== "defectAidedSelection") {
          stopAidedStartWatch();
          global.__spxAidedPopupHostRef = null;
        }
        // 关窗复用页时清脏标记，避免上次 sheet-create 的 busy 挡住再次创建/切换
        this._sheetCreating = false;
        this._nativeCreatePending = false;
        this._finishClosing = false;
        this._actEl = null;
        if (popupKey === "finishSheet" && global.SpxApi && typeof global.SpxApi.preStop === "function") {
          global.SpxApi.preStop().catch(function (e) { console.warn("preStop", e); });
        }
        // open() 在同键时会 toggle close；嵌入模式强制切换内容
        this.activeKey = null;
        this.root.hidden = true;
        this.close = origClose;
        // PLC 快设：首屏重建可能误触发 range input，短暂抑制 live 写回
        if (popupKey === "plc") this._plcSuppressLiveUntil = Date.now() + 800;
        this.open(popupKey, null);

        this.root.classList.add("spx-embed-root");
        this.root.classList.remove("modeless");
        this.shell.classList.add("spx-embed-shell");
        this.shell.style.left = "0";
        this.shell.style.top = "0";
        this.shell.style.width = "100%";
        this.shell.style.height = "100%";
        this.shell.style.right = "0";
        this.shell.style.bottom = "0";
        this.root.hidden = false;

        const mask = this.root.querySelector(".spx-popup-mask");
        if (mask) mask.style.display = "none";
        // 复用壳时补刷最近一次主题（原生 hot-reload 写入 __spxLastThemeVars）
        try {
          if (window.__spxLastThemeVars) applySpxThemeVars(window.__spxLastThemeVars);
          if (typeof window.__spxApplyFontScale === "function")
            window.__spxApplyFontScale(window.__spxBaseFontPx || qs("spxFontPx") || 13, {
              key: popupKey,
            });
        } catch (_) { /* ignore */ }
      } catch (e) {
        console.error("openEmbed", popupKey, e);
        try {
          if (this.bodyEl)
            this.bodyEl.innerHTML =
              '<p class="spx-msg">popup error: ' + String(popupKey) + "</p>";
          this.root.hidden = false;
        } catch (_) { /* ignore */ }
      } finally {
        this.close = prevClose;
        this._embedSwitching = false;
        const pending = this._embedPendingKey;
        this._embedPendingKey = null;
        if (pending && pending !== popupKey) this.openEmbed(pending);
      }
    };

    // Qt executeJavascript 入口。broadcastEvent("setEmbedPopup") 在关窗复用后经常丢事件，页不刷新。
    // 必须走 onSetEmbed：直接 openEmbed 不会拉 /settings/advanced，设置弹窗只有目录默认值。
    global.__spxOpenEmbed = function (popupKey) {
      if (popupKey) onSetEmbed(popupKey);
    };

    // 本页 boot 已按 key 拉过数，直接画，避免再等一轮。
    host.openEmbed(key, { skipLoad: true });
    {
      const bootMs = Math.round(
        (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()) - bootT0
      );
      notifyPopupPerf("bootDone", "bootMs=" + bootMs + " key=" + key);
      try {
        console.info("[SpxPopupPerf] bootDone", key, "bootMs=" + bootMs);
      } catch (_) { /* ignore */ }
    }
    if (key === "camera") {
      // 开页自动拉一张当前预览图
      setTimeout(() => {
        try {
          const cams = (liveCtx.state && liveCtx.state.cameras) || [];
          const name = cams.length ? String(cams[0].name || "") : "";
          const img = document.getElementById("popCamImg");
          const preview = document.getElementById("popCamPreview");
          if (preview && name) preview.setAttribute("data-cam", name);
          if (name && global.SpxApi && img) {
            img.hidden = false;
            img.onerror = () => {
              img.hidden = true;
            };
            img.src = global.SpxApi.cameraCurrentImageUrl(name) + "&_t=" + Date.now();
          }
        } catch (_) { /* ignore */ }
      }, 80);
    }
    if (key === "defectAidedSelection") {
      startAidedStartWatch(host);
    }
    if (key === "records") {
      try {
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(function () { refreshRecordsView(host); });
        } else {
          setTimeout(function () { refreshRecordsView(host); }, 0);
        }
      } catch (_) {
        refreshRecordsView(host);
      }
    }

    /**
     * QCefView broadcastEvent：参数在 event["0"]、event["1"]…（不是 event.args）。
     * 兼容 args / arguments / 下标三种形态。
     */
    function cefEventArgs(event) {
      if (!event) return [];
      if (Array.isArray(event.args)) return event.args;
      if (Array.isArray(event.arguments)) return event.arguments;
      const out = [];
      for (let i = 0; i < 32; i++) {
        const v = event[i] !== undefined ? event[i] : event[String(i)];
        if (v === undefined) break;
        out.push(v);
      }
      return out;
    }

    // 页内切换：Bfs/Spx CEF host slot_show_msg("setEmbedPopup", [key, theme, ...])
    let embedLoadToken = 0;
    function paintEmbedNow(next) {
      if (host.activeKey === next && host.root && !host.root.hidden && typeof host.rebuild === "function") {
        host.rebuild();
        return;
      }
      host.openEmbed(next, { skipLoad: true });
    }

    async function onSetEmbed(popupKey) {
      if (!popupKey) return;
      const token = ++embedLoadToken;
      const next = String(popupKey);
      const isSystemSettings = next === "systemSettings";
      const isWidthSensor = next === "widthSensor";
      const refreshSettings = isSystemSettings || isWidthSensor;
      // 复用壳时先切页。系统设置等整表；幅宽只走 ensureWidthSensorData。
      if (refreshSettings) {
        // 丢掉上一弹窗残留，避免首绘目录默认值 + 误判已加载而跳过刷新
        liveCtx.settingsLoaded = false;
        liveCtx.settingsValues = {};
        if (isSystemSettings && global.__spxNativeLive && global.__spxNativeLive.settingsValues)
          try { delete global.__spxNativeLive.settingsValues; } catch (_) { /* ignore */ }
        if (global.__spxNativeLive && global.SpxApi && typeof global.SpxApi.applyNativeLive === "function") {
          try {
            liveCtx = global.SpxApi.applyNativeLive(liveCtx, global.__spxNativeLive);
            liveCtx.lang = lang;
            liveCtx.settingsLoaded = false;
            liveCtx.settingsValues = {};
          } catch (_) { /* ignore */ }
        }
        paintEmbedNow(next);
        if (token !== embedLoadToken) return;
      }
      if (refreshSettings && global.SpxApi) {
        try {
          if (isWidthSensor && typeof global.SpxApi.ensureWidthSensorData === "function")
            liveCtx = await global.SpxApi.ensureWidthSensorData(liveCtx);
          else
            liveCtx = await global.SpxApi.loadSystemSettingsUi(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn(isWidthSensor ? "ensureWidthSensorData" : "loadSystemSettingsUi", e);
          liveCtx.settingsLoaded = false;
        }
        if (token !== embedLoadToken) return;
        // 拉参后再强制 rebuild（勿走可能被 _embedSwitching 吞掉的 openEmbed）
        try {
          if (typeof host.rebuild === "function") host.rebuild();
          else paintEmbedNow(next);
        } catch (e) {
          console.warn("settings rebuild", e);
          paintEmbedNow(next);
        }
      }
      if (next === "defectSettings" && global.SpxApi) {
        try {
          await reloadDefectSettingsUi();
        } catch (e) {
          console.warn("loadDefectSettingsUi", e);
        }
      }
      if (next === "records" && global.SpxApi) {
        try {
          await reloadRecordsUi({
            loadAvailable: true,
            reloadSheets: true,
            query: { limit: 800, offset: 0 },
          });
        } catch (e) {
          console.warn("loadRecordsUi", e);
        }
      }
      if (next === "about" && global.SpxApi && typeof global.SpxApi.ensureAboutInfo === "function") {
        try {
          liveCtx = await global.SpxApi.ensureAboutInfo(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("ensureAboutInfo", e);
        }
      }
      if (next === "plc" && global.SpxApi && typeof global.SpxApi.ensurePlcFastData === "function") {
        try {
          liveCtx = await global.SpxApi.ensurePlcFastData(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("ensurePlcFastData", e);
        }
      }
      if ((next === "unwind" || next === "hardwareDebug")
          && global.SpxApi && typeof global.SpxApi.ensureUnwindPlcData === "function") {
        try {
          liveCtx = await global.SpxApi.ensureUnwindPlcData(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("ensureUnwindPlcData", e);
        }
      }
      if (next === "camera") {
        // 先画出空壳，再拉 list（避免 await 期间仍停在上一弹窗；list 失败也不挡首绘）
        paintEmbedNow(next);
        if (token !== embedLoadToken) return;
        if (global.SpxApi && typeof global.SpxApi.ensureCameraData === "function") {
          try {
            liveCtx = await global.SpxApi.ensureCameraData(liveCtx);
            liveCtx.lang = lang;
          } catch (e) {
            console.warn("ensureCameraData", e);
          }
        }
      }
      if (next === "light" && global.SpxApi && typeof global.SpxApi.ensureLightData === "function") {
        try {
          liveCtx = await global.SpxApi.ensureLightData(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("ensureLightData", e);
        }
      }
      if ((next === "artificalAddDefect" || next === "defectAdd") && global.SpxApi) {
        try {
          liveCtx = await global.SpxApi.loadAddDefectUi(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("loadAddDefectUi", e);
        }
      }
      if ((next === "artificalEditDefect" || next === "defectEdit") && global.SpxApi) {
        try {
          applySelectedIdFromQs();
          liveCtx = await global.SpxApi.loadEditDefectUi(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("loadEditDefectUi", e);
        }
      }
      if (next === "defectDetail" && global.SpxApi && typeof global.SpxApi.loadDefectDetailUi === "function") {
        try {
          liveCtx = await global.SpxApi.loadDefectDetailUi(liveCtx);
          liveCtx.lang = lang;
          lastDetailSelectedId = liveCtx.state && liveCtx.state.selectedId;
        } catch (e) {
          console.warn("loadDefectDetailUi", e);
        }
      }
      // park→openEmbed 复开时必须重拉队首批次/主图，否则会一直显示上次 blob
      if (next === "defectAidedSelection" && global.SpxApi) {
        try {
          liveCtx = await global.SpxApi.loadAidedDefectsUi(liveCtx);
          liveCtx.lang = lang;
        } catch (e) {
          console.warn("loadAidedDefectsUi", e);
        }
      }
      if (token !== embedLoadToken) return;
      // 设置/幅宽：上面已先画出一版，这里用刚拉到的 settingsValues 再刷一遍控件。
      if (refreshSettings) paintEmbedNow(next);
      else host.openEmbed(next, { skipLoad: true });
      if (token !== embedLoadToken) return;
      if (next === "defectAidedSelection") {
        startAidedStartWatch(host);
      } else {
        stopAidedStartWatch();
      }
      if (next === "records") {
        try {
          if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(function () { refreshRecordsView(host); });
          } else {
            setTimeout(function () { refreshRecordsView(host); }, 0);
          }
        } catch (_) {
          refreshRecordsView(host);
        }
      }
      // 复用壳页内切换也要报 bootDone，便于 SpxPopupPerf 统计二次打开
      notifyPopupPerf("bootDone", "bootMs=0 key=" + next + " reuse=1");
    }

    function onOskKey(event) {
      const args = cefEventArgs(event);
      const action = args.length ? args[0] : "";
      const payload = args.length > 1 ? args[1] : "";
      const fieldId = args.length > 2 ? args[2] : "";
      if (!action || !host.osk || typeof host.osk.applyExternal !== "function") return;
      host.osk.applyExternal(
        String(action),
        payload == null ? "" : String(payload),
        fieldId == null ? "" : String(fieldId)
      );
    }

    // Qt executeJavascript 入口：不依赖 QCefClient.oskKey broadcast
    global.__spxApplyOsk = function (action, payload, fieldId) {
      if (!host.osk || typeof host.osk.applyExternal !== "function") return;
      host.osk.applyExternal(
        String(action || ""),
        payload == null ? "" : String(payload),
        fieldId == null ? "" : String(fieldId)
      );
    };

    function onCreateSheetFailed(event) {
      const args = cefEventArgs(event);
      const msg = args.length ? String(args[0] || "") : "";
      if (host._nativeCreatePending) host._nativeCreatePending = false;
      host._sheetCreating = false;
      const createEl = host._actEl;
      if (createEl) {
        createEl.disabled = false;
        createEl.classList.remove("busy");
      }
      toast(msg || (lang.startsWith("zh") ? "创建失败" : "Create failed"));
    }

    if (typeof QCefClient !== "undefined" && QCefClient && typeof QCefClient.addEventListener === "function") {
      try {
        QCefClient.addEventListener("setEmbedPopup", function (event) {
          const args = cefEventArgs(event);
          const k = args.length ? args[0] : "";
          onSetEmbed(k);
        });
        QCefClient.addEventListener("oskKey", onOskKey);
        QCefClient.addEventListener("createSheetFailed", onCreateSheetFailed);
      } catch (e) {
        console.warn("QCefClient setEmbedPopup/oskKey", e);
      }
    }
    global.addEventListener("setEmbedPopup", function (e) {
      const k = (e && e.detail) || (e && e.popupKey);
      onSetEmbed(k);
    });
    global.addEventListener("oskKey", function (e) {
      const d = (e && e.detail) || {};
      onOskKey({ args: [d.action, d.payload, d.fieldId] });
    });

    // 定时刷新：只用 Qt 注入的 SharedMemory 快照，禁止轮询 api_realtime
    function isEditToolKey(k) {
      return k === "artificalEditDefect" || k === "defectEdit"
        || k === "artificalAddDefect" || k === "defectAdd";
    }
    function applyNativeIfAny() {
      if (!global.SpxApi || typeof global.SpxApi.applyNativeLive !== "function") return false;
      if (!global.__spxNativeLive) return false;
      const wasSettingsLoaded = !!liveCtx.settingsLoaded;
      const prevSettingsKeys =
        liveCtx.settingsValues && typeof liveCtx.settingsValues === "object"
          ? Object.keys(liveCtx.settingsValues).length
          : 0;
      // 编辑/新增工具：保护 API 完整疵点数据，不被 HUD 瘦列表冲掉
      liveCtx = global.SpxApi.applyNativeLive(liveCtx, global.__spxNativeLive, {
        protectEdit: isEditToolKey(host.activeKey),
      });
      liveCtx.lang = lang;
      // 设置页 NO_LIVE_REFRESH：若首画时参数还没到，快照补到后强制 rebuild 一次
      const nextSettingsKeys =
        liveCtx.settingsValues && typeof liveCtx.settingsValues === "object"
          ? Object.keys(liveCtx.settingsValues).length
          : 0;
      if (
        (host.activeKey === "systemSettings" || host.activeKey === "widthSensor") &&
        (!wasSettingsLoaded || prevSettingsKeys === 0) &&
        liveCtx.settingsLoaded &&
        nextSettingsKeys > 0 &&
        typeof host.rebuild === "function"
      ) {
        try {
          host.rebuild();
        } catch (e) {
          console.warn("settings rebuild after native", e);
        }
      }
      return true;
    }
    async function reloadDefectDetailIfNeeded(force) {
      if (host.activeKey !== "defectDetail") return;
      if (!global.SpxApi || typeof global.SpxApi.loadDefectDetailUi !== "function") return;
      const sid = liveCtx.state && liveCtx.state.selectedId;
      if (!force && Number(sid) === Number(lastDetailSelectedId) && liveCtx.state && liveCtx.state.defectDetailImage)
        return;
      lastDetailSelectedId = sid;
      try {
        liveCtx = await global.SpxApi.loadDefectDetailUi(liveCtx);
        liveCtx.lang = lang;
      } catch (e) {
        console.warn("reloadDefectDetailIfNeeded", e);
      }
    }
    // 放卷实时状态不在主界面快照里（快照 plc 只有门幅）。对齐 plctest，打开时轮询 plc/status。
    let unwindPlcAt = 0;
    let unwindPlcBusy = false;
    function refreshUnwindPlc() {
      if (host.activeKey !== "unwind" || !global.SpxApi || typeof global.SpxApi.getPlcStatus !== "function")
        return;
      const now = Date.now();
      if (unwindPlcBusy || now - unwindPlcAt < 300) return;
      unwindPlcAt = now;
      unwindPlcBusy = true;
      global.SpxApi.getPlcStatus().then(function (raw) {
        if (host.activeKey !== "unwind" || !raw || typeof raw !== "object") return;
        const st = raw.data != null && typeof raw.data === "object" && raw.encoder == null ? raw.data : raw;
        if (!st || typeof st !== "object") return;
        if (!liveCtx.state) liveCtx.state = {};
        liveCtx.state.plc = Object.assign({}, liveCtx.state.plc || {}, st);
        if (typeof host.refresh === "function") host.refresh();
      }).catch(function (e) {
        console.warn("unwind plc status", e);
      }).then(function () {
        unwindPlcBusy = false;
      });
    }

    setInterval(() => {
      if (!host.activeKey) return;
      if (host.activeKey === "unwind") {
        try { applyNativeIfAny(); } catch (_) { /* ignore */ }
        refreshUnwindPlc();
        if (typeof host.refresh === "function") host.refresh();
        return;
      }
      if (host.activeKey === "records" && liveCtx.state && liveCtx.state.recordsUi && liveCtx.state.recordsUi.settingsOpen)
        return;
      if (host.activeKey === "defectSettings") return;
      if (host.activeKey === "systemSettings") return;
      // 相机/报警：只合并快照 + 局部 patch（refresh 内），避免 200ms 整页重建
      if (host.activeKey === "camera" || host.activeKey === "alarm") {
        try {
          if (applyNativeIfAny() && typeof host.refresh === "function") host.refresh();
        } catch (_) { /* ignore */ }
        return;
      }
      // 编辑工具页：不定时 refresh（避免冲掉类型下拉/确认框），仅保护态合并指标
      if (isEditToolKey(host.activeKey)) {
        try { applyNativeIfAny(); } catch (_) { /* ignore */ }
        return;
      }
      try {
        if (!applyNativeIfAny()) return;
        if (host.activeKey === "defectDetail") {
          const sid = liveCtx.state && liveCtx.state.selectedId;
          if (Number(sid) !== Number(lastDetailSelectedId)) {
            reloadDefectDetailIfNeeded(false).then(function () {
              if (typeof host.refresh === "function") host.refresh();
            });
            return;
          }
        }
        if (typeof host.refresh === "function") host.refresh();
      } catch (_) { /* ignore */ }
    }, 200);

    // Qt → CEF：SpxPopupHost executeJavascript 调用
    global.__spxApplyNativeLive = function (snap) {
      try {
        if (snap && typeof snap === "object") global.__spxNativeLive = snap;
        if (!host.activeKey) return;
        if (!applyNativeIfAny()) return;
        // 编辑工具：只合并指标，不刷新正文（防止冲掉下拉/确认态）
        if (isEditToolKey(host.activeKey)) return;
        // 设置/幅宽：applyNativeIfAny 已在首包参数到达时 rebuild；之后跳过避免冲掉输入
        if (host.activeKey === "systemSettings" || host.activeKey === "widthSensor") return;
        // 相机/报警：走 refresh → 局部 patch，不重建（避免回零等按钮 hover 闪）
        if (host.activeKey === "camera" || host.activeKey === "alarm") {
          if (typeof host.refresh === "function") host.refresh();
          return;
        }
        if (host.activeKey === "defectDetail") {
          const sid = liveCtx.state && liveCtx.state.selectedId;
          if (Number(sid) !== Number(lastDetailSelectedId)) {
            reloadDefectDetailIfNeeded(false).then(function () {
              if (typeof host.refresh === "function") host.refresh();
            });
            return;
          }
        }
        if (typeof host.refresh === "function") host.refresh();
      } catch (e) {
        console.warn("__spxApplyNativeLive", e);
      }
    };

    global.SpxEmbed = { host: host, refreshCtx: async () => {
      if (applyNativeIfAny()) return liveCtx;
      // 无原生快照时才回退；默认非 full，避免刷屏
      liveCtx = await global.SpxApi.buildCtx(liveCtx, { full: false });
      liveCtx.lang = lang;
      return liveCtx;
    }, closeNative: closeNative, applyNativeLive: applyNativeIfAny };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
