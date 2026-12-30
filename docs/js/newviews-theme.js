/**
 * newviews · CustomUIV3 SpaceX Ops Console theme synchronization.
 * Applies URL ?spxPreset=&spxAccent= or cached localStorage synchronously before first paint,
 * then resolves UI_THEME_PRESET / UI_THEME_ACCENT from /api/v0/settings/syssettings.
 */
(function (global) {
    "use strict";

    var STORAGE_KEY = "spx_newviews_theme_v1";

    function qs(name) {
        try {
            return new URLSearchParams(global.location.search).get(name);
        } catch (_) {
            var m = global.location.search.match(new RegExp("[?&]" + name + "=([^&]*)"));
            return m ? decodeURIComponent(m[1]) : null;
        }
    }

    function hexRgb(hex) {
        var m = String(hex || "").trim().replace("#", "");
        if (m.length !== 6) return "";
        var n = parseInt(m, 16);
        if (!Number.isFinite(n)) return "";
        return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
    }

    function rgbArray(hex) {
        var csv = hexRgb(hex);
        if (!csv) return null;
        return csv.split(",").map(function (x) { return Number(x); });
    }

    function computeOnAccent(hex) {
        var rgb = rgbArray(hex);
        if (!rgb) return "#0B0E12";
        var lin = function (ch) {
            var v = ch / 255;
            return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        var lum = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
        return lum > 0.36 ? "#0B0E12" : "#FFFFFF";
    }

    function normalizePreset(raw) {
        var p = String(raw || "dark").trim().toLowerCase();
        if (p === "light" || p === "day" || p === "white") return "light";
        if (
            p === "high_contrast" ||
            p === "high-contrast" ||
            p === "hc" ||
            p === "contrast" ||
            p === "launch" ||
            p === "black"
        ) {
            return "high_contrast";
        }
        return "dark";
    }

    var PRESETS = {
        dark: {
            canvas: "#0B0E12",
            ink: "#C9D0DC",
            muted: "#96A0B5",
            ghostSurface: "rgba(201, 208, 220, 0.06)",
            ghostBorder: "rgba(201, 208, 220, 0.24)",
            ghostBorderStrong: "rgba(201, 208, 220, 0.40)",
            panelBorder: "#2A3140",
            overlay: "rgba(11, 14, 18, 0.62)",
            hudPanel: "rgba(20, 24, 32, 0.92)",
            accent: "#6B9AFF",
            accentSoft: "rgba(107, 154, 255, 0.20)",
            progressTrack: "rgba(201, 208, 220, 0.16)",
            ok: "#3DDC97",
            warn: "#E0B84A",
            bad: "#F26B6D",
            inkRgb: "201, 208, 220",
            panelRgb: "20, 24, 32",
            accentRgb: "107, 154, 255",
            okRgb: "61, 220, 151",
            warnRgb: "224, 184, 74",
            badRgb: "242, 107, 109"
        },
        light: {
            canvas: "#F4F6FA",
            ink: "#1A1F2A",
            muted: "#475266",
            ghostSurface: "rgba(26, 31, 42, 0.05)",
            ghostBorder: "rgba(26, 31, 42, 0.18)",
            ghostBorderStrong: "rgba(26, 31, 42, 0.34)",
            panelBorder: "#C5CDD9",
            overlay: "rgba(244, 246, 250, 0.72)",
            hudPanel: "rgba(255, 255, 255, 0.94)",
            accent: "#2558D4",
            accentSoft: "rgba(37, 88, 212, 0.14)",
            progressTrack: "rgba(26, 31, 42, 0.14)",
            ok: "#0F7A4D",
            warn: "#9A6700",
            bad: "#C62828",
            inkRgb: "26, 31, 42",
            panelRgb: "255, 255, 255",
            accentRgb: "37, 88, 212",
            okRgb: "15, 122, 77",
            warnRgb: "154, 103, 0",
            badRgb: "198, 40, 40"
        },
        high_contrast: {
            canvas: "#000000",
            ink: "#FFFFFF",
            muted: "#D0D5E0",
            ghostSurface: "rgba(255, 255, 255, 0.10)",
            ghostBorder: "rgba(255, 255, 255, 0.48)",
            ghostBorderStrong: "rgba(255, 255, 255, 0.78)",
            panelBorder: "#6A7388",
            overlay: "rgba(0, 0, 0, 0.65)",
            hudPanel: "rgba(8, 10, 14, 0.96)",
            accent: "#82B8FF",
            accentSoft: "rgba(130, 184, 255, 0.24)",
            progressTrack: "rgba(255, 255, 255, 0.24)",
            ok: "#4FFFB0",
            warn: "#FFD447",
            bad: "#FF6B6E",
            inkRgb: "255, 255, 255",
            panelRgb: "8, 10, 14",
            accentRgb: "130, 184, 255",
            okRgb: "79, 255, 176",
            warnRgb: "255, 212, 71",
            badRgb: "255, 107, 110"
        }
    };

    function buildTheme(presetRaw, accentRaw) {
        var preset = normalizePreset(presetRaw);
        var base = PRESETS[preset] || PRESETS.dark;
        var out = Object.assign({ preset: preset }, base);
        var accent = String(accentRaw || "").trim();
        if (accent && accent.charAt(0) !== "#") accent = "#" + accent;
        if (accent && /^#[0-9A-Fa-f]{6}$/.test(accent)) {
            out.accent = accent.toUpperCase();
            var csv = hexRgb(accent);
            if (csv) {
                out.accentRgb = csv;
                out.accentSoft = "rgba(" + csv + ", 0.18)";
            }
        }
        out.onAccent = computeOnAccent(out.accent);
        return out;
    }

    function applyThemeVars(vars) {
        if (!vars || typeof vars !== "object") return;
        var root = document.documentElement;
        if (!root || !root.style) return;

        var preset = normalizePreset(vars.preset);
        var map = {
            "--space-black": vars.canvas,
            "--spectral": vars.ink,
            "--muted": vars.muted,
            "--ghost-surface": vars.ghostSurface,
            "--ghost-border": vars.ghostBorder,
            "--ghost-border-strong": vars.ghostBorderStrong,
            "--panel-border": vars.panelBorder,
            "--overlay": vars.overlay,
            "--hud-panel": vars.hudPanel,
            "--hud-panel-hover": vars.accentSoft,
            "--accent": vars.accent,
            "--accent-soft": vars.accentSoft,
            "--on-accent": vars.onAccent,
            "--progress-fill": vars.accent,
            "--progress-track": vars.progressTrack,
            "--ok": vars.ok,
            "--warn": vars.warn,
            "--bad": vars.bad,
            "--ink-rgb": vars.inkRgb,
            "--panel-rgb": vars.panelRgb,
            "--accent-rgb": vars.accentRgb,
            "--ok-rgb": vars.okRgb,
            "--warn-rgb": vars.warnRgb,
            "--bad-rgb": vars.badRgb
        };

        Object.keys(map).forEach(function (k) {
            if (map[k]) root.style.setProperty(k, map[k]);
        });

        root.setAttribute("data-spx-theme", preset);
        var scheme = preset === "light" ? "light" : "dark";
        root.style.colorScheme = scheme;
        if (document.body) {
            document.body.style.colorScheme = scheme;
        }

        global.__spxLastThemeVars = vars;
        try {
            document.dispatchEvent(new CustomEvent("spxthemechange", { detail: vars }));
        } catch (_) { /* ignore */ }

        if (typeof global.__bfsApplyTheme === "function" && !global.__spxSyncingBfs) {
            global.__spxSyncingBfs = true;
            try {
                global.__bfsApplyTheme(preset === "light" ? "white" : "black");
                root.setAttribute("data-spx-theme", preset);
                root.style.colorScheme = scheme;
                if (document.body) document.body.style.colorScheme = scheme;
            } finally {
                global.__spxSyncingBfs = false;
            }
        }
    }

    function readCachedTheme() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            var parsed = JSON.parse(raw);
            if (parsed && parsed.preset) return parsed;
        } catch (_) { /* ignore */ }
        return null;
    }

    function saveCachedTheme(preset, accent, extra) {
        try {
            var prev = readCachedTheme() || {};
            var next = Object.assign({}, prev, {
                preset: preset,
                accent: accent || ""
            }, extra || {});
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch (_) { /* ignore */ }
    }

    function bootSync() {
        var qPreset = qs("spxPreset");
        var qAccent = qs("spxAccent");
        if (qPreset || qAccent) {
            applyThemeVars(buildTheme(qPreset || "dark", qAccent));
            return;
        }
        var cached = readCachedTheme();
        if (cached) {
            applyThemeVars(buildTheme(cached.preset, cached.accent));
        } else {
            applyThemeVars(buildTheme("dark", ""));
        }
    }

    async function persistPresetToServer(preset) {
        try {
            var url = "/api/v0/settings/advanced/set?key=" +
                encodeURIComponent("UI_THEME_PRESET") +
                "&val=" + encodeURIComponent(preset) +
                "&source=newviews";
            await fetch(url);
        } catch (_) { /* ignore if offline or key absent */ }
    }

    function setNewviewsTheme(presetRaw, accentRaw, opts) {
        var options = opts || {};
        var nextPreset = normalizePreset(presetRaw);
        var current = global.__spxLastThemeVars;
        var nextAccent = accentRaw !== undefined
            ? String(accentRaw || "").trim()
            : ((readCachedTheme() || {}).accent || "");
        var built = buildTheme(nextPreset, nextAccent);
        applyThemeVars(built);
        saveCachedTheme(nextPreset, nextAccent, { userOverride: true, updatedAt: Date.now() });
        if (options.persist !== false) {
            persistPresetToServer(nextPreset);
        }
        return built;
    }

    async function resolveFromSettings() {
        if (qs("spxPreset")) return;
        var preset = null;
        var accent = null;

        function pickFromObj(data) {
            if (!data || typeof data !== "object") return;
            if (data.UI_THEME_PRESET) preset = data.UI_THEME_PRESET;
            if (data.UI_THEME_ACCENT) accent = data.UI_THEME_ACCENT;
        }

        function pickFromArr(arr) {
            if (!Array.isArray(arr)) return;
            for (var i = 0; i < arr.length; i++) {
                var it = arr[i];
                if (!it) continue;
                if (it.KeyName === "UI_THEME_PRESET" && it.KeyValue) preset = it.KeyValue;
                if (it.KeyName === "UI_THEME_ACCENT" && it.KeyValue) accent = it.KeyValue;
            }
        }

        try {
            var r = await fetch("/api/v0/settings/syssettings");
            if (r.ok) pickFromObj(await r.json());
        } catch (_) { /* ignore */ }

        if (!preset) {
            try {
                var r2 = await fetch("/api/v0/settings/advanced");
                if (r2.ok) pickFromArr(await r2.json());
            } catch (_) { /* ignore */ }
        }

        var cached = readCachedTheme();
        var serverPreset = preset ? normalizePreset(preset) : null;
        var serverAccent = accent || "";
        var effectivePreset = serverPreset || (cached && cached.preset) || "dark";
        var effectiveAccent = serverAccent || (cached && cached.accent) || "";

        // If user explicitly switched theme in web UI recently and server hasn't changed since last sync, keep user choice
        if (cached && cached.userOverride && (!serverPreset || cached.lastServerPreset === serverPreset)) {
            effectivePreset = normalizePreset(cached.preset);
        }

        saveCachedTheme(effectivePreset, effectiveAccent, {
            lastServerPreset: serverPreset || (cached && cached.lastServerPreset) || ""
        });

        var current = global.__spxLastThemeVars;
        if (!current || current.preset !== effectivePreset || (effectiveAccent && current.accent !== effectiveAccent.toUpperCase())) {
            applyThemeVars(buildTheme(effectivePreset, effectiveAccent));
        }
    }

    global.addEventListener("storage", function (ev) {
        if (!ev || ev.key !== STORAGE_KEY || !ev.newValue) return;
        try {
            var parsed = JSON.parse(ev.newValue);
            if (parsed && parsed.preset) {
                applyThemeVars(buildTheme(parsed.preset, parsed.accent || ""));
            }
        } catch (_) { /* ignore */ }
    });

    global.getNewviewsThemeTokens = function () {
        var vars = global.__spxLastThemeVars || buildTheme("dark", "");
        var isLight = vars.preset === "light";
        return {
            preset: vars.preset,
            isLight: isLight,
            canvas: vars.canvas,
            panel: isLight ? "#FFFFFF" : "rgb(" + vars.panelRgb + ")",
            panelAlt: isLight ? "#F5F7FA" : "#181D27",
            border: vars.panelBorder,
            ink: vars.ink,
            muted: vars.muted,
            accent: vars.accent,
            accentSoft: vars.accentSoft,
            ok: vars.ok,
            warn: vars.warn,
            bad: vars.bad,
            gridColor: isLight ? "rgba(26, 31, 42, 0.12)" : "rgba(201, 208, 220, 0.10)",
            zeroLineColor: isLight ? "rgba(26, 31, 42, 0.28)" : "rgba(201, 208, 220, 0.25)",
            tooltipBg: isLight ? "rgba(255, 255, 255, 0.96)" : "rgba(20, 24, 32, 0.96)"
        };
    };

    global.setNewviewsTheme = setNewviewsTheme;
    global.__spxBuildNewviewsTheme = buildTheme;
    global.__spxApplyNewviewsThemeVars = applyThemeVars;
    global.__spxResolveNewviewsTheme = resolveFromSettings;

    bootSync();
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () {
            resolveFromSettings().catch(function () { /* ignore */ });
        });
    } else {
        resolveFromSettings().catch(function () { /* ignore */ });
    }
})(window);
