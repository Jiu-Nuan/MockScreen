import { BANKS, formatBankPayment } from '../bank-picker.js';
import { MERCHANT_PRESETS } from '../merchant-icons.js';

const date = (t) => new Date(t + 28800000).toISOString().slice(0, 19).replace('T', ' ');
const chinese = (s) => s?.replace(/(\d+)-(\d+)-(\d+)/, '$1年$2月$3日');

export function generatePayment(input, cfg, env, options) {
    const {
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
    } = env;
    const pick = (arr) => arr[int(0, arr.length - 1)];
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
                ...(s.optionalFields || []),
                ...(s.discount ? ['discountCents'] : []),
            ].includes(k)
        )
            throw Error('模板不支持字段 ' + k);
    }
    if (manual)
        for (const k of fields)
            if (!input[k] && !(k === 'amount' && input.amountCents)) throw Error('缺少 ' + k);
    if (
        input.timeLabel != null &&
        (typeof input.timeLabel !== 'string' ||
            !['支付时间', '创建时间', '预计到账', '实际到账'].includes(input.timeLabel))
    )
        throw Error('无效时间字段');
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
            (!manual && s.discount && disc && r() < disc.probability && amountCents > disc.minCents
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
    const paymentMethod =
        input.paymentMethod ||
        (method === 'wallet'
            ? options.wallet
            : (options.bankPayment || formatBankPayment)(
                  pick(BANKS),
                  method === 'credit-card' ? 'credit' : 'debit',
                  digits(4),
              ));
    const delay =
        options.delay?.(env) ?? int(b.refund?.minDelaySeconds ?? 60, b.refund?.maxDelaySeconds ?? 604800);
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
        paymentMethod,
        transactionId: digits(options.transactionIdDigits?.(env) ?? int(31, 33)),
        merchantId: digits(options.merchantIdDigits?.(env) ?? int(28, 33)),
        refundId: digits(28),
        ...(options.values?.(env) || {}),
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
    if (input.paymentNote) business.paymentNote = input.paymentNote;
    if (business.receivedAt && business.paidAt && business.receivedAt < business.paidAt)
        throw Error('收款早于转账');
    if (business.refundedAt) {
        if (business.paidAt && business.refundedAt <= business.paidAt) throw Error('退款必须晚于支付');
        business.refundCents = amountCents;
        business.netCents = business.paidAt ? 0 : amountCents;
    }
    options.customizeBusiness?.(business, { input, env });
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
        paymentTime: a.paidAt?.replace(' ', 'T').slice(0, options.paymentTimeLength ?? 19),
        paymentSeconds: a.paidAt?.slice(-2),
        paidAt: chinese(a.paidAt),
        receivedAt: chinese(a.receivedAt),
        refundedAt: chinese(a.refundedAt),
        merchantIconSelection:
            input.merchantIconSelection ||
            (!input.merchant || input.merchant === preset.name ? preset.key : 'merchantMarket'),
        time: (a.refundedAt || a.receivedAt || date(base)).slice(11, 16),
        battery: int(...(status.batteryRange || [5, 100]), bar),
    };
    if (input.timeLabel) controls.timeLabel = input.timeLabel;
    options.customizeControls?.(controls, { id, business: a, env, pick });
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
