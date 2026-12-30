// PLC status monitor — IO/alarm from configs/plcregisters.json (VW-based)

var IO_PLC1_VWS = [150, 152, 154, 158, 160];
var IO_PLC2_VWS = [156, 162];

var ALARM_REGISTER_SPECS = [
    { groupKey: 'vw6', vw: 6, namePattern: /^REG$|VW6/i, title: 'VW6 报警' },
    { groupKey: 'label', vw: 8, namePattern: /diticket/i, title: '贴标故障' },
    { groupKey: 'motor', vw: 10, namePattern: /diroller/i, title: '电机状态' },
    { groupKey: 'plc', vw: 16, namePattern: /dimach/i, title: '设备报警' }
];

function parseVwNumber(text) {
    var m = String(text || '').match(/VW(\d+)/i);
    return m ? parseInt(m[1], 10) : -1;
}

function parseModbusIndex(reg) {
    if (!reg) return -1;
    var addr = String(reg.address || '').trim();
    if (!addr) return -1;
    if (/^[0-9A-Fa-f]+$/.test(addr)) return parseInt(addr, 16);
    return parseInt(addr, 10);
}

function findRegisterByVw(registers, vw) {
    var list = registers || [];
    for (var i = 0; i < list.length; i++) {
        if (parseVwNumber(list[i].plcAddress) === vw) return list[i];
    }
    return null;
}

function getRegisterValue(regs, regOrAddress) {
    var reg = typeof regOrAddress === 'object' ? regOrAddress : null;
    var address = reg ? String(reg.address || '') : String(regOrAddress || '');
    var idx = reg ? parseModbusIndex(reg) : (parseInt(address, 16));
    if (!isNaN(idx)) {
        if (regs[idx] != null) return regs[idx];
        if (regs[String(idx)] != null) return regs[String(idx)];
    }
    if (reg) {
        var vw = parseVwNumber(reg.plcAddress);
        if (vw >= 0) {
            var wordIdx = vw / 2;
            if (regs[wordIdx] != null) return regs[wordIdx];
            if (regs[String(wordIdx)] != null) return regs[String(wordIdx)];
        }
    }
    return null;
}

function isIoAddressText(text) {
    return /\b[IQ]\d+\.\d+\b/.test(String(text || ''));
}

function isIoBit(bit) {
    return isIoAddressText(bit.access) || isIoAddressText(bit.plcAddress);
}

function parseIoAddress(bit) {
    var text = (bit.access || '') + ' ' + (bit.plcAddress || '');
    var match = text.match(/\b([IQ]\d+\.\d+)\b/);
    if (match) return match[1];
    return 'BIT' + String(bit.bit || '').padStart(2, '0');
}

function stripIoLabelText(text) {
    var s = String(text || '').trim();
    if (!s || s === 'DI' || s === 'DO' || s === '1' || s === 'W' || s === 'R') return '';
    if (/^BIT\d+$/i.test(s)) return '';

    var match = s.match(/^(.+?)\s+[IQ]\d+\.\d+\s*$/);
    if (match && match[1]) {
        var label = match[1].trim();
        if (label && !/^BIT\d+$/i.test(label)) return label;
    }

    if (/^[IQ]\d+\.\d+$/.test(s)) return '';
    return s;
}

function parseIoLabel(bit) {
    var access = String(bit.access || '').trim();
    var plcAddr = String(bit.plcAddress || '').trim();
    var desc = String(bit.description || '').trim();

    var candidates = [
        stripIoLabelText(access),
        stripIoLabelText(plcAddr),
        stripIoLabelText(desc)
    ];
    for (var i = 0; i < candidates.length; i++) {
        if (candidates[i]) return candidates[i];
    }
    return '';
}

function buildIoColumnHeaders(plcIndex) {
    var colCount = plcIndex === 1 ? 5 : 2;
    var headers = [];
    for (var col = 0; col < colCount; col++) {
        var low = col * 2;
        var high = col * 2 + 1;
        var prefix;
        if (plcIndex === 1) {
            prefix = col < 3
                ? ('I' + low + '·I' + high)
                : ('Q' + (low % 6) + '·Q' + (high % 6));
        } else {
            prefix = col < 1
                ? ('I' + low + '·I' + high)
                : ('Q' + (low % 2) + '·Q' + (high % 2));
        }
        headers.push(prefix);
    }
    return headers;
}

