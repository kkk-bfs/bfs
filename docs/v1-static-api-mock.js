/*
 * Static API mock bridge for v1-help.html, v1-debug.html, and all 25 integrated device debug pages.
 * Traverses ancestor frames to sync live with v1-main.html via window.__V1_BRIDGE__,
 * or runs standalone using window.__V1_DB_SYS_PARAMS__ / __V1_PLC_IO__ / __V1_DEFECT_SETTINGS__.
 */
(function (global) {
  "use strict";

  function findAncestorProp(prop) {
    let w = global;
    for (let depth = 0; depth < 6 && w; depth++) {
      try {
        if (w[prop]) return w[prop];
        if (!w.parent || w.parent === w) break;
        w = w.parent;
      } catch (_) {
        break;
      }
    }
    return null;
  }

  function getBridge() {
    return findAncestorProp("__V1_BRIDGE__");
  }

  function getSiteBasePrefix() {
    return /\/debug-views\//.test(global.location.pathname) ? "../" : "./";
  }

  const localParams = (findAncestorProp("__V1_DB_SYS_PARAMS__") || []).map(function (r) {
    return { key: r[0], val: r[1], remark: r[2] || "" };
  });

  function listParams() {
    const b = getBridge();
    return b ? b.getAdvancedParams() : localParams;
  }

  function getParamMap() {
    const map = {};
    listParams().forEach(function (p) {
      map[p.key] = p.val;
    });
    return map;
  }

  function getParam(key) {
    const list = listParams();
    for (let i = 0; i < list.length; i++) {
      if (list[i].key === key) return list[i];
    }
    return null;
  }

  function setParam(key, val, remark) {
    const b = getBridge();
    if (b) return b.setAdvancedParam(key, val, remark);
    let item = getParam(key);
    if (item) {
      item.val = String(val == null ? "" : val);
      if (remark) item.remark = String(remark);
    } else {
      localParams.push({ key: String(key), val: String(val == null ? "" : val), remark: String(remark || "") });
    }
    return true;
  }

  const sharedMem = {
    currentY: 28400.0,
    machine_state: 0,
    IsStop: 1,
    speed: 0.4,
    clothWidth: 184.5,
    tension: 32.0,
    rollTension: 45.0,
    brightness: 72,
    exposure: 150,
    theme: "Black",
    CheckID: "CHK-20261230-001",
    ClothID: 1,
    TotalDefects: 5,
    IsAutoInspectMode: 0,
    IsEnableTicket: 1,
    IsEnableLightBand: 1,
    PLCConnected: true,
    AlarmCode: 0,
  };

  function getLiveSnapshot() {
    const b = getBridge();
    if (b && typeof b.getRuntimeSnapshot === "function") {
      return Object.assign({}, sharedMem, b.getRuntimeSnapshot());
    }
    return Object.assign({}, sharedMem);
  }

  // Stateful simulated PLC registers
  const simRegs = {
    0: 0x0001, 1: 0x0000, 2: 0x0190, 3: 0x0140, 4: 0x0735, 5: 0x00f6,
    10: 0x0000, 11: 0x0001, 12: 0x0000,
    20: 0x0066, 23: 0x0062, 26: 0x0000, 28: 0x0000, 30: 0x0001, 34: 0x0000,
    50: 0x0064, 52: 0x0068, 54: 0x00b9, 69: 0x0023, 72: 0x000a, 74: 0x0001,
    82: 0x6ef0, 85: 0x0062, 87: 0x005f, 89: 0x0000, 91: 0x0064, 93: 0x01e5,
    95: 0x01f4, 100: 0x0140, 101: 0x0064, 102: 0x01c2, 103: 0x0064,
    110: 0x001c, 111: 0x00c8, 112: 0x0334, 113: 0x01e5, 114: 0x00d2,
    115: 0x0320, 116: 0x0200, 117: 0x0000, 118: 0x1388, 119: 0x099c,
    120: 0x026c, 145: 0x0000,
  };

  function buildPlcRegs() {
    const regs = Object.assign({}, simRegs);
    const b = getBridge();
    if (b && typeof b.getPlcSysTabs === "function") {
      b.getPlcSysTabs().forEach(function (tab) {
        (tab.fields || []).forEach(function (f) {
          const a = Number(f.addr);
          if (!Number.isFinite(a)) return;
          if (f.type === "bit" || f.type === "modeToggle") {
            const cur = regs[a] || 0;
            const mask = 1 << (Number(f.bit) || 0);
            regs[a] = f.val ? (cur | mask) : (cur & ~mask);
          } else if (f.type === "shortSwitch") {
            regs[a] = f.val ? 1 : 0;
          } else {
            const num = Math.round(Number(f.val) || 0);
            regs[a] = num & 0xffff;
          }
        });
      });
    }
    return regs;
  }

  // Stateful simulated devices
  const simState = {
    lightBrightness: { 1: 72, 2: 68, 3: 55, 4: 55, bottom1: 12, bottom2: 12 },
    lightOpen: true,
    lightBandColor: "8b99df",
    lightBand2Leds: [],
    printerConnected: true,
    colorLsConnected: true,
    colorLsMode: 0,
    colorLsLast: { L: 62.45, a: -1.18, b: 4.62, deltaE: 0.42, ts: new Date().toISOString() },
    colorBleConnected: true,
    colorBleMode: 0,
    colorBleLast: { L: 62.38, a: -1.12, b: 4.58, deltaE: 0.36, ts: new Date().toISOString() },
    touchpadOpen: true,
    touchpadPort: "COM7",
    touchpadBaud: 115200,
    rollMode: 0,
    alarmConfigCache: null,
    plcRegistersCache: null,
  };

  function nowStr(offsetSec) {
    const d = new Date(Date.now() - (offsetSec || 0) * 1000);
    const pad = function (n) { return String(n).padStart(2, "0"); };
    return (
      d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()) + ".120"
    );
  }

  function buildGlobalVars() {
    const snap = getLiveSnapshot();
    const pm = getParamMap();
    return {
      "machine.state": snap.machine_state === 1 ? "RUNNING" : "IDLE",
      "machine.length_m": (Number(snap.currentY || 0) / 1000).toFixed(2),
      "machine.speed_ms": Number(snap.speed || 0).toFixed(2),
      "machine.width_cm": Number(snap.clothWidth || 184.5).toFixed(1),
      "machine.tension_N": Number(snap.tension || 32.0).toFixed(1),
      "machine.layout": pm.Layout || "0",
      "machine.project": pm.MachineProject || "0",
      "machine.serial": pm.MachineSerialNumber || "AI02-FDT-2200-test2",
      "camera.deviceType": pm.CameraDeviceType || "82",
      "camera.fps": "42.5",
      "camera.exposure_us": pm.ExposureTime || "150",
      "camera.precisionX_mm": pm.CameraPrecisionX || "0.12",
      "camera.precisionY_mm": pm.CameraPrecisionY || "0.12",
      "light.brightness": String(simState.lightBrightness[1]),
      "light.mode": pm.LightMode || "1",
      "light.port": pm.LightPortName || "COM25",
      "detector.inferMs": "8.4",
      "detector.defectCount": String(snap.TotalDefects || 0),
      "detector.checkDefectType": pm.CheckDefectType || "K",
      "plc.connected": String(!!snap.PLCConnected),
      "plc.alarmHex": "0x" + Number(snap.AlarmCode || 0).toString(16).toUpperCase().padStart(4, "0"),
      "MemoryPoolStats": "pool=18/64 (28%) global=0.42/2.00GB",
      "tasks.AutoAdjustBrightness": "RUNNING (target=120, light=" + simState.lightBrightness[1] + ")",
      "tasks.LightTimeoutTask": "IDLE (timeout=5s)",
      "tasks.WidthDetectTask": "RUNNING (184.5cm)",
      "tasks.TicketLabelTask": "READY (queue=0)",
      "tasks.ColorDiffTask": "READY (HID=OK)",
      "tasks.ERPUploadTask": "IDLE (interval=35s)",
    };
  }

  function buildMachineInfo() {
    const snap = getLiveSnapshot();
    const pm = getParamMap();
    return {
      success: true,
      machine: {
        name: "BullmerFabricScanner V1 (在线模拟)",
        serial: pm.MachineSerialNumber || "AI02-FDT-2200-test2",
        project: Number(pm.MachineProject || 0),
        stateName: snap.machine_state === 1 ? "RUNNING" : "IDLE",
        deviceCount: 9,
        taskCount: 6,
      },
      devices: {
        plc: { key: "plc", name: "PLC 控制器", enabled: true, connected: true, port: "192.168.1.10:502", state: "READY", currentY: snap.currentY, speed: snap.speed },
        camera1: { key: "camera1", name: "线阵相机 1 (IKap)", enabled: true, connected: true, deviceType: Number(pm.CameraDeviceType || 82), exposure: Number(pm.ExposureTime || 150), fps: 42.5 },
        camera2: { key: "camera2", name: "线阵相机 2 (IKap)", enabled: true, connected: true, deviceType: Number(pm.CameraDeviceType || 82), exposure: Number(pm.ExposureTime_camera2 || 150), fps: 42.5 },
        devlight1: { key: "devlight1", name: "顶光光源控制器", enabled: pm.IsEnableLight !== "0", connected: true, port: pm.LightPortName || "COM25", brightness: simState.lightBrightness[1] },
        lightband: { key: "lightband", name: "独立灯带 (STM32)", enabled: pm.IsEnableLightBand !== "0", connected: true, port: pm.LightBandPortName || "COM9", color: simState.lightBandColor },
        printer: { key: "printer", name: "ESC 热敏打印机", enabled: pm.IsEnableESCPrinter !== "0", connected: simState.printerConnected, status: "ONLINE" },
        colorreader_ls: { key: "colorreader_ls", name: "林上色差仪 (USB HID)", enabled: pm.IsEnableColorReaderLS !== "0", connected: simState.colorLsConnected, lastDeltaE: simState.colorLsLast.deltaE },
        colorreader_ble: { key: "colorreader_ble", name: "林上测色仪 (BLE)", enabled: pm.IsEnableColorReaderBle !== "0", connected: simState.colorBleConnected, nameBle: pm.ColorReaderBleName || "LS172007480" },
        touchpad: { key: "touchpad", name: "工业触摸板", enabled: pm.IsEnableTouchPad !== "0", connected: simState.touchpadOpen, port: simState.touchpadPort, baud: simState.touchpadBaud },
      },
      tasks: {
        AutoAdjustBrightness: { key: "AutoAdjustBrightness", name: "自动调光任务", debug: true, running: true, target: 120, light: simState.lightBrightness[1] },
        WidthDetectTask: { key: "WidthDetectTask", name: "幅宽检测任务", debug: true, running: true, widthCm: snap.clothWidth },
        TicketLabelTask: { key: "TicketLabelTask", name: "贴标控制任务", debug: true, running: true, queue: 0 },
        LightTimeoutTask: { key: "LightTimeoutTask", name: "停机超时关灯", debug: true, running: true, timeoutSec: Number(pm["LightTimeoutTask.TimeoutSec"] || 5) },
        ColorDiffTask: { key: "ColorDiffTask", name: "色差采集任务", debug: true, running: true, deltaE: simState.colorLsLast.deltaE },
        ERPUploadTask: { key: "ERPUploadTask", name: "ERP 同步任务", debug: true, running: pm.IsButtJointERP === "1", intervalSec: Number(pm.ERPUploadInterval || 35) },
      },
      systemSetting: pm,
      defectsetting: { ClothID: snap.ClothID, CheckDefectType: pm.CheckDefectType || "K" },
      sheet: { CheckID: snap.CheckID, TotalDefects: snap.TotalDefects, LengthM: (snap.currentY / 1000).toFixed(2) },
    };
  }

  function buildRuntimeLog() {
    const snap = getLiveSnapshot();
    return [
      nowStr(28) + " [INFO] [MainUI] BullmerFabricScanner V1 static preview initialized",
      nowStr(25) + " [INFO] [DBOperate] Loaded " + listParams().length + " rows from sys_SetValue",
      nowStr(22) + " [INFO] [PLCCommunication] Connected 1PLC (80 IO) & 2PLC (32 IO)",
      nowStr(18) + " [DEBUG] [Camera] IKapCamera device=82 exposure=" + snap.exposure + "us precX=0.12mm",
      nowStr(15) + " [INFO] [DefectSetting] Loaded ClothID=" + snap.ClothID + " (18 open defect types)",
      nowStr(11) + " [DEBUG] [AutoAdjustBrightness] meanL=119.4 target=120 light=" + simState.lightBrightness[1] + " (stable)",
      nowStr(7)  + " [INFO] [Detector] Inference avg=8.4ms queue=0 totalDefects=" + snap.TotalDefects,
      nowStr(4)  + " [WARN] [ColorReaderLS] Simulated HID deltaE=0.42 within threshold 1.00",
      nowStr(1)  + " [INFO] [RealTimeStatus] Y=" + (Number(snap.currentY || 0) / 1000).toFixed(2) + "m speed=" + Number(snap.speed || 0).toFixed(2) + "m/s width=" + Number(snap.clothWidth || 184.5).toFixed(1) + "cm",
    ].join("\n");
  }

  function buildTaskLog(taskName) {
    const name = taskName || "AutoAdjustBrightness";
    return [
      nowStr(16) + " [INFO] [" + name + "] Task worker started (simulation mode)",
      nowStr(12) + " [DEBUG] [" + name + "] Heartbeat OK, queue_depth=0, avg_cost=3.2ms",
      nowStr(8)  + " [INFO] [" + name + "] Synced parameters from sys_SetValue",
      nowStr(4)  + " [DEBUG] [" + name + "] Cycle completed without error",
      nowStr(1)  + " [INFO] [" + name + "] Ready for next trigger",
    ].join("\n");
  }

  function buildParament(type) {
    const t = String(type || "syssetting").toLowerCase();
    if (t === "defectsetting") {
      const ds = findAncestorProp("__V1_DEFECT_SETTINGS__");
      const out = {};
      if (ds && ds.rowsByClothId) {
        const rows = ds.rowsByClothId[String(ds.selectedClothId)] || ds.rowsByClothId["0"] || [];
        rows.forEach(function (r) {
          out[r[0] + " " + r[2] + " (" + r[3] + ")"] =
            "check=" + r[1] + ", prec=" + r[6] + "%, x=[" + r[7] + "," + r[8] + "], y=[" + r[9] + "," + r[10] + "], autoTicket=" + r[11];
        });
      }
      return out;
    }
    if (t === "plc" || t === "plctest") return buildPlcRegs();
    return getParamMap();
  }

  function jsonResp(obj) {
    return Promise.resolve(
      new Response(JSON.stringify(obj), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      })
    );
  }

  function textResp(txt) {
    return Promise.resolve(
      new Response(String(txt), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }

  const origFetch = global.fetch ? global.fetch.bind(global) : null;

  function fetchStaticJson(relPath) {
    if (!origFetch) return Promise.resolve({});
    return origFetch(getSiteBasePrefix() + relPath)
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; });
  }

  global.fetch = function (input, init) {
    try {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      const u = new URL(urlStr, global.location.href);
      const p = u.pathname;

      if (p.indexOf("/api/") === 0) {
        const pm = getParamMap();
        const snap = getLiveSnapshot();

        // === Settings ===
        if (p === "/api/v0/settings/syssettings") return jsonResp(pm);
        if (p === "/api/v0/settings/advanced") {
          return jsonResp(listParams().map(function (x) { return { KeyName: x.key, KeyValue: x.val, Remark: x.remark }; }));
        }
        if (p === "/api/v0/settings/advanced/get") {
          const key = u.searchParams.get("key") || "";
          const found = getParam(key);
          return jsonResp({ success: !!found, KeyName: key, KeyValue: found ? found.val : "", Remark: found ? found.remark : "" });
        }
        if (p === "/api/v0/settings/advanced/set" || p === "/api/v0/settings/syssetvalue/set") {
          const key = u.searchParams.get("key") || u.searchParams.get("keyname") || "";
          const val = u.searchParams.get("val") != null ? u.searchParams.get("val") : u.searchParams.get("value");
          const remark = u.searchParams.get("remark") || "";
          if (!key) return jsonResp({ success: false, error: "missing key" });
          setParam(key, val == null ? "" : val, remark);
          return jsonResp({ success: true, KeyName: key, KeyValue: val == null ? "" : val });
        }
        if (p === "/api/v0/settings/reload") return jsonResp({ success: true, reloaded: true });
        if (p === "/api/v0/settings/autobrightness") {
          return jsonResp({
            success: true,
            enabled: pm.IsAutoAdjustBrightnessMode !== "0",
            mode: Number(pm.IsAutoAdjustBrightnessMode || 1),
            task: Number(pm.AutoAdjustBrightnessTask || 1),
            target: Number(pm["AutoAdjustBrightness.baseTargetBrightness"] || 120),
            currentLight: simState.lightBrightness[1],
            currentMeanL: 119.4,
            stable: true,
            params: pm,
          });
        }
        if (p === "/api/v0/settings/autobrightness/set" || p === "/api/v0/settings/autobrightness/reset") {
          u.searchParams.forEach(function (v, k) { setParam(k, v, ""); });
          return jsonResp({ success: true, message: "自动调光模拟参数已更新" });
        }
        if (p === "/api/v0/settings/lightband") {
          return jsonResp({
            success: true,
            enabled: pm.IsEnableLightBand !== "0",
            color: simState.lightBandColor,
            port: pm.LightBandPortName || "COM9",
            xOffset: Number(pm.LightBandXOffset || 0),
            xStep: Number(pm.LightBandXStep || 16.67),
            deviceType: Number(pm.LightBandDeviceType || 2),
          });
        }
        if (p === "/api/v0/settings/lightband/set") {
          if (u.searchParams.get("color")) {
            simState.lightBandColor = u.searchParams.get("color").replace("#", "");
            setParam("LightBandColor", simState.lightBandColor, "灯带颜色");
          }
          if (u.searchParams.get("xOffset") != null) setParam("LightBandXOffset", u.searchParams.get("xOffset"), "");
          if (u.searchParams.get("xStep") != null) setParam("LightBandXStep", u.searchParams.get("xStep"), "");
          return jsonResp({ success: true, color: simState.lightBandColor });
        }
        if (p === "/api/v0/settings/model/model_api_versions") {
          return jsonResp({ success: true, versions: [0, 1, 2, 3], current: Number(pm.inference_Method_Version || 2) });
        }
        if (p === "/api/v0/settings/model/scan_paths") {
          return jsonResp({ success: true, paths: [pm.inference_model_path || "D:/models/v2609/conf/algorithm/plainKnit/parameters/detect/detection.xml", pm.ModelFile || "D:/models/v26_20261207/best_ckpt.trt"] });
        }
        if (p.indexOf("/api/v0/settings/defects") === 0) {
          const ds = findAncestorProp("__V1_DEFECT_SETTINGS__");
          const rows = ds && ds.rowsByClothId ? (ds.rowsByClothId[String(ds.selectedClothId)] || []) : [];
          return jsonResp({ success: true, defects: rows.map(function (r) { return { ID: r[0], IsDefaultCheck: r[1], Name: r[3], CustomerName: r[2], Name_en: r[4], Color: r[5], Precision: r[6] }; }) });
        }

        // === Machine / Setup / Slots ===
        if (p === "/api/v0/machine/info" || p === "/api/v0/machine/status") return jsonResp(buildMachineInfo());
        if (p === "/api/v0/debug/machine/initconfig") {
          return jsonResp({
            MachineProject: pm.MachineProject || "0",
            MachineType: pm.MachineType || "2",
            CameraDeviceType: pm.CameraDeviceType || "82",
            LightMode: pm.LightMode || "1",
            LightDeviceType: pm.LightDeviceType || "2",
            CheckDefectType: pm.CheckDefectType || "K",
            Layout: pm.Layout || "0",
            IsEnableTicket: pm.IsEnableTicket || "1",
            IsEnableLightBand: pm.IsEnableLightBand || "1",
            IsEnableColorReaderLS: pm.IsEnableColorReaderLS || "1",
            IsEnableColorReaderBle: pm.IsEnableColorReaderBle || "1",
            IsEnableTouchPad: pm.IsEnableTouchPad || "1",
            IsEnableESCPrinter: pm.IsEnableESCPrinter || "1",
            IsButtJointERP: pm.IsButtJointERP || "0",
            WeightMode: pm.WeightMode || "1",
          });
        }
        if (p === "/api/v0/debug/setup/camera_type") {
          return jsonResp([
            { type: 0, description: "Dahua 线阵" },
            { type: 1, description: "DALSA 线阵" },
            { type: 4, description: "海康 8K 线阵" },
            { type: 42, description: "HkCamera2 海康二代" },
            { type: 8, description: "IKapCamera 艾科主力" },
            { type: 81, description: "IKapCamera2 双面/多路" },
            { type: 82, description: "IKapCamera2 彩色线阵" },
            { type: 888, description: "IKapCamera2Sp 分时频闪" },
          ]);
        }
        if (p === "/api/v0/debug/setup/projecttype") {
          return jsonResp([
            { type: 0, description: "单线验布机 (V1)" },
            { type: 22, description: "恒田双线 (Dual2)" },
            { type: 23, description: "加装模式 (V1Online)" },
            { type: 3, description: "面阵拼接 (AreaV2)" },
            { type: 33, description: "面阵不拼图" },
          ]);
        }
        if (p === "/api/v0/debug/setup/setparams") {
          u.searchParams.forEach(function (v, k) { setParam(k, v, ""); });
          return jsonResp({ success: true, message: "机型参数已保存（模拟）" });
        }
        if (p === "/api/v0/debug/device_slots") {
          return jsonResp({
            success: true,
            slots: [
              { id: "camera", name: "相机", enabled: true, value: pm.CameraDeviceType || "82" },
              { id: "light", name: "光源", enabled: pm.IsEnableLight !== "0", value: pm.LightDeviceType || "2" },
              { id: "lightband", name: "灯带", enabled: pm.IsEnableLightBand !== "0", value: pm.LightBandDeviceType || "2" },
              { id: "printer", name: "打印机", enabled: pm.IsEnableESCPrinter !== "0", value: "1" },
              { id: "touchpad", name: "触摸板", enabled: pm.IsEnableTouchPad !== "0", value: "1" },
              { id: "colorreader_ls", name: "林上色差仪(USB)", enabled: pm.IsEnableColorReaderLS !== "0", value: "1" },
              { id: "colorreader_ble", name: "林上测色仪(BLE)", enabled: pm.IsEnableColorReaderBle !== "0", value: "1" },
            ],
          });
        }
        if (p === "/api/v0/debug/device_slots/set") {
          u.searchParams.forEach(function (v, k) { if (k !== "slot") setParam(k, v, ""); });
          return jsonResp({ success: true });
        }

        // === Debug Core (Variables / Logs / SharedMemory) ===
        if (p === "/api/v0/debug/globalvars" || p === "/api/v0/realtime/globalvars") return jsonResp(buildGlobalVars());
        if (p === "/api/v0/debug/log") return textResp(buildRuntimeLog());
        if (p === "/api/v0/debug/tasklog") return textResp(buildTaskLog(u.searchParams.get("task")));
        if (p === "/api/v0/debug/parament") return jsonResp(buildParament(u.searchParams.get("type")));
        if (p === "/api/v0/debug/plcregs" || p === "/api/v0/plc/regs") return jsonResp(buildPlcRegs());
        if (p === "/api/v0/debug/sharedmemory") return jsonResp(snap);
        if (p === "/api/v0/debug/sharedmemory/set") {
          const kn = u.searchParams.get("keyname") || "";
          const kv = u.searchParams.get("keyvalue") || "";
          const kt = u.searchParams.get("keytype") || "string";
          if (kn) {
            if (kt === "int") sharedMem[kn] = parseInt(kv, 10) || 0;
            else if (kt === "float") sharedMem[kn] = parseFloat(kv) || 0;
            else if (kt === "bool") sharedMem[kn] = kv === "true" || kv === "1";
            else sharedMem[kn] = kv;
          }
          return jsonResp({ success: true, key: kn, value: sharedMem[kn] });
        }

        // === PLC Config / Alarms / Status / Registers ===
        if (p === "/api/v0/plc/registers/config") {
          if (simState.plcRegistersCache) {
            return jsonResp({ success: true, path: "configs/plcregisters.json", config: simState.plcRegistersCache });
          }
          return fetchStaticJson("configs/plcregisters.json").then(function (cfg) {
            simState.plcRegistersCache = cfg;
            return new Response(JSON.stringify({ success: true, path: "configs/plcregisters.json", config: cfg }), {
              status: 200,
              headers: { "Content-Type": "application/json; charset=utf-8" },
            });
          });
        }
        if (p === "/api/v0/plc/alarm/config" || p === "/api/v0/plc/alarm/config/reload") {
          if (simState.alarmConfigCache && p === "/api/v0/plc/alarm/config") {
            return jsonResp({ success: true, path: "configs/plc_alarm.json", config: simState.alarmConfigCache });
          }
          return fetchStaticJson("configs/plc_alarm.json").then(function (cfg) {
            simState.alarmConfigCache = cfg;
            return new Response(JSON.stringify({ success: true, path: "configs/plc_alarm.json", config: cfg }), {
              status: 200,
              headers: { "Content-Type": "application/json; charset=utf-8" },
            });
          });
        }
        if (p === "/api/v0/plc/alarm/config/save") {
          try {
            if (init && init.body) simState.alarmConfigCache = JSON.parse(init.body);
          } catch (_) {}
          return jsonResp({ success: true, message: "报警配置已保存（内存模拟）" });
        }
        if (p === "/api/v0/plc/alarm") return jsonResp({});
        if (p === "/api/v0/plc/alarm/list") return jsonResp([]);
        if (p === "/api/v0/plc/reg") {
          const addr = Number(u.searchParams.get("addr") || u.searchParams.get("address") || 0);
          const regs = buildPlcRegs();
          return jsonResp({ success: true, addr: addr, value: regs[addr] || 0 });
        }
        if (p === "/api/v0/plc/reg/set") {
          const addr = Number(u.searchParams.get("addr") || u.searchParams.get("address") || 0);
          const val = Number(u.searchParams.get("value") || u.searchParams.get("val") || 0);
          simRegs[addr] = val & 0xffff;
          return jsonResp({ success: true, addr: addr, value: simRegs[addr] });
        }
        if (p === "/api/v0/plc/bit/set") {
          const addr = Number(u.searchParams.get("addr") || 0);
          const bit = Number(u.searchParams.get("bit") || 0);
          const val = u.searchParams.get("value") === "1" || u.searchParams.get("val") === "1" || u.searchParams.get("value") === "true";
          const cur = simRegs[addr] || 0;
          simRegs[addr] = val ? (cur | (1 << bit)) : (cur & ~(1 << bit));
          return jsonResp({ success: true, addr: addr, bit: bit, value: val ? 1 : 0 });
        }
        if (p === "/api/v0/plc/motor/speed" || p === "/api/v0/plc/command" || p.indexOf("/api/v0/plc/tension/") === 0 || p === "/api/v0/plc/fastsetting") {
          return jsonResp({ success: true, message: "PLC 模拟指令已执行" });
        }
        if (p === "/api/v0/plc/light/brightness/get") return jsonResp({ success: true, brightness: simState.lightBrightness[1], value: simState.lightBrightness[1] });
        if (p === "/api/v0/debug/plc/rollmode/get") return jsonResp({ success: true, mode: simState.rollMode });
        if (p === "/api/v0/debug/plc/rollmode/set") {
          simState.rollMode = Number(u.searchParams.get("mode") || 0);
          return jsonResp({ success: true, mode: simState.rollMode });
        }
        if (p === "/api/v0/realtime/plc/status" || p === "/api/v0/realtime/realstatus") {
          return jsonResp({
            success: true,
            connected: true,
            isConnected: true,
            running: snap.machine_state === 1,
            machineState: snap.machine_state,
            currentY: snap.currentY,
            length: Number((snap.currentY / 1000).toFixed(2)),
            speed: snap.speed,
            encoderSpeed: snap.speed,
            motorSpeed: snap.speed,
            clothWidth: snap.clothWidth,
            width: snap.clothWidth,
            leftWidth: Number((snap.clothWidth / 2 - 0.8).toFixed(1)),
            rightWidth: Number((snap.clothWidth / 2 + 0.8).toFixed(1)),
            tension: snap.tension,
            fabricTension: snap.tension,
            rollTension: snap.rollTension || 45.0,
            weight: 24.6,
            hasCloth: true,
            noCloth: false,
            alarm: snap.AlarmCode || 0,
            regs: buildPlcRegs(),
          });
        }

        // === Camera & Calibration ===
        if (p === "/api/v0/realtime/camera/list") {
          return jsonResp({
            success: true,
            cameras: [
              { id: 0, index: 0, name: "IKapCamera-0 (Left)", connected: true, opened: true, width: 4096, height: 1000, exposure: Number(pm.ExposureTime_camera || 120), fps: 42.5, deviceType: Number(pm.CameraDeviceType || 82) },
              { id: 1, index: 1, name: "IKapCamera-1 (Right)", connected: true, opened: true, width: 4096, height: 1000, exposure: Number(pm.ExposureTime_camera2 || 150), fps: 42.5, deviceType: Number(pm.CameraDeviceType || 82) },
            ],
          });
        }
        if (p === "/api/v0/realtime/camera/exposure") {
          const val = u.searchParams.get("exposure") || u.searchParams.get("value");
          if (val != null) setParam("ExposureTime", val, "曝光时间");
          return jsonResp({ success: true, exposure: Number(pm.ExposureTime || 150) });
        }
        if (p.indexOf("/api/v0/devices/camera") === 0) {
          return jsonResp({
            success: true,
            connected: true,
            opened: true,
            deviceType: Number(pm.CameraDeviceType || 82),
            width: 4096,
            height: 1000,
            exposure: Number(pm.ExposureTime || 150),
            fps: 42.5,
            message: "相机模拟在线",
          });
        }
        if (p === "/api/v0/debug/calib/widthsensor/info") {
          return jsonResp({ success: true, leftEdge: 120.4, rightEdge: 1965.4, widthMm: 1845.0, widthCm: 184.5, ratio: Number(pm.ClothWidthRatio || 1.0) });
        }
        if (p.indexOf("/api/v0/debug/calib/") === 0) {
          return jsonResp({ success: true, calibrated: true, precisionX: Number(pm.CameraPrecisionX || 0.12), message: "模拟标定成功" });
        }

        // === Serial & Strobe Light ===
        if (p === "/api/v0/devices/light/ports") {
          return jsonResp({ success: true, ports: ["COM1", "COM2", "COM3", "COM4", "COM9", "COM21", "COM23", "COM25"] });
        }
        if (p === "/api/v0/devices/light/status") {
          return jsonResp({
            success: true,
            connected: true,
            open: simState.lightOpen,
            port: pm.LightPortName || "COM25",
            baud: Number(pm.LightBaudRate || 19200),
            type: Number(pm.LightDeviceType || 2),
            brightness: simState.lightBrightness[1],
            channels: [simState.lightBrightness[1], simState.lightBrightness[2], simState.lightBrightness[3], simState.lightBrightness[4]],
          });
        }
        if (p === "/api/v0/devices/light/brightness") {
          const ch = Number(u.searchParams.get("channel") || 1);
          const v = Number(u.searchParams.get("value") || 0);
          simState.lightBrightness[ch] = v;
          if (ch === 1) setParam("LightBrightness", String(v), "顶光光源亮度");
          return jsonResp({ success: true, channel: ch, value: v, brightness: v });
        }
        if (p.indexOf("/api/v0/devices/light") === 0) {
          return jsonResp({ success: true, connected: true, message: "光源模拟指令成功" });
        }

        // === LightBand 1 & 2 ===
        if (p === "/api/v0/devices/lightband2/status") {
          return jsonResp({
            success: true,
            connected: true,
            port: pm.LightBandPortName || "COM9",
            color: simState.lightBandColor,
            ledCount: 120,
            activeLeds: simState.lightBand2Leds,
            xOffset: Number(pm.LightBandXOffset || 0),
            xStep: Number(pm.LightBandXStep || 16.67),
          });
        }
        if (p.indexOf("/api/v0/devices/lightband") === 0) {
          return jsonResp({ success: true, connected: true, color: simState.lightBandColor, message: "灯带模拟指令已发送" });
        }

        // === NonStop Labeler & Ticket ===
        if (p.indexOf("/api/v0/devices/nonstop") === 0) {
          return jsonResp({
            success: true,
            connected: true,
            labelerConnected: true,
            keyenceConnected: true,
            labelerPort: pm["NonStopLabelling.LabelerPortName"] || "COM23",
            keyencePort: pm["NonStopLabelling.KeyencePortName"] || "COM21",
            queueSize: 0,
            lastBarcode: "BFS-20261230-001",
            message: "不停机贴标模拟在线",
          });
        }
        if (p === "/api/v0/debug/ticket/frame") {
          return jsonResp({ success: true, currentY: snap.currentY, queue: [], stopOffset: Number(pm.ClothStopOffset || 2102), edgeOffset: Number(pm.EdgeTicketOffset || 7) });
        }

        // === Printer (ESC & ZPL) ===
        if (p === "/api/v0/devices/printer/status" || p === "/api/v0/devices/printer/printerstatus") {
          return jsonResp({ success: true, connected: simState.printerConnected, online: simState.printerConnected, paperOk: true, coverClosed: true, model: "ESC/POS 80mm (模拟)" });
        }
        if (p === "/api/v0/devices/printer/connect") { simState.printerConnected = true; return jsonResp({ success: true, connected: true, message: "打印机已连接（模拟）" }); }
        if (p === "/api/v0/devices/printer/disconnect") { simState.printerConnected = false; return jsonResp({ success: true, connected: false, message: "打印机已断开（模拟）" }); }
        if (p === "/api/v0/devices/printer/serialportinfo") return jsonResp({ success: true, ports: ["COM1", "COM5", "USB001"] });
        if (p.indexOf("/api/v0/devices/printer/") === 0) return jsonResp({ success: true, message: "打印机模拟操作已执行" });

        // === Color Readers (LS USB HID & BLE) ===
        if (p.indexOf("/api/v0/devices/colorreaderls") === 0) {
          if (p.endsWith("/connect")) simState.colorLsConnected = true;
          if (p.endsWith("/disconnect")) simState.colorLsConnected = false;
          if (p.endsWith("/setmode")) simState.colorLsMode = Number(u.searchParams.get("mode") || 0);
          if (p.endsWith("/measure")) {
            simState.colorLsLast = {
              L: Number((62 + (Math.random() - 0.5) * 1.4).toFixed(2)),
              a: Number((-1.1 + (Math.random() - 0.5) * 0.6).toFixed(2)),
              b: Number((4.6 + (Math.random() - 0.5) * 0.6).toFixed(2)),
              deltaE: Number((0.25 + Math.random() * 0.75).toFixed(2)),
              ts: new Date().toISOString(),
            };
          }
          return jsonResp({
            success: true,
            present: true,
            connected: simState.colorLsConnected,
            mode: simState.colorLsMode,
            model: "LS175 (USB HID 模拟)",
            serial: "LS-HID-2026001",
            L: simState.colorLsLast.L,
            a: simState.colorLsLast.a,
            b: simState.colorLsLast.b,
            deltaE: simState.colorLsLast.deltaE,
            last: simState.colorLsLast,
          });
        }
        if (p.indexOf("/api/v0/devices/colorreaderble") === 0) {
          if (p.endsWith("/connect")) simState.colorBleConnected = true;
          if (p.endsWith("/disconnect")) simState.colorBleConnected = false;
          if (p.endsWith("/setmode")) simState.colorBleMode = Number(u.searchParams.get("mode") || 0);
          if (p.endsWith("/scan")) {
            return jsonResp({ success: true, devices: [{ name: pm.ColorReaderBleName || "LS172007480", address: pm.ColorReaderBleAddress || "F9:A6:51:1A:98:59", rssi: -54 }] });
          }
          if (p.endsWith("/measure")) {
            simState.colorBleLast = {
              L: Number((62.2 + (Math.random() - 0.5) * 1.2).toFixed(2)),
              a: Number((-1.0 + (Math.random() - 0.5) * 0.5).toFixed(2)),
              b: Number((4.5 + (Math.random() - 0.5) * 0.5).toFixed(2)),
              deltaE: Number((0.2 + Math.random() * 0.65).toFixed(2)),
              ts: new Date().toISOString(),
            };
          }
          return jsonResp({
            success: true,
            present: true,
            connected: simState.colorBleConnected,
            mode: simState.colorBleMode,
            name: pm.ColorReaderBleName || "LS172007480",
            address: pm.ColorReaderBleAddress || "F9:A6:51:1A:98:59",
            L: simState.colorBleLast.L,
            a: simState.colorBleLast.a,
            b: simState.colorBleLast.b,
            deltaE: simState.colorBleLast.deltaE,
            last: simState.colorBleLast,
          });
        }

        // === TouchPad ===
        if (p === "/api/v0/devices/touchpad/ports") return jsonResp({ success: true, ports: ["COM6", "COM7", "COM8"] });
        if (p === "/api/v0/devices/touchpad/open" || p === "/api/v0/devices/touchpad/reconnect") { simState.touchpadOpen = true; return jsonResp({ success: true, open: true, port: simState.touchpadPort }); }
        if (p === "/api/v0/devices/touchpad/close") { simState.touchpadOpen = false; return jsonResp({ success: true, open: false }); }
        if (p === "/api/v0/devices/touchpad/setport") { simState.touchpadPort = u.searchParams.get("port") || "COM7"; return jsonResp({ success: true, port: simState.touchpadPort }); }
        if (p === "/api/v0/devices/touchpad/setbaud") { simState.touchpadBaud = Number(u.searchParams.get("baud") || 115200); return jsonResp({ success: true, baud: simState.touchpadBaud }); }
        if (p === "/api/v0/devices/touchpad/status" || p === "/api/v0/devices/touchpad/frame" || p === "/api/v0/devices/touchpad/clear") {
          return jsonResp({ success: true, open: simState.touchpadOpen, connected: simState.touchpadOpen, port: simState.touchpadPort, baud: simState.touchpadBaud, points: [], frame: { x: 0, y: 0, a: 0, b: 0 } });
        }

        // === Fallback ===
        return jsonResp({ success: true, mock: true, path: p });
      }
    } catch (_) {}
    return origFetch ? origFetch(input, init) : Promise.reject(new Error("fetch unavailable"));
  };

  global.__V1_STATIC_MOCK__ = {
    listParams: listParams,
    getParamMap: getParamMap,
    getParam: getParam,
    setParam: setParam,
    getLiveSnapshot: getLiveSnapshot,
  };
})(window);
