(function () {
    'use strict';

    var COUNT = 220;
    var API_REGS = '/api/v0/plc/regs';
    var API_SET = '/api/v0/plc/reg/set';
    var API_CONFIG = '/api/v0/plc/registers/config';

    var meta = new Array(COUNT);
    var rowEls = new Array(COUNT);
    var detailEls = new Array(COUNT);
    var pollTimer = null;
    var polling = false;
    var primed = false;

    function $(id) {
        return document.getElementById(id);
    }

    function u16(v) {
        return (Number(v) || 0) & 0xFFFF;
    }

    function hex4(v) {
        return u16(v).toString(16).toUpperCase().padStart(4, '0');
    }

    function toInt32(hi, lo) {
        return (u16(hi) << 16) | u16(lo);
    }

    function toFloat32(hi, lo) {
        var buf = new ArrayBuffer(4);
        var view = new DataView(buf);
        view.setUint16(0, u16(hi), false);
        view.setUint16(2, u16(lo), false);
        return view.getFloat32(0, false);
    }

    function fmtFloat(n) {
        if (!Number.isFinite(n)) return 'NaN';
        var a = Math.abs(n);
        if (a !== 0 && (a >= 1e6 || a < 1e-4)) return n.toExponential(4);
        return n.toFixed(4);
    }

    function fmtBin(v) {
        var s = u16(v).toString(2).padStart(16, '0');
        return s.slice(0, 8) + ' ' + s.slice(8);
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function parseAddress(raw) {
        if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
        var s = String(raw == null ? '' : raw).trim();
        if (!s) return NaN;
        if (/^0x/i.test(s)) return parseInt(s.slice(2), 16);
        return parseInt(s, 16);
    }

    function setMsg(text, kind) {
        var el = $('st-msg');
        if (el) {
            el.textContent = text || '';
            el.className = 'reg-msg' + (kind ? ' ' + kind : '');
        }
        if (text && (kind === 'ok' || kind === 'err') && typeof window.onPlcLog === 'function') {
            window.onPlcLog(text, kind);
        }
    }

    function setStatus(text, kind) {
        var el = $('st-status');
        if (!el) return;
        el.textContent = text;
        el.className = 'reg-pill' + (kind ? ' ' + kind : '');
    }

    function isNamed(item) {
        if (!item) return false;
        var name = String(item.name || '').trim();
        if (!name) return false;
        var bitCount = item.bits ? Object.keys(item.bits).length : 0;
        if (name === 'REG' && (!item.type || item.type === 'REG') && !item.description && !item.plcAddress && !bitCount) {
            return false;
        }
        return true;
    }

    function buildSearch(addr, item) {
        var parts = [String(addr), hex4(addr), '0x' + hex4(addr), 'vw' + (addr * 2), 'v' + (addr * 2)];
        if (item) {
            parts.push(item.name, item.type, item.description, item.plcAddress, item.access);
            if (item.bits) {
                Object.keys(item.bits).forEach(function (key) {
                    var bit = item.bits[key];
                    parts.push(String(key), bit.description, bit.plcAddress, bit.access);
                });
            }
        }
        return parts.join(' ').toLowerCase();
    }

    function bitButtonsHtml(addr) {
        var html = '';
        for (var bit = 15; bit >= 0; bit--) {
            html += '<button type="button" class="reg-bit' + (bit === 7 ? ' gap' : '') +
                '" data-act="bit" data-bit="' + bit + '" data-addr="' + addr +
                '" title="bit ' + bit + '">' + bit + '</button>';
        }
        return html;
    }

    function valueCellHtml(kind) {
        var wide = kind === 'int32' || kind === 'float32';
        var title = wide ? '写入当前地址和下一地址' : '写入当前地址';
        return '<td class="val-cell">' +
            '<button type="button" class="reg-val val-' + kind + '" data-act="fill" data-kind="' + kind + '" title="填入输入框">0</button>' +
            '<div class="reg-edit">' +
            '<input data-act="' + kind + '" autocomplete="off" spellcheck="false" title="' + title + '">' +
            '<button type="button" class="reg-set" data-act="' + kind + '" title="' + title + '">写</button>' +
            '</div></td>';
    }

    function buildTable() {
        var body = $('reg-body');
        if (!body) return;
        var frag = document.createDocumentFragment();
        for (var i = 0; i < COUNT; i++) {
            var tr = document.createElement('tr');
            tr.className = 'reg-row';
            tr.dataset.addr = String(i);
            tr.dataset.search = buildSearch(i, null);
            tr.dataset.named = '0';
            tr.innerHTML =
                '<td class="col-addr"><span class="addr-dec">' + i + '</span>' +
                '<span class="addr-hex">0x' + hex4(i) + '</span>' +
                '<span class="addr-vw">VW' + (i * 2) + '</span></td>' +
                '<td class="col-name"><button type="button" class="name-btn" data-act="detail">' +
                '<span class="name-line"><span class="chev">▸</span><span class="name-text">—</span></span>' +
                '<span class="name-sub"></span></button></td>' +
                valueCellHtml('ushort') +
                valueCellHtml('int32') +
                valueCellHtml('float32') +
                '<td><div class="reg-bits">' + bitButtonsHtml(i) + '</div></td>' +
                '<td class="reg-mono bin">00000000 00000000</td>' +
                '<td class="reg-mono hex">0x0000</td>';
            frag.appendChild(tr);
            rowEls[i] = tr;

            var detail = document.createElement('tr');
            detail.className = 'detail-row';
            detail.dataset.addr = String(i);
            detail.hidden = true;
            detail.innerHTML = '<td colspan="8"></td>';
            frag.appendChild(detail);
            detailEls[i] = detail;
        }
        body.appendChild(frag);
    }

    function fillTypeSelect() {
        var select = $('type-filter');
        if (!select) return;
        var current = select.value;
        var types = [];
        var seen = {};
        for (var i = 0; i < COUNT; i++) {
            var t = meta[i] && meta[i].type ? String(meta[i].type) : '';
            if (t && !seen[t]) {
                seen[t] = true;
                types.push(t);
            }
        }
        types.sort();
        select.innerHTML = '<option value="">全部类型</option>';
        types.forEach(function (t) {
            var opt = document.createElement('option');
            opt.value = t;
            opt.textContent = t;
            select.appendChild(opt);
        });
        if (current && seen[current]) select.value = current;
    }

    function ingestConfig(data) {
        meta = new Array(COUNT);
        var root = data && data.config ? data.config : data;
        var list = root && Array.isArray(root.registers) ? root.registers : [];
        list.forEach(function (item) {
            var addr = parseAddress(item.address);
            if (!Number.isFinite(addr) && item.index != null) addr = Number(item.index) - 1;
            if (!Number.isFinite(addr) || addr < 0 || addr >= COUNT) return;
            var bits = {};
            if (Array.isArray(item.bits)) {
                item.bits.forEach(function (bit) {
                    var n = parseInt(String(bit.bit), 10);
                    if (n >= 0 && n <= 15) {
                        bits[n] = {
                            description: bit.description || '',
                            plcAddress: bit.plcAddress || '',
                            access: bit.access || ''
                        };
                    }
                });
            }
            meta[addr] = {
                name: item.name || '',
                type: item.type || '',
                description: item.description || '',
                plcAddress: item.plcAddress || '',
                access: item.access || '',
                bits: bits
            };
        });
    }

    function applyMeta() {
        for (var i = 0; i < COUNT; i++) {
            var item = meta[i] || {};
            var tr = rowEls[i];
            var name = String(item.name || '').trim();
            tr.querySelector('.name-text').textContent = name || '—';
            var subParts = [];
            if (item.type) subParts.push(item.type);
            if (item.plcAddress) subParts.push(item.plcAddress);
            if (item.access) subParts.push(item.access);
            tr.querySelector('.name-sub').textContent = subParts.join(' · ');
            var tip = [name, item.type, item.plcAddress, item.access, item.description].filter(Boolean).join('\n');
            tr.querySelector('.name-btn').title = tip || ('VW' + (i * 2));
            tr.dataset.type = item.type || '';
            tr.dataset.named = isNamed(item) ? '1' : '0';
            tr.dataset.search = buildSearch(i, item);
            tr.querySelectorAll('.reg-bit').forEach(function (btn) {
                var n = Number(btn.dataset.bit);
                var info = item.bits && item.bits[n];
                var title = 'bit ' + n;
                if (info) {
                    var extra = [info.description, info.plcAddress, info.access].filter(Boolean).join(' ');
                    if (extra) title += ' ' + extra;
                }
                btn.title = title;
            });
            detailEls[i].dataset.ready = '0';
            if (!detailEls[i].hidden) fillDetail(i);
        }
        fillTypeSelect();
        applyFilter();
    }

    function fillDetail(addr) {
        var row = detailEls[addr];
        var item = meta[addr] || {};
        var lines = [];
        if (item.description) lines.push(esc(item.description));
        var head = [item.type, item.plcAddress, item.access].filter(Boolean).join(' · ');
        var bitsHtml = '';
        for (var bit = 15; bit >= 0; bit--) {
            var info = item.bits && item.bits[bit];
            var desc = info && info.description ? info.description : '';
            var addrText = info && (info.plcAddress || info.access) ? (info.plcAddress || info.access) : '';
            bitsHtml += '<div class="bit-line" data-bit="' + bit + '">' +
                '<button type="button" class="mini" data-act="bit" data-bit="' + bit + '" data-addr="' + addr + '">' + bit + '</button>' +
                '<span class="bit-desc" title="' + esc(desc) + '">' + (desc ? esc(desc) : '—') + '</span>' +
                '<span class="bit-addr">' + esc(addrText) + '</span></div>';
        }
        row.querySelector('td').innerHTML =
            '<div class="detail-meta">' + (head ? esc(head) : ('VW' + (addr * 2))) +
            (lines.length ? '\n' + lines.join('\n') : '') + '</div>' +
            '<div class="bit-grid">' + bitsHtml + '</div>';
        row.dataset.ready = '1';
        paintDetailBits(addr, currentUshort(addr));
    }

    function currentUshort(addr) {
        var sig = rowEls[addr].dataset.sig || '';
        var hi = parseInt(sig.split(':')[0], 10);
        return Number.isFinite(hi) ? hi : 0;
    }

    function paintDetailBits(addr, value) {
        var row = detailEls[addr];
        if (row.hidden || row.dataset.ready !== '1') return;
        row.querySelectorAll('.bit-line').forEach(function (line) {
            var bit = Number(line.dataset.bit);
            line.classList.toggle('on', (value & (1 << bit)) !== 0);
        });
    }

    function toggleDetail(addr) {
        var row = detailEls[addr];
        var open = row.hidden;
        row.hidden = !open;
        if (open) fillDetail(addr);
        rowEls[addr].querySelector('.chev').textContent = open ? '▾' : '▸';
        if (rowEls[addr].classList.contains('filtered')) row.hidden = true;
    }

    function flash(el) {
        if (!el || !primed) return;
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
    }

    function applyValues(regs) {
        for (var i = 0; i < COUNT; i++) {
            var hi = u16(regs[i]);
            var lo = u16(i + 1 < regs.length ? regs[i + 1] : 0);
            var sig = hi + ':' + lo;
            var tr = rowEls[i];
            if (tr.dataset.sig === sig) continue;
            tr.dataset.sig = sig;
            var ushortEl = tr.querySelector('.val-ushort');
            ushortEl.textContent = String(hi);
            tr.querySelector('.val-int32').textContent = String(toInt32(hi, lo));
            tr.querySelector('.val-float32').textContent = fmtFloat(toFloat32(hi, lo));
            tr.querySelector('.bin').textContent = fmtBin(hi);
            tr.querySelector('.hex').textContent = '0x' + hex4(hi);
            tr.querySelectorAll('.reg-bit').forEach(function (btn) {
                var bit = Number(btn.dataset.bit);
                var on = (hi & (1 << bit)) !== 0;
                btn.classList.toggle('on', on);
                btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            paintDetailBits(i, hi);
            flash(ushortEl);
        }
        primed = true;
    }

    function applyFilter() {
        var q = String($('reg-q').value || '').trim().toLowerCase();
        var type = $('type-filter').value;
        var namedOnly = $('named-only').checked;
        var shown = 0;
        for (var i = 0; i < COUNT; i++) {
            var tr = rowEls[i];
            var hide = false;
            if (namedOnly && tr.dataset.named !== '1') hide = true;
            if (!hide && type && tr.dataset.type !== type) hide = true;
            if (!hide && q && tr.dataset.search.indexOf(q) === -1) hide = true;
            tr.classList.toggle('filtered', hide);
            if (hide) detailEls[i].classList.add('filtered');
            else detailEls[i].classList.remove('filtered');
            if (!hide) shown++;
        }
        var countEl = $('st-count');
        if (countEl) countEl.textContent = shown + ' / ' + COUNT;
    }

    function readRegs(obj) {
        var regs = new Array(COUNT + 1);
        for (var i = 0; i < regs.length; i++) {
            regs[i] = u16(obj[String(i)] != null ? obj[String(i)] : obj[i]);
        }
        return regs;
    }

    async function pollOnce() {
        if (polling) return false;
        polling = true;
        var started = performance.now();
        try {
            var resp = await fetch(API_REGS);
            var ms = Math.round(performance.now() - started);
            var timeText = new Date().toLocaleTimeString();
            var rttEl = $('st-rtt');
            if (rttEl) rttEl.textContent = ms + ' ms';
            var timeEl = $('st-time');
            if (timeEl) timeEl.textContent = timeText;
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            var data = await resp.json();
            if (!data || typeof data !== 'object') throw new Error('寄存器数据无效');
            applyValues(readRegs(data));
            var link = '套接字状态未知';
            try {
                var st = await fetch('/api/v0/realtime/plc/status');
                if (st.ok) {
                    var body = await st.json();
                    link = body && body.is_connected ? '套接字已连接' : '套接字未连接';
                }
            } catch (e) {
                link = '套接字状态未知';
            }
            setStatus('寄存器缓存已更新，' + link, link === '套接字已连接' ? 'ok' : '');
            var msgEl = $('st-msg');
            if (msgEl && msgEl.dataset.readError === '1') {
                delete msgEl.dataset.readError;
                setMsg('单击数值填入输入框，回车或「写」下发。点名称展开位定义。');
            }
            if (typeof window.onPlcPollStatus === 'function') {
                window.onPlcPollStatus({
                    ok: true,
                    connected: link === '套接字已连接',
                    link: link,
                    rttMs: ms,
                    timeText: timeText
                });
            }
            return true;
        } catch (err) {
            var errMsg = err && err.message ? err.message : '读取寄存器失败';
            setStatus('读取失败', 'err');
            var msgEl = $('st-msg');
            var keepUser = msgEl && /已写入|需要|超出|写入失败|不是有效/.test(msgEl.textContent);
            if (!keepUser) {
                setMsg(errMsg, 'err');
                if (msgEl) msgEl.dataset.readError = '1';
            }
            if (typeof window.onPlcPollStatus === 'function') {
                window.onPlcPollStatus({
                    ok: false,
                    connected: false,
                    link: '读取失败',
                    rttMs: Math.round(performance.now() - started),
                    timeText: new Date().toLocaleTimeString(),
                    error: errMsg
                });
            }
            return false;
        } finally {
            polling = false;
        }
    }

    async function pollAfterWrite() {
        for (var i = 0; i < 20 && polling; i++) {
            await new Promise(function (resolve) { setTimeout(resolve, 50); });
        }
        await pollOnce();
    }

    function restartTimer() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
        if (!$('reg-auto').checked) return;
        var ms = Number($('reg-interval').value) || 1000;
        pollTimer = setInterval(pollOnce, ms);
    }

    function inputOf(addr, kind) {
        return rowEls[addr].querySelector('input[data-act="' + kind + '"]');
    }

    function markBad(input) {
        input.classList.add('bad');
        setTimeout(function () { input.classList.remove('bad'); }, 1200);
    }

    function parseWrite(kind, raw) {
        var text = String(raw == null ? '' : raw).trim();
        if (!text) return { empty: true };
        if (kind === 'ushort') {
            if (!/^\d+$/.test(text)) return { error: 'UShort 需要 0–65535 的整数' };
            var u = Number(text);
            if (u > 65535) return { error: 'UShort 超出 0–65535' };
            return { value: u };
        }
        if (kind === 'int32') {
            if (!/^-?\d+$/.test(text)) return { error: 'Int32 需要整数' };
            var n = Number(text);
            if (n < -2147483648 || n > 2147483647) return { error: 'Int32 超出范围' };
            return { value: n };
        }
        var f = Number(text);
        if (!Number.isFinite(f)) return { error: 'Float32 不是有效数字' };
        return { value: f };
    }

    async function writeReg(addr, kind, value, bit) {
        var url = API_SET + '?addr=' + encodeURIComponent(addr) + '&value=' + encodeURIComponent(value);
        if (kind === 'bit') url += '&type=bit&bit=' + encodeURIComponent(bit);
        else if (kind === 'ushort') url += '&type=short';
        else if (kind === 'int32') url += '&type=int';
        else url += '&type=float';
        var resp = await fetch(url, { method: 'POST' });
        if (!resp.ok) {
            var detail = '';
            try { detail = await resp.text(); } catch (e) { detail = ''; }
            throw new Error((detail || ('HTTP ' + resp.status)).slice(0, 160));
        }
    }

    async function commit(addr, kind) {
        var input = inputOf(addr, kind);
        var parsed = parseWrite(kind, input.value);
        if (parsed.empty) return;
        if (parsed.error) {
            markBad(input);
            setMsg('地址 ' + addr + '：' + parsed.error, 'err');
            return;
        }
        var button = rowEls[addr].querySelector('.reg-set[data-act="' + kind + '"]');
        if (button) button.disabled = true;
        try {
            await writeReg(addr, kind, parsed.value);
            setMsg('地址 ' + addr + ' 已写入 ' + kind + ' ' + parsed.value, 'ok');
            await pollAfterWrite();
        } catch (err) {
            setMsg('地址 ' + addr + ' 写入失败：' + (err.message || err), 'err');
        } finally {
            if (button) button.disabled = false;
        }
    }

    function paintBit(addr, bit, on) {
        var main = rowEls[addr].querySelector('.reg-bit[data-bit="' + bit + '"]');
        if (main) {
            main.classList.toggle('on', on);
            main.setAttribute('aria-pressed', on ? 'true' : 'false');
        }
        var line = detailEls[addr].querySelector('.bit-line[data-bit="' + bit + '"]');
        if (line) line.classList.toggle('on', on);
    }

    async function commitBit(addr, bit, button) {
        var next = (currentUshort(addr) & (1 << bit)) === 0;
        if (button) button.disabled = true;
        paintBit(addr, bit, next);
        try {
            await writeReg(addr, 'bit', next ? 1 : 0, bit);
            setMsg('地址 ' + addr + ' bit' + bit + ' 已写入 ' + (next ? 1 : 0), 'ok');
            await pollAfterWrite();
        } catch (err) {
            paintBit(addr, bit, !next);
            setMsg('地址 ' + addr + ' bit' + bit + ' 写入失败：' + (err.message || err), 'err');
        } finally {
            if (button) button.disabled = false;
        }
    }

    function fillFromValue(button) {
        var tr = button.closest('tr');
        var kind = button.dataset.kind;
        var input = tr.querySelector('input[data-act="' + kind + '"]');
        if (!input) return;
        input.value = button.textContent.trim();
        input.focus();
        input.select();
    }

    function bindTable() {
        var body = $('reg-body');
        body.addEventListener('click', function (ev) {
            var target = ev.target.closest('[data-act]');
            if (!target || !body.contains(target)) return;
            var act = target.dataset.act;
            if (act === 'fill') {
                fillFromValue(target);
                return;
            }
            var addr = Number(target.dataset.addr != null ? target.dataset.addr : target.closest('tr').dataset.addr);
            if (!Number.isFinite(addr)) return;
            if (act === 'detail') {
                toggleDetail(addr);
                return;
            }
            if (act === 'bit') {
                commitBit(addr, Number(target.dataset.bit), target);
                return;
            }
            if (target.classList.contains('reg-set') && (act === 'ushort' || act === 'int32' || act === 'float32')) {
                commit(addr, act);
            }
        });
        body.addEventListener('keydown', function (ev) {
            if (ev.key !== 'Enter' || !ev.target.matches('input[data-act]')) return;
            ev.preventDefault();
            var addr = Number(ev.target.closest('tr').dataset.addr);
            commit(addr, ev.target.dataset.act);
        });
    }

    function bindToolbar() {
        $('reg-q').addEventListener('input', applyFilter);
        $('type-filter').addEventListener('change', applyFilter);
        $('named-only').addEventListener('change', applyFilter);
        $('reg-auto').addEventListener('change', function () {
            restartTimer();
            if ($('reg-auto').checked) pollOnce();
        });
        $('reg-interval').addEventListener('change', restartTimer);
        $('reg-refresh').addEventListener('click', function () { pollOnce(); });
    }

    async function loadConfig() {
        try {
            var resp = await fetch(API_CONFIG);
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            var data = await resp.json();
            if (data && data.success === false) throw new Error(data.error || data.message || '加载失败');
            ingestConfig(data);
            applyMeta();
        } catch (err) {
            setMsg('寄存器名称未加载：' + (err.message || err), 'err');
        }
    }

    function init() {
        if (!$('reg-body')) return;
        buildTable();
        bindTable();
        bindToolbar();
        applyFilter();
        loadConfig();
        pollOnce();
        restartTimer();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    document.addEventListener('visibilitychange', function () {
        if (!$('reg-auto')) return;
        if (document.hidden) {
            if (pollTimer) {
                clearInterval(pollTimer);
                pollTimer = null;
            }
            return;
        }
        if ($('reg-auto').checked) {
            pollOnce();
            restartTimer();
        }
    });
    window.addEventListener('beforeunload', function () {
        if (pollTimer) clearInterval(pollTimer);
    });
})();