function buildIoAddressOrder(plcIndex) {
    var colCount = plcIndex === 1 ? 5 : 2;
    var order = [];
    for (var col = 0; col < colCount; col++) {
        for (var row = 0; row < 16; row++) {
            var i = row - 8 < 0 ? col * 2 : col * 2 + 1;
            var prefix;
            if (plcIndex === 1) {
                prefix = col < 3
                    ? 'I' + i + '.' + (row % 8)
                    : 'Q' + (i % 6) + '.' + (row % 8);
            } else {
                prefix = col < 1
                    ? 'I' + i + '.' + (row % 8)
                    : 'Q' + (i % 2) + '.' + (row % 8);
            }
            order.push(prefix);
        }
    }
    return order;
}

function synthesizeIoBitsForColumn(reg, colIndex, plcIndex) {
    var addr = String(reg.address || '').toUpperCase();
    var order = buildIoAddressOrder(plcIndex);
    var bits = [];
    for (var row = 0; row < 16; row++) {
        bits.push({
            bit: row,
            ioAddr: order[colIndex * 16 + row],
            label: '',
            regAddress: addr,
            vw: parseVwNumber(reg.plcAddress)
        });
    }
    return bits;
}

function normalizeRegisterBits(reg, colIndex, plcIndex) {
    var addr = String(reg.address || '').toUpperCase();
    var vw = parseVwNumber(reg.plcAddress);
    var rawBits = reg.bits || [];

    if (rawBits.length > 0) {
        var hasIoBits = rawBits.some(isIoBit);
        if (hasIoBits) {
            return rawBits.slice().sort(function (a, b) {
                return parseInt(a.bit, 10) - parseInt(b.bit, 10);
            }).map(function (bit) {
                var bitNum = parseInt(bit.bit, 10);
                return {
                    bit: bitNum,
                    ioAddr: parseIoAddress(bit),
                    label: parseIoLabel(bit),
                    regAddress: addr,
                    vw: vw
                };
            });
        }
    }

    if (colIndex == null || plcIndex == null) return [];
    return synthesizeIoBitsForColumn(reg, colIndex, plcIndex);
}

function buildIoBitMap(registerGroups) {
    var map = {};
    (registerGroups || []).forEach(function (reg) {
        (reg.bits || []).forEach(function (bit) {
            map[bit.ioAddr] = bit;
        });
    });
    return map;
}

function buildCompactGridCells(plcIndex, registerGroups) {
    var order = buildIoAddressOrder(plcIndex);
    var bitMap = buildIoBitMap(registerGroups);
    return order.map(function (ioAddr) {
        var bit = bitMap[ioAddr];
        if (bit) return bit;
        return { ioAddr: ioAddr, label: '', regAddress: '', bit: -1, empty: true };
    });
}

function buildIoLayoutFromConfig(registers) {
    var layout = { plc1: [], plc2: [] };

    IO_PLC1_VWS.forEach(function (vw, colIndex) {
        var reg = findRegisterByVw(registers, vw);
        if (!reg) return;
        layout.plc1.push({
            address: String(reg.address || '').toUpperCase(),
            vw: vw,
            name: reg.name || reg.description || ('VW' + vw),
            bits: normalizeRegisterBits(reg, colIndex, 1)
        });
    });

    IO_PLC2_VWS.forEach(function (vw, colIndex) {
        var reg = findRegisterByVw(registers, vw);
        if (!reg) return;
        layout.plc2.push({
            address: String(reg.address || '').toUpperCase(),
            vw: vw,
            name: reg.name || reg.description || ('VW' + vw),
            bits: normalizeRegisterBits(reg, colIndex, 2)
        });
    });

    return layout;
}

function getBitValue(regs, regAddress, bitNum) {
    var addr = String(regAddress || '');
    var v = regs[parseInt(addr, 16)];
    if (v == null || isNaN(v)) v = regs[parseInt(addr, 10)];
    if (v == null || isNaN(v)) v = regs[addr];
    if (v == null || isNaN(v)) return false;
    return ((Number(v) >> bitNum) & 1) === 1;
}

function formatRegisterBinary(value, bitCount) {
    bitCount = bitCount == null ? 16 : bitCount;
    if (value == null || isNaN(value)) return '-';
    var mask = bitCount >= 32 ? 0xFFFFFFFF : ((1 << bitCount) - 1);
    var n = Number(value) & mask;
    return n.toString(2).padStart(bitCount, '0');
}

