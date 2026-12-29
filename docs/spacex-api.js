/**
 * CustomUIV3 · PublicServer API 桥（CEF 弹窗）
 * 字段对齐 preview/spacex-main.html + PublicServer/ApiRealtime|ApiPLC|ApiSettings
 * 多数写接口用 query/form（get_param_value），不是 JSON body
 */
(function (global) {
  "use strict";

  function detectBase() {
    try {
      if (String(location.protocol || "") === "file:") {
        return "http://127.0.0.1:1234";
      }
      const host = String(location.hostname || "");
      const port = String(location.port || "");
      if (host === "127.0.0.1" || host === "localhost") {
        if (port === "1234" || port === "") return "";
        return "http://127.0.0.1:1234";
      }
    } catch (_) { /* ignore */ }
    return "";
  }

  const API = {
    base: detectBase(),
    version: "/api/v0",
  };

  function url(path) {
    if (!path) return API.base || "/";
    if (/^https?:\/\//i.test(path)) return path;
    if (path.charAt(0) !== "/") path = "/" + path;
    return (API.base || "") + path;
  }

  function apiPath(path) {
    if (path.indexOf("/api/") === 0) return url(path);
    return url(API.version + (path.charAt(0) === "/" ? path : "/" + path));
  }

  function absoluteUrl(pathOrUrl) {
    const raw = String(pathOrUrl || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    if (API.base) return API.base + (raw.charAt(0) === "/" ? raw : "/" + raw);
    try {
      if (typeof location !== "undefined" && /^https?:$/i.test(String(location.protocol || "")) && location.origin) {
        return location.origin + (raw.charAt(0) === "/" ? raw : "/" + raw);
      }
    } catch (_) { /* ignore */ }
    return "http://127.0.0.1:1234" + (raw.charAt(0) === "/" ? raw : "/" + raw);
  }

  function withQuery(path, query) {
    if (!query) return path;
    const parts = [];
    Object.keys(query).forEach((k) => {
      const v = query[k];
      if (v == null) return;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
    });
    if (!parts.length) return path;
    return path + (path.indexOf("?") >= 0 ? "&" : "?") + parts.join("&");
  }

  function num(v, d) {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  function pick(obj, keys, d) {
    if (!obj) return d;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (obj[k] != null && obj[k] !== "") return obj[k];
    }
    return d;
  }

  function unwrap(data) {
    if (!data || typeof data !== "object") return data;
    if (data.data != null && typeof data.data === "object") return data.data;
    return data;
  }

  async function request(path, options) {
    const opt = options || {};
    const init = {
      method: opt.method || "GET",
      headers: Object.assign({ Accept: "application/json" }, opt.headers || {}),
      credentials: "same-origin",
    };
    if (opt.body != null) {
      if (typeof FormData !== "undefined" && opt.body instanceof FormData) {
        // multipart：不要手动设 Content-Type，由浏览器带 boundary
        init.body = opt.body;
      } else if (typeof opt.body === "string") {
        init.body = opt.body;
      } else if (opt.form) {
        init.headers["Content-Type"] = "application/x-www-form-urlencoded";
        const body = new URLSearchParams();
        Object.keys(opt.body).forEach((k) => {
          if (opt.body[k] == null) return;
          body.append(k, String(opt.body[k]));
        });
        init.body = body.toString();
      } else {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(opt.body);
      }
    }
    if (opt.cache != null) init.cache = opt.cache;
    else if ((init.method || "GET").toUpperCase() === "GET") init.cache = "no-store";
    const res = await fetch(apiPath(withQuery(path, opt.query)), init);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = { raw: text };
    }
    if (!res.ok) {
      const err = new Error((data && (data.msg || data.message || data.error || data.raw)) || res.statusText || "request failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    if (data && data.success === false) {
      const err = new Error(data.error || data.message || data.msg || "request failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /** POST 仅带 query（PublicServer 常用 get_param_value） */
  function postQuery(path, query) {
    return request(path, { method: "POST", query: query || {} });
  }

  function speedToMPerMin(raw, unitHint) {
    const v = num(raw, 0);
    const u = String(unitHint || "").toLowerCase();
    if (u.indexOf("m/min") >= 0) return v;
    if (u.indexOf("yd/min") >= 0) return v * 0.9144;
    // realstatus.speed / rollerspeed 多为 m/s
    if (Math.abs(v) <= 5) return v * 60;
    return v;
  }

  function buildHistoryFromSize(sz, lengthM) {
    const widths = Array.isArray(sz.widthHistory) ? sz.widthHistory : [];
    const speeds = Array.isArray(sz.speedHistory) ? sz.speedHistory : [];
    const tensions = Array.isArray(sz.tensionHistory) ? sz.tensionHistory : [];
    const lengths = Array.isArray(sz.lengthHistory) ? sz.lengthHistory : [];
    const times = Array.isArray(sz.timeHistory) ? sz.timeHistory : [];
    const n = Math.max(widths.length, speeds.length, tensions.length, lengths.length, times.length);
    if (!n) return [];
    const hist = [];
    const step = n > 1 ? lengthM / (n - 1) : 0;
    const t0 = times.length ? num(times[0], 0) : 0;
    for (let i = 0; i < n; i++) {
      const hasLen = i < lengths.length && Number.isFinite(Number(lengths[i]));
      const hasT = i < times.length && Number.isFinite(Number(times[i])) && Number(times[i]) > 0;
      hist.push({
        // 码长弹窗：x=时间(秒)；无时间戳时用相对采样序号
        t: hasT ? num(times[i], t0 + i) : (t0 > 0 ? t0 + i : i),
        // 其余弹窗：x=码长(m)；优先用记录 ClothLength
        lengthM: hasLen ? num(lengths[i], 0) : (step > 0 ? i * step : lengthM),
        widthCm: num(widths[i], 0),
        speed: speedToMPerMin(speeds[i]),
        tension: num(tensions[i], 0),
        // colorDiff 由色差记录并入，避免 0 占位污染序列
      });
    }
    return hist;
  }

  function mapDefect(item, i) {
    let x = 0;
    let y = 0;
    const pos = item.Position || item.position || "";
    if (typeof pos === "string" && pos.indexOf(",") >= 0) {
      const parts = pos.split(",");
      x = num(parts[0], 0);
      y = num(parts[1], 0);
    } else {
      x = num(pick(item, ["x", "X", "XLength"], 0), 0);
      y = num(pick(item, ["y", "Y", "YLength", "YHead"], 0), 0);
    }
    const localImg = pick(item, ["localImgBase64", "localimg", "LocalImgBase64"], "");
    const defectImage = pick(item, ["defectImage", "DefectImage", "image", "Image"], "");
    return {
      id: pick(item, ["ID", "id", "DefectID"], i + 1),
      title: pick(item, ["Title", "title", "CustomerTitle", "name", "DefectName", "Code"], "#" + (i + 1)),
      grade: num(pick(item, ["Grade", "grade", "Score"], 1), 1),
      x: x,
      y: y,
      width: num(pick(item, ["DefectWidth", "width", "W", "XLength"], 0), 0),
      length: num(pick(item, ["DefectLength", "length", "L", "YLength"], 0), 0),
      localImgBase64: localImg ? String(localImg) : "",
      defectImage: defectImage ? String(defectImage) : "",
    };
  }

  function mapAlarm(a) {
    if (!a || typeof a !== "object") {
      return { time: "", code: "-", msg: "", type: "info", title: "", key: "" };
    }
    // 标准字段：get_plc_alarm / 新 realalarm → { key, msg, type }
    // 旧 realalarm 曾把 title=msg、message=key（已修好，仍兼容）
    const key = String(a.key || a.code || "").trim();
    const msg = String(a.msg || "").trim();
    const legacySwapped = !key && !msg && a.title && a.message;
    const code = key || (legacySwapped ? String(a.message) : "") || String(a.code || "") || "-";
    const text =
      msg ||
      (legacySwapped ? String(a.title) : "") ||
      String(a.message || a.title || "").trim();
    return {
      time: a.timestamp || a.time || "",
      code: code,
      key: code,
      msg: text,
      type: a.type || "info",
      title: text || String(a.title || ""),
    };
  }

  /** /plc/alarm 为 { KEY: {key,msg,...} }；realalarm 为 { alarms: [...] } */
  function normalizeAlarmList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.alarms)) return raw.alarms;
    if (Array.isArray(raw.list)) return raw.list;
    if (Array.isArray(raw.items)) return raw.items;
    if (typeof raw !== "object") return [];
    const skip = { errorCount: 1, warningCount: 1, infoCount: 1, count: 1, status: 1, message: 1 };
    const out = [];
    Object.keys(raw).forEach((k) => {
      if (skip[k]) return;
      const v = raw[k];
      if (!v || typeof v !== "object" || Array.isArray(v)) return;
      if (v.key != null || v.msg != null || v.message != null || v.title != null || v.val != null)
        out.push(v);
    });
    return out;
  }

  function columnSuffix(columnName) {
    const name = String(columnName || "").trim();
    const dot = name.lastIndexOf(".");
    return (dot >= 0 ? name.slice(dot + 1) : name).trim();
  }

  function mapSheetRow(row, i) {
    // 仅 IsFinished===1 为已检验；0 未检 / 2 检验中 都算未检验
    const finished = Number(pick(row, ["IsFinished", "isfinished", "Finished"], 0)) === 1;
    const fields = {};
    if (row && typeof row === "object") {
      Object.keys(row).forEach((k) => {
        const suffix = columnSuffix(k);
        if (!suffix) return;
        fields[suffix] = row[k];
        fields[suffix.toLowerCase()] = row[k];
      });
    }
    return {
      id: pick(row, ["ID", "id"], i + 1),
      finished: finished,
      checkId: String(pick(row, ["CheckID", "checkid", "SheetID", "sheetid"], "-")),
      lot: String(pick(row, ["LotNumber", "lotnumber", "lot"], "-")),
      roll: String(pick(row, ["RollNumber", "rollnumber", "roll"], "-")),
      style: String(pick(row, ["OrderSeries", "orderseries", "style"], "-")),
      color: String(pick(row, ["Color", "color"], "-")),
      fabric: String(pick(row, ["ClothName", "clothname", "fabric"], "-")),
      lengthM: num(pick(row, ["Length", "length", "FabricLength"], 0), 0),
      createDate: String(pick(row, ["StartTime", "starttime", "CreateTime", "CreateDate", "Date"], "")).slice(0, 10),
      inspector: String(pick(row, ["Inspector", "inspector", "user"], "")),
      conclusion: String(pick(row, ["Conclusion", "conclusion", "Result"], "")),
      fields: fields,
      raw: row || {},
    };
  }

  const DEFAULT_RECORDS_COLS = [
    "InspectionSheets.ID",
    "IsFinished",
    "CheckID",
    "Conclusion",
    "ClothName",
    "Color",
    "OrderSeries",
    "LotNumber",
    "RollNumber",
    "Specification",
    "Length",
    "Width",
    "Customer",
    "Source",
    "InspectionSheets.StandardName",
    "DefectLibraryName",
    "InspectionSheets.Inspector",
    "CreateTime",
    "StartTime",
    "FinishTime",
    "TotalCheckTime",
    "FourPointsScore",
    "InspectionSheets.Remarks",
  ];

  /** 与 Public.h uiRecordAggregates 同步：由 /sheets/aggregatecolumns 填充 */
  let RECORDS_AGGREGATE_COLS = [];
  const RECORDS_AGGREGATE_SET = Object.create(null);

  function normalizeRecordsCols(raw) {
    const list = Array.isArray(raw)
      ? raw
      : typeof raw === "string"
        ? raw.split(",")
        : (raw && (raw.data || raw.cols)) || [];
    return (Array.isArray(list) ? list : [])
      .map((c) => String(c == null ? "" : c).trim())
      .filter(Boolean);
  }

  function setRecordsAggregateCols(list) {
    RECORDS_AGGREGATE_COLS = normalizeRecordsCols(list);
    Object.keys(RECORDS_AGGREGATE_SET).forEach((k) => {
      delete RECORDS_AGGREGATE_SET[k];
    });
    RECORDS_AGGREGATE_COLS.forEach((name) => {
      const key = name.indexOf(".") >= 0
        ? name.slice(name.lastIndexOf(".") + 1).toLowerCase()
        : name.toLowerCase();
      RECORDS_AGGREGATE_SET[key] = 1;
    });
    return RECORDS_AGGREGATE_COLS;
  }

  function mergeRecordsAvailableCols(cols) {
    const out = [];
    const seen = {};
    const push = (c) => {
      const name = String(c || "").trim();
      if (!name) return;
      const key = name.indexOf(".") >= 0
        ? name.slice(name.lastIndexOf(".") + 1).toLowerCase()
        : name.toLowerCase();
      if (seen[key]) return;
      seen[key] = 1;
      out.push(name);
    };
    (cols || []).forEach(push);
    RECORDS_AGGREGATE_COLS.forEach(push);
    return out;
  }

  function isRecordsAggregateCol(columnName) {
    const name = String(columnName || "").trim();
    if (!name) return false;
    const key = name.indexOf(".") >= 0
      ? name.slice(name.lastIndexOf(".") + 1).toLowerCase()
      : name.toLowerCase();
    return !!RECORDS_AGGREGATE_SET[key];
  }

  const SpxApi = {
    get base() {
      return API.base || "";
    },

    configure(opts) {
      if (!opts) return;
      if (opts.base != null) API.base = String(opts.base).replace(/\/$/, "");
      if (opts.version) API.version = opts.version;
    },

    get: (path) => request(path, { method: "GET" }),
    post: (path, body) => request(path, { method: "POST", body }),
    postQuery: postQuery,

    getRealStatus: () => request("/realtime/realstatus"),
    getRealSheet: () => request("/realtime/realsheet"),
    getRealSize: () => request("/realtime/realsize"),
    getRealWeight: () => request("/realtime/realweight"),
    getRealAlarm: () => request("/realtime/realalarm"),
    /** 当前激活报警（与 BottomStatus 同源，对象按 key 索引） */
    getPlcAlarm: () => request("/plc/alarm"),
    getRealDefects: () => request("/realtime/realdefects"),
    /** 贴标弹窗：队首 DetectionResultQueue 批次 */
    getDetectionData: () => request("/realtime/detection_data"),
    /** 贴标弹窗主图（JPEG/PNG 二进制）→ blob URL */
    async getDetectionImageUrl() {
      const res = await fetch(apiPath("/realtime/detectionimage"), {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "image/jpeg,image/png,*/*" },
      });
      if (!res.ok) throw new Error("detectionimage " + res.status);
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    },
    /** 确认贴标 beginlabelling=true&labelindexs=1,2,3 */
    beginLabellingStart: (labelIndexes) =>
      postQuery("/realtime/beginlabelling/start", {
        beginlabelling: "true",
        labelindexs: Array.isArray(labelIndexes) ? labelIndexes.join(",") : String(labelIndexes || ""),
      }),
    /** 跳过贴标；ismove=true 继续验布 */
    beginLabellingSkip: (isMove) =>
      postQuery("/realtime/beginlabelling/skip", {
        ismove: isMove === false || isMove === "false" || isMove === 0 ? "false" : "true",
      }),
    setGlobalVar: (key, value) =>
      postQuery("/realtime/globalvars/set", { key: String(key || ""), value: String(value == null ? "" : value) }),
    /** 读单个全局变量；返回 { key, value } */
    getGlobalVar: (key) =>
      request("/realtime/globalvars/get", { query: { key: String(key || "") } }),
    getPlcStatus: () => request("/realtime/plc/status"),
    getCameraList: () => request("/realtime/camera/list"),
    /** 设置相机曝光(us)；对齐 LightSetting → DALSA::setExposure + ExposureTime_* */
    setCameraExposure: (cameraName, exposureUs) =>
      postQuery("/realtime/camera/exposure", {
        camera_name: String(cameraName || ""),
        exposure: String(exposureUs == null ? "" : exposureUs),
      }),
    /** 相机弹窗预览：走 imgtemps 落盘图（避免 getcurrentimage 与采集竞态） */
    cameraCurrentImageUrl: (cameraName) =>
      apiPath(
        "/realtime/camera/imgtemp?camera_name=" + encodeURIComponent(String(cameraName || ""))
      ),
    getLightList: () => request("/realtime/light/list"),
    /** t_ColorBrightness 布色推荐亮度列表 */
    getLightSettingsList: () => request("/realtime/lightsettings/list"),
    getGlobalVars: (filterstr) =>
      request("/realtime/globalvars", { query: filterstr ? { filterstr: filterstr } : undefined }),
    getPerfCurrent: () => request("/debug/performance/current").catch(() => null),
    /** hours=1 最近一小时；不传则按 date 整天 */
    getPerformance: (query) => request("/performance", { query: query || { hours: 1 } }).catch(() => null),
    getManagerContext: () => request("/manager/context").catch(() => null),
    getSheets: (query) => request("/sheets", { query: query || { limit: 50, offset: 0 } }),
    /** 检验单总数 */
    getSheetsCount: (query) => request("/sheets/count", { query: query || {} }),
    /** 导出检验记录 → POST /api/v0/sheets/export（erp_exportdata 写 xls，返回二进制流） */
    async exportSheets(body) {
      const url = apiPath("/sheets/export");
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      if (!res.ok) {
        let msg = res.statusText || "Export failed";
        try {
          const text = await res.text();
          if (text) {
            try {
              const errJson = JSON.parse(text);
              msg = (errJson && (errJson.error || errJson.message || errJson.msg)) || text;
            } catch (_) {
              msg = text;
            }
          }
        } catch (_) { /* ignore */ }
        const err = new Error(msg);
        err.status = res.status;
        throw err;
      }
      const blob = await res.blob();
      let filename = (body && body.filename) || "";
      const cd = res.headers.get("Content-Disposition") || "";
      const m = cd.match(/filename="?([^";]+)"?/i);
      if (m && m[1]) filename = m[1];
      return { blob, filename };
    },
    /** 检验此单（未完成）→ POST /api/v0/sheets/post_selectcheckid */
    selectCheckId: (checkId) =>
      request("/sheets/post_selectcheckid", {
        method: "POST",
        body: { checkID: checkId == null ? "" : String(checkId) },
      }),
    /** 报告是否存在 */
    checkSheetPdf: (checkId) =>
      request("/sheets/checkpdf/" + encodeURIComponent(String(checkId || ""))),
    /** 报告完整 JSON（sheet/report/defects…） */
    getSheetReport: (checkId) =>
      request("/sheets/report/" + encodeURIComponent(String(checkId || ""))),
    /** 生成报告 PDF */
    genSheetReportPdf: (reportPayload) =>
      request("/sheets/post_genreportpdf", {
        method: "POST",
        body: reportPayload || {},
      }),
    /** PDF 绝对 URL（供 CallBridge.openUrl / window.open / iframe） */
    sheetPdfUrl: (checkId) =>
      absoluteUrl(apiPath("/sheets/pdf/" + encodeURIComponent(String(checkId || "")))),
    /**
     * 打开报告：无 PDF 则先拉 JSON 再生成，再 openUrl
     * @returns {{ opened:boolean, generated?:boolean, url?:string, reviewPending?:boolean }}
     */
    async openSheetReport(checkId, openUrlFn) {
      const id = String(checkId || "").trim();
      if (!id) {
        const err = new Error("checkId empty");
        err.code = "EMPTY_CHECKID";
        throw err;
      }
      let exists = false;
      let reviewPending = false;
      try {
        const chk = await this.checkSheetPdf(id);
        exists = !!(chk && (chk.exists === true || chk.exists === 1 || chk.exists === "1"));
        reviewPending = !!(chk && chk.review_pending);
      } catch (e) {
        if (e && (e.status === 409 || (e.data && e.data.review_pending))) {
          return { opened: false, reviewPending: true };
        }
        // checkpdf 失败时仍尝试直接取 pdf / 生成
      }
      if (reviewPending) return { opened: false, reviewPending: true };

      let generated = false;
      if (!exists) {
        const reportPack = await this.getSheetReport(id);
        const genRes = await this.genSheetReportPdf(reportPack || {});
        if (genRes && (genRes.pdf_ok === false || genRes.ok === false || genRes.error)) {
          throw new Error(String(genRes.error || genRes.message || "Generate report PDF failed"));
        }
        generated = true;
      }
      const pdfUrl = this.sheetPdfUrl(id);
      if (typeof openUrlFn === "function") openUrlFn(pdfUrl);
      else {
        try {
          if (global.CallBridge && typeof global.CallBridge.invoke === "function") {
            global.CallBridge.invoke("openUrl", pdfUrl);
          } else {
            window.open(pdfUrl, "_blank");
          }
        } catch (_) { /* ignore */ }
      }
      return { opened: true, generated: generated, url: pdfUrl };
    },
    /** ZPL 标签打印 → POST /api/v0/devices/printer/printlabel */
    printSheetLabel: (payload) =>
      request("/devices/printer/printlabel", {
        method: "POST",
        body: payload || {},
      }),
    /** 可用查询字段 → GET /api/v0/sheets/querykeys */
    getSheetQueryKeys: () => request("/sheets/querykeys"),
    /** ui_records_cols 当前配置 → GET /api/v0/sheets/columns */
    getSheetColumns: () => request("/sheets/columns"),
    /** inspectionsheets + inspectionreports 全部可用字段（含 Public.h 聚合列名） */
    getDefaultSheetColumns: () => request("/sheets/defaultcolumns"),
    /** Public.h uiRecordAggregates → GET /api/v0/sheets/aggregatecolumns */
    async getAggregateSheetColumns() {
      const raw = await request("/sheets/aggregatecolumns");
      const list = Array.isArray(raw)
        ? raw.map((item) => (typeof item === "string" ? item : item && item.name)).filter(Boolean)
        : normalizeRecordsCols(raw);
      return setRecordsAggregateCols(list);
    },
    isRecordsAggregateCol,
    /**
     * 保存 ui_records_cols → POST /api/v0/sheets/postcolumns
     * 后台写入 sys_SetValue.ui_records_cols
     */
    async setSheetColumns(cols) {
      const list = normalizeRecordsCols(cols);
      if (!list.length) {
        const err = new Error("cols empty");
        err.code = "EMPTY_COLS";
        throw err;
      }
      const data = await request("/sheets/postcolumns", {
        method: "POST",
        body: { cols: list },
      });
      // 回读确认已落库（与 debugsheet 一致）
      let saved = null;
      try {
        saved = normalizeRecordsCols(await this.getSheetColumns());
      } catch (e) {
        console.warn("getSheetColumns after save", e);
      }
      return { ok: true, cols: list, saved: saved, raw: data };
    },
    /** 按列配置预览最近记录（不写入配置） */
    previewSheetColumns: (cols) =>
      request("/sheets/preview", {
        method: "POST",
        body: { cols: normalizeRecordsCols(cols) },
      }),

    /** advanced 开关：缺省按 defOn（与设置目录默认一致） */
    advFlagOn(map, key, defOn) {
      const raw = map && map[key] != null ? map[key] : defOn ? "1" : "0";
      return raw === true || raw === 1 || raw === "1" || String(raw).toLowerCase() === "true";
    },

    /**
     * 缸报告 / 运行统计页 URL：兼容绝对 localhost 与相对路径，附带 lang 等查询参数
     */
    resolveRecordsPanelUrl(configured, fallbackPath, lang, extraQuery) {
      const base = this.base || "";
      let u = String(configured || "").trim();
      if (!u) u = fallbackPath;
      try {
        if (/^https?:\/\//i.test(u)) {
          const parsed = new URL(u);
          if (/^(localhost|127\.0\.0\.1)$/i.test(parsed.hostname)) {
            u = base + parsed.pathname + (parsed.search || "");
          }
        } else {
          if (u.charAt(0) !== "/") u = "/" + u;
          u = base + u;
        }
      } catch (_) {
        if (u.charAt(0) !== "/") u = "/" + u;
        u = base + u;
      }
      const extras = [];
      if (lang && !/[?&]lang=/i.test(u)) extras.push("lang=" + encodeURIComponent(lang || "zh-CN"));
      if (extraQuery) {
        String(extraQuery)
          .split("&")
          .filter(Boolean)
          .forEach((part) => {
            const key = part.split("=")[0];
            if (key && new RegExp("[?&]" + key + "=", "i").test(u)) return;
            extras.push(part);
          });
      }
      if (extras.length) u += (u.indexOf("?") >= 0 ? "&" : "?") + extras.join("&");
      return u;
    },

    /** 缸报告：按条件查询缸号列表 */
    getLotNumbers: (query) => request("/sheets/lotnumbers", { query: query || {} }),
    /** 缸报告：查询单缸整缸统计 */
    getLotReport: (vatNo, lang) =>
      request("/sheets/lotreport/" + encodeURIComponent(String(vatNo || "")), {
        query: lang ? { lang: String(lang) } : {},
      }),
    /** 运行统计：按日期范围查询每日统计 */
    getDailyRunStat: (query) => request("/sheets/dailyrunstat", { query: query || {} }),

    /** 检验记录：拉取列配置 + 可选刷新列表；并读缸报告/运行统计开关与 URL */
    async loadRecordsUi(ctx, opts) {
      const out = Object.assign({}, ctx || {});
      out.state = Object.assign({}, out.state || {});
      const ui = Object.assign({}, out.state.recordsUi || {});
      const o = opts || {};
      try {
        ui.cols = normalizeRecordsCols(await this.getSheetColumns());
      } catch (e) {
        console.warn("getSheetColumns", e);
        if (!Array.isArray(ui.cols) || !ui.cols.length) ui.cols = DEFAULT_RECORDS_COLS.slice();
      }
      if (!Array.isArray(ui.cols) || !ui.cols.length) ui.cols = DEFAULT_RECORDS_COLS.slice();

      if (o.loadAvailable !== false) {
        try {
          await this.getAggregateSheetColumns();
        } catch (e) {
          console.warn("getAggregateSheetColumns", e);
        }
        let all = [];
        try {
          all = normalizeRecordsCols(await this.getDefaultSheetColumns());
        } catch (e) {
          console.warn("getDefaultSheetColumns", e);
        }
        try {
          const qk = await this.getSheetQueryKeys();
          if (Array.isArray(qk)) ui.extraFilterKeys = qk;
          else if (qk && Array.isArray(qk.data)) ui.extraFilterKeys = qk.data;
        } catch (e) {
          console.warn("getSheetQueryKeys", e);
        }
        // 并入当前已选 + 聚合字段（来自 Public.h / aggregatecolumns），避免库空表时可选列表为空
        ui.availableCols = mergeRecordsAvailableCols(
          [].concat(all, ui.cols || [], ui.draftCols || [])
        );
      }

      if (o.loadChrome !== false) {
        try {
          let map = out.settingsValues;
          if (!map || typeof map !== "object" || !Object.keys(map).length) {
            const raw = await this.getAdvancedSettings();
            map = this.parseAdvancedSettingsMap(raw);
            out.settingsValues = map;
          }
          ui.enableDyeing = this.advFlagOn(map, "UI_ENABLE_DYEING_REPORT", true);
          ui.enableRunStat = this.advFlagOn(map, "UI_ENABLE_RUN_STAT", true);
          ui.dyeingUrl = String((map && map.DyeingReportUrl) || "").trim()
            || "http://localhost:1234/views/bfslotreport";
          ui.runStatUrl = String((map && map.RunStatUrl) || "").trim()
            || "http://localhost:1234/views/bfsrunstat";
          ui.filterColsRaw = String((map && map.ui_records_filter_cols) || "").trim();
          const readAuto = (k, defVal) => {
            const v1 = map && map[k] != null ? String(map[k]).trim() : "";
            if (v1 !== "") return v1;
            const v2 = map && map["Yuandong" + k] != null ? String(map["Yuandong" + k]).trim() : "";
            return v2 !== "" ? v2 : defVal;
          };
          ui.autoExport = {
            enable: this.advFlagOn({ AutoExportEnable: readAuto("AutoExportEnable", "0") }, "AutoExportEnable", false),
            path: readAuto("AutoExportPath", ""),
            mode: readAuto("AutoExportMode", "interval").toLowerCase() === "fixed" ? "fixed" : "interval",
            intervalMin: Math.max(1, parseInt(readAuto("AutoExportIntervalMin", "15"), 10) || 15),
            times: readAuto("AutoExportTimes", "08:00,12:00,17:00"),
            format: readAuto("AutoExportFormat", "csv").toLowerCase() === "xls" ? "xls" : "csv",
          };
        } catch (e) {
          console.warn("loadRecordsUi chrome", e);
          if (ui.enableDyeing == null) ui.enableDyeing = true;
          if (ui.enableRunStat == null) ui.enableRunStat = true;
          if (!ui.dyeingUrl) ui.dyeingUrl = "http://localhost:1234/views/bfslotreport";
          if (!ui.runStatUrl) ui.runStatUrl = "http://localhost:1234/views/bfsrunstat";
        }
      }

      if (!ui.panel) ui.panel = "sheets";
      if (ui.panel === "dyeing" && !ui.enableDyeing) ui.panel = "sheets";
      if (ui.panel === "runstat" && !ui.enableRunStat) ui.panel = "sheets";

      if (o.reloadSheets) {
        try {
          const sheetsRaw = await this.getSheets(
            o.query || { limit: 80, offset: 0 }
          );
          const sheets = Array.isArray(sheetsRaw)
            ? sheetsRaw
            : (sheetsRaw && (sheetsRaw.data || sheetsRaw.rows || sheetsRaw.list)) || [];
          if (Array.isArray(sheets)) {
            out.recordRows = sheets.map(mapSheetRow);
            let sum = 0;
            sheets.forEach((r) => {
              sum += num(pick(r, ["Length", "length"], 0), 0);
            });
            ui.totalLengthM = sum;
            if (out.state) out.state.todayM = sum;
          }
        } catch (e) {
          console.warn("reloadSheets", e);
        }
      }

      out.state.recordsUi = ui;
      return out;
    },

    /** 保存检验记录筛选列配置 → sys_SetValue.ui_records_filter_cols */
    saveRecordsFilterCols(cols) {
      const val = Array.isArray(cols) ? cols.join(",") : String(cols || "");
      return this.updateAdvancedSettings({
        key: "ui_records_filter_cols",
        val: val,
        remark: "检验记录筛选列配置",
        source: "DetectionRecords::FilterCols",
      });
    },

    /** 保存检验记录自动导出配置（对齐 V1 DetectionRecords.cpp） */
    saveAutoExportSettings(cfg) {
      const c = cfg || {};
      const jobs = [
        { key: "AutoExportEnable", val: c.enable ? "1" : "0", remark: "验布报告自动导出开关 1开0关" },
        { key: "AutoExportPath", val: String(c.path || "").trim(), remark: "验布报告自动导出目录" },
        { key: "AutoExportMode", val: c.mode === "fixed" ? "fixed" : "interval", remark: "自动导出模式 interval按间隔 / fixed固定时刻" },
        { key: "AutoExportIntervalMin", val: String(Math.max(1, Math.min(1440, parseInt(c.intervalMin, 10) || 15))), remark: "自动导出间隔分钟（interval模式）" },
        { key: "AutoExportTimes", val: String(c.times || "").trim(), remark: "自动导出固定时刻 HH:MM 逗号分隔（fixed模式）" },
        { key: "AutoExportFormat", val: c.format === "xls" ? "xls" : "csv", remark: "自动导出格式 csv或xls" },
      ];
      return Promise.all(
        jobs.map((j) =>
          this.updateAdvancedSettings({
            key: j.key,
            val: j.val,
            remark: j.remark,
            source: "DetectionRecords::AutoExport",
          })
        )
      );
    },

    login: (username, password) =>
      postQuery("/realtime/login", { username: username, password: password }),
    logout: () => postQuery("/realtime/logout", {}),
    listUsers: () => request("/realtime/users/list"),
    /** 新增操作员 → /realtime/users/add（name + inspectorNo） */
    addUser: (name, inspectorNo) =>
      postQuery("/realtime/users/add", {
        name: name == null ? "" : String(name),
        inspectorNo: inspectorNo == null ? "" : String(inspectorNo),
      }),
    /** 删除操作员 → /realtime/users/delete（id） */
    deleteUser: (id) =>
      postQuery("/realtime/users/delete", { id: id == null ? "" : String(id) }),

    /**
     * UI 操作日志 → Common.db db_operations（对齐 DbOperationsLog::logUiButton）
     * fire-and-forget，失败不影响业务
     */
    logUiOp: (operation, detail, source) => {
      const op = String(operation || "").trim();
      if (!op) return Promise.resolve();
      return postQuery("/debug/operations/log", {
        source: String(source || "CustomUIV3"),
        category: "button",
        operation: op,
        mark: "[OPLOG][UI]",
        detail: detail == null ? "" : String(detail),
      }).catch(() => {});
    },

    /** 关于弹窗：用 Notepad++/记事本打开当日 logs/logYYYY-MM-DD.log */
    openTodayLog: () => postQuery("/debug/openlog", {}),
    /** 关于弹窗：执行统计（对齐 About::slots_sendStatMsg） */
    sendStatMsg: () => request("/sendstatmsg", { method: "GET" }),
    /** 关于弹窗：版本/机号/更新说明等展示字段 */
    aboutInfo: () => request("/about/info"),
    /** 关于弹窗：上传数据（task_test::run_lastupdate） */
    aboutUpload: () => postQuery("/about/upload", {}),
    /** 关于弹窗：列出本地 erpinterface 厂家目录 */
    aboutErpFolders: () => request("/about/erp/folders"),
    /** 关于弹窗：设置 ERP_FACTORY_FOLDER */
    aboutSetErpFolder: (folder) =>
      postQuery("/about/erp/set", { folder: folder == null ? "" : String(folder) }),
    /** 关于弹窗：机型列表 */
    aboutProjectList: () => request("/about/project/list"),
    /** 关于弹窗：设置 MachineProject（需管理员；重启后生效） */
    aboutSetProject: (project) =>
      postQuery("/about/project/set", { project: project == null ? "" : String(project) }),
    /** 关于弹窗：设置 MachineSerialNumber（需管理员） */
    aboutSetSerial: (serial) =>
      postQuery("/about/serial/set", { serial: serial == null ? "" : String(serial) }),
    /** 关于弹窗：云端 ERP 工厂列表（含当前厂家） */
    erpinterfaceCloudFactories: () => request("/erpinterface/cloud/factories"),
    /** 关于弹窗：云端→本地同步 ERP 接口文件 */
    erpinterfaceCloudPull: (factory, opts) => {
      const o = opts || {};
      const body = {
        factory: factory == null ? "" : String(factory),
        dryRun: !!o.dryRun,
      };
      if (Array.isArray(o.paths) && o.paths.length) body.paths = o.paths.map(String);
      return request("/erpinterface/cloud/pull", { method: "POST", body: body });
    },
    /** 关于弹窗：检查更新（password 默认对齐 About 更新密码） */
    aboutCheckUpdate: (password) =>
      postQuery("/about/checkupdate", { password: password == null ? "" : String(password) }),

    /** 把 /about/info 或 /system/info 字段合并进 ctx.about */
    applyAboutInfo(ctx, raw) {
      if (!ctx) return ctx;
      ctx.about = Object.assign({}, ctx.about || {});
      const info = unwrap(raw) || raw || {};
      if (!info || typeof info !== "object") return ctx;
      const put = (key, val) => {
        if (val == null) return;
        const s = typeof val === "string" ? val.trim() : val;
        if (s === "" || s === "-") return;
        ctx.about[key] = s;
      };
      put("version", pick(info, ["version"], null));
      put("buildTime", pick(info, ["buildTime", "build_time"], null));
      put("gitInfo", pick(info, ["gitInfo", "git_info"], null));
      if (info.machineProject != null || info.machine_project != null)
        ctx.about.machineProject = pick(info, ["machineProject", "machine_project"], ctx.about.machineProject);
      put("machineSerial", pick(info, ["machineSerial", "machine_serial"], null));
      put("erpFactory", pick(info, ["erpFactory", "erpfolder", "erp_factory"], null));
      put("installDate", pick(info, ["installDate", "install_date"], null));
      if (info.testMode != null || info.is_test_mode != null)
        ctx.about.testMode = num(pick(info, ["testMode", "is_test_mode"], 0), 0);
      if (info.isAdmin != null)
        ctx.about.isAdmin = !!info.isAdmin;
      else if (info.authority != null)
        ctx.about.isAdmin = String(info.authority).toLowerCase() === "admin";
      const notes = pick(info, ["notes", "releaseNotes", "release_notes"], null);
      if (notes != null && String(notes).trim() !== "")
        ctx.about.notes = String(notes);
      return ctx;
    },

    /** 开关于页：拉本地更新说明 + 版本字段（对齐 V1 About::loadReleaseNotes） */
    async ensureAboutInfo(ctx) {
      if (!ctx) return ctx;
      try {
        const raw = await this.aboutInfo();
        return this.applyAboutInfo(ctx, raw);
      } catch (e) {
        console.warn("ensureAboutInfo", e);
        return ctx;
      }
    },

    /**
     * 登录页轻量数据：只拉 users/list + realstatus（权限/当前操作员）。
     * 禁止走 buildCtx(full)：会打 light/list 抢光源 mutex，启动开登录易 QMutex 崩。
     */
    async ensureLoginData(ctx) {
      const out = ctx || { state: {}, about: {}, users: [] };
      if (!out.state) out.state = {};
      if (!out.about) out.about = {};
      try {
        const [usersRaw, statusRaw] = await Promise.all([
          this.listUsers().catch(() => null),
          this.getRealStatus().catch(() => null),
        ]);
        const usersPayload = unwrap(usersRaw);
        const users = Array.isArray(usersPayload)
          ? usersPayload
          : (usersPayload && usersPayload.data) || [];
        if (Array.isArray(users)) {
          out.users = users.map((u) => ({
            id: u.ID != null ? u.ID : u.id,
            name: String(u.Name || u.name || u.Inspector || "").trim(),
            inspectorNo: String(u.InspectorNo || u.inspectorNo || u.No || "").trim(),
          })).filter((u) => u.name);
        }
        const status = unwrap(statusRaw) || {};
        if (status && typeof status === "object") {
          out.about.isAdmin = String(status.authority || "").toLowerCase() === "admin";
          const uname = String(pick(status, ["user", "inspector", "userName"], out.state.userName || "") || "");
          if (uname) out.state.userName = uname;
          if (status.authority != null)
            out.state.authority = String(status.authority);
        }
      } catch (e) {
        console.warn("ensureLoginData", e);
      }
      return out;
    },

    /**
     * PLC 快设：拉设定值填滑条。
     * - 优先 /plc/status 的 *_set（FabricTensionSet/RollTensionSet）
     * - 兼容 /plc/fastsetting；旧接口曾误回 PID 实时值，停机为 0 会清设定
     * - 摆布：PLC 0.5~1.5 ↔ UI 0~100（与 set_swing_tension 对称）
     */
    async ensurePlcFastData(ctx) {
      const out = ctx || { state: {}, about: {}, sheet: {} };
      if (!out.state) out.state = {};
      out.state.plcFastReady = false;
      try {
        const [fastRaw, plcRaw] = await Promise.all([
          this.getPlcFastSetting().catch(() => null),
          this.getPlcStatus().catch(() => null),
        ]);
        const fast = unwrap(fastRaw) || {};
        const plc = unwrap(plcRaw) || {};
        const swingPlcToUi = (raw) => {
          const n = num(raw, NaN);
          if (!Number.isFinite(n)) return NaN;
          return Math.max(0, Math.min(100, Math.round((n - 0.5) * 100)));
        };

        const spdMs = num(
          pick(plc, ["speed_set", "speed"], pick(fast, ["speed"], null)),
          NaN
        );
        if (Number.isFinite(spdMs)) {
          out.state.plcFastSpeed = spdMs;
          out.state.speed = speedToMPerMin(spdMs, "m/s");
        }

        // 张力：必须用 Set，禁止用 PID/tension 实时值
        const fabric = num(
          pick(plc, ["fabric_tension_set"], pick(fast, ["fabricTension"], null)),
          NaN
        );
        if (Number.isFinite(fabric)) {
          out.state.fabricTension = fabric;
          out.state.tension = fabric;
          out.state.plcFastFabric = fabric;
        }
        const roll = num(
          pick(plc, ["roll_tension_set"], pick(fast, ["rollTension"], null)),
          NaN
        );
        if (Number.isFinite(roll)) {
          out.state.rollTension = roll;
          out.state.plcFastRoll = roll;
        }
        // 摆布：优先 status 原始寄存器换算；fast 新接口已是 0~100，旧接口 ≤1.5 需换算
        let swing = swingPlcToUi(pick(plc, ["swing_tension"], null));
        if (!Number.isFinite(swing)) {
          const sf = num(pick(fast, ["swingTension"], null), NaN);
          if (Number.isFinite(sf)) {
            swing = sf <= 1.5 ? swingPlcToUi(sf) : Math.max(0, Math.min(100, Math.round(sf)));
          }
        }
        if (Number.isFinite(swing)) {
          out.state.swingAmplitude = swing;
          out.state.plcFastSwing = swing;
        }

        out.state.plcFastReady = true;
      } catch (e) {
        console.warn("ensurePlcFastData", e);
      }
      return out;
    },

    /**
     * unwind（PLC 调试）轻量数据：realstatus（权限）+ plc/status + plc/alarm。
     * 禁止 buildCtx(full)：会打 light/list、camera/list，易在光源锁 / QJsonObject 路径崩。
     */
    async ensureUnwindPlcData(ctx) {
      const out = ctx || { state: {}, about: {}, sheet: {} };
      if (!out.state) out.state = {};
      if (!out.about) out.about = {};
      try {
        const [statusRaw, plcRaw, alarmRaw] = await Promise.all([
          this.getRealStatus().catch(() => null),
          this.getPlcStatus().catch(() => null),
          this.getPlcAlarm().catch(() => null),
        ]);
        const status = unwrap(statusRaw) || {};
        if (status && typeof status === "object") {
          if (status.authority != null) {
            out.about.isAdmin = String(status.authority).toLowerCase() === "admin";
            out.state.authority = String(status.authority);
          }
          const uname = String(pick(status, ["user", "inspector", "userName"], out.state.userName || "") || "");
          if (uname) out.state.userName = uname;
        }
        const plc = unwrap(plcRaw);
        if (plc && typeof plc === "object") {
          out.state.plc = plc;
          if (plc.tension != null) {
            out.state.fabricTension = num(plc.tension, out.state.fabricTension);
            out.state.tension = out.state.fabricTension;
          }
          if (plc.roll_tension != null) out.state.rollTension = num(plc.roll_tension, out.state.rollTension);
          if (plc.swing_tension != null)
            out.state.swingAmplitude = num(plc.swing_tension, out.state.swingAmplitude);
          if (plc.roll_unreel_factor != null) {
            const f = num(plc.roll_unreel_factor, 0);
            out.state.unwind = f <= 1 ? f * 100 : Math.min(100, f);
          }
          if (plc.plc_fabric_width != null)
            out.state.plcFabricWidth = num(plc.plc_fabric_width, out.state.plcFabricWidth);
        }
        const listRaw = normalizeAlarmList(unwrap(alarmRaw) || {});
        if (listRaw && listRaw.length) {
          const list = listRaw
            .filter((a) => a && a.val !== false)
            .map(mapAlarm)
            .filter((a) => !!(a.msg || (a.code && a.code !== "-")));
          out.state.alarmList = list;
          out.state.alarm = list.length;
        }
      } catch (e) {
        console.warn("ensureUnwindPlcData", e);
      }
      return out;
    },

    /** 相机弹窗：只拉 camera/list（不走 buildCtx full） */
    async ensureCameraData(ctx) {
      const out = ctx || { state: {} };
      if (!out.state) out.state = {};
      try {
        const camerasRaw = await this.getCameraList().catch(() => null);
        const raw = Array.isArray(camerasRaw)
          ? camerasRaw
          : (camerasRaw && (camerasRaw.data || camerasRaw.cameras || camerasRaw.list)) || [];
        const arr = Array.isArray(raw) ? raw : [];
        out.state.cameras = arr.map((C, i) => ({
          id: pick(C, ["id", "ID", "name", "Name"], i + 1),
          name: String(pick(C, ["name", "Name"], "Cam" + (i + 1)) || ""),
          type: String(pick(C, ["type", "Type"], "") || ""),
          exposure: num(pick(C, ["exposure", "Exposure"], 0), 0),
          isGrab: !!(C && (C.isGrab === true || C.isGrab === 1 || C.isgrab === 1)),
          cameraCount: num(pick(C, ["cameraCount", "matchedServerCount"], 0), 0),
        }));
      } catch (e) {
        console.warn("ensureCameraData", e);
      }
      return out;
    },

    /**
     * 光源弹窗：只拉 light/list（+ 可选布色亮度）。
     * 自动调光以 list 内 autoAdjust / 原生 lightAuto 为准，禁止再打 /settings/advanced filter
     *（整表 LIKE + sysvalues 并发时易在 QString::startsWith 崩）。
     */
    async ensureLightData(ctx) {
      const out = ctx || { state: {} };
      if (!out.state) out.state = {};
      try {
        const lightsRaw = await this.getLightList().catch(() => null);
        const lights = Array.isArray(lightsRaw) ? lightsRaw : (lightsRaw && lightsRaw.data) || [];
        out.state.lights = Array.isArray(lights)
          ? lights.map((L, i) => ({
              id: pick(L, ["id", "ID"], i + 1),
              name: pick(L, ["name", "Name"], "L" + (i + 1)),
              v: num(pick(L, ["brightness", "Brightness", "value"], 0), 0),
              type: "devlight",
              auto: num(pick(L, ["autoAdjust", "auto", "AutoAdjust"], 0), 0) !== 0,
            }))
          : [];
        if (out.state.lightAuto == null) {
          try {
            const native = global.__spxNativeLive;
            if (native && native.state && native.state.lightAuto != null)
              out.state.lightAuto = !!native.state.lightAuto;
          } catch (_) { /* ignore */ }
        }
        if (out.state.lightAuto == null)
          out.state.lightAuto = (out.state.lights || []).some((L) => !!L.auto);
        if (out.state.lights.length) {
          const tabId = Number(out.state.lightTabId);
          if (!out.state.lights.some((L) => Number(L.id) === tabId))
            out.state.lightTabId = Number(out.state.lights[0].id);
        }
        // 布色推荐亮度：失败不影响开页
        try {
          const lightColorsRaw = await this.getLightSettingsList().catch(() => null);
          const raw = Array.isArray(lightColorsRaw)
            ? lightColorsRaw
            : (lightColorsRaw && lightColorsRaw.data) || [];
          out.state.lightColors = Array.isArray(raw)
            ? raw.map((C) => ({
                id: pick(C, ["ID", "id"], 0),
                color: String(pick(C, ["Color", "color"], "") || ""),
                brightness: num(pick(C, ["Brightness", "brightness"], 0), 0),
              }))
            : [];
        } catch (_) {
          out.state.lightColors = out.state.lightColors || [];
        }
      } catch (e) {
        console.warn("ensureLightData", e);
      }
      return out;
    },

    start: () => postQuery("/realtime/start", {}),
    pause: () => postQuery("/realtime/pause", {}),
    resume: () => postQuery("/realtime/resume", {}),
    preStop: () => postQuery("/realtime/pre_stop", {}),
    stopYes: () => postQuery("/realtime/stop_yes", {}),
    stopNo: () => postQuery("/realtime/stop_no", {}),

    /** 新建检验单 → ApiErp::post_create_sheet（JSON body，字段名对齐 InspectionSheet） */
    createSheet: (payload) =>
      request("/erp/postcreatesheet", { method: "POST", body: payload || {} }),

    /** 修改当前检验单 → ApiErp::post_update_sheet（不新建单号） */
    updateSheet: (payload) =>
      request("/erp/postupdatesheet", { method: "POST", body: payload || {} }),

    /** 检验单字段键+当前值 → GET /erp/inspectionkeysandvalues */
    getInspectionKeysAndValues: (language) =>
      request("/erp/inspectionkeysandvalues", {
        query: language ? { language: String(language) } : {},
      }),

    /**
     * 兼容旧调用：优先走人工漏检 post_add_defects；单条无图时退回 realtime
     * payload: { title/label, x,y,w,h } 或完整 FormData 字段
     */
    addDefect: async (payload) => {
      const p = payload || {};
      if (p.formData instanceof FormData) {
        return request("/api/add_defect/post_add_defects", { method: "POST", body: p.formData });
      }
      if (Array.isArray(p.rois) && p.rois.length) {
        return SpxApi.postAddDefects(p);
      }
      return postQuery("/realtime/defects/add", {
        defect_id: p.defect_id != null ? p.defect_id : p.id != null ? p.id : Date.now() % 100000,
        defect_type: p.defect_type || p.title || p.label || p.name || "manual",
        defect_x: p.defect_x != null ? p.defect_x : p.x != null ? p.x : 0,
        defect_y: p.defect_y != null ? p.defect_y : p.y != null ? p.y : 0,
      });
    },

    /** 净幅宽：对齐 /api/add_defect/get_width_measure · post_width_measure */
    getWidthMeasure: () => request("/api/add_defect/get_width_measure"),
    postWidthMeasure: (payload) => {
      const p = payload || {};
      return request("/api/add_defect/post_width_measure", {
        method: "POST",
        body: { leftMm: p.leftMm, rightMm: p.rightMm },
      });
    },

    /** ── 人工添加疵点 /api/add_defect/*（对齐 artifical_add_defect.html）── */
    getAddDefectParams: (lang) =>
      request("/api/add_defect/get_params", {
        query: lang ? { lang: lang } : undefined,
      }),
    /** 拼图列表；额外返回响应头 Bm-Image-Name（漏检保存目录） */
    getAddDefectImageList: async (imgtype) => {
      const path = withQuery("/api/add_defect/get_image_list", {
        imgtype: imgtype == null ? 0 : imgtype,
      });
      const res = await fetch(apiPath(path), {
        method: "GET",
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
        const err = new Error((data && (data.msg || data.message || data.error)) || res.statusText);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      const hdr = res.headers.get("Bm-Image-Name") || res.headers.get("bm-image-name") || "";
      let imagePath = "";
      try {
        imagePath = hdr ? decodeURIComponent(hdr) : "";
      } catch (_) {
        imagePath = hdr;
      }
      return { data: data, imagePath: imagePath, httpStatus: res.status };
    },
    getAddDefectFileUrl: (filePath) => {
      if (!filePath) return "";
      const normalized = String(filePath).replace(/\\/g, "/");
      return apiPath(withQuery("/api/add_defect/get_file", { path: normalized }));
    },
    /**
     * 提交漏检 ROI
     * opts: { rois:[{x,y,w,h,label}], imagePath, imageWidth, imgType, simulated, blobs:[{blob,name}] }
     */
    postAddDefects: (opts) => {
      const o = opts || {};
      const form = o.formData instanceof FormData ? o.formData : new FormData();
      if (!(o.formData instanceof FormData)) {
        const rois = Array.isArray(o.rois) ? o.rois : [];
        const metas = rois.map((r) => ({
          label: r.label || r.title || "",
          imgType: o.imgType != null ? o.imgType : 0,
          origin: {
            x: Number(r.x) || 0,
            y: Number(r.y) || 0,
            w: Number(r.w) || 0,
            h: Number(r.h) || 0,
          },
          roi: {
            x: 0,
            y: 0,
            w: Math.round(Number(r.w) || 0),
            h: Math.round(Number(r.h) || 0),
          },
        }));
        form.append("defects_meta", JSON.stringify(metas));
        form.append("imagePath", o.imagePath != null ? String(o.imagePath) : "");
        form.append("imageWidth", o.imageWidth != null ? String(o.imageWidth) : "0");
        form.append("img_type_count", "1");
        if (o.simulated) form.append("simulated", "1");
        if (Array.isArray(o.blobs)) {
          o.blobs.forEach((b, i) => {
            if (!b || !b.blob) return;
            form.append(
              "defect_img_" + i + "_F",
              b.blob,
              b.name || ("defect_" + i + "_F.jpg")
            );
          });
        }
      }
      return request("/api/add_defect/post_add_defects", { method: "POST", body: form });
    },
    postLabelTicket: (payload) =>
      request("/api/add_defect/post_label_ticket", { method: "POST", body: payload || {} }),
    postPrintCode: (payload) =>
      request("/api/add_defect/post_print_code", { method: "POST", body: payload || {} }),

    /** ── 疵点编辑 /api/edit_defect/*（对齐 artifical_edit_defect.html）── */
    getEditDefectParams: (lang) =>
      request("/api/edit_defect/get_params", {
        query: lang ? { lang: lang } : undefined,
      }),
    getEditDefects: (lang) =>
      request("/api/edit_defect/get_defects", {
        query: lang ? { lang: lang } : undefined,
      }),
    getEditDefectFileUrl: (filePath) => {
      if (!filePath) return "";
      const normalized = String(filePath).replace(/\\/g, "/");
      return apiPath(withQuery("/api/edit_defect/get_file", { path: normalized }));
    },
    postEditUpdateType: (payload) => {
      const p = payload || {};
      return request("/api/edit_defect/post_update_type", {
        method: "POST",
        body: {
          id: p.id != null ? p.id : p.defect_id,
          title: p.title || p.name || "",
          defectID: p.defectID != null ? p.defectID : p.defectId || "",
        },
      });
    },
    postEditDelete: (payload) => {
      const p = payload || {};
      const id = p.id != null ? p.id : p.defect_id;
      return request("/api/edit_defect/post_delete", {
        method: "POST",
        body: { id: id },
      });
    },
    postEditAdd: (payload) =>
      request("/api/edit_defect/post_add", { method: "POST", body: payload || {} }),

    /** 兼容旧名 → edit API */
    updateDefect: (payload) => SpxApi.postEditUpdateType(payload),
    deleteDefect: (payload) => {
      const p = payload || {};
      if (typeof p === "number" || typeof p === "string") return SpxApi.postEditDelete({ id: p });
      return SpxApi.postEditDelete(p);
    },

    /** 解析 get_params.defectParams → labels / groups（对齐 artifical_add_defect.html） */
    parseDefectParams(params) {
      const raw = unwrap(params) || params || {};
      const list = Array.isArray(raw.defectParams) ? raw.defectParams : [];
      const items = list
        .map((p) => {
          if (p == null) return null;
          if (typeof p === "string") {
            return { id: "", name: p, display: p, group: "", sampleImage: "", value: p };
          }
          const display = String(p.display || p.name || p.id || "").trim();
          const name = String(p.name || p.display || "").trim() || display;
          if (!display) return null;
          return {
            id: String(p.id || ""),
            name: name,
            display: display,
            group: String(p.group || p.category || ""),
            sampleImage: String(p.sampleImage || p.sample_image || "").trim(),
            value: display,
          };
        })
        .filter((p) => p && p.display);
      const labels = items.map((p) => p.display);
      const byGroup = new Map();
      items.forEach((p) => {
        const g = p.group || "";
        if (!byGroup.has(g)) byGroup.set(g, []);
        byGroup.get(g).push({
          code: p.id,
          name: p.display,
          sampleImage: p.sampleImage || "",
          value: p.value || p.display,
          id: p.id,
        });
      });
      const groups = Array.from(byGroup.keys()).map((g) => ({
        group: g || (labels.length ? "全部" : "All"),
        items: byGroup.get(g),
      }));
      return {
        items: items,
        labels: labels,
        groups: groups,
        resolution: Array.isArray(raw.resolutionParams) ? raw.resolutionParams : [],
        theme: raw.theme,
        lang: raw.lang,
        fabricWidth: num(raw.fabricWidth, 2200),
        isEnableTicket: !!raw.isEnableTicket,
        isEnableESCPrinter: !!raw.isEnableESCPrinter,
        isEnableImagePreview: raw.isEnableImagePreview === true || raw.isEnableImagePreview === 1
          || raw.isEnableImagePreview === "1" || raw.isEnableImagePreview === "true",
        raw: raw,
      };
    },

    /** 仅拉疵点类型参数（新建/编辑/辅助选择共用） */
    async loadDefectTypeParams(ctx, source) {
      const base = ctx || {};
      const lang = base.lang || "zh-CN";
      const fromEdit = source === "edit";
      let parsed = { items: [], labels: [], groups: [], isEnableImagePreview: false };
      try {
        const params = fromEdit
          ? await this.getEditDefectParams(lang)
          : await this.getAddDefectParams(lang);
        parsed = this.parseDefectParams(params);
      } catch (e) {
        console.warn("loadDefectTypeParams", e);
      }
      base.artificalLabels = parsed.labels;
      base.artificalLabelGroups = parsed.groups;
      base.artificalDefectParams = parsed.items;
      if (fromEdit) base.editDefectParams = parsed.items;
      if (!base.state) base.state = {};
      base.state.isEnableImagePreview = !!parsed.isEnableImagePreview;
      return base;
    },

    /** 辅助选择改类型：写回 DetectionResultQueue 队首项 */
    updateDetectionType: (payload) => {
      const p = payload || {};
      return request("/realtime/detection_data/update", {
        method: "POST",
        body: {
          index: p.index != null ? p.index : p.id,
          type: p.type || p.title || p.name || "",
          defectid: p.defectid != null ? p.defectid : (p.defectID || p.defectId || ""),
        },
      });
    },

    /** 开页：加载添加疵点参数（标签）+ 尝试拉拼图目录 */
    async loadAddDefectUi(ctx, imgType) {
      const base = ctx || {};
      const lang = base.lang || "zh-CN";
      let parsed = { items: [], labels: [], groups: [], resolution: [], fabricWidth: 2200 };
      try {
        const params = await this.getAddDefectParams(lang);
        parsed = this.parseDefectParams(params);
      } catch (e) {
        console.warn("getAddDefectParams", e);
      }
      base.artificalLabels = parsed.labels;
      base.artificalLabelGroups = parsed.groups;
      base.artificalDefectParams = parsed.items;
      if (!base.state) base.state = {};
      // park→openEmbed 复开会沿用 liveCtx；必须清掉上次框选/确认态，否则仍显示刚添加的 ROI
      base.state.artificalRois = [];
      base.state.artificalRoiId = null;
      base.state.artificalPendingRoi = null;
      base.state.artificalConfirm = null;
      base.state.artificalConfirmId = null;
      base.state.artificalLabelModal = false;
      base.state.artificalLabelFilter = "";
      base.state.artificalRoiSeq = 1;
      base.state.typePicker = { open: false, source: "", targetId: null, filter: "", pending: null };
      base.state.isEnableImagePreview = !!parsed.isEnableImagePreview;
      base.state.artificalImgType = imgType != null ? Number(imgType) : (base.state.artificalImgType || 0);
      base.state.artificalBoard = Object.assign({}, base.state.artificalBoard || {}, {
        fabricWidth: parsed.fabricWidth,
        resolution: parsed.resolution,
        imagePath: "",
        imageWidth: 0,
        simulated: true,
      });
      try {
        const pack = await this.getAddDefectImageList(base.state.artificalImgType);
        const body = pack && pack.data ? pack.data : null;
        const images = body && Array.isArray(body.images) ? body.images : [];
        base.state.artificalBoard.imagePath = pack.imagePath || "";
        base.state.artificalBoard.tileCount = images.length;
        base.state.artificalBoard.simulated = !images.length || body.success === false;
        if (body && body.totalWidth) {
          base.state.artificalBoard.imageWidth = Number(body.totalWidth) || 0;
        } else if (images.length && images[0] && images[0].w) {
          base.state.artificalBoard.imageWidth = Number(images[0].w) || 0;
        }
        if (body && body.totalHeight) {
          base.state.artificalBoard.totalHeight = Number(body.totalHeight) || 0;
        } else {
          let acc = 0;
          images.forEach((im) => { acc += Number(im && im.h) || 0; });
          base.state.artificalBoard.totalHeight = acc;
        }
        base.state.artificalBoard.tiles = images;
      } catch (e) {
        console.warn("getAddDefectImageList", e);
        base.state.artificalBoard.simulated = true;
      }
      return base;
    },

    /**
     * 疵点详情开页：用 /api/edit_defect/get_defects 补 localImgBase64
     *（realtime/realdefects 不含缩略图）
     */
    async loadDefectDetailUi(ctx) {
      const base = ctx || {};
      if (!base.state) base.state = {};
      const selectedId = base.state.selectedId;
      const lang = base.lang || "zh-CN";
      try {
        const data = await this.getEditDefects(lang);
        const raw = unwrap(data) || data || {};
        const flat = [];
        const groups = Array.isArray(raw.groups) ? raw.groups : [];
        groups.forEach((g) => {
          (g.defects || []).forEach((d) => flat.push(d));
        });
        if (!flat.length && Array.isArray(raw.mapDefects)) {
          raw.mapDefects.forEach((d) => flat.push(d));
        }
        const hit = flat.find((d) => Number(d && d.id) === Number(selectedId));
        if (hit) {
          const img = hit.localImgBase64 || "";
          const path = hit.defectImage || hit.remarks || "";
          base.state.defectDetailImage = img
            ? (String(img).indexOf("data:") === 0 ? String(img) : "data:image/png;base64," + img)
            : "";
          base.state.defectDetailPath = path ? String(path) : "";
          if (!Array.isArray(base.defects)) base.defects = [];
          let row = base.defects.find((d) => Number(d.id) === Number(selectedId));
          const wMm = Number(hit.xLength != null ? hit.xLength : hit.defectWidth) || 0;
          const lMm = Number(hit.yLength != null ? hit.yLength : hit.defectLength) || 0;
          if (!row) {
            row = {
              id: hit.id,
              defectId: hit.defectID || hit.DefectID || hit.defectId || "",
              title: hit.title || hit.Title || "",
              grade: hit.grade != null ? hit.grade : (hit.Grade != null ? hit.Grade : 1),
              x: Number(hit.x) || 0,
              y: Number(hit.y) || 0,
              width: wMm,
              length: lMm,
              sizeMm: Math.max(wMm, lMm),
            };
            base.defects.push(row);
          }
          row.localImgBase64 = img ? String(img).replace(/^data:image\/\w+;base64,/, "") : "";
          row.defectImage = path ? String(path) : row.defectImage || "";
          if (hit.title || hit.Title) row.title = hit.title || hit.Title;
          if (hit.grade != null || hit.Grade != null)
            row.grade = hit.grade != null ? hit.grade : hit.Grade;
          if (wMm > 0) row.width = wMm;
          if (lMm > 0) row.length = lMm;
          row.sizeMm = Math.max(Number(row.width) || 0, Number(row.length) || 0);
        } else {
          base.state.defectDetailImage = "";
        }
      } catch (e) {
        console.warn("loadDefectDetailUi", e);
        base.state.defectDetailImage = "";
      }
      return base;
    },

    /** 开页：加载编辑疵点列表 + 类型参数（对接 /api/edit_defect/*） */
    async loadEditDefectUi(ctx) {
      const base = ctx || {};
      const lang = base.lang || "zh-CN";
      if (!base.state) base.state = {};
      const preferId = base.state.editSelectedId != null
        ? base.state.editSelectedId
        : base.state.selectedId;
      // park 复开：列表会从 API 重拉；清掉确认框/类型选择残留，避免上次半截交互
      base.state.editConfirm = null;
      base.state.editPendingType = null;
      base.state.typePicker = { open: false, source: "", targetId: null, filter: "", pending: null };

      let parsed = { items: [], labels: [], groups: [], fabricWidth: 2200 };
      try {
        const params = await this.getEditDefectParams(lang);
        parsed = this.parseDefectParams(params);
      } catch (e) {
        console.warn("getEditDefectParams", e);
      }
      base.artificalLabels = parsed.labels;
      base.artificalLabelGroups = parsed.groups;
      base.editDefectParams = parsed.items;
      base.artificalDefectParams = parsed.items;
      base.state.isEnableImagePreview = !!parsed.isEnableImagePreview;

      let groups = [];
      let mapDefects = [];
      let flat = [];
      try {
        const data = await this.getEditDefects(lang);
        const raw = unwrap(data) || data || {};
        groups = Array.isArray(raw.groups) ? raw.groups : [];
        mapDefects = Array.isArray(raw.mapDefects) ? raw.mapDefects : [];
        groups.forEach((g) => {
          const yHead = g.yHead != null ? g.yHead : null;
          (g.defects || []).forEach((d) => {
            const lengthMm = Number(d.yLength != null ? d.yLength : d.defectLength) || 0;
            const widthMm = Number(d.xLength != null ? d.xLength : d.defectWidth) || 0;
            flat.push({
              id: d.id,
              defectID: d.defectID || d.DefectID || "",
              title: d.title || d.Title || "",
              titleRaw: d.titleRaw || d.title || "",
              grade: d.grade || d.Grade || "I",
              x: Number(d.x) || 0,
              y: Number(d.y) || 0,
              xMm: Number(d.x) || 0,
              yMm: Number(d.y) || 0,
              xLength: Number(d.xLength) || widthMm,
              yLength: Number(d.yLength) || lengthMm,
              defectLength: Number(d.defectLength) || lengthMm,
              defectWidth: Number(d.defectWidth) || widthMm,
              lengthMm: lengthMm,
              widthMm: widthMm,
              areaMm2: Number(d.area != null ? d.area : (lengthMm * widthMm)) || 0,
              desc: d.remarks || d.desc || "",
              remarks: d.remarks || "",
              defectImage: d.defectImage || "",
              localImgBase64: d.localImgBase64 || "",
              yHead: d.yHead != null ? d.yHead : yHead,
              score: Number(d.score) || 0,
            });
          });
        });
        if (!flat.length && mapDefects.length) {
          flat = mapDefects.map((d) => ({
            id: d.id,
            title: d.title || "",
            titleRaw: d.title || "",
            defectID: d.defectID || "",
            xMm: Number(d.x) || 0,
            yMm: Number(d.y) || 0,
            x: Number(d.x) || 0,
            y: Number(d.y) || 0,
            lengthMm: 20,
            widthMm: 20,
            areaMm2: 400,
            grade: "I",
            desc: "",
            localImgBase64: "",
          }));
        }
      } catch (e) {
        console.warn("getEditDefects", e);
      }

      base.editGroups = groups;
      base.editMapDefects = mapDefects;
      base.state.editDefects = flat;
      // 优先沿用 URL/主界面选中；否则默认第一项
      if (flat.length) {
        const hit = preferId != null
          ? flat.find((d) => Number(d.id) === Number(preferId))
          : null;
        base.state.editSelectedId = hit ? hit.id : flat[0].id;
        base.state.selectedId = base.state.editSelectedId;
      } else {
        base.state.editSelectedId = null;
      }
      // 编辑页 defects 必须带完整 API 字段，供保存/缩略图使用
      base.defects = flat.slice();
      return base;
    },

    getAdvancedSettings: () => request("/settings/advanced"),
    async getSettingsCatalogJsonFallback() {
      const candidates = [
        url("/customuiv3/spacex-settings-catalog.json"),
        url("/configs/settings_catalog.json"),
        "./spacex-settings-catalog.json",
        "../spacex-settings-catalog.json",
      ];
      for (let i = 0; i < candidates.length; i++) {
        try {
          const res = await fetch(candidates[i], { cache: "no-store", credentials: "same-origin" });
          if (!res.ok) continue;
          const data = await res.json();
          if (data && Array.isArray(data.groups)) {
            data.source = data.source || "json-fallback";
            data.ready = false;
            return data;
          }
        } catch (_) { /* try next */ }
      }
      return null;
    },
    /**
     * 设置分类目录：优先 /settings/catalog（sys_SetCategory + sys_SetValue 元数据），
     * 未灌库时回退 configs/settings_catalog.json。
     * @param {{admin?:boolean, machine?: number|string}} [opts]
     */
    async getSettingsCatalog(opts) {
      const o = opts || {};
      try {
        const q = {};
        if (o.admin === false) q.admin = "0";
        else if (o.admin === true) q.admin = "1";
        if (o.machine != null && o.machine !== "") q.machine = String(o.machine);
        const fromDb = await request("/settings/catalog", { query: q });
        if (fromDb && fromDb.ready && Array.isArray(fromDb.groups) && fromDb.groups.length)
          return fromDb;
      } catch (e) {
        console.warn("getSettingsCatalog db", e);
      }
      return this.getSettingsCatalogJsonFallback();
    },
    /**
     * 系统参数 → { key: value }。
     * /settings/syssettings 是 SystemSetting::toJson() 的扁平对象；
     * /settings/advanced 是 sys_SetValue 行数组。
     */
    parseAdvancedSettingsMap(data) {
      const map = {};
      const put = (key, value) => {
        if (key == null || key === "") return;
        map[String(key)] = value == null ? "" : String(value);
      };
      let rows = data;
      if (rows && !Array.isArray(rows) && Array.isArray(rows.data)) rows = rows.data;
      if (Array.isArray(rows)) {
        rows.forEach((row) => {
          if (!row) return;
          const key = row.KeyName != null ? row.KeyName : row.keyName;
          const value = row.KeyValue != null ? row.KeyValue : row.keyValue;
          put(key, value);
        });
        return map;
      }
      if (rows && typeof rows === "object") {
        Object.keys(rows).forEach((k) => {
          if (k === "success" || k === "error" || k === "msg" || k === "message") return;
          const v = rows[k];
          if (v != null && typeof v === "object") return;
          put(k, v);
        });
      }
      return map;
    },
    /** sys_SetValue 行 → { key: { IsVisible, DisplayIndex, Remark, ... } } */
    parseAdvancedSettingsMeta(data) {
      const meta = {};
      let rows = data;
      if (rows && !Array.isArray(rows) && Array.isArray(rows.data)) rows = rows.data;
      if (!Array.isArray(rows)) return meta;
      rows.forEach((row) => {
        if (!row) return;
        const key = row.KeyName != null ? row.KeyName : row.keyName;
        if (key == null || key === "") return;
        const vis = row.IsVisible != null ? row.IsVisible : row.isVisible;
        const idx = row.DisplayIndex != null ? row.DisplayIndex : row.displayIndex;
        meta[String(key)] = {
          IsVisible: vis == null ? 1 : vis,
          DisplayIndex: idx == null ? null : idx,
          Remark: row.Remark != null ? row.Remark : row.Reamrk != null ? row.Reamrk : "",
          DescZh: row.DescZh != null ? row.DescZh : row.descZh != null ? row.descZh : "",
          DescEn: row.DescEn != null ? row.DescEn : row.descEn != null ? row.descEn : "",
          DescVi: row.DescVi != null ? row.DescVi : row.descVi != null ? row.descVi : "",
          DescPt: row.DescPt != null ? row.DescPt : row.descPt != null ? row.descPt : "",
          DescDe: row.DescDe != null ? row.DescDe : row.descDe != null ? row.descDe : "",
          IsEnabled: row.IsEnabled != null ? row.IsEnabled : row.isEnabled,
          KeyValue: row.KeyValue != null ? row.KeyValue : row.keyValue,
        };
      });
      return meta;
    },
    /** 幅宽弹窗实际用到的设置键（勿整表 /settings/advanced） */
    WIDTH_SENSOR_SETTING_KEYS: [
      "IsEnableImageWidth",
      "IsEnableWidthDetectorEdge",
      "IsEnabledShowEdge",
      "IsEnabledPinhole",
      "DistanceToLeftEdge",
      "DistanceToRightEdge",
      "DetectEdgeMode",
    ],

    /**
     * 幅宽弹窗：只取 WIDTH_SENSOR_SETTING_KEYS（原生快照 → 缺键再 /settings/advanced/get）
     * 禁止走 loadSystemSettingsUi：会整表 syssettings + advanced + catalog。
     */
    async ensureWidthSensorData(ctx) {
      const out = Object.assign({}, ctx || {});
      if (!out.state) out.state = {};
      const keys = this.WIDTH_SENSOR_SETTING_KEYS || [];
      const map = {};
      const take = (src) => {
        if (!src || typeof src !== "object") return;
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          if (map[k] != null) continue;
          if (src[k] == null) continue;
          map[k] = String(src[k]);
        }
      };
      take(out.settingsValues);
      try {
        const native = global.__spxNativeLive;
        if (native && native.settingsValues) take(native.settingsValues);
      } catch (_) { /* ignore */ }

      const missing = keys.filter((k) => map[k] == null);
      if (missing.length) {
        const rows = await Promise.all(
          missing.map((k) =>
            request("/settings/advanced/get", { query: { key: k } }).catch(() => null)
          )
        );
        for (let i = 0; i < missing.length; i++) {
          const raw = rows[i];
          const row = raw && raw.data && typeof raw.data === "object" ? raw.data : raw;
          if (!row || row.success === false) continue;
          const key = row.KeyName != null ? row.KeyName : row.keyName != null ? row.keyName : missing[i];
          const val = row.KeyValue != null ? row.KeyValue : row.keyValue;
          if (key != null && val != null) map[String(key)] = String(val);
        }
      }

      out.settingsValues = Object.assign({}, out.settingsValues || {}, map);
      out.settingsLoaded = keys.some((k) => out.settingsValues[k] != null);
      return out;
    },

    /** 系统设置弹窗：Qt 快照作底，始终再拉 /settings/syssettings 覆盖；并用 /settings/advanced 取表元数据 */
    async loadSystemSettingsUi(base) {
      const ctx = Object.assign({}, base || {});
      let map = {};
      let meta = {};
      // 1) 原生快照（可能滞后或曾被损坏，仅作底稿）
      try {
        const native = global.__spxNativeLive;
        if (native && native.settingsValues && typeof native.settingsValues === "object")
          map = this.parseAdvancedSettingsMap(native.settingsValues);
        if (native && native.settingsMeta && typeof native.settingsMeta === "object")
          meta = Object.assign({}, meta, native.settingsMeta);
      } catch (e) {
        console.warn("native settingsValues", e);
      }
      // 2) 始终刷新内存表（权威）；勿因 native 已有少量键就跳过
      try {
        const fromSys = this.parseAdvancedSettingsMap(await this.getSysSettings());
        if (Object.keys(fromSys).length)
          map = Object.assign({}, map, fromSys);
      } catch (e) {
        console.warn("getSysSettings", e);
      }
      // 3) 整表 /settings/advanced：补值 + IsVisible/DisplayIndex（db_sys_setvalue）
      try {
        const advanced = await this.getAdvancedSettings();
        const fromAdv = this.parseAdvancedSettingsMap(advanced);
        if (Object.keys(fromAdv).length)
          map = Object.assign({}, map, fromAdv);
        const fromMeta = this.parseAdvancedSettingsMeta(advanced);
        if (Object.keys(fromMeta).length)
          meta = Object.assign({}, meta, fromMeta);
      } catch (e) {
        console.warn("getAdvancedSettings", e);
      }
      // 4) 分类/分组：优先库表 /settings/catalog（按管理员/机型过滤），否则 JSON
      try {
        const isAdmin = !!(ctx.about && ctx.about.isAdmin);
        let machine = null;
        if (map.MachineProject != null && map.MachineProject !== "") machine = map.MachineProject;
        else if (ctx.about && ctx.about.machineProject != null) machine = ctx.about.machineProject;
        const catDoc = await this.getSettingsCatalog({ admin: isAdmin, machine: machine });
        if (catDoc && Array.isArray(catDoc.groups) && catDoc.groups.length) {
          const hasMissingDesc = catDoc.groups.some((g) =>
            (g.items || []).some((it) => it && it.key && (!it.descZh || !it.descEn))
          );
          if (
            catDoc.source === "json-fallback" &&
            global.SpxSettingsCatalog &&
            typeof global.SpxSettingsCatalog.setDefaultDescGroups === "function"
          ) {
            global.SpxSettingsCatalog.setDefaultDescGroups(catDoc.groups);
          } else if (catDoc.source !== "json-fallback" && hasMissingDesc) {
            try {
              const fbDoc = await this.getSettingsCatalogJsonFallback();
              if (fbDoc && Array.isArray(fbDoc.groups)) {
                if (
                  global.SpxSettingsCatalog &&
                  typeof global.SpxSettingsCatalog.setDefaultDescGroups === "function"
                ) {
                  global.SpxSettingsCatalog.setDefaultDescGroups(fbDoc.groups);
                }
                const descByKey = Object.create(null);
                fbDoc.groups.forEach((g) => {
                  (g.items || []).forEach((it) => {
                    if (it && it.key) descByKey[String(it.key)] = it;
                  });
                });
                catDoc.groups.forEach((g) => {
                  (g.items || []).forEach((it) => {
                    const src = it && it.key ? descByKey[String(it.key)] : null;
                    if (!src) return;
                    if (!it.descZh && src.descZh) it.descZh = src.descZh;
                    if (!it.descEn && src.descEn) it.descEn = src.descEn;
                    if (!it.descVi && src.descVi) it.descVi = src.descVi;
                    if (!it.descPt && src.descPt) it.descPt = src.descPt;
                    if (!it.descDe && src.descDe) it.descDe = src.descDe;
                  });
                });
              }
            } catch (_) { /* ignore */ }
          }
          ctx.settingsCatalog = catDoc.groups;
          ctx.settingsCatalogSource = catDoc.source || "";
          ctx.settingsCatalogFromDb = !!catDoc.ready;
          if (global.SpxSettingsCatalog) {
            global.SpxSettingsCatalog.GROUPS = catDoc.groups;
            if (typeof global.SpxSettingsCatalog.setDefaultDescGroups === "function")
              global.SpxSettingsCatalog.setDefaultDescGroups(catDoc.groups);
            if (Array.isArray(catDoc.operatorKeys))
              global.SpxSettingsCatalog.OPERATOR_KEYS = catDoc.operatorKeys.slice();
          }
        }
      } catch (e) {
        console.warn("getSettingsCatalog", e);
      }
      ctx.settingsValues = map;
      ctx.settingsMeta = meta;
      ctx.settingsLoaded = Object.keys(map).length > 0;
      if (ctx.settingsValues.CurrentLanguage) {
        const L = String(ctx.settingsValues.CurrentLanguage).replace("_", "-");
        ctx.lang = L.indexOf("zh") === 0 ? "zh-CN" : L;
      }
      return ctx;
    },
    /** advanced/set 用 key/val query；只提交相对已加载值有变化的键 */
    updateAdvancedSettings: (payload, baseline) => {
      const p = payload || {};
      if (p.key != null) {
        const q = {
          key: p.key,
          val: p.val,
          source: p.source || "CustomUIV3",
        };
        if (p.remark != null && p.remark !== "") q.remark = p.remark;
        return postQuery("/settings/advanced/set", q);
      }
      const base = baseline || null;
      const keys = Object.keys(p).filter((k) => {
        if (!base) return true;
        if (!Object.prototype.hasOwnProperty.call(base, k)) return true;
        return String(base[k]) !== String(p[k]);
      });
      const jobs = keys.map((k) => postQuery("/settings/advanced/set", { key: k, val: p[k], source: "CustomUIV3" }));
      return Promise.all(jobs);
    },
    reloadSettings: () => request("/settings/reload"),
    getSysSettings: () => request("/settings/syssettings"),

    /** 布种列表 → /settings/cloths */
    getCloths: () => request("/settings/cloths"),
    /** 新增布种名称 → POST /settings/cloths/add?clothname=&isdefault= */
    addCloth: (clothname, isdefault) =>
      postQuery("/settings/cloths/add", {
        clothname: clothname,
        isdefault: isdefault != null ? isdefault : 0,
      }),
    /** 修改布种名称 → POST /settings/cloths/update */
    updateCloth: (clothid, clothname, isdefault) =>
      postQuery("/settings/cloths/update", {
        clothid: clothid,
        clothname: clothname,
        isdefault: isdefault != null ? isdefault : 0,
      }),
    /**
     * 疵点设置：GET /settings/defectsettings/list
     * 传 clothType 时会切换 SelectedCloth 并返回该布种参数（对齐 v1_defectsettings.html）
     */
    getDefectSettings: (clothType) =>
      request("/settings/defectsettings/list", {
        query: clothType != null && String(clothType) !== "" ? { clothType: clothType } : undefined,
      }),
    /** 仅切换布种：POST update?clothType= */
    selectDefectCloth: (clothType) => postQuery("/settings/defectsettings/update", { clothType: clothType }),
    /** 单条疵点参数写回 */
    updateDefectSetting: (payload) => {
      const p = payload || {};
      return postQuery("/settings/defectsettings/update", {
        defectid: p.defectid,
        name: p.name != null ? p.name : "",
        isdefaultcheck: p.isdefaultcheck,
        precision: p.precision,
        xminimumsize: p.xminimumsize,
        xmaximumsize: p.xmaximumsize,
        yminimumsize: p.yminimumsize,
        ymaximumsize: p.ymaximumsize,
        isautoticket: p.isautoticket,
        clothid: p.clothid,
      });
    },
    refreshDefectSettings: () => request("/settings/defectsettings/refresh"),
    /** 重置当前布种疵点参数为默认值（需管理员密码）：POST /settings/defectsettings/reset */
    resetDefectSettings: (clothId, password) => {
      const q = { password: password != null ? String(password) : "" };
      if (clothId != null && String(clothId) !== "") q.clothID = clothId;
      return postQuery("/settings/defectsettings/reset", q);
    },

    /** 疵点类型目录：GET /settings/defects（含 IsDefaultCheck / CustomerName） */
    getDefectCatalog: () => request("/settings/defects"),
    /** 更新疵点类型启动启用 / 客户名称：POST /settings/defects/update */
    updateDefectType: (payload) => {
      const p = payload || {};
      return postQuery("/settings/defects/update", {
        defectid: p.defectid,
        name: p.name != null ? p.name : "",
        isdefaultcheck: p.isdefaultcheck,
        customername: p.customername != null ? p.customername : "",
      });
    },

    /** DefectSetting::toJson → 表格行 */
    parseDefectSettingsPayload(data) {
      const raw = unwrap(data) || {};
      const clothRaw = pick(raw, ["ClothID", "clothId", "clothid"], null);
      const clothId = clothRaw == null || clothRaw === "" ? null : num(clothRaw, null);
      const clothName = String(pick(raw, ["ClothName", "clothName", "clothname"], "") || "");
      const defects = [];
      Object.keys(raw).forEach((key) => {
        if (
          key === "ClothID" ||
          key === "ClothName" ||
          key === "clothId" ||
          key === "clothName" ||
          key === "lang" ||
          key === "success"
        )
          return;
        const values = raw[key];
        if (!Array.isArray(values) || values.length < 8) return;
        defects.push({
          id: key,
          name: String(values[0] != null ? values[0] : ""),
          on: Number(values[1]) === 1,
          prec: num(values[2], 0),
          minX: num(values[3], 0),
          maxX: num(values[4], 0),
          minY: num(values[5], 0),
          maxY: num(values[6], 0),
          auto: Number(values[7]) === 1,
        });
      });
      defects.sort((a, b) => num(a.id, 0) - num(b.id, 0));
      return { clothId: clothId, clothName: clothName, defects: defects };
    },

    mapClothOption(c) {
      if (!c) return null;
      const id = pick(c, ["ClothID", "clothId", "id"], "");
      let name = String(pick(c, ["ClothName", "clothName", "name"], "") || "");
      if (name === "__default__") name = "默认方案";
      return {
        id: id,
        name: name || ("ID " + id),
        isDefault: !!(c.ISDefault || c.isDefault || c.isdefault),
      };
    },

    /**
     * 拉布种 + 当前疵点参数写入 ctx.defectSettingsUi（供 buildDefectSettings）
     * @param {object} ctx
     * @param {string|number=} clothType 指定布种则切换并加载；空则读当前 SelectedCloth
     * @param {{skipCloths?:boolean}=} opts skipCloths=true 时复用已有布种列表（快速切 Tab 用，减 SQLite 压力）
     */
    async loadDefectSettingsUi(ctx, clothType, opts) {
      const base = ctx || {};
      const skipCloths = !!(opts && opts.skipCloths);
      const prevUi = base.defectSettingsUi || {};
      const requestedCloth =
        clothType != null && String(clothType) !== "" ? String(clothType) : "";
      // 先清掉旧 defects，避免切换失败/解析空时仍显示上一布种数据
      base.defectSettingsUi = Object.assign({}, prevUi, {
        loaded: false,
        defects: [],
        clothId: requestedCloth !== "" ? requestedCloth : prevUi.clothId,
      });
      let cloths = [];
      if (skipCloths && Array.isArray(prevUi.cloths) && prevUi.cloths.length) {
        cloths = prevUi.cloths.slice();
      } else {
        try {
          const clothsRaw = await this.getCloths();
          const list = Array.isArray(clothsRaw)
            ? clothsRaw
            : (clothsRaw && (clothsRaw.data || clothsRaw.list)) || [];
          cloths = (Array.isArray(list) ? list : []).map((c) => this.mapClothOption(c)).filter(Boolean);
        } catch (e) {
          console.warn("getCloths", e);
          cloths = Array.isArray(prevUi.cloths) ? prevUi.cloths : [];
        }
      }

      let parsed = { clothId: null, clothName: "", defects: [] };
      let loadError = "";
      try {
        // 切布种：对齐 v1_defectsettings，用 POST update?clothType=（会写 SelectedCloth + LoadAllPara + 返回该布种参数）
        // 仅刷新当前：GET list
        let settingsRaw;
        if (requestedCloth !== "") {
          settingsRaw = await this.selectDefectCloth(requestedCloth);
        } else {
          settingsRaw = await this.getDefectSettings();
        }
        parsed = this.parseDefectSettingsPayload(settingsRaw);
      } catch (e) {
        console.warn("getDefectSettings/selectDefectCloth", e);
        loadError = (e && e.message) || String(e);
      }

      // ClothID=0 是合法「默认方案」，不能用 !clothId 判断
      let clothId = parsed.clothId;
      if (clothId == null || clothId === "") {
        if (requestedCloth !== "") clothId = requestedCloth;
        else if (cloths.length) {
          const def = cloths.find((c) => c.isDefault) || cloths[0];
          clothId = def ? def.id : 0;
        } else {
          clothId = 0;
        }
      }

      base.defectSettingsUi = {
        clothId: clothId,
        clothName: parsed.clothName,
        cloths: cloths,
        defects: Array.isArray(parsed.defects) ? parsed.defects : [],
        loaded: true,
        error: loadError,
      };
      if (base.sheet) {
        const sel = cloths.find((c) => String(c.id) === String(clothId));
        if (sel && sel.name) base.sheet.fabricName = sel.name;
        else if (parsed.clothName) base.sheet.fabricName = parsed.clothName;
      }
      return base;
    },

    /** 从疵点设置表格 DOM 收集待保存行 */
    collectDefectSettingsFromDom() {
      const clothEl = document.getElementById("popDefectCloth");
      const clothId = clothEl ? String(clothEl.value || "").trim() : "";
      const rows = [];
      document.querySelectorAll("tr[data-defect-id]").forEach((tr) => {
        const id = tr.getAttribute("data-defect-id");
        if (id == null || id === "") return;
        const name = tr.getAttribute("data-name") || "";
        const onEl = document.getElementById("popDefOn" + id);
        const autoEl = document.getElementById("popDefAuto" + id);
        const precEl = document.getElementById("popDefPrec" + id);
        const minXEl = document.getElementById("popDefMinX" + id);
        const maxXEl = document.getElementById("popDefMaxX" + id);
        const minYEl = document.getElementById("popDefMinY" + id);
        const maxYEl = document.getElementById("popDefMaxY" + id);
        rows.push({
          defectid: id,
          name: name,
          isdefaultcheck: onEl && onEl.checked ? 1 : 0,
          precision: precEl ? precEl.value : 0,
          xminimumsize: minXEl ? minXEl.value : 0,
          xmaximumsize: maxXEl ? maxXEl.value : 0,
          yminimumsize: minYEl ? minYEl.value : 0,
          ymaximumsize: maxYEl ? maxYEl.value : 0,
          isautoticket: autoEl && autoEl.checked ? 1 : 0,
          clothid: clothId,
        });
      });
      return { clothId: clothId, rows: rows };
    },

    async saveDefectSettingsFromDom() {
      const collected = this.collectDefectSettingsFromDom();
      if (!collected.rows.length) return { ok: 0, fail: 0 };
      let ok = 0;
      let fail = 0;
      for (let i = 0; i < collected.rows.length; i++) {
        try {
          await this.updateDefectSetting(collected.rows[i]);
          ok++;
        } catch (e) {
          console.warn("updateDefectSetting", collected.rows[i].defectid, e);
          fail++;
        }
      }
      return { ok: ok, fail: fail, clothId: collected.clothId };
    },

    getPlcFastSetting: () => request("/plc/fastsetting"),
    setMotorSpeed: (value) => postQuery("/plc/motor/speed", { value: value }),
    setFabricTension: (value) => postQuery("/plc/tension/fabric", { value: value }),
    setRollTension: (value) => postQuery("/plc/tension/roll", { value: value }),
    setSwingTension: (value) => postQuery("/plc/tension/swing", { value: value }),
    /** id=1..4；color 可选，写入 SelectedColor（对齐 bfslightfast / ApiPLC） */
    setLightBrightness: (id, value, color) => {
      const q = { id: id, value: value };
      if (color != null && String(color) !== "") q.color = String(color);
      return postQuery("/plc/light/brightness", q);
    },
    /**
     * 解析自动调光成对开关（Mode && EnableLightSet）
     * 返回 { auto, auto1, auto2, mode1, mode2, set1, set2 }
     */
    parseLightAutoFlags(map) {
      const m = map || {};
      const mode1 = num(m.IsAutoAdjustBrightnessMode, 0);
      const mode2 = num(m.IsAutoAdjustBrightnessMode2, 0);
      const set1 = num(m.IsEnableLightSet, 0);
      const set2 = num(m.IsEnableLightSet2, 0);
      const auto1 = mode1 !== 0 && set1 !== 0;
      const auto2 = mode2 !== 0 && set2 !== 0;
      return { auto: auto1 || auto2, auto1: auto1, auto2: auto2, mode1: mode1, mode2: mode2, set1: set1, set2: set2 };
    },
    /** 从 DB/高级设置读取自动调光四键（开页与写后回读） */
    async fetchLightAutoFlags() {
      try {
        const [modeRaw, setRaw] = await Promise.all([
          request("/settings/advanced", { query: { filter: "IsAutoAdjustBrightnessMode" } }).catch(() => null),
          request("/settings/advanced", { query: { filter: "IsEnableLightSet" } }).catch(() => null),
        ]);
        const map = Object.assign(
          {},
          this.parseAdvancedSettingsMap(modeRaw),
          this.parseAdvancedSettingsMap(setRaw)
        );
        return this.parseLightAutoFlags(map);
      } catch (_) {
        return this.parseLightAutoFlags({});
      }
    },
    /**
     * 光源弹窗顶部「自动调光」：对齐 DetectionSetting 总开关
     * 同步四键 IsAutoAdjustBrightnessMode(2) + IsEnableLightSet(2)
     * 开启时保留已有 Mode（1/2），为 0 则写 1
     * 写成功后立即乐观返回 { auto: on }，避免 DB 回读滞后把开关拨回去
     */
    async setLightAutoAdjust(enabled) {
      const on = !!enabled;
      let mode1 = 1;
      let mode2 = 1;
      if (on) {
        const cur = await this.fetchLightAutoFlags();
        if (cur.mode1 > 0) mode1 = cur.mode1;
        if (cur.mode2 > 0) mode2 = cur.mode2;
      }
      const jobs = [
        postQuery("/settings/advanced/set", {
          key: "IsAutoAdjustBrightnessMode",
          val: on ? mode1 : 0,
          source: "CustomUIV3",
        }),
        postQuery("/settings/advanced/set", {
          key: "IsEnableLightSet",
          val: on ? 1 : 0,
          source: "CustomUIV3",
        }),
        postQuery("/settings/advanced/set", {
          key: "IsAutoAdjustBrightnessMode2",
          val: on ? mode2 : 0,
          source: "CustomUIV3",
        }),
        postQuery("/settings/advanced/set", {
          key: "IsEnableLightSet2",
          val: on ? 1 : 0,
          source: "CustomUIV3",
        }),
      ];
      await Promise.all(jobs);
      return {
        auto: on,
        auto1: on,
        auto2: on,
        mode1: on ? mode1 : 0,
        mode2: on ? mode2 : 0,
        set1: on ? 1 : 0,
        set2: on ? 1 : 0,
      };
    },
    /** PLCTest 命令（Start/Stop/…） */
    plcCommand: (command) => request("/plc/command", { query: { command: command } }),
    /** PLC 寄存器批量读取 */
    getPlcRegs: () => request("/plc/regs"),
    /** PLC 寄存器写入（float/short/int） */
    setPlcReg: (addr, value, type) =>
      request("/plc/reg/set", { query: { addr: addr, value: value, type: type || "float" } }),
    /** PLC 位写入 */
    setPlcBit: (addr, value, bit, type) =>
      request("/plc/bit/set", {
        query: { addr: addr, value: value, type: type || "do", bit: bit },
      }),
    /** PLCTest 命名参数写入 */
    setPlcTestParam: (name, value) => postQuery("/plc/plctest/param", { name: name, value: value }),

    setWeight: (weight, weightType) =>
      postQuery("/realtime/weight/set", { weight: weight, weight_type: weightType || "gross" }),
    weightConfirm: () => postQuery("/realtime/weight/confirm", {}),
    weightCancel: () => postQuery("/realtime/weight/cancel", {}),

    /** noclothalarm 必填：true=无布/断布确认，false=清除无布标记 */
    noclothConfirm: (isNoCloth) =>
      postQuery("/realtime/nocloth_alarm/confirm", {
        noclothalarm: isNoCloth === false || isNoCloth === 0 || isNoCloth === "0" || isNoCloth === "false" ? "false" : "true",
      }),
    noclothCancel: () => postQuery("/realtime/nocloth_alarm/cancel", {}),
    getColorAlarm: () => request("/realtime/coloralarm/get"),
    getSystemInfo: () => request("/system/info"),

    /**
     * 贴标辅助选择：从 DetectionResultQueue 队首拉批次
     * - aidedDefectsAll：全量（含过滤 isvalid=0）
     * - aidedDefects：按 aidedShowAll 过滤后的可见列表（默认仅有效）
     * - 默认不选中任何疵点（对齐现场操作：需手动点选后再贴标）
     * - 顶条主图优先 yImageFile（对齐 V1 setDetectImage），再回退 detectionimage
     */
    async loadAidedDefectsUi(ctx) {
      const out = Object.assign({}, ctx || {});
      out.state = Object.assign({}, out.state || {});
      // 复开时清掉上次贴标中残留，避免确认按钮一直 disabled
      out.state.aidedBusy = false;
      if (out.state.aidedShowAll == null) out.state.aidedShowAll = false;
      try {
        await this.loadDefectTypeParams(out, "add");
      } catch (e) {
        console.warn("loadDefectTypeParams aided", e);
      }
      let raw = [];
      try {
        const data = await this.getDetectionData();
        raw = Array.isArray(data) ? data : (data && (data.data || data.list)) || [];
      } catch (e) {
        console.warn("getDetectionData", e);
        raw = [];
      }
      out.aidedDefectsAll = (Array.isArray(raw) ? raw : []).map((d, i) => {
        const idx = num(pick(d, ["index", "id"], i + 1), i + 1);
        const ignored = !!pick(d, ["is_ignore", "isIgnore"], false);
        const valid = Number(pick(d, ["isvalid", "isValid"], 1));
        const filtertype = num(pick(d, ["filtertype", "filterType"], 0), 0);
        const filtered = valid === 0 || filtertype > 0;
        const title = String(pick(d, ["type", "defectid", "title"], "") || ("#" + idx));
        const img = pick(d, ["localimg", "thumb", "image"], "");
        const scoreRaw = pick(d, ["score", "grade"], "");
        const scoreNum = Number(scoreRaw);
        const scorePct = Number.isFinite(scoreNum)
          ? (scoreNum <= 1 ? Math.round(scoreNum * 100) + "%" : String(scoreRaw))
          : String(scoreRaw || "");
        const yImageFile = String(pick(d, ["yImageFile", "yimagefile", "originImageRef"], "") || "");
        return {
          id: idx,
          title: title,
          defectId: String(pick(d, ["defectid", "defectID", "DefectID"], "") || ""),
          x: Math.round(num(pick(d, ["tx", "x"], 0), 0)),
          y: Math.round(num(pick(d, ["ty", "y"], 0), 0)),
          imagex: num(pick(d, ["imagex", "imageX"], 0), 0),
          imagew: num(pick(d, ["imagew", "imageW", "clothwidth"], 0), 0),
          line: num(pick(d, ["line"], 0), 0),
          grade: scorePct,
          filtered: filtered,
          recommend: !filtered && !ignored,
          // 默认不选中；过滤/忽略仅作推荐标记
          selected: false,
          yImageFile: yImageFile,
          thumb: img ? (String(img).indexOf("data:") === 0 ? img : "data:image/png;base64," + img) : "",
        };
      });
      // 一律按疵点 X 升序（多路线也不按 line 分组）
      if (out.aidedDefectsAll.length > 1) {
        out.aidedDefectsAll.sort((a, b) => {
          if (a.x !== b.x) return a.x - b.x;
          return Number(a.id) - Number(b.id);
        });
      }
      out.aidedDefects = out.state.aidedShowAll
        ? out.aidedDefectsAll.slice()
        : out.aidedDefectsAll.filter((c) => !c.filtered);

      // 顶条全图：优先疵点 yImageFile（V1 同源），再 detectionimage
      if (out.aidedMainImageUrl && String(out.aidedMainImageUrl).indexOf("blob:") === 0) {
        try { URL.revokeObjectURL(out.aidedMainImageUrl); } catch (_) { /* ignore */ }
      }
      out.aidedMainImageUrl = "";
      out.aidedMainImagePath = "";
      const pathCandidates = [];
      out.aidedDefectsAll.forEach((c) => {
        const p = c && c.yImageFile ? String(c.yImageFile).trim() : "";
        if (p && pathCandidates.indexOf(p) < 0) pathCandidates.push(p);
      });
      // 先探测 yImageFile 是否可取；404/失败则回退 detectionimage，避免顶条裂图
      for (let i = 0; i < pathCandidates.length; i++) {
        const url = this.getAddDefectFileUrl(pathCandidates[i]);
        if (!url) continue;
        try {
          const probe = await fetch(url, { method: "GET", credentials: "same-origin", cache: "no-store" });
          if (!probe.ok) continue;
          const blob = await probe.blob();
          if (!blob || blob.size < 64) continue;
          // get_file 缺失时返回黑底占位图；仍可用，但优先真实文件
          out.aidedMainImageUrl = URL.createObjectURL(blob);
          out.aidedMainImagePath = pathCandidates[i];
          break;
        } catch (e) {
          console.warn("aided yImageFile probe", pathCandidates[i], e);
        }
      }
      if (!out.aidedMainImageUrl) {
        try {
          out.aidedMainImageUrl = await this.getDetectionImageUrl();
        } catch (e) {
          console.warn("getDetectionImageUrl", e);
          out.aidedMainImageUrl = "";
        }
      }
      return out;
    },

    /**
     * 合并 Qt/SharedMemory 直推快照（无 HTTP）。
     * 由 SpxPopupHost 注入 window.__spxNativeLive，供弹窗定时刷新。
     */
    mergeNativeLive(ctx, snap, opts) {
      if (!ctx || !snap || typeof snap !== "object") return ctx || {};
      const options = opts || {};
      // 编辑/新增工具页：禁止用 HUD 瘦疵点列表冲掉 API 完整字段（localImgBase64/defectID）
      const protectEdit = !!options.protectEdit;
      const out = ctx;
      out.state = Object.assign({}, out.state || {});
      out.sheet = Object.assign({}, out.sheet || {});
      out.about = Object.assign({}, out.about || {});
      const st = snap.state || {};
      Object.keys(st).forEach((k) => {
        if (st[k] == null) return;
        // 保留编辑页本地状态
        if (protectEdit && (k === "editDefects" || k === "editSelectedId" || k === "editConfirm"
            || k === "artificalRois" || k === "artificalBoard" || k === "artificalRoiId"
            || k === "defectDetailImage" || k === "defectDetailPath"))
          return;
        // 光源弹窗刚切换自动调光：短时保护，避免 Qt 快照旧值把开关拨回去
        if (k === "lightAuto" && Number(out.state.lightAutoStickyUntil) > Date.now())
          return;
        // 主界面快照的 plc 只有门幅/左右边。整份替换会清掉放卷页刚拉到的编码器、速度、张力。
        if (k === "plc" && st.plc && typeof st.plc === "object"
            && out.state.plc && typeof out.state.plc === "object") {
          const incoming = st.plc;
          const hasFull = incoming.is_connected != null || incoming.encoder != null
            || incoming.servo_speed != null || incoming.fabric_length != null;
          if (!hasFull) {
            out.state.plc = Object.assign({}, out.state.plc, incoming);
            return;
          }
        }
        out.state[k] = st[k];
      });
      const sh = snap.sheet || {};
      Object.keys(sh).forEach((k) => {
        if (sh[k] != null) out.sheet[k] = sh[k];
      });
      if (!protectEdit && Array.isArray(snap.defects)) out.defects = snap.defects;
      if (Array.isArray(snap.history) && snap.history.length) {
        out.history = snap.history;
        out.state.history = snap.history;
      }
      // cpu/gpu 序列：Qt 注入 Common.db performance
      if (Array.isArray(snap.perfHistory) && snap.perfHistory.length) {
        out.perfHistory = snap.perfHistory;
        out.state.perfHistory = snap.perfHistory;
      }
      // 重量弹窗：最近 10 卷
      if (Array.isArray(snap.recentWeights) && snap.recentWeights.length) {
        out.state.recentWeights = snap.recentWeights;
      } else if (snap.state && Array.isArray(snap.state.recentWeights) && snap.state.recentWeights.length) {
        out.state.recentWeights = snap.state.recentWeights;
      }
      if (snap.fourPoints && typeof snap.fourPoints === "object") out.fourPoints = snap.fourPoints;
      if (snap.about && typeof snap.about === "object") {
        const keepNotes = out.about && out.about.notes;
        out.about = Object.assign({}, out.about, snap.about);
        // 定时快照不含 notes，避免冲掉 /about/info 已拉到的更新说明
        if ((snap.about.notes == null || String(snap.about.notes).trim() === "") && keepNotes)
          out.about.notes = keepNotes;
      }
      // 设置弹窗：Qt 注入 SystemSetting::toJson()，无 HTTP 也能填控件
      if (snap.settingsValues && typeof snap.settingsValues === "object") {
        const incoming = this.parseAdvancedSettingsMap(snap.settingsValues);
        if (Object.keys(incoming).length) {
          out.settingsValues = Object.assign({}, out.settingsValues || {}, incoming);
          out.settingsLoaded = true;
        }
      }
      if (out.state.cpu == null) out.state.cpu = 0;
      if (out.state.gpu == null) out.state.gpu = 0;
      if (out.state.unwind == null) out.state.unwind = 0;
      if (out.state.targetM == null) out.state.targetM = 100;
      return out;
    },

    /** 仅用原生快照刷新（定时器用，禁止打 api_realtime） */
    applyNativeLive(base, snap, opts) {
      const src = snap || global.__spxNativeLive;
      const ctx = Object.assign(
        {
          lang: "zh-CN",
          state: {},
          sheet: {},
          defects: [],
          about: {},
          history: [],
          recordRows: [],
          users: [],
          fourPoints: { total: 0, per100: 0 },
        },
        base || {}
      );
      ctx.state = Object.assign({}, ctx.state);
      ctx.sheet = Object.assign({}, ctx.sheet);
      ctx.about = Object.assign({}, ctx.about || {});
      return this.mergeNativeLive(ctx, src, opts);
    },

    /** 解析 /performance 或原生 perfHistory 行 → ctx.perfHistory */
    ingestPerfHistory(ctx, perfHistRaw) {
      if (!ctx) return ctx;
      ctx.state = ctx.state || {};
      const rows = Array.isArray(perfHistRaw)
        ? perfHistRaw
        : Array.isArray(perfHistRaw && perfHistRaw.data)
          ? perfHistRaw.data
          : [];
      const nowSec = Math.floor(Date.now() / 1000);
      const cutoff = nowSec - 3600;
      const hist = [];
      rows.forEach((row) => {
        if (!row) return;
        let ts = row.t != null ? row.t : row.ts;
        if (typeof ts === "string") {
          const parsed = Date.parse(ts.replace(/-/g, "/"));
          ts = Number.isFinite(parsed) ? Math.floor(parsed / 1000) : NaN;
        } else {
          ts = num(ts, NaN);
        }
        if (!Number.isFinite(ts) || ts < cutoff) return;
        hist.push({
          t: ts,
          cpu: num(pick(row, ["cpu", "cpuPercent"], NaN), NaN),
          gpu: num(pick(row, ["gpu", "gpuPercent"], NaN), NaN),
          memory: num(pick(row, ["memory", "mem"], NaN), NaN),
          cpuTemp: num(pick(row, ["cpu_temp", "cpuTemp"], NaN), NaN),
          gpuTemp: num(pick(row, ["gpu_temp", "gpuTemp"], NaN), NaN),
          gpuMemory: num(pick(row, ["gpu_memory", "gpuMemory", "gpuMemoryGB"], NaN), NaN),
        });
      });
      hist.sort((a, b) => a.t - b.t);
      ctx.perfHistory = hist;
      ctx.state.perfHistory = hist;
      return ctx;
    },

    /** cpu/gpu 弹窗：无序列时补拉 /performance（开页兜底） */
    async ensurePerfHistory(ctx) {
      if (!ctx) return ctx;
      if (Array.isArray(ctx.perfHistory) && ctx.perfHistory.length) return ctx;
      if (ctx.state && Array.isArray(ctx.state.perfHistory) && ctx.state.perfHistory.length) {
        ctx.perfHistory = ctx.state.perfHistory;
        return ctx;
      }
      const native = global.__spxNativeLive;
      if (native && Array.isArray(native.perfHistory) && native.perfHistory.length)
        return this.ingestPerfHistory(ctx, native.perfHistory);
      try {
        const raw = await this.getPerformance({ hours: 1 });
        return this.ingestPerfHistory(ctx, raw);
      } catch (_) {
        return ctx;
      }
    },

    /** 重量弹窗：补毛/净重 + 最近 10 卷（开页兜底） */
    async ensureWeightData(ctx) {
      if (!ctx) return ctx;
      ctx.state = ctx.state || {};
      const native = global.__spxNativeLive;
      const nativeState = (native && native.state) || {};

      // 原生快照优先
      if (nativeState.weightGrossKg != null) ctx.state.weightGrossKg = num(nativeState.weightGrossKg, ctx.state.weightGrossKg || 0);
      if (nativeState.weightNetKg != null) ctx.state.weightNetKg = num(nativeState.weightNetKg, ctx.state.weightNetKg || 0);
      if (nativeState.weightKg != null) ctx.state.weightKg = num(nativeState.weightKg, ctx.state.weightKg || 0);
      if (Array.isArray(nativeState.recentWeights) && nativeState.recentWeights.length)
        ctx.state.recentWeights = nativeState.recentWeights;
      else if (Array.isArray(native && native.recentWeights) && native.recentWeights.length)
        ctx.state.recentWeights = native.recentWeights;

      // 实时重量 API
      try {
        const weightRaw = await this.getRealWeight();
        const weight = unwrap(weightRaw) || {};
        if (weight && typeof weight === "object") {
          const gross = num(pick(weight, ["Weight", "LiveWeight", "grossweight"], NaN), NaN);
          if (Number.isFinite(gross)) {
            ctx.state.weightKg = gross;
            ctx.state.weightGrossKg = gross;
          }
          const tare = num(pick(weight, ["Weight2", "tareweight"], 0), 0);
          if (tare > 0 && Number.isFinite(gross))
            ctx.state.weightNetKg = Math.max(0, gross - tare);
          else {
            const last = num(pick(weight, ["LastWeight", "lastweight"], NaN), NaN);
            if (Number.isFinite(last)) ctx.state.weightNetKg = last;
            else if (ctx.state.weightNetKg == null) ctx.state.weightNetKg = ctx.state.weightGrossKg || ctx.state.weightKg || 0;
          }
        }
      } catch (_) { /* ignore */ }

      if (!Array.isArray(ctx.state.recentWeights) || !ctx.state.recentWeights.length) {
        try {
          const sheetsRaw = await this.getSheets({ limit: 10, offset: 0 });
          const list = Array.isArray(sheetsRaw)
            ? sheetsRaw
            : Array.isArray(sheetsRaw && sheetsRaw.data)
              ? sheetsRaw.data
              : [];
          ctx.state.recentWeights = list.map((row) => {
            const gross = num(pick(row, ["Weight", "GrossWeight", "weight"], 0), 0);
            const tare = num(pick(row, ["TareWeight", "tareweight"], 0), 0);
            const cloth = num(pick(row, ["ClothWeight", "NetWeight", "netweight"], 0), 0);
            let net = cloth;
            if (!(net > 0) && gross > 0 && tare > 0) net = Math.max(0, gross - tare);
            if (!(net > 0)) net = gross;
            return {
              roll: String(pick(row, ["RollNumber", "rollnumber", "roll"], "-") || "-"),
              gross: gross,
              net: net,
              lengthM: num(pick(row, ["Length", "length", "FabricLength"], 0), 0),
            };
          });
        } catch (_) {
          ctx.state.recentWeights = ctx.state.recentWeights || [];
        }
      }

      if (ctx.state.weightGrossKg == null) ctx.state.weightGrossKg = ctx.state.weightKg || 0;
      if (ctx.state.weightNetKg == null) ctx.state.weightNetKg = ctx.state.weightKg || 0;
      return ctx;
    },

    /**
     * 组装弹窗 getCtx：字段名对齐 preview state
     * opts.full=true 才走完整 HTTP（检验记录/设置/登录等开页）；
     * 默认优先 window.__spxNativeLive（SharedMemory 直推），避免刷 api_realtime。
     */
    async buildCtx(base, opts) {
      const options = opts || {};
      const full = !!options.full;
      const ctx = Object.assign(
        {
          lang: "zh-CN",
          state: {},
          sheet: {},
          defects: [],
          about: {},
          history: [],
          recordRows: [],
          users: [],
          fourPoints: { total: 0, per100: 0 },
        },
        base || {}
      );
      ctx.state = Object.assign({}, ctx.state);
      ctx.sheet = Object.assign({}, ctx.sheet);
      ctx.about = Object.assign({}, ctx.about || {});

      const native = global.__spxNativeLive;
      if (native && typeof native === "object") {
        this.mergeNativeLive(ctx, native);
        if (!full) return ctx;
      }

      // 无原生快照且非 full：仍尽量少打接口（仅 realstatus），避免旧弹窗刷屏
      if (!full && !(native && typeof native === "object")) {
        try {
          const statusRaw = await this.getRealStatus().catch(() => null);
          const status = unwrap(statusRaw) || {};
          if (status && typeof status === "object") {
            ctx.state.machineState = num(pick(status, ["machinestate", "machineState", "machine_state"], ctx.state.machineState), 0);
            ctx.state.speed = speedToMPerMin(
              pick(status, ["plc_speed", "speed", "rollerspeed"], ctx.state.speed),
              status.speedunit
            );
            ctx.state.lengthM = num(pick(status, ["FabricLength", "fabricLength", "currentLength"], ctx.state.lengthM), 0);
            ctx.state.widthCm = num(pick(status, ["FabricWidth", "fabricWidth", "currentWidth"], ctx.state.widthCm), 0);
            ctx.state.tension = num(
              pick(status, ["plc_fabric_tension", "tension", "FabricTensionPID", "currentTension"], ctx.state.tension),
              0
            );
            ctx.state.weightKg = num(pick(status, ["grossweight", "Weight", "liveweight"], ctx.state.weightKg), 0);
            // 轻量路径也同步权限，避免放卷/设置等弹窗管理员面板不显示
            if (status.authority != null)
              ctx.about.isAdmin = String(status.authority).toLowerCase() === "admin";
          }
        } catch (_) { /* ignore */ }
        return ctx;
      }

      const tasks = [
        this.getRealStatus().catch(() => null),
        this.getRealSheet().catch(() => null),
        this.getRealSize().catch(() => null),
        this.getRealWeight().catch(() => null),
        this.getPlcAlarm().catch(() => null),
        this.getRealAlarm().catch(() => null),
        this.getRealDefects().catch(() => null),
        this.getPlcStatus().catch(() => null),
        this.getLightList().catch(() => null),
        this.getLightSettingsList().catch(() => null),
        this.getCameraList().catch(() => null),
        this.getPlcFastSetting().catch(() => null),
        this.getGlobalVars("global.").catch(() => null),
        this.getPerfCurrent(),
        this.getPerformance({ hours: 1 }),
        this.getManagerContext(),
        this.getSystemInfo().catch(() => null),
        this.aboutInfo().catch(() => null),
        this.getColorAlarm().catch(() => null),
        this.listUsers().catch(() => null),
        this.getSheets({ limit: 80, offset: 0 }).catch(() => null),
        request("/settings/advanced", { query: { filter: "UI_POPUP_SIZE" } }).catch(() => null),
      ];

      const [
        statusRaw,
        sheetRaw,
        sizeRaw,
        weightRaw,
        plcAlarmRaw,
        alarmRaw,
        defectsRaw,
        plcRaw,
        lightsRaw,
        lightColorsRaw,
        camerasRaw,
        fastRaw,
        gvarsRaw,
        perfRaw,
        perfHistRaw,
        mgrRaw,
        sysInfoRaw,
        aboutInfoRaw,
        colorAlarmRaw,
        usersRaw,
        sheetsRaw,
        popupSizeRaw,
      ] = await Promise.all(tasks);

      const status = unwrap(statusRaw) || {};
      const sheet = unwrap(sheetRaw) || {};
      const size = unwrap(sizeRaw) || {};
      const weight = unwrap(weightRaw) || {};
      const plcAlarm = unwrap(plcAlarmRaw) || {};
      const alarm = unwrap(alarmRaw) || {};
      const plc = unwrap(plcRaw) || {};
      const fast = unwrap(fastRaw) || {};
      const gvars = unwrap(gvarsRaw) || {};
      const perf = unwrap(perfRaw) || {};
      const mgr = unwrap(mgrRaw) || {};

      // —— realstatus ——
      ctx.state.machineState = num(pick(status, ["machinestate", "machineState", "machine_state"], ctx.state.machineState), 0);
      ctx.state.speed = speedToMPerMin(
        pick(status, ["plc_speed", "speed", "rollerspeed"], ctx.state.speed),
        status.speedunit
      );
      ctx.state.lengthM = num(pick(status, ["FabricLength", "fabricLength", "currentLength"], ctx.state.lengthM), 0);
      ctx.state.widthCm = num(pick(status, ["FabricWidth", "fabricWidth", "currentWidth"], ctx.state.widthCm), 0);
      ctx.state.tension = num(
        pick(status, ["plc_fabric_tension", "tension", "FabricTensionPID", "currentTension"], ctx.state.tension),
        0
      );
      ctx.state.fabricTension = num(pick(status, ["plc_fabric_tension"], ctx.state.fabricTension), ctx.state.tension);
      ctx.state.rollTension = num(pick(status, ["plc_roll_tension"], ctx.state.rollTension), 0);
      ctx.state.weightKg = num(pick(status, ["grossweight", "Weight", "liveweight"], ctx.state.weightKg), 0);
      ctx.state.weightGrossKg = num(pick(status, ["grossweight"], ctx.state.weightGrossKg), ctx.state.weightKg);
      ctx.state.weightNetKg = num(
        pick(status, ["tareweight"], null) != null
          ? Math.max(0, ctx.state.weightGrossKg - num(status.tareweight, 0))
          : ctx.state.weightNetKg,
        ctx.state.weightKg
      );
      ctx.state.userName = String(pick(status, ["user", "inspector", "userName"], ctx.state.userName || ""));
      ctx.state.checkId = String(pick(status, ["sheetid", "checkId", "SheetID"], ctx.state.checkId || ""));
      ctx.state.plcX = num(pick(status, ["cx", "CurrentX"], ctx.state.plcX), 0);
      ctx.state.plcY = num(pick(status, ["cy", "CurrentY"], ctx.state.plcY), 0);
      ctx.state.plcTy = num(pick(status, ["ty", "PresetStop"], ctx.state.plcTy), 0);
      ctx.state.camFrames = num(pick(status, ["camera_frame_count"], ctx.state.camFrames), 0);
      ctx.state.lightBrightness = num(pick(status, ["light_intensity"], ctx.state.lightBrightness), 0);
      ctx.state.selectedColor = String(pick(status, ["selectcolor", "SelectedColor"], ctx.state.selectedColor || "") || "");
      ctx.state.alarmMsg = String(pick(status, ["alarminfo"], ctx.state.alarmMsg || "") || "");
      if (status.ty != null && num(status.ty, 0) > 0.1) ctx.state.targetM = num(status.ty, ctx.state.targetM || 100);
      ctx.about.isAdmin = String(status.authority || "").toLowerCase() === "admin";
      if (status.lang) {
        const L = String(status.lang).replace("_", "-");
        ctx.lang = L.indexOf("zh") === 0 ? "zh-CN" : L;
        ctx.state.lang = ctx.lang;
      }

      // sheet 字段
      ctx.sheet.lotNo = String(pick(sheet, ["LotNumber", "lotnumber", "lotNo"], pick(status, ["lotnumber"], ctx.sheet.lotNo || "-")));
      ctx.sheet.rollNo = String(pick(sheet, ["RollNumber", "rollnumber", "rollNo"], pick(status, ["rollnumber"], ctx.sheet.rollNo || "-")));
      ctx.sheet.checkId = String(
        pick(sheet, ["SheetID", "CheckID", "checkId", "sheetid"], pick(status, ["sheetid"], ctx.sheet.checkId || "-"))
      );
      ctx.sheet.fabricName = String(
        pick(sheet, ["ClothName", "clothname", "fabricName"], pick(status, ["clothname", "selectclothname"], ctx.sheet.fabricName || "-"))
      );
      ctx.sheet.fabricColor = String(
        pick(sheet, ["Color", "color", "fabricColor"], pick(status, ["color", "selectcolor"], ctx.sheet.fabricColor || "-"))
      );
      ctx.sheet.userName = String(pick(sheet, ["Inspector", "inspector"], ctx.state.userName || ctx.sheet.userName || ""));
      if (sheet.Length != null) ctx.state.targetM = num(sheet.Length, ctx.state.targetM || 100);

      // realsize
      if (size && typeof size === "object") {
        ctx.state.lengthM = num(pick(size, ["currentLength", "length", "Length", "FabricLength"], ctx.state.lengthM), ctx.state.lengthM);
        ctx.state.widthCm = num(pick(size, ["currentWidth", "width", "Width", "FabricWidth"], ctx.state.widthCm), ctx.state.widthCm);
        if (size.currentSpeed != null) ctx.state.speed = speedToMPerMin(size.currentSpeed, status.speedunit);
        if (size.currentTension != null) ctx.state.tension = num(size.currentTension, ctx.state.tension);
        const hist = buildHistoryFromSize(size, ctx.state.lengthM);
        if (hist.length) {
          ctx.history = hist;
          ctx.state.history = hist;
        }
      }

      // realweight
      if (weight && typeof weight === "object") {
        ctx.state.weightKg = num(pick(weight, ["Weight", "LiveWeight", "grossweight"], ctx.state.weightKg), ctx.state.weightKg);
        ctx.state.weightGrossKg = num(pick(weight, ["Weight", "LiveWeight"], ctx.state.weightGrossKg), ctx.state.weightKg);
        const tare = num(pick(weight, ["Weight2", "tareweight"], 0), 0);
        if (tare > 0) ctx.state.weightNetKg = Math.max(0, ctx.state.weightGrossKg - tare);
        else ctx.state.weightNetKg = num(pick(weight, ["LastWeight"], ctx.state.weightNetKg), ctx.state.weightKg);
      }

      // alarm：优先 /plc/alarm（与状态栏同源），回退 /realtime/realalarm
      {
        let listRaw = normalizeAlarmList(plcAlarm);
        if (!listRaw.length) listRaw = normalizeAlarmList(alarm);
        const list = (listRaw || [])
          .filter((a) => a && a.val !== false)
          .map(mapAlarm)
          .filter((a) => !!(a.msg || (a.code && a.code !== "-")));
        ctx.state.alarmList = list;
        ctx.state.alarm =
          list.length ||
          num(pick(status, ["plc_alarm", "label_alarm", "motor_alarm"], 0), 0);
        if (list.length) {
          ctx.state.alarmMsg = list
            .slice(0, 3)
            .map((a) => (a.code && a.code !== "-" ? `[${a.code}] ${a.msg}` : a.msg || a.title))
            .filter(Boolean)
            .join(" · ");
        } else if (!String(pick(status, ["alarminfo"], "") || "").trim()) {
          ctx.state.alarmMsg = "";
        }
      }

      // defects：接口直接返回数组
      {
        const d = defectsRaw;
        const list = Array.isArray(d) ? d : (d && (d.data || d.defects || d.list)) || [];
        const arr = Array.isArray(list) ? list : [];
        ctx.defects = arr.map(mapDefect);
      }

      // plc / lights / cameras
      if (plc && typeof plc === "object") {
        ctx.state.plc = plc;
        if (plc.swing_tension != null) ctx.state.swingAmplitude = num(plc.swing_tension, ctx.state.swingAmplitude);
        if (plc.roll_tension != null) ctx.state.rollTension = num(plc.roll_tension, ctx.state.rollTension);
        if (plc.tension != null) {
          ctx.state.fabricTension = num(plc.tension, ctx.state.fabricTension);
          ctx.state.tension = ctx.state.fabricTension;
        }
        if (plc.plc_fabric_width != null) ctx.state.plcFabricWidth = num(plc.plc_fabric_width, ctx.state.plcFabricWidth);
        if (plc.width_sensor_left != null) ctx.state.widthSensorLeft = num(plc.width_sensor_left, ctx.state.widthSensorLeft);
        if (plc.width_sensor_right != null)
          ctx.state.widthSensorRight = num(plc.width_sensor_right, ctx.state.widthSensorRight);
        if (plc.fabric_width != null && !(ctx.state.widthCm > 0))
          ctx.state.widthCm = num(plc.fabric_width, ctx.state.widthCm);
        // 放卷：优先摆臂高度%，否则用放卷系数映射到 0–100
        if (plc.roll_unreel_factor != null && ctx.state.unwind == null) {
          const f = num(plc.roll_unreel_factor, 0);
          ctx.state.unwind = f <= 1 ? f * 100 : Math.min(100, f);
        }
      }
      {
        const lights = Array.isArray(lightsRaw) ? lightsRaw : (lightsRaw && lightsRaw.data) || [];
        ctx.state.lights = Array.isArray(lights)
          ? lights.map((L, i) => ({
              id: pick(L, ["id", "ID"], i + 1),
              name: pick(L, ["name", "Name"], "L" + (i + 1)),
              v: num(pick(L, ["brightness", "Brightness", "value"], 0), 0),
              type: L.type || "",
              auto: num(pick(L, ["autoAdjust", "auto", "AutoAdjust"], 0), 0) !== 0,
            }))
          : [];
        // 权威状态：Mode && EnableLightSet（与顶栏 / DetectionSetting 一致），覆盖 list 里可能缺失的 autoAdjust
        try {
          const flags = await this.fetchLightAutoFlags();
          ctx.state.lightAuto = !!flags.auto;
          ctx.state.lights = (ctx.state.lights || []).map((L) => {
            const id = Number(L.id) || 0;
            const auto = id >= 2 ? !!flags.auto2 : !!flags.auto1;
            return Object.assign({}, L, { auto: auto });
          });
        } catch (_) {
          if (ctx.state.lights.length)
            ctx.state.lightAuto = ctx.state.lights.some((L) => !!L.auto);
          else if (ctx.state.lightAuto == null)
            ctx.state.lightAuto = false;
        }
        if (ctx.state.lights.length) {
          const tabId = Number(ctx.state.lightTabId);
          if (!ctx.state.lights.some((L) => Number(L.id) === tabId))
            ctx.state.lightTabId = Number(ctx.state.lights[0].id);
        }
      }
      {
        const raw = Array.isArray(lightColorsRaw) ? lightColorsRaw : (lightColorsRaw && lightColorsRaw.data) || [];
        ctx.state.lightColors = Array.isArray(raw)
          ? raw.map((C) => ({
              id: pick(C, ["ID", "id"], 0),
              color: String(pick(C, ["Color", "color"], "") || ""),
              brightness: num(pick(C, ["Brightness", "brightness"], 0), 0),
              brightnessBottom: num(pick(C, ["BrightnessBottom", "brightness_bottom", "brightnessBottom"], 0), 0),
              recommdBright: String(pick(C, ["RecommdBright", "recommended_brightness", "recommdBright"], "") || ""),
              clothCategoryId: num(pick(C, ["ClothCategoryID", "clothCategoryId"], 0), 0),
            }))
          : [];
      }
      {
        const cams = Array.isArray(camerasRaw) ? camerasRaw : (camerasRaw && camerasRaw.data) || [];
        ctx.state.cameras = Array.isArray(cams)
          ? cams.map((c, i) => {
              const modelsRaw = Array.isArray(c && c.models) ? c.models : [];
              const models = modelsRaw.map((m) => String(m || "").trim()).filter(Boolean);
              const serials = (Array.isArray(c && c.serials) ? c.serials : [])
                .map((m) => String(m || "").trim())
                .filter(Boolean);
              const ips = (Array.isArray(c && c.ips) ? c.ips : [])
                .map((m) => String(m || "").trim())
                .filter(Boolean);
              const exposure = num(pick(c, ["exposure", "Exposure"], 0), 0);
              const name = String(pick(c, ["name", "Name"], "cam" + (i + 1)) || "");
              const type = String(pick(c, ["type", "Type"], "") || "");
              const family = String(pick(c, ["family"], "") || "").toLowerCase();
              const bw = num(pick(c, ["bufferWidth"], 0), 0);
              const bh = num(pick(c, ["bufferHeight"], 0), 0);
              const canSet =
                c && c.canSetExposure != null
                  ? !!c.canSetExposure
                  : family !== "hk" && type.toLowerCase().indexOf("hk") < 0;
              return {
                name: name,
                type: type,
                family: family || undefined,
                exposure: exposure,
                cameraCount: num(pick(c, ["cameraCount"], models.length || 1), 1),
                isGrab: !!(c && (c.isGrab === true || c.isGrab === 1)),
                connected: c && c.connected != null ? !!c.connected : !!(c && c.isGrab),
                canSetExposure: canSet,
                models: models,
                serials: serials,
                ips: ips,
                bufferWidth: bw,
                bufferHeight: bh,
                dataMode: num(pick(c, ["dataMode"], 0), 0),
                frameCount: num(pick(c, ["frameCount"], ctx.state.camFrames), 0),
                supportsJsonSettings: !!(c && c.supportsJsonSettings),
                settingsJsonRelativePath: String(pick(c, ["settingsJsonRelativePath"], "") || ""),
              };
            })
          : [];
        if (ctx.state.cameras.length && ctx.state.camFrames == null)
          ctx.state.camFrames = ctx.state.cameras[0].frameCount || 0;
      }

      // plc fastsetting（speed 为 m/s）
      if (fast && typeof fast === "object") {
        if (fast.speed != null) {
          const spdMs = num(fast.speed, NaN);
          if (Number.isFinite(spdMs)) {
            ctx.state.plcFastSpeed = spdMs;
            ctx.state.speed = speedToMPerMin(spdMs, "m/s");
          }
        }
        if (fast.fabricTension != null) {
          ctx.state.fabricTension = num(fast.fabricTension, 0);
          ctx.state.tension = ctx.state.fabricTension;
        }
        if (fast.rollTension != null) ctx.state.rollTension = num(fast.rollTension, 0);
        if (fast.swingTension != null) ctx.state.swingAmplitude = num(fast.swingTension, 0);
        ctx.state.plcFastReady = true;
      }

      // globalvars：放卷 / CPU / GPU
      if (gvars && typeof gvars === "object") {
        const unwind = pick(gvars, ["global.UnrollSwingArmHeightPercent", "UnrollSwingArmHeightPercent"], null);
        if (unwind != null) ctx.state.unwind = num(unwind, 0);
        const cpu = pick(gvars, ["global.performance.cpu", "cpu", "cpuPercent"], null);
        if (cpu != null) ctx.state.cpu = num(cpu, 0);
        const gpu = pick(gvars, ["global.performance.gpu", "gpu", "gpuPercent"], null);
        if (gpu != null) ctx.state.gpu = num(gpu, 0);
        const cpuTemp = pick(gvars, ["global.performance.cpu_temp"], null);
        if (cpuTemp != null) ctx.state.cpuTemp = num(cpuTemp, -1);
        const gpuTemp = pick(gvars, ["global.performance.gpu_temp"], null);
        if (gpuTemp != null) ctx.state.gpuTemp = num(gpuTemp, -1);
      }
      if (perf && perf.cpu != null) ctx.state.cpu = num(perf.cpu, ctx.state.cpu || 0);
      if (perf && (perf.gpu != null || perf.gpuPercent != null))
        ctx.state.gpu = num(perf.gpu != null ? perf.gpu : perf.gpuPercent, ctx.state.gpu || 0);

      // Common.db performance：最近一小时序列（供 cpu/gpu 弹窗）
      this.ingestPerfHistory(ctx, perfHistRaw);

      // manager context → about
      if (mgr && typeof mgr === "object") {
        const machine = mgr.machine || {};
        const runtime = mgr.runtime || {};
        if (runtime.cpuPercent != null) ctx.state.cpu = num(runtime.cpuPercent, ctx.state.cpu || 0);
        if (runtime.gpuPercent != null) ctx.state.gpu = num(runtime.gpuPercent, ctx.state.gpu || 0);
        if (runtime.cpuTempC != null) ctx.state.cpuTemp = num(runtime.cpuTempC, ctx.state.cpuTemp);
        if (runtime.gpuTempC != null) ctx.state.gpuTemp = num(runtime.gpuTempC, ctx.state.gpuTemp);
        ctx.about.version = pick(mgr, ["version"], ctx.about.version || "-");
        ctx.about.machineProject = pick(machine, ["machineType", "MachineProject"], ctx.about.machineProject || 0);
        ctx.about.erpFactory = pick(machine, ["factoryFolder"], ctx.about.erpFactory || "-");
        ctx.about.machineSerial = pick(machine, ["managerFolder", "serial"], ctx.about.machineSerial || "-");
        if (mgr.user && mgr.user.authority) ctx.about.isAdmin = String(mgr.user.authority).toLowerCase() === "admin";
      }

      // /system/info → about（版本/机号/编译信息）
      {
        const info = unwrap(sysInfoRaw) || {};
        if (info && typeof info === "object") {
          this.applyAboutInfo(ctx, info);
          if (info.user) ctx.state.userName = String(info.user);
          if (info.inspector) ctx.sheet.userName = String(info.inspector);
        }
      }

      // /about/info → 更新说明 + 完整关于字段（对齐 V1 本地 md）
      if (aboutInfoRaw)
        this.applyAboutInfo(ctx, aboutInfoRaw);

      // 色差
      {
        const ca = colorAlarmRaw;
        const list = Array.isArray(ca) ? ca : (ca && (ca.data || ca.list)) || [];
        if (Array.isArray(list) && list.length) {
          const last = list[list.length - 1] || {};
          ctx.state.colorDiff = num(pick(last, ["ColorDifference", "colorDifference", "colorDiff"], ctx.state.colorDiff), 0);
          // 并入 history 的 colorDiff 点（有 Position/码长时优先）
          if (!ctx.history) ctx.history = [];
          list.forEach((row, i) => {
            const de = num(pick(row, ["ColorDifference", "colorDifference"], NaN), NaN);
            if (!Number.isFinite(de)) return;
            // Position 多为码长(m) 字符串，偶发 "y-split"；Y 可能为 mm
            let lenM = NaN;
            const pos = pick(row, ["Position", "position"], null);
            if (pos != null && pos !== "") {
              const s = String(pos);
              const head = s.indexOf("-") >= 0 ? s.split("-")[0] : s;
              if (s.indexOf(",") >= 0) {
                const parts = s.split(",");
                lenM = num(parts[1], NaN);
                if (Number.isFinite(lenM) && Math.abs(lenM) > 500) lenM = lenM / 1000;
              } else {
                lenM = num(head, NaN);
              }
            }
            if (!Number.isFinite(lenM)) {
              const yRaw = num(pick(row, ["Y", "lengthM"], NaN), NaN);
              if (Number.isFinite(yRaw)) lenM = Math.abs(yRaw) > 500 ? yRaw / 1000 : yRaw;
            }
            if (!Number.isFinite(lenM)) lenM = num(ctx.state.lengthM, i);
            // 优先并入已有码长点，避免伪造 t 污染「时间—码长」序列
            let merged = false;
            for (let j = 0; j < ctx.history.length; j++) {
              const p = ctx.history[j];
              if (p && Number.isFinite(p.lengthM) && Math.abs(p.lengthM - lenM) < 0.6) {
                p.colorDiff = de;
                merged = true;
                break;
              }
            }
            if (!merged) {
              ctx.history.push({
                lengthM: lenM,
                colorDiff: de,
              });
            }
          });
          ctx.state.history = ctx.history;
        }
      }

      // 四分：检验单阈值
      if (sheet.FourPointsScore != null || sheet.TotalPoints != null) {
        ctx.fourPoints = {
          total: num(pick(sheet, ["TotalPoints", "FourPointsScore"], 0), 0),
          per100: num(pick(sheet, ["PointsPer100SquareMetre", "PointsPer100Metre", "FourPointsScore"], 0), 0),
        };
      }

      // users
      {
        const users = Array.isArray(usersRaw) ? usersRaw : (usersRaw && usersRaw.data) || [];
        ctx.users = Array.isArray(users)
          ? users.map((u) => ({
              id: pick(u, ["ID", "id"], ""),
              name: String(pick(u, ["Name", "name", "InspectorNo"], "")),
              inspectorNo: String(pick(u, ["InspectorNo", "inspectorNo"], "")),
            })).filter((u) => u.name)
          : [];
      }

      // records / sheets
      {
        const sheets = Array.isArray(sheetsRaw)
          ? sheetsRaw
          : (sheetsRaw && (sheetsRaw.data || sheetsRaw.rows || sheetsRaw.list)) || [];
        if (!ctx.state.recordsUi) ctx.state.recordsUi = {};
        if (!Array.isArray(ctx.state.recordsUi.cols) || !ctx.state.recordsUi.cols.length) {
          ctx.state.recordsUi.cols = DEFAULT_RECORDS_COLS.slice();
        }
        if (Array.isArray(sheets) && sheets.length) {
          ctx.recordRows = sheets.map(mapSheetRow);
          let sum = 0;
          sheets.forEach((r) => {
            sum += num(pick(r, ["Length", "length"], 0), 0);
          });
          ctx.state.recordsUi.totalLengthM = sum;
          ctx.state.todayM = sum;
        }
      }

      // fourPoints：暂无 defectstat / 占位
      if (status.defectstat && typeof status.defectstat === "object") {
        const ds = status.defectstat;
        ctx.fourPoints = {
          total: num(pick(ds, ["total", "Total", "score"], 0), 0),
          per100: num(pick(ds, ["per100", "pointsPer100", "PointsPer100Yard"], 0), 0),
        };
      }

      if (ctx.state.targetM == null) ctx.state.targetM = 100;
      if (ctx.state.unwind == null) ctx.state.unwind = 0;
      if (ctx.state.cpu == null) ctx.state.cpu = 0;
      if (ctx.state.gpu == null) ctx.state.gpu = 0;

      // CustomUIV3 弹窗尺寸（中间区宽高百分制，改完下次打开立即生效）
      {
        const rows = Array.isArray(popupSizeRaw)
          ? popupSizeRaw
          : Array.isArray(popupSizeRaw && popupSizeRaw.data)
            ? popupSizeRaw.data
            : [];
        const defaults = {
          UI_POPUP_SIZE_LOGIN_W_PCT: 30,
          UI_POPUP_SIZE_LOGIN_H_PCT: 60,
          UI_POPUP_SIZE_ABOUT_W_PCT: 40,
          UI_POPUP_SIZE_ABOUT_H_PCT: 70,
          UI_POPUP_SIZE_SYSMSG_W_PCT: 40,
          UI_POPUP_SIZE_SYSMSG_H_PCT: 80,
          UI_POPUP_SIZE_SHEET_W_PCT: 30,
          UI_POPUP_SIZE_SHEET_H_PCT: 80,
          UI_POPUP_SIZE_INFO_W_PCT: 40,
          UI_POPUP_SIZE_INFO_H_PCT: 60,
          UI_POPUP_SIZE_SETTINGS_W_PCT: 55,
          UI_POPUP_SIZE_SETTINGS_H_PCT: 100,
        };
        if (!ctx.settingsValues || typeof ctx.settingsValues !== "object") ctx.settingsValues = {};
        Object.keys(defaults).forEach((k) => {
          if (ctx.state[k] == null) ctx.state[k] = defaults[k];
          if (ctx.settingsValues[k] == null) ctx.settingsValues[k] = defaults[k];
        });
        rows.forEach((row) => {
          if (!row) return;
          const k = String(row.KeyName || row.keyName || "");
          if (!Object.prototype.hasOwnProperty.call(defaults, k)) return;
          const v = Math.max(20, Math.min(100, Math.round(num(row.KeyValue != null ? row.KeyValue : row.keyValue, defaults[k]))));
          ctx.state[k] = v;
          ctx.settingsValues[k] = v;
        });
      }

      return ctx;
    },

    /**
     * PLC 快设写入。opts.target = 控件 id 时只写该项（对齐 bfsplcfast 单路下发）；
     * 未指定 target 时才写全部（显式「应用」）。勿在未拉到 fastsetting 时下发，避免把 UI 默认 0 写入 PLC。
     */
    async applyPlcFromDom(opts) {
      const target = opts && opts.target ? String(opts.target) : "";
      const writeOne = async (id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const raw = String(el.value == null ? "" : el.value).trim();
        if (raw === "" || !Number.isFinite(Number(raw))) return;
        if (id === "popPlcSpeed") await this.setMotorSpeed(raw);
        else if (id === "popPlcFabric") await this.setFabricTension(raw);
        else if (id === "popPlcRoll") await this.setRollTension(raw);
        else if (id === "popPlcSwing") await this.setSwingTension(raw);
      };
      if (target) {
        await writeOne(target);
        return;
      }
      await Promise.all([
        writeOne("popPlcSpeed"),
        writeOne("popPlcFabric"),
        writeOne("popPlcRoll"),
        writeOne("popPlcSwing"),
      ]);
    },

    /** CustomUIV3 PLCTest 单字段写入（对齐 views/js/plctest.js） */
    async applyPlcTestField(fieldId) {
      const el = document.getElementById(fieldId);
      if (!el) return;
      const raw = String(el.value || "").trim();
      if (!raw) return;
      const map = {
        plctMotor: { api: "motor" },
        plctFabric: { api: "fabric" },
        plctRoll: { api: "roll" },
        plctHalt: { param: "haltCoordinate", integer: true },
        plctLblX: { param: "labellingX", integer: true },
        plctTenCoef: { param: "tensionCoefficient" },
        plctUnreel: { param: "unreelRollCoefficient" },
        plctTenDiff: { param: "tensionDifferent" },
        plctRollDiff: { param: "rollOrPlaitingDifferent" },
        plctDrop: { param: "labellingDropHeight" },
      };
      const field = map[fieldId];
      if (!field) return;
      if (field.integer) {
        const intVal = Math.round(Number(raw));
        if (!Number.isFinite(intVal)) return;
        el.value = String(intVal);
        await this.setPlcTestParam(field.param, intVal);
        return;
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) return;
      if (field.api === "motor") await this.setMotorSpeed(value);
      else if (field.api === "fabric") await this.setFabricTension(value);
      else if (field.api === "roll") await this.setRollTension(value);
      else if (field.param) await this.setPlcTestParam(field.param, value);
    },

    /**
     * 按 DOM 滑条下发亮度；opts.color 写入 SelectedColor。
     * 布色预设：光源1=Brightness，光源2=BrightnessBottom（对齐 bfslightfast）。
     */
    async applyLightFromDom(opts) {
      const color = opts && opts.color != null ? String(opts.color) : "";
      const sliders = document.querySelectorAll('[data-act="light-slider"]');
      const jobs = [];
      sliders.forEach((el) => {
        const id = el.getAttribute("data-id");
        if (id == null) return;
        jobs.push(this.setLightBrightness(id, el.value, color || undefined));
      });
      if (jobs.length) await Promise.all(jobs);
    },

    /** 点击布色：写滑条并立刻下发 id1/id2（及其余通道用 id1 值） */
    async applyLightColorPreset(preset) {
      if (!preset) return;
      const color = String(preset.color || "");
      const v1 = Math.max(0, Math.min(255, Math.round(num(preset.brightness, 0))));
      const v2 = Math.max(
        0,
        Math.min(255, Math.round(num(preset.brightnessBottom != null ? preset.brightnessBottom : v1, v1)))
      );
      const sliders = document.querySelectorAll('[data-act="light-slider"]');
      const jobs = [];
      sliders.forEach((el) => {
        const id = Number(el.getAttribute("data-id"));
        if (!Number.isFinite(id)) return;
        const v = id === 2 ? v2 : v1;
        el.value = String(v);
        const lab = document.querySelector(`[data-light-val="${id}"]`);
        if (lab) lab.textContent = String(v);
        jobs.push(this.setLightBrightness(id, v, color || undefined));
      });
      if (jobs.length) await Promise.all(jobs);
      else {
        // 无滑条时仍下发 1/2，避免空 DOM
        await Promise.all([
          this.setLightBrightness(1, v1, color || undefined),
          this.setLightBrightness(2, v2, color || undefined),
        ]);
      }
    },
  };

  global.SpxApi = SpxApi;

  /** 内部弹窗（替代 window.confirm / alert / prompt） */
  function spxIsZh() {
    try {
      const l = String(
        (global.SpxState && global.SpxState.lang) ||
          document.documentElement.lang ||
          "zh-CN"
      ).toLowerCase();
      return l.indexOf("zh") === 0 || l === "cn";
    } catch (_) {
      return true;
    }
  }

  function ensureSpxDialogDom() {
    let root = document.getElementById("spxUiDialog");
    if (root) return root;
    root = document.createElement("div");
    root.id = "spxUiDialog";
    root.className = "spx-ui-dialog";
    root.hidden = true;
    root.innerHTML =
      '<div class="spx-ui-dialog-backdrop" data-spx-dlg="cancel"></div>' +
      '<div class="spx-ui-dialog-card" role="dialog" aria-modal="true">' +
      '<div class="spx-ui-dialog-title" id="spxUiDlgTitle"></div>' +
      '<div class="spx-ui-dialog-msg" id="spxUiDlgMsg"></div>' +
      '<div class="spx-ui-dialog-field" id="spxUiDlgField" hidden>' +
      '<input class="spx-ui-dialog-inp" id="spxUiDlgInput" autocomplete="off" />' +
      '<select class="spx-ui-dialog-inp" id="spxUiDlgSelect" hidden></select>' +
      "</div>" +
      '<div class="spx-ui-dialog-actions">' +
      '<button type="button" class="ghost-btn" data-spx-dlg="cancel" id="spxUiDlgCancel"></button>' +
      '<button type="button" class="run-btn" data-spx-dlg="ok" id="spxUiDlgOk"></button>' +
      "</div></div>";
    document.body.appendChild(root);
    return root;
  }

  function spxDialog(opts) {
    const o = opts || {};
    const zh = spxIsZh();
    const mode = o.mode || "confirm"; // confirm | alert | prompt | select
    const root = ensureSpxDialogDom();
    const titleEl = root.querySelector("#spxUiDlgTitle");
    const msgEl = root.querySelector("#spxUiDlgMsg");
    const field = root.querySelector("#spxUiDlgField");
    const input = root.querySelector("#spxUiDlgInput");
    const select = root.querySelector("#spxUiDlgSelect");
    const okBtn = root.querySelector("#spxUiDlgOk");
    const cancelBtn = root.querySelector("#spxUiDlgCancel");

    titleEl.textContent = o.title || (zh ? "确认" : "Confirm");
    msgEl.textContent = String(o.message || "");
    okBtn.textContent =
      o.okText || (mode === "alert" ? (zh ? "知道了" : "OK") : zh ? "确定" : "OK");
    cancelBtn.textContent = o.cancelText || (zh ? "取消" : "Cancel");
    cancelBtn.hidden = mode === "alert";
    okBtn.className = o.danger ? "ghost-btn danger" : "run-btn";

    const useSelect = mode === "select";
    const useInput = mode === "prompt";
    field.hidden = !(useSelect || useInput);
    input.hidden = !useInput;
    select.hidden = !useSelect;
    if (useInput) {
      input.type = o.password ? "password" : "text";
      input.value = o.defaultValue != null ? String(o.defaultValue) : "";
      input.placeholder = o.placeholder || "";
    }
    if (useSelect) {
      select.innerHTML = "";
      (o.items || []).forEach(function (it) {
        const opt = document.createElement("option");
        opt.value = String(it);
        opt.textContent = String(it);
        if (o.defaultValue != null && String(it) === String(o.defaultValue)) opt.selected = true;
        select.appendChild(opt);
      });
    }

    root.hidden = false;
    return new Promise(function (resolve) {
      function finish(ok) {
        let value = null;
        if (ok) {
          if (useInput) value = input.value;
          else if (useSelect) value = select.value;
          else value = true;
        } else if (mode === "alert") {
          value = true;
        } else if (mode === "confirm") {
          value = false;
        } else {
          value = null;
        }
        root.hidden = true;
        cancelBtn.hidden = false;
        root.removeEventListener("click", onClick);
        document.removeEventListener("keydown", onKey);
        resolve(value);
      }
      function onClick(ev) {
        const t = ev.target.closest("[data-spx-dlg]");
        if (!t || !root.contains(t)) return;
        finish(t.getAttribute("data-spx-dlg") === "ok");
      }
      function onKey(ev) {
        if (ev.key === "Escape") finish(mode === "alert");
        if (ev.key === "Enter") {
          if (useSelect || useInput || mode === "confirm" || mode === "alert") finish(true);
        }
      }
      root.addEventListener("click", onClick);
      document.addEventListener("keydown", onKey);
      setTimeout(function () {
        if (useInput) input.focus();
        else if (useSelect) select.focus();
        else okBtn.focus();
      }, 0);
    });
  }

  const SpxUi = {
    confirm: function (message, opts) {
      return spxDialog(Object.assign({}, opts || {}, { mode: "confirm", message: message }));
    },
    alert: function (message, opts) {
      return spxDialog(Object.assign({}, opts || {}, { mode: "alert", message: message }));
    },
    prompt: function (message, opts) {
      return spxDialog(Object.assign({}, opts || {}, { mode: "prompt", message: message }));
    },
    select: function (message, items, opts) {
      return spxDialog(
        Object.assign({}, opts || {}, { mode: "select", message: message, items: items || [] })
      );
    },
  };

  global.SpxUi = SpxUi;
})(window);
