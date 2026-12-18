// 相同模拟订单在列表、详情和弹层使用同一组虚构编号。
export function serial(key, length) {
    let n = 2166136261;
    for (const ch of key) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
    return Array.from({ length }, () => {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        return n % 10;
    }).join('');
}
export const products = {
    coat: ['云杉衣社', '冬季加厚连帽棉服 宽松短款', '灰色 / XL'],
    shoe: ['飞驰运动旗舰店', '轻盈复古校园运动鞋 日常休闲款', '白色 / 41码'],
    snack: ['山野零食旗舰店', '香烤鸭腿独立包装组合装', '混合口味 / 6袋'],
    coffee: ['星槐咖啡（示例店）等多店通用', '果咖随心选 任选一杯', '默认'],
    noodles: ['小满面馆（示例店）', '招牌肉酱拌面加煎蛋单人套餐', '单人餐'],
    fitness: ['星河运动空间', '新客单次体验卡', '限购一次'],
    fries: ['小满汉堡等多店通用', '【免配送费】分享薯条组合套餐', '默认'],
};
export const states = { completed: '交易完成', used: '已使用', refunded: '退款成功', closed: '交易关闭' };
export const price = (n) => '¥' + (n / 100).toFixed(2);
export function orderTotals(t) {
    return { incomeCents: 0, expenseCents: t.eventKind === 'cancelled' ? 0 : t.paidCents - t.refundCents };
}
export function cardHeight(t) {
    return 470 + (t.rating ? 108 : 0) + (t.recommended ? 24 : 0);
}
function num(v, min = 0, max = 99999999) {
    if (!/^\d+$/.test(String(v)) || +v < min || +v > max) throw Error('订单数值无效');
    return +v;
}
function flag(v, fallback) {
    if (v == null) return fallback;
    if (!['true', 'false'].includes(String(v))) throw Error('开关无效');
    return String(v) === 'true';
}
export function orderAmounts(v, { manual, mall, r, int, cents }) {
    const quantity = num(v.quantity ?? 1, 1, 99),
        shippingCents = num(v.shippingCents ?? 0),
        discountCents = num(
            v.discountCents ??
                (!manual && v.unitCents == null && v.amount == null && v.amountCents == null && r() < 0.35
                    ? int(1, 300) * quantity
                    : 0),
        );
    const unit = v.unitCents == null ? undefined : num(v.unitCents, 1);
    const n = num(
        v.amount != null
            ? cents(v.amount)
            : (v.amountCents ??
                  (unit
                      ? unit * quantity + shippingCents - discountCents
                      : int(300, mall ? 39900 : 7900) * quantity)),
        1,
    );
    const gross = n + discountCents - shippingCents;
    if (
        gross <= 0 ||
        gross % quantity ||
        (unit && unit * quantity !== gross) ||
        (v.amountCents != null && +v.amountCents !== n)
    )
        throw Error('单价 × 数量 + 运费 − 优惠必须等于订单金额');
    return { quantity, shippingCents, discountCents, gross, n };
}
export function douyinJob(
    input,
    cfg,
    { id, seed, device, theme, r, int, digits, cents, timestamp, bar, status, styleId, icons },
) {
    const list = id === 'douyin-list',
        manual = cfg.dataset?.mode === 'manual';
    if (input.groupId != null && !/^[a-zA-Z][\w-]{0,50}$/.test(input.groupId))
        throw Error('请使用合成分组标识');
    const filter = input.listType || 'all',
        pagination = input.pagination || 'single';
    if (!['all', 'mall', 'group'].includes(filter) || !['single', 'paginate'].includes(pagination))
        throw Error('筛选或分页无效');
    if (input.transactions != null && (!list || !Array.isArray(input.transactions)))
        throw Error('仅列表接受交易数组');
    if (list && (input.amount != null || input.amountCents != null || (manual && !input.transactions)))
        throw Error('请逐笔填写订单');
    const count = list ? num(input.transactions?.length ?? input.records ?? 5, 1, 1000) : 1;
    const base = timestamp((input.referenceDate || '2025-05-20') + ' 12:00:00');
    const fmt = (ms) => new Date(ms + 28800000).toISOString().slice(0, 19).replace('T', ' ');
    const rows = Array.from({ length: count }, (_, i) => {
        const v = list ? input.transactions?.[i] || {} : input;
        const kind = list
            ? v.kind || (filter === 'all' ? (r() < 0.5 ? 'mall' : 'group') : filter)
            : id.slice(7);
        if (!['mall', 'group'].includes(kind) || (v.kind && v.kind !== kind)) throw Error('订单类型不匹配');
        const mall = kind === 'mall',
            choices = mall ? ['coat', 'shoe', 'snack'] : ['coffee', 'noodles', 'fitness', 'fries'];
        const asset = v.asset || choices[int(0, choices.length - 1)];
        if (!choices.includes(asset)) throw Error('商品类型错误');
        const [merchant, product, spec] = products[asset];
        const state =
            v.state ||
            input.eventKind ||
            (v.sheet === 'refund' || input.sheet === 'refund' ? 'refunded' : null) ||
            (mall ? (r() < 0.3 ? 'closed' : 'completed') : ['completed', 'refunded', 'used'][int(0, 2)]);
        if (!(mall ? ['closed', 'completed'] : ['completed', 'refunded', 'used']).includes(state))
            throw Error('订单状态不适用');
        const closed = state === 'closed',
            refund = state === 'refunded';
        const sheet =
            v.sheet ||
            input.sheet ||
            (!list && !mall && !manual && r() < 0.45 ? (refund ? 'refund' : 'order') : 'none');
        if (
            !['none', 'order', 'refund'].includes(sheet) ||
            (sheet !== 'none' && (mall || list)) ||
            (sheet === 'refund' && !refund)
        )
            throw Error('当前状态不支持此弹层');
        if (
            manual &&
            (!v.createdAt ||
                !v.state ||
                !v.merchant ||
                !v.product ||
                (v.amount == null && v.amountCents == null))
        )
            throw Error('请完整填写订单');
        const { quantity, shippingCents, discountCents, gross, n } = orderAmounts(v, {
            manual,
            mall,
            r,
            int,
            cents,
        });
        const refundCents = num(v.refundCents ?? (refund ? n : 0), refund ? 1 : 0, refund ? n : 0);
        const start = v.createdAt ? timestamp(v.createdAt) : base - i * 86400000 - int(0, 3600) * 1000;
        const t = {
            id: String(v.id || v.transactionId || 'sim-' + digits(12)),
            kind,
            asset,
            state,
            status: states[state],
            eventKind: closed ? 'closed' : refund ? 'refunded' : 'purchase',
            merchant: v.merchant || merchant,
            product: v.product || product,
            spec: v.spec || spec,
            quantity,
            unitCents: gross / quantity,
            grossCents: gross,
            shippingCents,
            discountCents,
            amountCents: n,
            paidCents: closed ? 0 : n,
            refundCents,
            direction: closed || refundCents === n ? 'neutral' : 'expense',
            createdAt: fmt(start),

            sheet,
            expanded: flag(v.expanded, true),
            recommended: mall && flag(v.recommended, false),
            rating: !closed && !refund && flag(v.rating, r() < 0.4),
            flagship: flag(v.flagship, mall),
            live: flag(v.live, false),
        };
        if (
            !/^[\w-]+$/.test(t.id) ||
            [t.merchant, t.product, t.spec].some(
                (x) => typeof x !== 'string' || !x.trim() || /\d{7,}/.test(x),
            )
        )
            throw Error('请使用模拟订单与脱敏文本');
        // 收件信息、手机号、订单号和券号只使用生成值，禁止从外部记录透传。
        for (const key of ['address', 'recipient', 'phone', 'coupon', 'orderNo'])
            if (v[key] != null) throw Error('个人信息与编号由系统模拟');
        t.orderNo = serial(t.id, 18);
        const method = input.paymentMethod || v.paymentMethod;
        t.paymentMethod = method || (closed ? '' : '支付宝');
        t.showMethod = Boolean(method);
        if (closed) t.cancelledAt = fmt(start + 120000);
        else {
            t.paidAt = fmt(start + 30000);
            if (mall) {
                t.shippedAt = fmt(start + 86400000);
                t.completedAt = fmt(start + 4 * 86400000);
            } else {
                t.validUntil = fmt(start + 30 * 86400000).slice(0, 10);
                if (refund) {
                    t.refundedAt = fmt(v.refundedAt ? timestamp(v.refundedAt) : start + 3600000);
                    if (t.refundedAt < t.paidAt) throw Error('退款时间无效');
                    t.coupon = serial('coupon-' + t.id, 14);
                } else t.usedAt = fmt(start + 1800000);
            }
        }
        t.summaryContribution = orderTotals(t);
        return t;
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (new Set(rows.map((t) => t.id)).size !== count) throw Error('订单 ID 重复');
    const visible = rows.filter((t) => !list || filter === 'all' || t.kind === filter);
    if (!visible.length) throw Error('筛选后没有订单');
    // 每张卡片按实际评价区和推荐栏占高分页，避免只露出订单金额。
    const all = [];
    let y = 2048;
    for (const t of visible) {
        if (y + cardHeight(t) > 2002) {
            all.push([]);
            y = 410;
        }
        all.at(-1).push(t);
        y += cardHeight(t) + 20;
    }
    let remaining = visible.length;
    const pages = (pagination === 'paginate' ? all : all.slice(0, 1)).map((items, pageIndex) => {
        remaining -= items.length;
        const business = list
            ? { listType: filter, months: [], transactions: items, remaining, totalCount: visible.length }
            : rows[0];
        return {
            template: id,
            seed,
            theme,
            device,
            groupId: input.groupId || (list ? 'dy-' + seed : business.id),
            pageIndex,
            pageCount: all.length,
            business,
            controls: { data: business, time: fmt(base).slice(11, 16), battery: int(20, 95, bar) },
            status: {
                styleId,
                foreground: status.foreground || 'auto',
                leftTargets: icons.left,
                rightTargets: icons.right,
                showBatteryPercent: true,
                charging: false,
            },
        };
    });
    return { ...pages[0], pages, ledger: rows };
}