function findAlarmRegisterBySpec(registers, spec) {
    if (spec.vw != null) {
        var byVw = findRegisterByVw(registers, spec.vw);
        if (byVw && byVw.bits && byVw.bits.length) return byVw;
    }
    var list = registers || [];
    for (var i = 0; i < list.length; i++) {
        var reg = list[i];
        if (spec.address && String(reg.address || '') === spec.address && reg.bits && reg.bits.length) {
            return reg;
        }
    }
    for (var j = 0; j < list.length; j++) {
        var reg2 = list[j];
        if (spec.namePattern && spec.namePattern.test(String(reg2.name || reg2.description || '')) &&
            reg2.bits && reg2.bits.length) {
            return reg2;
        }
    }
    return null;
}

function parseAlarmVAddress(bit) {
    var text = String(bit.plcAddress || '') + ' ' + String(bit.description || '');
    var match = text.match(/\(?(V\d+\.\d+)\)?/);
    if (match) return match[1];
    return 'B' + String(bit.bit || '').padStart(2, '0');
}

function parseAlarmBitLabel(bit) {
    var desc = String(bit.description || '').trim();
    if (desc && !/^\(V\d+\.\d+\)$/.test(desc)) return desc;
    var match = String(bit.plcAddress || '').match(/\(?(V\d+\.\d+)\)?/);
    if (match) return match[1];
    return desc || parseAlarmVAddress(bit);
}

function parseAlarmBitHint(bit) {
    var access = String(bit.access || '').trim();
    if (access && access !== '1' && access !== '保留' && access !== 'W' && access !== 'R') {
        return access;
    }
    return '';
}

function normalizeAlarmRegisterBits(reg) {
    var addr = String(reg.address || '');
    return (reg.bits || []).slice().sort(function (a, b) {
        return parseInt(b.bit, 10) - parseInt(a.bit, 10);
    }).map(function (bit) {
        return {
            bit: parseInt(bit.bit, 10),
            regAddress: addr,
            vAddr: parseAlarmVAddress(bit),
            label: parseAlarmBitLabel(bit),
            hint: parseAlarmBitHint(bit)
        };
    });
}

function buildAlarmLayoutFromConfig(registers) {
    var layout = {};
    ALARM_REGISTER_SPECS.forEach(function (spec) {
        var reg = findAlarmRegisterBySpec(registers, spec);
        layout[spec.groupKey] = {
            groupKey: spec.groupKey,
            title: spec.title,
            vw: spec.vw,
            regName: reg ? (reg.name || reg.description || spec.title) : spec.title,
            address: reg ? String(reg.address) : '',
            bits: reg ? normalizeAlarmRegisterBits(reg) : []
        };
    });
    return layout;
}

function getDecimalRegisterValue(regs, address) {
    var key = String(address);
    var v = regs[key];
    if (v == null) v = regs[parseInt(key, 10)];
    if (v == null && /^[0-9A-Fa-f]+$/.test(key)) v = regs[parseInt(key, 16)];
    return v;
}

function getDecimalRegisterBitValue(regs, address, bitNum) {
    var v = getDecimalRegisterValue(regs, address);
    if (v == null || isNaN(v)) return false;
    return ((Number(v) >> bitNum) & 1) === 1;
}

function buildAlarmRowsFromLayout(alarmLayout, regs) {
    var rows = [];
    ALARM_REGISTER_SPECS.forEach(function (spec) {
        var group = alarmLayout[spec.groupKey];
        if (!group || !group.bits || group.bits.length === 0) return;
        group.bits.forEach(function (bit) {
            var active = getDecimalRegisterBitValue(regs, bit.regAddress, bit.bit);
            rows.push({
                key: bit.vAddr,
                groupKey: spec.groupKey,
                type: spec.groupKey,
                source: 'register',
                regAddress: bit.regAddress,
                bit: bit.bit,
                label: bit.label,
                msg: bit.label,
                hint: bit.hint,
                globalvar: group.regName + ' [VW' + group.vw + '.' + bit.bit + ']',
                active: active,
                signal: active,
                custom: false
            });
        });
    });
    return rows;
}

function normalizeAlarmKey(key) {
    var text = String(key || '').trim().toUpperCase();
    var match = text.match(/V(\d+)[._](\d+)/);
    if (match) {
        return 'V' + parseInt(match[1], 10) + '.' + parseInt(match[2], 10);
    }
    return text;
}

function collectRegisterAlarmKeySet(alarmLayout) {
    var set = {};
    ALARM_REGISTER_SPECS.forEach(function (spec) {
        var group = alarmLayout && alarmLayout[spec.groupKey];
        if (!group || !group.bits) return;
        group.bits.forEach(function (bit) {
            set[normalizeAlarmKey(bit.vAddr)] = true;
        });
    });
    return set;
}

