import { taobaoJob } from './taobao.js';
import { pddJob } from './pdd.js';
import { douyinJob } from './douyin.js';
import { unionJob } from './unionpay.js';
import { icbcJob } from './icbc.js';
import { jdJob } from './jd.js';
import { templates } from './registry.js';
import { DEVICES, getDevicePreset } from '../devices.js';
import { getRandomStatusPreset } from '../statusbar-presets.js';
import { MERCHANT_PRESETS } from '../merchant-icons.js';
import { BANKS, formatBankPayment } from '../bank-picker.js';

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
const date = (t) => new Date(t + 28800000).toISOString().slice(0, 19).replace('T', ' ');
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
const chinese = (s) => s?.replace(/(\d+)-(\d+)-(\d+)/, '$1年$2月$3日');
export function generate(input = {}, cfg = {}, index = 0) {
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
        seed = (opts.seed ?? 42) + ':' + index;
    const rng = (name) => random(seed + ':' + name);
    const r = rng('business'),
        serial = rng('serial'),
        bar = rng('status');
    const int = (min, max, rand = r) => min + Math.floor(rand() * (max - min + 1));
    const digits = (n) => Array.from({ length: n }, () => int(0, 9, serial)).join('');
    const pick = (arr) => arr[int(0, arr.length - 1)];
    const raw = input.template || weighted(cfg.templates || { 'wechat-success': 1 }, rng('template'));
    const alias = raw === 'wechat-success-night',
        id = alias ? 'wechat-success' : raw;
    const s = Object.hasOwn(templates, id) && templates[id];
    if (!s) throw Error('未知模板 ' + id);
    const device =
        input.device || weighted(cfg.devices?.weights || { 'iphone-15-pro-max': 1 }, rng('device'));
    const model = DEVICES.find((d) => d.id === device);
    if (!model) throw Error('未知设备 ' + device);
    const style = cfg.appearance?.theme;
    let theme = input.theme || (alias ? 'dark' : style?.strategy || 'light');
    if (['random', 'weighted'].includes(theme))
        theme = weighted(style?.weights || { light: 1, dark: 1 }, rng('theme'));
    if (!['both', 'light', 'dark'].includes(theme)) throw Error('主题错误');
    const status = cfg.appearance?.statusBar || {},
        styleId = status.style || 'auto';
    const icons =
        status.randomize === false
            ? getDevicePreset(model, styleId)
            : getRandomStatusPreset(model, styleId, bar);
    const feed = id === 'unionpay-list' || id === 'unionpay-messages';
    if (
        s.platform === 'taobao' ||
        s.platform === 'pdd' ||
        s.platform === 'douyin' ||
        feed ||
        s.platform === 'jd-baitiao' ||
        s.platform === 'icbc'
    )
        return (
            s.platform === 'taobao'
                ? taobaoJob
                : s.platform === 'pdd'
                  ? pddJob
                  : s.platform === 'douyin'
                    ? douyinJob
                    : feed
                      ? unionJob
                      : s.platform === 'icbc'
                        ? icbcJob
                        : jdJob
        )(input, cfg, {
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
        });
    const manual = opts.mode === 'manual';
    if (manual && !input.template) throw Error('手动模式需要指定模板');
    if (input.groupId != null && (typeof input.groupId !== 'string' || !input.groupId.trim()))
        throw Error('分组编号无效');
    const fields = s.fields;
    for (const k of Object.keys(input)) {
        if (
            ![
                ...fields,
                'device',
                'template',
                'theme',
                'groupId',
                'paymentMethod',
                'amountCents',
                'merchantIconSelection',
                ...(id === 'wechat-payment-refunded' ? ['paymentNote'] : []),
                ...(['alipay-success', 'unionpay-details'].includes(id) ? ['discountCents'] : []),
            ].includes(k)
        )
            throw Error('模板不支持字段 ' + k);
    }
    if (manual)
        for (const k of fields)
            if (!input[k] && !(k === 'amount' && input.amountCents)) throw Error('缺少 ' + k);
    const preset = MERCHANT_PRESETS.find((m) => m.name === input.merchant) || pick(MERCHANT_PRESETS);
    const ranges = b.amount?.ranges || [
        { minCents: preset.min * 100, maxCents: preset.max * 100, weight: 1 },
    ];
    const range =
        ranges[
            weighted(
                ranges.map((x) => x.weight),
                r,
            )
        ];
    const amountCents =
        input.amount !== undefined
            ? cents(input.amount)
            : Number(input.amountCents ?? int(range.minCents, range.maxCents));
    if (
        !Number.isSafeInteger(amountCents) ||
        amountCents < 1 ||
        (input.amountCents != null && Number(input.amountCents) !== amountCents)
    )
        throw Error('金额无效');
    const disc = b.discount;
    const discountCents = Number(
        input.discountCents ??
            (!manual &&
            ['alipay-success', 'unionpay-details'].includes(id) &&
            disc &&
            r() < disc.probability &&
            amountCents > disc.minCents
                ? int(disc.minCents, Math.min(amountCents - 1, disc.maxCents))
                : 0),
    );
    if (
        !Number.isSafeInteger(discountCents) ||
        discountCents < 0 ||
        !Number.isSafeInteger(amountCents + discountCents)
    )
        throw Error('优惠金额无效');
    const method = weighted(b.paymentMethods?.weights || { wallet: 1, 'credit-card': 1, 'debit-card': 1 }, r);
    const wallet = { wechat: '零钱', alipay: '余额', unionpay: '云闪付余额' }[s.platform];
    const paymentMethod =
        input.paymentMethod ||
        (method === 'wallet'
            ? wallet
            : formatBankPayment(
                  pick(BANKS),
                  method === 'credit-card' ? 'credit' : 'debit',
                  digits(4),
                  s.platform === 'unionpay',
              ));
    const delay =
        s.eventKind === 'transfer_returned'
            ? 86400
            : int(b.refund?.minDelaySeconds ?? 60, b.refund?.maxDelaySeconds ?? 604800);
    const base = input.paidAt
        ? timestamp(input.paidAt)
        : input.refundedAt
          ? timestamp(input.refundedAt) - delay * 1000
          : input.receivedAt
            ? timestamp(input.receivedAt) - 60000
            : int(
                  timestamp(b.time?.start || '2025-01-01T00:00:00'),
                  timestamp(b.time?.end || '2026-12-01T00:00:00'),
              );
    const values = {
        paidAt: date(base),
        receivedAt: date(base + int(1, 3600) * 1000),
        refundedAt: date(base + delay * 1000),
        merchant: preset.name,
        merchantFullName: (input.merchant || preset.name) + '有限公司',
        product: input.merchant ? '商品' : preset.product,
        acquirer: '示例支付有限公司',
        counterparty: pick(['小林', '小夏', '阿宁', '小余', '陈小雨']),
        note: s.eventKind === 'merchant_transfer_in' ? '转账' : '微信转账',
        paymentMethod,
        transactionId: digits(s.platform === 'alipay' ? 28 : int(31, 33)),
        merchantId: digits(id === 'wechat-payment-refunded' ? 24 : int(28, 33)),
        refundId: digits(28),
    };
    const business = {
        eventKind: s.eventKind,
        direction: s.direction,
        status: s.status,
        currency: 'CNY',
        amountCents,
        discountCents,
        grossCents: amountCents + discountCents,
    };
    for (const k of fields)
        if (k !== 'amount') {
            const v = input[k] ?? values[k];
            if (typeof v !== 'string' || !v.trim()) throw Error('无效字段 ' + k);
            business[k] = k.endsWith('At') ? date(timestamp(v)) : v;
        }
    if (!manual && !input.merchant && business.merchant && b.merchants?.includeLongNames && r() < 0.12)
        business.merchant += '（城市中心广场旗舰店）';
    if (id === 'alipay-details') {
        business.clearingHouse = '网联清算有限公司';
        business.category = '其他';
    }
    if (input.paymentNote) business.paymentNote = input.paymentNote;
    if (business.receivedAt && business.paidAt && business.receivedAt < business.paidAt)
        throw Error('收款早于转账');
    if (business.refundedAt) {
        if (
            s.eventKind === 'transfer_returned' &&
            timestamp(business.refundedAt) - timestamp(business.paidAt) < 86400000
        )
            throw Error('过期退还必须至少间隔一天');
        if (business.paidAt && business.refundedAt <= business.paidAt) throw Error('退款必须晚于支付');
        business.refundCents = amountCents;
        business.netCents = business.paidAt ? 0 : amountCents;
    }
    if (['redpacket_received', 'transfer_in', 'merchant_transfer_in'].includes(s.eventKind)) {
        business.destination = input.paymentMethod || '零钱';
        business.paymentMethod = business.destination;
        if (s.eventKind !== 'merchant_transfer_in') business.status = '已存入' + business.destination;
    }
    if (input.paymentMethod) business.paymentMethod = input.paymentMethod;
    const a = business;
    const controls = {
        ...a,
        amount: (a.grossCents / 100).toFixed(2),
        deductionAmount: (discountCents / 100).toFixed(2),
        deductionToggle: discountCents > 0,
        merchantName: a.merchant,
        shopName: a.merchant,
        payee: a.merchant,
        payeeFullName: a.merchantFullName,
        productDesc: a.product,
        methodInput: a.paymentMethod,
        tradeNo: a.transactionId,
        orderNo: a.transactionId,
        merchantOrderNo: a.merchantId,
        paymentTime: a.paidAt?.replace(' ', 'T').slice(0, s.platform === 'wechat' ? 16 : 19),
        paymentSeconds: a.paidAt?.slice(-2),
        paidAt: chinese(a.paidAt),
        receivedAt: chinese(a.receivedAt),
        refundedAt: chinese(a.refundedAt),
        merchantIconSelection:
            input.merchantIconSelection ||
            (!input.merchant || input.merchant === preset.name ? preset.key : 'merchantMarket'),
        time: (a.refundedAt || a.receivedAt || date(base)).slice(11, 16),
        battery: int(...(status.batteryRange || [5, 100]), bar),
        billCategoryName: a.category,
        clearingHouse: a.clearingHouse,
        billManagementChoice: 'style1',
        billServiceSelection: pick(['style1', 'style2', 'style3']),
        shakeBannerSelection: pick(['shakeBanner1', 'shakeBanner2', 'none']),
        rewards: ['reward1', 'reward2', 'reward3', 'reward4'],
        helpLinkText: '助力乡村儿童营养改善',
    };
    return {
        template: id,
        theme,
        device,
        seed,
        business,
        controls,
        groupId: input.groupId || a.transactionId || 'txn-' + seed,
        status: {
            styleId,
            foreground: status.foreground || 'auto',
            charging: bar() < (status.chargingProbability ?? 0.18),
            showBatteryPercent: false,
            leftTargets: icons.left,
            rightTargets: icons.right,
        },
    };
}
