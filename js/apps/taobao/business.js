import { orderAmounts, orderTotals } from '../../core/order.js';
import { serial } from '../../core/serial.js';
export const goods = {
    soil: ['青苗园艺旗舰店', '家庭园艺通用营养土 盆栽种植混合基质', '营养土 8升装'],
    laptop: ['优选数码专营店', '轻薄笔记本电脑 高性能便携办公本', '银色 16GB + 512GB'],
    noodles: ['云朵米粉·示例店', '招牌香辣鸡肉炒米粉', '默认'],
    pot: ['花园现炒干锅店', '干锅双拼配时蔬套餐', '一盒'],
    burger: ['星桥汉堡', '香辣鸡腿堡套餐', '默认'],
    drink: ['清茶铺', '柠檬茶', '少冰'],
};
export const options = { shopping: ['soil', 'laptop'], flash: ['noodles', 'pot', 'burger', 'drink'] };
export const taobaoPrice = (n) => '¥' + (n / 100).toFixed(2).replace(/\.?0+$/, '');
export const cardHeight = (t) =>
    t.kind === 'shopping' ? 512 : 468 + (t.storeState ? 60 : 0) + (t.extraAsset ? 36 : 0);
const flag = (value, d) => (value == null ? d : value === true || value === 'true');
export function taobaoJob(input, cfg, ctx) {
    const { id, int, r, seed } = ctx,
        list = id === 'taobao-list',
        filter = input.listType || 'all';
    if (!['all', 'shopping', 'flash'].includes(filter)) throw Error('淘宝列表类型错误');
    if (input.transactions != null && (!list || !Array.isArray(input.transactions)))
        throw Error('仅订单列表支持 transactions');
    const count = list ? Number(input.transactions?.length ?? input.records ?? 5) : 1;
    if (
        !Number.isInteger(count) ||
        count < 1 ||
        count > 1000 ||
        (list && (input.amount != null || input.amountCents != null))
    )
        throw Error('请逐笔提供订单金额');
    const manual = cfg.dataset?.mode === 'manual';
    if (input.groupId != null && !/^[a-zA-Z][\w-]{0,47}$/.test(input.groupId))
        throw Error('请使用模拟分组 ID');
    if (input.pagination && !['single', 'paginate'].includes(input.pagination)) throw Error('分页无效');
    const baseTime = ctx.timestamp((input.referenceDate || '2025-06-18') + ' 12:00:00');
    const fmt = (ms) => new Date(ms + 28800000).toISOString().slice(0, 19).replace('T', ' ');
    const fmtTime = (s) => ctx.timestamp(s.replace(/\.\d{3}$/, ''));

    const rows = Array.from({ length: count }, (_, i) => {
        const v = list ? input.transactions?.[i] || {} : input;
        const kind = list
            ? v.kind || (filter === 'all' ? (r() < 0.55 ? 'flash' : 'shopping') : filter)
            : id.slice(7);
        if (!Object.hasOwn(options, kind) || (v.kind && kind !== v.kind)) throw Error('订单类型错误');
        const flash = kind === 'flash',
            assets = options[kind],
            asset = v.asset || assets[int(0, assets.length - 1)];
        if (!assets.includes(asset)) throw Error('商品与订单类型不匹配');
        const [merchant, product, spec] = goods[asset];
        const state = v.state || input.eventKind || (r() < 0.25 ? 'closed' : 'completed');
        const extraAsset = v.extraAsset ?? (flash && !manual && r() < 0.2 ? 'drink' : '');
        if (extraAsset && (!flash || !options.flash.includes(extraAsset))) throw Error('附加商品仅支持闪购');
        const storeState = v.storeState ?? (flash && !manual && r() < 0.3 ? '接受预订' : '');
        if (!['', '接受预订', '超出配送范围'].includes(storeState)) throw Error('门店状态无效');
        for (const key of [
            'address',
            'phone',
            'recipient',
            'photo',
            'trackingNo',
            'tradeNo',
            'orderNo',
            'avatar',
        ])
            if (v[key] != null || input[key] != null) throw Error('隐私字段不接受外部输入');
        if (v.id != null && !/^[a-zA-Z][\w-]{0,47}$/.test(v.id)) throw Error('请使用模拟 ID');
        const installments = Number(input.installments ?? v.installments ?? 1);
        if (![1, 3, 6, 12, 24].includes(installments) || (flash && installments !== 1))
            throw Error('分期参数无效');
        if (!['completed', 'closed'].includes(state)) throw Error('淘宝订单状态无效');
        if (manual && (!v.createdAt || !v.state || (!v.amount && !v.amountCents && !v.unitCents)))
            throw Error('手动模式需要订单时间、状态、金额');
        const key = v.id || v.transactionId || 'tb-' + ctx.digits(10);
        if (!/^[a-zA-Z][\w-]{0,47}$/.test(key)) throw Error('请使用模拟订单标识');
        const closed = state === 'closed';
        const method = input.paymentMethod || v.paymentMethod;
        const { quantity, shippingCents, discountCents, gross, n } = orderAmounts(v, {
            manual,
            mall: !flash,
            r,
            int,
            cents: ctx.cents,
        });
        const start = v.createdAt ? fmtTime(v.createdAt) : baseTime - i * 86400000 - int(0, 3600) * 1000;
        const t = {
            id: key,
            kind,
            asset,
            storeState,
            extraAsset,
            installments,
            state,
            merchant: v.merchant || merchant,
            product: v.product || product,
            spec: v.spec || spec,
            branch: v.branch || '',
            quantity,
            shippingCents,
            discountCents,
            grossCents: gross,
            unitCents: gross / quantity,
            amountCents: n,
            priceCents: n,
            eventKind: closed ? (flash ? 'cancelled' : 'closed') : 'purchase',
            direction: closed ? 'neutral' : 'expense',
            status: closed
                ? flash && !list
                    ? '订单已取消'
                    : '交易关闭'
                : flash
                  ? list
                      ? '已完成'
                      : '订单已完成'
                  : '交易成功',
            paidCents: closed ? (flash ? null : 0) : n,
            refundCents: closed && flash ? null : 0,
            paymentMethod: method || (flash ? '支付宝' : installments > 1 ? '花呗分期' : '先用后付支付'),
            showMethod: Boolean(method),
            invoice: flag(v.invoice, false),
            proof: flag(v.proof, false),
            expanded: flag(input.expanded ?? v.expanded, true),
            orderNo: serial('tb-order-' + key, 18),
            tradeNo: serial('tb-trade-' + key, 28),
            itemCount: quantity + (extraAsset ? 1 : 0),
            createdAt: fmt(start),
        };
        if ([t.branch, t.merchant, t.product, t.spec].some((x) => typeof x !== 'string' || /\d{7,}/.test(x)))
            throw Error('请填写模拟商户和商品');
        if (flash) t.createdAt += '.' + (v.createdAt?.match(/\.(\d{3})$/)?.[1] || serial('ms-' + key, 3));
        if (closed) {
            t.cancelledAt = fmt(start + 120000);
            if (flash) t.paymentEvidence = 'unknown';
        } else {
            t.paidAt = fmt(start + 1000);
            if (!flash) t.shippedAt = fmt(start + 86400000);
            t.completedAt = fmt(start + (flash ? 1800000 : 4 * 86400000));
        }
        t.summaryContribution = orderTotals(t);
        return t;
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (new Set(rows.map((t) => t.id)).size !== rows.length) throw Error('订单编号重复');
    const selected = rows.filter((t) => !list || filter === 'all' || filter === t.kind);
    if (!selected.length) throw Error('当前分类没有订单');
    const banner = flag(input.banner, false);
    const all = [];
    let y = 2048;
    for (const t of selected) {
        if (y + cardHeight(t) > 2002) {
            y = !all.length && banner ? 575 : 308;
            all.push([]);
        }
        all.at(-1).push(t);
        y += cardHeight(t) + 20;
    }
    let remaining = selected.length;
    const pages = (input.pagination === 'paginate' ? all : all.slice(0, 1)).map((items, pageIndex) => {
        remaining -= items.length;
        const business = list
            ? {
                  transactions: items,
                  months: [],
                  listType: filter,
                  banner: banner && !pageIndex,
                  remaining,
                  totalCount: selected.length,
              }
            : rows[0];
        return {
            seed,
            device: ctx.device,
            theme: ctx.theme,
            status: {
                styleId: ctx.styleId,
                foreground: ctx.status.foreground || 'auto',
                leftTargets: ctx.icons.left,
                rightTargets: ctx.icons.right,
                showBatteryPercent: true,
                charging: false,
            },
            template: id,
            groupId: input.groupId || (list ? 'tb-' + seed : business.id),
            pageIndex,
            pageCount: all.length,
            business,
            controls: { time: fmt(baseTime).slice(11, 16), battery: int(15, 98, ctx.bar), data: business },
        };
    });
    return { ...pages[0], pages, ledger: rows };
}