function extractAlarmItemKeys(item) {
    var keys = [];
    if (item && item.key) keys.push(item.key);
    if (item && item.globalvar) {
        var match = String(item.globalvar).match(/V\d+[._]\d+/i);
        if (match) keys.push(match[0]);
    }
    return keys;
}

function isRegisterOverlapAlarmItem(item, registerKeySet) {
    return extractAlarmItemKeys(item).some(function (key) {
        return !!registerKeySet[normalizeAlarmKey(key)];
    });
}

function buildAlarmListRows(list, activeObj, alarmLayout) {
    var registerKeySet = collectRegisterAlarmKeySet(alarmLayout || {});
    var rows = [];
    (list || []).forEach(function (item) {
        if (isRegisterOverlapAlarmItem(item, registerKeySet)) return;
        var key = item.key || '';
        var activeFromApi = activeObj && activeObj[key] && activeObj[key].val;
        var active = activeFromApi !== undefined ? !!activeFromApi : !!item.val;
        rows.push({
            key: key,
            groupKey: 'api',
            type: item.type || '',
            source: 'api',
            globalvar: item.globalvar || '',
            label: item.msg || item.type || key,
            msg: item.msg || '',
            hint: item.globalvar || item.type || '',
            active: active,
            signal: !!item.val,
            custom: !!item.custom || item.type === 'custom_alarm'
        });
    });

    Object.keys(activeObj || {}).forEach(function (key) {
        if (rows.some(function (r) { return r.key === key; })) return;
        var a = activeObj[key];
        if (isRegisterOverlapAlarmItem({ key: key, globalvar: a.globalvar }, registerKeySet)) return;
        rows.push({
            key: key,
            groupKey: 'api',
            type: a.type || 'device_error',
            source: 'api',
            globalvar: a.globalvar || '',
            label: a.msg || a.lasterror || key,
            msg: a.msg || a.lasterror || '',
            hint: a.globalvar || a.type || '',
            active: !!a.val,
            signal: !!a.val,
            custom: !!a.custom || a.type === 'custom_alarm'
        });
    });

    return rows.sort(function (a, b) {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.key.localeCompare(b.key);
    });
}

async function loadRegisterDefinitionsFromServer() {
    var resp = await fetch('/api/v0/plc/registers/config');
    var data = await resp.json();
    if (!resp.ok || data.success === false) {
        throw new Error(data.error || data.message || 'Failed to load plcregisters.json');
    }
    var config = data.config || {};
    var registers = Array.isArray(config) ? config : (config.registers || []);
    return {
        registers: registers,
        path: data.path || ''
    };
}

async function fetchRegisterValues() {
    var resp = await fetch('/api/v0/plc/regs');
    if (!resp.ok) throw new Error('regs HTTP ' + resp.status);
    return resp.json();
}

async function fetchAlarmData() {
    var responses = await Promise.all([
        fetch('/api/v0/plc/alarm/list'),
        fetch('/api/v0/plc/alarm'),
        fetch('/api/v0/realtime/realstatus'),
        fetch('/api/v0/realtime/plc/status')
    ]);

    return {
        list: responses[0].ok ? await responses[0].json() : [],
        activeObj: responses[1].ok ? await responses[1].json() : {},
        status: responses[2].ok ? await responses[2].json() : {},
        plcStatus: responses[3].ok ? await responses[3].json() : {}
    };
}

window.PLC_STATUS = {
    IO_PLC1_VWS: IO_PLC1_VWS,
    IO_PLC2_VWS: IO_PLC2_VWS,
    ALARM_REGISTER_SPECS: ALARM_REGISTER_SPECS,
    parseVwNumber: parseVwNumber,
    findRegisterByVw: findRegisterByVw,
    getRegisterValue: getRegisterValue,
    buildIoAddressOrder: buildIoAddressOrder,
    buildIoColumnHeaders: buildIoColumnHeaders,
    buildCompactGridCells: buildCompactGridCells,
    buildIoLayoutFromConfig: buildIoLayoutFromConfig,
    buildAlarmLayoutFromConfig: buildAlarmLayoutFromConfig,
    buildAlarmRowsFromLayout: buildAlarmRowsFromLayout,
    buildAlarmListRows: buildAlarmListRows,
    getBitValue: getBitValue,
    getDecimalRegisterValue: getDecimalRegisterValue,
    getDecimalRegisterBitValue: getDecimalRegisterBitValue,
    formatRegisterBinary: formatRegisterBinary,
    loadRegisterDefinitionsFromServer: loadRegisterDefinitionsFromServer,
    fetchRegisterValues: fetchRegisterValues,
    fetchAlarmData: fetchAlarmData
};
