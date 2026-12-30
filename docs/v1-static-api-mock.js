/*
 * Static API mock bridge for v1-help.html (newhelp.html) & v1-debug.html (debug.html)
 * Syncs live with parent v1-main.html via window.parent.__V1_BRIDGE__ when embedded,
 * or operates standalone using window.__V1_DB_SYS_PARAMS__ / __V1_PLC_IO__ / __V1_DEFECT_SETTINGS__.
 */
(function (global) {
  "use strict";

  function getBridge() {
    try {
      if (global.parent && global.parent !== global && global.parent.__V1_BRIDGE__) {
        return global.parent.__V1_BRIDGE__;
      }
    } catch (_) {}
    return null;
  }

  // Fallback local param store when opened standalone in a new tab
  const localParams = (global.__V1_DB_SYS_PARAMS__ || []).map(function (r) {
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
      "light.brightness": String(snap.brightness),
      "light.mode": pm.LightMode || "1",
      "light.port": pm.LightPortName || "COM25",
      "detector.inferMs": "8.4",
      "detector.defectCount": String(snap.TotalDefects || 0),
      "detector.checkDefectType": pm.CheckDefectType || "K",
      "plc.connected": String(!!snap.PLCConnected),
      "plc.alarmHex": "0x" + Number(snap.AlarmCode || 0).toString(16).toUpperCase().padStart(4, "0"),
      "MemoryPoolStats": "pool=18/64 (28%) global=0.42/2.00GB",
      "tasks.AutoAdjustBrightness": "RUNNING (target=120, light=58)",
      "tasks.LightTimeoutTask": "IDLE (timeout=5s)",
      "tasks.WidthDetectTask": "RUNNING (184.5cm)",
      "tasks.TicketLabelTask": "READY (queue=0)",
      "tasks.ColorDiffTask": "READY (HID=OK)",
      "tasks.ERPUploadTask": "IDLE (interval=35s)",
    };
  }

  function buildPlcRegs() {
    const regs = {
      0: 0x0001, 1: 0x0000, 2: 0x0190, 3: 0x0140, 4: 0x0735, 5: 0x00F6,
      10: 0x0000, 11: 0x0001, 12: 0x0000,
      20: 0x0066, 23: 0x0062, 26: 0x0000, 28: 0x0000, 30: 0x0001, 34: 0x0000,
      50: 0x0064, 52: 0x0068, 54: 0x00B9, 69: 0x0023, 72: 0x000A, 74: 0x0001,
      82: 0x6EF0, 85: 0x0062, 87: 0x005F, 89: 0x0000, 91: 0x0064, 93: 0x01E5,
      95: 0x01F4, 100: 0x0140, 101: 0x0064, 102: 0x01C2, 103: 0x0064,
      110: 0x001C, 111: 0x00C8, 112: 0x0334, 113: 0x01E5, 114: 0x00D2,
      115: 0x0320, 116: 0x0200, 117: 0x0000, 118: 0x1388, 119: 0x099C,
      120: 0x026C, 145: 0x0000,
    };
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
            regs[a] = num < 0 ? (num & 0xffff) : (num & 0xffff);
          }
        });
      });
    }
    return regs;
  }

  function nowStr(offsetSec) {
    const d = new Date(Date.now() - (offsetSec || 0) * 1000);
    const pad = function (n) { return String(n).padStart(2, "0"); };
    return (
      d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()) + ".120"
    );
  }

  function buildRuntimeLog() {
    const snap = getLiveSnapshot();
    return [
      nowStr(28) + " [INFO] [MainUI] BullmerFabricScanner V1 static preview initialized",
      nowStr(25) + " [INFO] [DBOperate] Loaded " + listParams().length + " rows from sys_SetValue",
      nowStr(22) + " [INFO] [PLCCommunication] Connected 1PLC (80 IO) & 2PLC (32 IO)",
      nowStr(18) + " [DEBUG] [Camera] IKapCamera device=82 exposure=" + snap.exposure + "us precX=0.12mm",
      nowStr(15) + " [INFO] [DefectSetting] Loaded ClothID=" + snap.ClothID + " (18 open defect types)",
      nowStr(11) + " [DEBUG] [AutoAdjustBrightness] meanL=119.4 target=120 light=" + snap.brightness + " (stable)",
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
      const ds = global.__V1_DEFECT_SETTINGS__;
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
    if (t === "plc" || t === "plctest") {
      return buildPlcRegs();
    }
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
  global.fetch = function (input, init) {
    try {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      const u = new URL(urlStr, global.location.href);
      const p = u.pathname;
      if (p.indexOf("/api/v0/") === 0) {
        if (p === "/api/v0/settings/syssettings") {
          return jsonResp(getParamMap());
        }
        if (p === "/api/v0/settings/advanced") {
          return jsonResp(
            listParams().map(function (x) {
              return { KeyName: x.key, KeyValue: x.val, Remark: x.remark };
            })
          );
        }
        if (p === "/api/v0/settings/advanced/get") {
          const key = u.searchParams.get("key") || "";
          const found = getParam(key);
          return jsonResp({
            success: !!found,
            KeyName: key,
            KeyValue: found ? found.val : "",
            Remark: found ? found.remark : "",
          });
        }
        if (p === "/api/v0/settings/advanced/set") {
          const key = u.searchParams.get("key") || "";
          const val = u.searchParams.get("val");
          const remark = u.searchParams.get("remark") || "";
          if (!key) return jsonResp({ success: false, error: "missing key" });
          setParam(key, val == null ? "" : val, remark);
          return jsonResp({ success: true, KeyName: key, KeyValue: val == null ? "" : val });
        }
        if (p === "/api/v0/settings/reload") {
          return jsonResp({ success: true, reloaded: true });
        }
        if (p === "/api/v0/debug/machine/initconfig") {
          const pm = getParamMap();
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
        if (p === "/api/v0/debug/globalvars") {
          return jsonResp(buildGlobalVars());
        }
        if (p === "/api/v0/debug/log") {
          return textResp(buildRuntimeLog());
        }
        if (p === "/api/v0/debug/tasklog") {
          return textResp(buildTaskLog(u.searchParams.get("task")));
        }
        if (p === "/api/v0/debug/parament") {
          return jsonResp(buildParament(u.searchParams.get("type")));
        }
        if (p === "/api/v0/debug/plcregs") {
          return jsonResp(buildPlcRegs());
        }
        if (p === "/api/v0/debug/sharedmemory") {
          return jsonResp(getLiveSnapshot());
        }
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
