import { douyinJob, serial } from './douyin.js';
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
    const profiles = [];
    const transactions = Array.from({ length: count }, (_, i) => {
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
        const extraAsset = v.extraAsset || '';
        if (extraAsset && (!flash || !options.flash.includes(extraAsset))) throw Error('附加商品仅支持闪购');
        const storeState = v.storeState || '';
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
        profiles.push({
            kind,
            asset,
            extraAsset,
            storeState,
            installments,
            invoice: flag(v.invoice, false),
            proof: flag(v.proof, false),
            branch: v.branch || '',
            paymentMethod:
                input.paymentMethod ||
                v.paymentMethod ||
                (flash ? '支付宝' : installments > 1 ? '花呗分期' : '先用后付支付'),
        });
        if (typeof profiles[i].branch !== 'string' || /\d{7,}/.test(profiles[i].branch))
            throw Error('请使用模拟门店名称');
        return {
            ...v,
            id: v.id || v.transactionId || 'tb-' + ctx.digits(10),
            kind: 'mall',
            asset: 'coat',
            merchant: v.merchant || merchant,
            product: v.product || product,
            spec: v.spec || spec,
            state,
            expanded: input.expanded ?? v.expanded ?? true,
            paymentMethod: profiles[i].paymentMethod,
        };
    });
    // 复用实物订单的金额、状态和时间校验，淘宝独立处理展示语义。
    const byId = new Map(transactions.map((t, i) => [t.id, profiles[i]]));
    const base = douyinJob(
        { ...input, transactions, listType: 'all', amount: undefined, amountCents: undefined },
        cfg,
        { ...ctx, id: 'douyin-list' },
    );
    const rows = base.ledger.map((t) => {
        const profile = byId.get(t.id);
        Object.assign(t, profile);
        const flash = t.kind === 'flash',
            closed = t.state === 'closed';
        t.status = closed
            ? flash && !list
                ? '订单已取消'
                : '交易关闭'
            : flash
              ? list
                  ? '已完成'
                  : '订单已完成'
              : '交易成功';
        t.orderNo = serial('tb-order-' + t.id, 18);
        t.tradeNo = serial('tb-trade-' + t.id, 28);
        t.itemCount = t.quantity + (t.extraAsset ? 1 : 0);
        t.priceCents = t.amountCents;
        if (flash) t.createdAt += '.' + serial('ms-' + t.id, 3);
        if (closed && flash) {
            t.paymentEvidence = 'unknown';
            t.paidCents = null;
            t.refundCents = null;
            t.eventKind = 'cancelled';
        }
        return t;
    });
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
            ...base.pages[0],
            template: id,
            groupId: input.groupId || (list ? 'tb-' + seed : business.id),
            pageIndex,
            pageCount: all.length,
            business,
            controls: { ...base.controls, data: business },
        };
    });
    return { ...pages[0], pages, ledger: rows };
}
