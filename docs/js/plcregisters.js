// PLC register definitions loaded from configs/plcregisters.json

const PLC_REGISTER_COUNT = 220;

function buildFullRegisterList(definitions, count) {
    const total = count || PLC_REGISTER_COUNT;
    const byAddress = new Map();
    (definitions || []).forEach(reg => byAddress.set(String(reg.address).toUpperCase(), reg));

    const fullList = [];
    for (let i = 0; i < total; i++) {
        const addr = i.toString(16).toUpperCase();
        if (byAddress.has(addr)) {
            fullList.push(byAddress.get(addr));
        } else {
            fullList.push({
                index: i + 1,
                address: addr,
                name: 'REG',
                type: 'REG',
                description: '',
                plcAddress: '',
                access: 'W'
            });
        }
    }
    return fullList;
}

function isPlaceholderRegister(reg) {
    return reg.name === 'REG'
        && reg.type === 'REG'
        && !reg.description
        && !reg.plcAddress
        && reg.access === 'W'
        && !(reg.bits && reg.bits.length > 0);
}

function extractRawRegisters(fullList) {
    return (fullList || [])
        .filter(reg => !isPlaceholderRegister(reg))
        .map(reg => {
            const item = {
                index: reg.index,
                address: reg.address,
                name: reg.name,
                type: reg.type,
                description: reg.description || '',
                plcAddress: reg.plcAddress || '',
                access: reg.access || 'W'
            };
            if (reg.bits && reg.bits.length > 0) {
                item.bits = reg.bits.map(bit => ({
                    bit: bit.bit,
                    description: bit.description || '',
                    plcAddress: bit.plcAddress || '',
                    access: bit.access || ''
                }));
            }
            return item;
        });
}

function parseRegisterConfigPayload(config) {
    if (Array.isArray(config)) {
        return { registerCount: PLC_REGISTER_COUNT, registers: config };
    }
    return {
        registerCount: config.registerCount || PLC_REGISTER_COUNT,
        registers: config.registers || []
    };
}

async function loadRegisterDefinitionsFromServer() {
    const resp = await fetch('/api/v0/plc/registers/config');
    const data = await resp.json();
    if (!resp.ok || data.success === false) {
        throw new Error(data.error || data.message || 'Failed to load plcregisters.json');
    }

    const parsed = parseRegisterConfigPayload(data.config || {});
    const fullList = buildFullRegisterList(parsed.registers, parsed.registerCount);
    window.registerDefinitions = fullList;
    window.plcRegistersConfigPath = data.path || '';
    return fullList;
}

async function saveRegisterDefinitionsToServer(registersOverride) {
    const raw = registersOverride || extractRawRegisters(window.registerDefinitions || []);
    const body = {
        registerCount: PLC_REGISTER_COUNT,
        registers: raw
    };

    const resp = await fetch('/api/v0/plc/registers/config/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const data = await resp.json();
    if (!resp.ok || data.success === false) {
        throw new Error(data.error || data.message || 'Failed to save plcregisters.json');
    }
    window.plcRegistersConfigPath = data.path || window.plcRegistersConfigPath || '';
    return data;
}

async function reloadRegisterDefinitionsFromServer() {
    return loadRegisterDefinitionsFromServer();
}

let registerDefinitions = [];
const registerDefinitionsReady = loadRegisterDefinitionsFromServer()
    .then(list => {
        registerDefinitions = list;
        return list;
    })
    .catch(err => {
        console.error('loadRegisterDefinitionsFromServer:', err);
        registerDefinitions = buildFullRegisterList([]);
        window.registerDefinitions = registerDefinitions;
        return registerDefinitions;
    });

window.registerDefinitions = registerDefinitions;
window.PLC_REGISTER_COUNT = PLC_REGISTER_COUNT;
window.buildFullRegisterList = buildFullRegisterList;
window.extractRawRegisters = extractRawRegisters;
window.ensureRegisterDefinitionsLoaded = () => registerDefinitionsReady;
window.loadPlcRegistersConfig = loadRegisterDefinitionsFromServer;
window.savePlcRegistersConfig = saveRegisterDefinitionsToServer;
window.reloadPlcRegistersConfig = reloadRegisterDefinitionsFromServer;
