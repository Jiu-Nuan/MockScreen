import { paginate } from './ledger.js';
export const modes = {
    purchase: '消费',
    refund: '退款',
    repayment: '还款',
    preauth: '预授权',
    mixed: '全部',
};
export const events = {
    purchase: '交易成功',
    refund: '退款成功',
    repayment: '还款成功',
    preauth_freeze: '预授权冻结成功',
    preauth_release: '预授权解冻成功',
    preauth_capture: '交易成功',
};
export const defaults = {
    referenceDate: '2026-12-19',
    survey: { probability: 0.8 },
    details: {
        expandedProbability: 0.4,
        discountProbability: 0.35,
        cashbackProbability: 0.15,
        passwordlessProbability: 0.4,
        multiOrderProbability: 0.25,
        installments: { weights: { 1: 70, 3: 15, 6: 10, 12: 5 } },
    },
    list: {
        pagination: 'single',
        types: { purchase: 30, refund: 10, repayment: 15, preauth: 15, mixed: 30 },
        recordRange: [3, 12],
        monthRange: [1, 4],
        events: {
            purchase: 45,
            refund: 15,
            repayment: 15,
            preauth_freeze: 10,
            preauth_release: 5,
            preauth_capture: 10,
        },
        allowPartialRows: false,
        autoSummary: true,
        crossYearProbability: 0.15,
        longTitleProbability: 0.4,
    },
};
const products = [
    ['招牌牛肉面加煎蛋套餐', '食品酒饮', 'delivery'],
    ['原味吐司切片装', '食品酒饮', 'mall'],
    ['一次性防护口罩独立包装', '医疗保健', 'mall'],
    ['无线降噪蓝牙耳机', '数码电器', 'mall'],
];
const pad = (n) => String(n).padStart(2, '0');
const monthShift = (m, n) =>
    new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
function integer(v, min = 0, max = Number.MAX_SAFE_INTEGER) {
    if (!/^\d+$/.test(String(v)) || !Number.isSafeInteger(+v) || v < min || v > max)
        throw Error('整数范围错误 ' + v);
    return +v;
}
function flag(value, fallback) {
    if (value == null) return fallback;
    if (!['true', 'false'].includes(String(value))) throw Error('布尔参数错误');
    return String(value) === 'true';
}
export function contribution(kind, n) {
    return {
        expenseCents: ['purchase', 'preauth_capture'].includes(kind) ? n : 0,
        incomeCents: kind === 'refund' ? n : 0,
    };
}
export const amountRole = (kind) =>
    ({ preauth_freeze: 'frozen_amount', preauth_release: 'released_amount', repayment: 'repayment_amount' })[
        kind
    ];
