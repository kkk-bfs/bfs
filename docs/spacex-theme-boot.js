/**
 * 首屏主题引导：在 spacex-embed.js 之前同步应用 ?spxPreset=&spxAccent=
 * systemSettings / widthSensor 等强制 Navigate 的弹窗尤其依赖此文件，
 * 避免等大段 JS 加载完才刷主题/主题色。
 */
(function () {
  function qs(name) {
    try {
      return new URLSearchParams(location.search).get(name);
    } catch (_) {
      var m = location.search.match(new RegExp("[?&]" + name + "=([^&]*)"));
      return m ? decodeURIComponent(m[1]) : null;
    }
  }

  function hexRgb(hex) {
    var m = String(hex || "")
      .trim()
      .replace("#", "");
    if (m.length !== 6) return null;
    var n = parseInt(m, 16);
    if (!Number.isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function normalizePreset(raw) {
    var p = String(raw || "dark").toLowerCase();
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
    return "dark";
  }

  function themeFromQuery() {
    var preset = normalizePreset(qs("spxPreset"));
    var accent = String(qs("spxAccent") || "").trim();
    if (accent && accent.charAt(0) !== "#") accent = "#" + accent;
    var presets = {
      dark: {
        canvas: "#0B0E12",
        ink: "#C9D0DC",
        muted: "#8B93A7",
        ghostSurface: "rgba(201,208,220,0.06)",
        ghostBorder: "rgba(201,208,220,0.16)",
        ghostBorderStrong: "rgba(201,208,220,0.28)",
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
        ghostBorderStrong: "rgba(26,31,42,0.22)",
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
        ghostBorderStrong: "rgba(255,255,255,0.5)",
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
    var out = Object.assign({ preset: preset }, presets[preset] || presets.dark);
    if (accent && /^#[0-9A-Fa-f]{6}$/.test(accent)) {
      out.accent = accent.toUpperCase();
      var rgb = hexRgb(accent);
      if (rgb) out.accentSoft = "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.18)";
    }
    return out;
  }

  function applySpxThemeVars(vars) {
    if (!vars || typeof vars !== "object") return;
    var root = document.documentElement;
    if (!root || !root.style) return;
    window.__spxLastThemeVars = vars;
    var map = {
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
    if (!map["--ink-rgb"]) {
      var ir = hexRgb(map["--spectral"]);
      if (ir) map["--ink-rgb"] = ir.join(",");
    }
    if (!map["--accent-rgb"]) {
      var ar = hexRgb(map["--accent"]);
      if (ar) map["--accent-rgb"] = ar.join(",");
    }
    if (!map["--ok-rgb"]) {
      var or = hexRgb(map["--ok"]);
      if (or) map["--ok-rgb"] = or.join(",");
    }
    if (!map["--warn-rgb"]) {
      var wr = hexRgb(map["--warn"]);
      if (wr) map["--warn-rgb"] = wr.join(",");
    }
    if (!map["--bad-rgb"]) {
      var br = hexRgb(map["--bad"]);
      if (br) map["--bad-rgb"] = br.join(",");
    }
    if (!map["--panel-rgb"]) {
      var pr = hexRgb(map["--space-black"]);
      if (pr) {
        if (String(vars.preset || "") === "light") map["--panel-rgb"] = "255,255,255";
        else
          map["--panel-rgb"] =
            Math.min(255, pr[0] + 9) +
            "," +
            Math.min(255, pr[1] + 10) +
            "," +
            Math.min(255, pr[2] + 14);
      }
    }
    Object.keys(map).forEach(function (k) {
      if (map[k]) root.style.setProperty(k, map[k]);
    });
    var themeId = String(vars.preset || "dark").toLowerCase();
    if (themeId === "ops") themeId = "dark";
    if (themeId === "launch") themeId = "high_contrast";
    try {
      root.setAttribute("data-spx-theme", themeId);
    } catch (_) {
      /* ignore */
    }
    var scheme = themeId === "light" ? "light" : "dark";
    try {
      root.style.colorScheme = scheme;
      root.style.background = map["--space-black"] || "";
      root.style.color = map["--spectral"] || "";
    } catch (_) {
      /* ignore */
    }
    if (document.body) {
      try {
        document.body.style.background = map["--space-black"] || "";
        document.body.style.color = map["--spectral"] || "";
        document.body.style.colorScheme = scheme;
      } catch (_) {
        /* ignore */
      }
    }
  }

  window.__spxApplyThemeVars = applySpxThemeVars;
  window.__spxThemeFromQuery = themeFromQuery;

  /**
   * 与主界面 / spacex-embed 同一字号阶梯：xs=P-1 … brand=P+4
   * 读 ?spxFontPx=（宿主注入 SPX_POPUP_FONT_PX，默认与 HUD 同级）
   */
  function applySpxFontScale(basePx) {
    var root = document.documentElement;
    if (!root || !root.style) return;
    var base = parseInt(basePx, 10);
    if (!Number.isFinite(base)) base = parseInt(qs("spxFontPx") || "13", 10);
    if (!Number.isFinite(base)) base = 13;
    base = Math.max(10, Math.min(24, Math.round(base)));
    window.__spxBaseFontPx = base;
    window.__spxLastFontPx = base;
    var px = function (n) {
      return Math.max(9, n) + "px";
    };
    root.style.setProperty("--fs-xs", px(base - 1));
    root.style.setProperty("--fs-sm", px(base));
    root.style.setProperty("--fs-md", px(base + 1));
    root.style.setProperty("--fs-lg", px(base + 2));
    root.style.setProperty("--fs-xl", px(base + 3));
    root.style.setProperty("--fs-brand", px(base + 4));
    try {
      if (document.body) document.body.style.fontSize = px(base);
    } catch (_) {
      /* ignore */
    }
  }

  window.__spxApplyFontScale = applySpxFontScale;

  function boot() {
    try {
      applySpxThemeVars(themeFromQuery());
      applySpxFontScale(qs("spxFontPx") || 13);
    } catch (e) {
      console.warn("spacex-theme-boot", e);
    }
  }

  // 弹窗页尽早禁右键（WebView2 设置生效前/独立 HTML 也有效）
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

  boot();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  }
})();
