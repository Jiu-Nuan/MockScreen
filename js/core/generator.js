import { apps, aliases, templates } from './registry.js';
import { DEVICES, getDevicePreset } from '../devices.js';
import { getRandomStatusPreset } from '../statusbar-presets.js';

export function random(seed) {
    let n = 2166136261;
    for (const c of String(seed)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
    return () => {
        n = (n + 0x6d2b79f5) | 0;
        let t = Math.imul(n ^ (n >>> 15), 1 | n);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function weighted(weights, r) {
    const entries = Object.entries(weights);
    let v = r() * entries.reduce((a, [, w]) => a + w, 0);
    for (const [key, w] of entries) if ((v -= w) < 0) return key;
    throw Error('权重总和必须大于零');
}
export function cents(value) {
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
    if (!m) throw Error('金额格式错误');
    const n = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
    if (!Number.isSafeInteger(n) || n < 1) throw Error('金额必须为正数');
    return n;
}
function timestamp(s) {
    if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})?$/.test(s))
        throw Error('时间格式错误 ' + s);
    const [year, month, day] = s.slice(0, 10).split('-').map(Number);
    if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate())
        throw Error('无效日期');
    const v = String(s).replace(' ', 'T');
    const ms = Date.parse(v + (/(Z|[+-]\d\d:\d\d)$/.test(v) ? '' : '+08:00'));
    if (!Number.isFinite(ms)) throw Error('时间格式错误 ' + s);
    return ms;
}
export function generate(input = {}, cfg = {}, index = 0) {
    let visualIndex = index;
    if (Object.hasOwn(input, 'globalIndex')) {
        const { globalIndex, ...fields } = input;
        if (!Number.isSafeInteger(globalIndex) || globalIndex < 0) throw Error('无效 globalIndex');
        index = globalIndex;
        visualIndex = index;
        input = fields;
    }
    if (Object.hasOwn(input, 'seedIndex')) {
        const { seedIndex, ...fields } = input;
        if (!Number.isSafeInteger(seedIndex) || seedIndex < 0) throw Error('无效 seedIndex');
        visualIndex = seedIndex;
        input = fields;
    }
    if (Object.hasOwn(input, 'contrast')) {
        const { contrast, ...fields } = input;
        if (!contrast || typeof contrast !== 'object' || Array.isArray(contrast))
            throw Error('无效 contrast');
        input = fields;
    }
    // CLI 的显式覆盖优先，外部列表未指定全局值时保留每一笔的渠道。
    for (const row of [input, ...(Array.isArray(input.transactions) ? input.transactions : [])]) {
        const value = row?.paymentMethod;
        if (
            value != null &&
            (typeof value !== 'string' || /[\r\n]|\d{7,}/.test(value) || [...value].length > 32)
        )
            throw Error('支付方式请填写脱敏短名称');
    }
    const opts = cfg.dataset || {},
        b = cfg.business || {},
        seed = (opts.seed ?? 42) + ':' + visualIndex;
    const rng = (name) => random(seed + ':' + name);
    const r = rng('business'),
        serial = rng('serial'),
        bar = rng('status');
    const int = (min, max, rand = r) => min + Math.floor(rand() * (max - min + 1));
    const digits = (n) => Array.from({ length: n }, () => int(0, 9, serial)).join('');
    const raw =
        input.template || weighted(cfg.templates || { [Object.keys(templates)[0]]: 1 }, rng('template'));
    const alias = aliases[raw],
        id = alias?.id || raw;
    const s = Object.hasOwn(templates, id) && templates[id];
    if (!s) throw Error('未知模板 ' + id);
    const device =
        input.device || weighted(cfg.devices?.weights || { 'iphone-15-pro-max': 1 }, rng('device'));
    const model = DEVICES.find((d) => d.id === device);
    if (!model) throw Error('未知设备 ' + device);
    const style = cfg.appearance?.theme;
    let theme = input.theme || alias?.theme || style?.strategy || 'light';
    if (['random', 'weighted'].includes(theme))
        theme = weighted(style?.weights || { light: 1, dark: 1 }, rng('theme'));
    if (!['both', 'light', 'dark'].includes(theme)) throw Error('主题错误');
    const status = cfg.appearance?.statusBar || {},
        styleId = status.style || 'auto';
    const icons =
        status.randomize === false
            ? getDevicePreset(model, styleId)
            : getRandomStatusPreset(model, styleId, bar);
    const app = apps[s.platform];
    if (!app?.generate) throw Error('应用未提供生成器 ' + s.platform);
    const job = app.generate(input, cfg, {
        opts,
        b,
        seed,
        device,
        theme,
        id,
        r,
        bar,
        weighted,
        digits,
        int,
        cents,
        timestamp,
        icons,
        styleId,
        status,
        template: s,
    });
    // 当前全部模板均以人民币记账；没有单列币种控件的页面仍须在业务真值中保留币种。
    for (const row of [job.business, ...(job.business.transactions || []), ...(job.ledger || [])]) {
        if (!Number.isSafeInteger(row?.amountCents)) continue;
        if (row.currency == null || row.currency === '人民币') row.currency = 'CNY';
    }
    return job;
}