export function amountText(t) {
    return { expense: '-', income: '+', neutral: '' }[t.direction] + money(t.amountCents);
}
export function money(n) {
    return (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function validateLinks(rows) {
    const limits = new Map();
    for (const t of rows)
        if (t.originalAmountCents != null) limits.set(t.originalTransactionId, t.originalAmountCents);
    const totals = new Map(),
        byId = new Map(rows.map((t) => [t.id, t]));
    for (const t of rows)
        if (t.eventKind === 'refund' && t.originalTransactionId) {
            const id = t.originalTransactionId,
                original = byId.get(id);
            const total = (totals.get(id) || 0) + t.amountCents;
            totals.set(id, total);
            if (
                original &&
                (!['purchase', 'preauth_capture'].includes(original.eventKind) ||
                    original.createdAt > t.createdAt)
            )
                throw Error('退款关联无效');
            if (total > (original?.amountCents ?? limits.get(id) ?? Infinity))
                throw Error('累计退款超过原交易金额');
        }
}
export function jdJob(input, cfg, ctx) {
    const {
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
    } = ctx;
    const options = cfg.jdBaitiao || defaults,
        l = options.list,
        d = options.details;
    const ref = input.referenceDate || options.referenceDate;
    timestamp(ref + ' 00:00:00');
    const list = id === 'jd-baitiao-list',
        kind = id.slice(11),
        manual = cfg.dataset?.mode === 'manual';
    const listType = input.listType || (input.transactions ? 'mixed' : weighted(l.types, r));
    const pagination = input.pagination || l.pagination;
    if (!Object.hasOwn(modes, listType) || !['single', 'paginate'].includes(pagination))
        throw Error('列表参数无效');
    if (
        list &&
        input.transactions != null &&
        (!Array.isArray(input.transactions) || !input.transactions.length)
    )
        throw Error('transactions 必须为非空数组');
    if (list && manual && !input.transactions) throw Error('手动列表缺少交易');
    if (list && (input.amount != null || input.amountCents != null)) throw Error('列表请逐行指定金额');
    if (!list && (input.transactions || input.listType || input.records || input.months))
        throw Error('详情不支持列表参数');
    const groupId =
        input.groupId ||
        input.authorizationId ||
        input.originalTransactionId ||
        input.transactionId ||
        'jd-' + seed;
    const survey = flag(input.survey, bar() < options.survey.probability);
    const count = input.transactions?.length ?? integer(input.records ?? int(...l.recordRange), 1, 1000);
    const months = integer(input.months ?? Math.min(count, int(...l.monthRange)), 1, Math.min(120, count));
    const cross = months > 1 && r() < l.crossYearProbability;
    function transaction(v, i, mode) {
        const pre = mode === 'preauth';
        const k =
            v.eventKind ||
            (mode === 'mixed'
                ? weighted(l.events, r)
                : pre
                  ? list
                      ? weighted(
                            Object.fromEntries(
                                Object.entries(l.events).filter(([key]) => key.startsWith('preauth')),
                            ),
                            r,
                        )
                      : 'preauth_freeze'
                  : mode);
        if (!Object.hasOwn(events, k) || (mode !== 'mixed' && !(pre ? k.startsWith('preauth_') : mode === k)))
            throw Error('事件与场景不匹配 ' + k);
        const release = k === 'preauth_release',
            hold = k.startsWith('preauth_'),
            repay = k === 'repayment',
            refund = k === 'refund';
        if (manual && (!v.createdAt || (v.amount == null && v.amountCents == null)))
            throw Error('手动模式需要时间和金额');
        const n =
            v.amount != null
                ? release && /^0(\.0{1,2})?$/.test(v.amount)
                    ? 0
                    : cents(v.amount)
                : integer(
                      v.amountCents ??
                          (release ? 0 : hold ? 9900 : repay ? int(10000, 500000) : int(1, 99999)),
                  );
        if ((release ? n !== 0 : n <= 0) || n > 999999999 || (v.amountCents != null && +v.amountCents !== n))
            throw Error('金额与事件不匹配');
        const offset = i % months;
        const m = monthShift(ref.slice(0, 7), -offset - (cross && offset === months - 1 ? 12 : 0));
        const createdAt =
            v.createdAt ||
            m +
                '-' +
                pad(int(1, offset ? 28 : Math.min(28, +ref.slice(-2)))) +
                ' ' +
                pad(int(0, 23)) +
                ':' +
                pad(int(0, 59)) +
                ':' +
                pad(int(0, 59));
        const time = new Date(timestamp(createdAt) + 28800000).toISOString().slice(0, 19).replace('T', ' ');
        const billMonth = v.billMonth || monthShift(time.slice(0, 7), repay ? -1 : 0);
        if (!/^\d{4}-(0[1-9]|1[012])$/.test(billMonth)) throw Error('账单月份错误');
        const profile =
            products[
                v.channel === 'delivery' ? 0 : v.channel === 'mall' || refund || hold ? int(1, 3) : int(0, 3)
            ];
        const channel = v.channel || (refund || hold ? 'mall' : profile[2]);
        if (!['mall', 'delivery'].includes(channel)) throw Error('无效渠道');
        const product =
            v.product ||
            v.orders?.[0]?.product ||
            (hold
                ? 'PLUS京典年卡(保你不赔)'
                : repay
                  ? '白条主动还款'
                  : profile[0] + (r() < l.longTitleProbability ? ' 家庭组合装 独立包装 超值限量版' : ''));
        if (v.channel != null && !['mall', 'delivery'].includes(v.channel)) throw Error('未知消费渠道');
        const id = String(v.id || v.transactionId || digits(18));
        if (!/^[\w-]+$/.test(id) || typeof product !== 'string' || !product.trim())
            throw Error('记录标识或商品无效');
        const summaryContribution = contribution(k, n);
        const t = {
            id,
            eventKind: k,
            status: events[k],
            direction: summaryContribution.expenseCents ? 'expense' : refund ? 'income' : 'neutral',
            summaryContribution,
            amountCents: n,
            product,
            category:
                v.category ||
                (/耳机|充电/.test(product)
                    ? '数码电器'
                    : /口罩/.test(product)
                      ? '医疗保健'
                      : channel === 'delivery' && !hold && !repay
                        ? '食品酒饮'
                        : hold
                          ? '其他'
                          : repay
                            ? '白条'
                            : profile[1]),
            channel,
            quantity: integer(v.quantity ?? 1, 1, 999),
            createdAt: time,
            billMonth,
        };
        if (hold) t.authorizationId = v.authorizationId || 'auth-' + id;
        if (refund)
            Object.assign(t, {
                originalTransactionId: v.originalTransactionId || digits(18),
                refundDestination: 'baitiao_bill',
                ...(v.originalAmountCents != null
                    ? { originalAmountCents: integer(v.originalAmountCents, 1) }
                    : {}),
            });
        if (list) {
            t.paymentMethod = input.paymentMethod || v.paymentMethod || '';
            return t;
        }
        const purchase = k === 'purchase' || k === 'preauth_capture';
        const merchant =
            v.merchant ||
            (repay
                ? '京东白条'
                : hold
                  ? '京东云余额充值预付款网银账户'
                  : channel === 'delivery'
                    ? '京东外卖'
                    : '京东平台商户');
        const expanded = flag(v.expanded, r() < d.expandedProbability);
        Object.assign(t, {
            merchant,
            transactionId: id,
            merchantId: v.merchantId || digits(28),
            expanded,
            paymentMethod:
                v.paymentMethod ||
                (refund
                    ? '白条' + billMonth.slice(-2) + '月账单'
                    : repay
                      ? '示例银行储蓄卡 (' + digits(4) + ')'
                      : '白条'),
        });
        if (repay || purchase)
            t.discountCents = integer(
                v.discountCents ?? (!manual && r() < d.discountProbability ? int(1, Math.min(n, 500)) : 0),
            );
        if (purchase) {
            const installments = integer(
                v.installments ?? (channel === 'delivery' ? 1 : weighted(d.installments.weights, r)),
                1,
                36,
            );
            const orders =
                v.orders ||
                Array.from({ length: !manual && r() < d.multiOrderProbability ? 2 : 1 }, (_, j) => ({
                    product: j ? products[1][0] : product,
                    quantity: j ? 1 : t.quantity,
                    orderId: digits(15),
                }));
            if (
                !Array.isArray(orders) ||
                !orders.length ||
                orders.some(
                    (o) => !o.product || !o.orderId || !Number.isInteger(o.quantity) || o.quantity < 1,
                )
            )
                throw Error('子订单无效');
            t.product = orders[0].product;
            t.quantity = orders.reduce((sum, o) => sum + o.quantity, 0);
            Object.assign(t, {
                orders,
                installments,
                ordersExpanded: flag(v.ordersExpanded, false),
                passwordless: flag(v.passwordless, installments === 1 && r() < d.passwordlessProbability),
                dueDate: v.dueDate || monthShift(billMonth, 1) + '-03',
                cashbackCents: flag(
                    v.showCashback,
                    v.cashbackCents != null || (!manual && r() < d.cashbackProbability),
                )
                    ? integer(v.cashbackCents ?? 10)
                    : 0,
                showInvoice: flag(v.showInvoice, channel !== 'delivery'),
                serviceType: v.serviceType || '先买后付',
                provider: v.provider || '京东平台及其合作商户',
            });
            timestamp(t.dueDate + ' 00:00:00');
        }
        if (hold && !purchase) {
            t.expectedDate = v.expectedDate || monthShift(time.slice(0, 7), 12) + '-16';
            if (timestamp(t.expectedDate + ' 23:59:59') < timestamp(time)) throw Error('预计扣款日期错误');
        }
        return t;
    }
    const rows = list
        ? Array.from({ length: count }, (_, i) => transaction(input.transactions?.[i] || {}, i, listType))
        : [transaction(input, 0, kind)];
    // 同批生成的冻结、解冻与扣款按时间匹配，独立输入只使用显式关联。
    if (list && !input.transactions) {
        const active = [];
        for (const t of [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
            if (t.eventKind === 'preauth_freeze') active.push({ id: t.authorizationId });
            else if (t.eventKind.startsWith('preauth_')) {
                const link = active.find((a) => !a[t.eventKind]);
                if (link) {
                    t.authorizationId = link.id;
                    link[t.eventKind] = true;
                }
            }
        }
    }
    validateLinks(rows);
    const all = list ? paginate(rows, input.summaries) : [null];
    const jobs = (pagination === 'paginate' ? all : all.slice(0, 1)).map((page, pageIndex) => {
        const business = list
            ? {
                  listType,
                  referenceDate: ref,
                  months: page.months,
                  transactions: page.transactions,
                  remaining: page.remaining,
                  totalCount: count,
              }
            : rows[0];
        return {
            template: id,
            seed,
            device,
            theme,
            groupId,
            business,
            pageIndex,
            pageCount: all.length,
            controls: {
                data: business,
                survey,
                time: '00:' + pad(int(0, 59, bar)),
                battery: int(...(status.batteryRange || [5, 100]), bar),
            },
            status: {
                styleId,
                foreground: status.foreground || 'auto',
                charging: bar() < (status.chargingProbability ?? 0.18),
                showBatteryPercent: true,
                leftTargets: icons.left,
                rightTargets: icons.right,
            },
        };
    });
    return { ...jobs[0], pages: jobs, ledger: rows };
}

// 用输入中的稳定标识连接列表、详情和退款；同一笔交易的不同视图只核算一次。
export function linkedGroups() {
    const parents = new Map(),
        records = new Map(),
        keys = [];
    function root(id) {
        if (!parents.has(id)) parents.set(id, id);
        let p = id;
        while (parents.get(p) !== p) p = parents.get(p);
        parents.set(id, p);
        return p;
    }
    return {
        add(i, input, job) {
            const ids = [];
            if (input.groupId) ids.push('group:' + input.groupId);
            for (const v of input.transactions || [input]) {
                const key = v.transactionId || v.id;
                if (key) ids.push('txn:' + key);
                if (v.authorizationId) ids.push('auth:' + v.authorizationId);
                if (v.originalTransactionId) ids.push('txn:' + v.originalTransactionId);
            }
            if (!ids.length) return;
            keys[i] = ids[0];
            for (const id of ids.slice(1)) {
                const left = root(ids[0]),
                    right = root(id);
                if (left !== right) {
                    const ordered = [left, right].sort(
                        (a, b) =>
                            Number(b.startsWith('group:')) - Number(a.startsWith('group:')) ||
                            a.localeCompare(b),
                    );
                    parents.set(ordered[1], ordered[0]);
                }
            }
            for (const t of job.ledger || [job.business]) {
                const prev = records.get(t.id);
                if (prev && (prev.amountCents !== t.amountCents || prev.eventKind !== t.eventKind))
                    throw Error('关联交易冲突 ' + t.id);
                records.set(t.id, t);
            }
        },
        finish() {
            validateLinks([...records.values()]);
            return keys.map((k) => root(k).replace(/^[^:]+:/, ''));
        },
    };
}
