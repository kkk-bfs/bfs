/**
 * 设备调试页共用：系统参数启用开关 / 下拉。
 * 在控件上标 data-dd-key、可选 data-dd-remark、data-dd-msg、data-dd-restart="1"、data-dd-default="0|1"。
 */
(function (global) {
    'use strict';

    function isOn(v) {
        var s = String(v == null ? '' : v).trim().toLowerCase();
        return s === '1' || s === 'true' || s === 'yes' || s === 'on';
    }

    function getAdv(key) {
        return fetch('/api/v0/settings/advanced/get?key=' + encodeURIComponent(key))
            .then(function (r) { return r.json(); });
    }

    function setAdv(key, val, remark) {
        var q = new URLSearchParams({ key: key, val: String(val), remark: remark || '' });
        return fetch('/api/v0/settings/advanced/set?' + q.toString())
            .then(function (r) { return r.json(); });
    }

    function setMsg(el, text, ok) {
        var msgId = el.getAttribute('data-dd-msg');
        if (!msgId) return;
        var m = document.getElementById(msgId);
        if (!m) return;
        m.textContent = text || '';
        m.className = 'dd-msg' + (text ? (ok ? ' ok' : ' err') : '');
    }

    function bindEnableToggles(root) {
        var nodes = (root || document).querySelectorAll('[data-dd-key]');
        Array.prototype.forEach.call(nodes, function (el) {
            if (el.getAttribute('data-dd-bound') === '1') return;
            el.setAttribute('data-dd-bound', '1');
            var key = el.getAttribute('data-dd-key');
            var remark = el.getAttribute('data-dd-remark') || key;
            var restart = el.getAttribute('data-dd-restart') === '1';
            getAdv(key).then(function (cfg) {
                var raw = cfg && cfg.KeyValue != null ? String(cfg.KeyValue) : '';
                if (el.type === 'checkbox') {
                    if (raw.trim() === '') el.checked = el.getAttribute('data-dd-default') === '1';
                    else el.checked = isOn(raw);
                } else if (raw.trim() !== '') {
                    el.value = raw.trim();
                }
            }).catch(function () {
                setMsg(el, '读取 ' + key + ' 失败', false);
            });
            el.addEventListener('change', function () {
                var val = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value;
                setAdv(key, val, remark).then(function (res) {
                    if (res && res.success === false) {
                        setMsg(el, (res.message || res.error || '保存失败'), false);
                        return;
                    }
                    setMsg(el, restart ? '已保存。该设备在启动时装配，重启程序后生效。' : '已保存', true);
                }).catch(function () {
                    setMsg(el, '保存 ' + key + ' 失败', false);
                });
            });
        });
    }

    function boot() {
        bindEnableToggles(document);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    global.DeviceDebug = {
        bindEnableToggles: bindEnableToggles,
        getAdv: getAdv,
        setAdv: setAdv
    };
})(window);
