import { orderTotals, price } from '../../core/order.js';
import { serial } from '../../core/serial.js';
export const catalog = {
    spray: [
        '青叶家居示例店',
        '家用透明细雾喷壶 浇花理发清洁小喷瓶 可调节喷头',
        '透明款 大容量 细密喷雾 单个装',
    ],
    dryer: ['优选好物', '轻风高速吹风机 负离子家用恒温护发便携速干', '柔白色 标准款'],
    case: ['补贴优选·云盒', '无线耳机保护套 防摔磁吸弹盖便携收纳盒', '白色 磁吸版'],
    cooler: ['芯风配件店', '便携路由器散热片 紫铜片组合 导热贴套装', '铜片＋石墨贴＋散热底座'],
};
export const pddPrice = (n) => price(n).replace(/(\.\d)0$/, '$1');
export const height = (t) => 512 + (t.assistant ? 108 : 0);
function num(v, min = 0, max = 9999999) {
    if (!/^\d+$/.test(String(v)) || +v < min || +v > max) throw Error('拼多多金额或数量无效');
    return +v;
}
function flag(v, d) {
    if (v == null) return d;
    if (!['true', 'false'].includes(String(v))) throw Error('开关无效');
    return String(v) === 'true';
}
export function pddJob(
    input,
    cfg,
    { id, seed, device, theme, r, int, digits, cents, timestamp, bar, status, styleId, icons },
) {
    const list = id === 'pdd-list',
        manual = cfg.dataset?.mode === 'manual',
        pagination = input.pagination || 'single';
    if (
        !['single', 'paginate'].includes(pagination) ||
        (input.transactions != null && (!list || !Array.isArray(input.transactions)))
    )
        throw Error('订单列表输入错误');
    if (list && ((manual && !input.transactions) || input.amount != null || input.amountCents != null))
        throw Error('请逐笔填写列表金额');
    if (input.groupId != null && !/^[a-zA-Z][\w-]{0,48}$/.test(input.groupId))
        throw Error('请使用模拟分组标识');
    const count = list ? num(input.transactions?.length ?? input.records ?? 5, 1, 1000) : 1;
    const base = timestamp((input.referenceDate || '2025-04-15') + ' 10:00:00');
    const fmt = (ms) => new Date(ms + 28800000).toISOString().slice(0, 19).replace('T', ' ');
    const rows = Array.from({ length: count }, (_, i) => {
        const v = list ? input.transactions?.[i] || {} : input;
        for (const k of ['address', 'phone', 'recipient', 'orderNo', 'trackingNo', 'avatar'])
            if (v[k] != null || input[k] != null) throw Error('收件信息、头像和编号仅支持模拟生成');
        if (
            manual &&
            (!v.createdAt ||
                !v.merchant ||
                !v.product ||
                (v.unitCents == null && v.amount == null && v.amountCents == null))
        )
            throw Error('手动模式缺少订单字段');
        const asset = v.asset || Object.keys(catalog)[int(0, 3)];
        if (!Object.hasOwn(catalog, asset)) throw Error('未知商品');
        const [merchant, product, spec] = catalog[asset];
        const key = v.id || v.transactionId || 'sim-' + digits(10);
        const quantity = num(v.quantity ?? 1, 1, 99),
            shippingCents = num(v.shippingCents ?? 0);
        const discountCents = num(
            v.discountCents ??
                (!manual && !v.unitCents && !v.amount && !v.amountCents && r() < 0.4
                    ? int(1, 500) * quantity
                    : 0),
        );
        const amountCents = num(
            v.amount != null
                ? cents(v.amount)
                : (v.amountCents ??
                      (v.unitCents != null
                          ? num(v.unitCents, 1) * quantity + shippingCents - discountCents
                          : int(100, 9999) * quantity)),
            1,
        );
        const grossCents = amountCents + discountCents - shippingCents;
        if (
            grossCents <= 0 ||
            grossCents % quantity ||
            (v.unitCents != null && num(v.unitCents, 1) * quantity !== grossCents) ||
            (v.amountCents != null && +v.amountCents !== amountCents)
        )
            throw Error('单价 × 数量 + 运费 − 优惠须等于实付');
        const start = v.createdAt ? timestamp(v.createdAt) : base - i * 86400000 - int(0, 3600) * 1000;
        const combined = v.combinedAt ? timestamp(v.combinedAt) : start + 1800000;
        const shipped = v.shippedAt ? timestamp(v.shippedAt) : combined + 86400000;
        const completed = v.completedAt ? timestamp(v.completedAt) : shipped + 3 * 86400000;
        if (start > combined || combined > shipped || shipped > completed)
            throw Error('拼单、发货或成交时间顺序错误');
        const paymentMethod = input.paymentMethod || v.paymentMethod || '先用后付';
        if (v.state && v.state !== 'completed') throw Error('拼多多当前仅支持已成交订单');
        const t = {
            id: key,
            asset,
            kind: 'mall',
            eventKind: 'purchase',
            state: 'completed',
            status: '交易成功',
            direction: 'expense',
            merchant: v.merchant || merchant,
            product: v.product || product,
            spec: v.spec || spec,
            quantity,
            unitCents: grossCents / quantity,
            grossCents,
            shippingCents,
            discountCents,
            amountCents,
            paidCents: amountCents,
            refundCents: 0,
            paymentMethod,
            paymentMode: paymentMethod,
            debitCents: amountCents,
            fundingMethod:
                paymentMethod === '先用后付'
                    ? input.fundingMethod || v.fundingMethod || '微信支付'
                    : paymentMethod,
            carrier: v.carrier || '示例快递',
            createdAt: fmt(start),
            combinedAt: fmt(combined),
            shippedAt: fmt(shipped),
            completedAt: fmt(completed),
            expanded: flag(input.expanded ?? v.expanded, r() < 0.65),
            soldOut: flag(v.soldOut, ['spray', 'dryer'].includes(asset)),
            subsidy: flag(v.subsidy, asset === 'case'),
            team: flag(v.team, asset === 'dryer'),
            assistant: flag(v.assistant, asset === 'cooler'),
            synced: flag(v.synced, asset === 'case'),
            invoice: flag(v.invoice, asset === 'dryer'),
        };
        if (
            typeof key !== 'string' ||
            !/^\w[\w-]*$/.test(key) ||
            /^\d+$/.test(key) ||
            [t.merchant, t.product, t.spec, t.carrier, t.fundingMethod].some(
                (x) => typeof x !== 'string' || !x.trim() || /\d{7,}/.test(x),
            )
        )
            throw Error('请使用模拟标识与脱敏文本');
        t.orderNo = t.createdAt.slice(2, 10).replaceAll('-', '') + '-' + serial('pdd-' + key, 15);
        t.trackingNo = serial('delivery-' + key, 14);
        t.summaryContribution = orderTotals(t);
        return t;
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (new Set(rows.map((t) => t.id)).size !== count) throw Error('重复订单编号');
    // 先保留完整卡片的空间，促销条只出现在首屏。
    const all = [];
    let y = 2048;
    for (const t of rows) {
        if (y + height(t) > 2002) {
            y = all.length ? 318 : 472;
            all.push([]);
        }
        all.at(-1).push(t);
        y += height(t) + 14;
    }
    let remaining = count;
    const pages = (pagination === 'paginate' ? all : all.slice(0, 1)).map((items, pageIndex) => {
        remaining -= items.length;
        const business = list
            ? {
                  transactions: items,
                  months: [],
                  listType: 'all',
                  totalCount: count,
                  remaining,
                  banner: pageIndex === 0,
              }
            : rows[0];
        return {
            template: id,
            theme,
            seed,
            device,
            pageIndex,
            pageCount: all.length,
            groupId: input.groupId || (list ? 'pdd-' + seed : business.id),
            business,
            controls: { data: business, time: fmt(base).slice(11, 16), battery: int(15, 95, bar) },
            status: {
                styleId,
                foreground: status.foreground || 'auto',
                leftTargets: icons.left,
                rightTargets: icons.right,
                charging: false,
                showBatteryPercent: true,
            },
        };
    });
    return { ...pages[0], pages, ledger: rows };
}
