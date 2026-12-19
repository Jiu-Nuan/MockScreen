import { paginate } from '../../core/ledger.js';
import { money } from '../../core/money.js';

export const kinds = {
    online: '网购',
    offline: '线下消费',
    transfer_in: '收到转账',
    transfer_out: '转账支出',
    repayment: '信用卡还款',
    credit: '入账',
};
const names = {
    online: '示例商城',
    offline: '星桥便利店',
    transfer_in: '小禾',
    transfer_out: '小满',
    repayment: '示例信用卡还款',
    credit: '示例支付服务',
};
const number = (v, max) => {
    if (!/^\d+$/.test(v) || +v < 1 || +v > max) throw Error('无效的金额或数量');
    return +v;
};
export function unionAmount(t, messages) {
    return (messages ? '' : t.direction === 'income' ? '+' : '−') + '¥' + money(t.amountCents);
}
export function unionJob(
    input,
    cfg,
    { id, seed, device, theme, int, r, digits, cents, timestamp, weighted },
) {
    const messages = id === 'unionpay-messages',
        manual = cfg.dataset?.mode === 'manual';
    let amountLayout;
    if (Object.hasOwn(input, 'amountLayout')) {
        const layout = input.amountLayout;
        if (
            !messages ||
            !layout ||
            !['left', 'center', 'right'].includes(layout.align) ||
            !Number.isInteger(layout.size) ||
            layout.size < 28 ||
            layout.size > 52
        )
            throw Error('消息金额布局无效');
        amountLayout = { align: layout.align, size: layout.size };
    }
    const pagination = input.pagination || 'single';
    if (!['single', 'paginate'].includes(pagination) || input.amount != null || input.amountCents != null)
        throw Error('请使用 single 或 paginate 并逐笔指定金额');
    if ((input.transactions != null || manual) && !Array.isArray(input.transactions))
        throw Error('缺少交易数组');
    const count = number(input.transactions?.length ?? input.records ?? (messages ? 3 : 6), 1000);
    const months = number(input.months ?? 1, Math.min(count, 120));
    const ref = input.referenceDate || '2025-06-25';
    const base = timestamp(ref + ' 23:59:59') + 28800000;
    const filter = input.listType || 'all';
    const filters = {
        all: Object.keys(kinds),
        online: ['online'],
        offline: ['offline'],
        transfer: ['transfer_in', 'transfer_out'],
        repayment: ['repayment'],
    };
    if (!Object.hasOwn(filters, filter)) throw Error('未知筛选条件');
    const allowed = filters[filter];
    const rows = Array.from({ length: count }, (_, i) => {
        const v = input.transactions?.[i] || {};
        const k = v.eventKind || input.eventKind || allowed[int(0, allowed.length - 1)];
        if (!Object.hasOwn(kinds, k)) throw Error('未知云闪付交易类型');
        if (
            manual &&
            (!v.eventKind ||
                !v.createdAt ||
                !v.merchant ||
                !v.bank ||
                !v.tail ||
                (v.amount == null && v.amountCents == null))
        )
            throw Error('手动记录缺少必要字段');
        const date = new Date(base);
        date.setUTCDate(1);
        date.setUTCMonth(date.getUTCMonth() - (i % months));
        date.setUTCDate(
            Math.max(1, Math.min(+ref.slice(-2), 28) - Math.floor(i / months / (messages ? 1 : 3))),
        );
        date.setUTCHours(int(0, 23), int(0, 59), 0, 0);
        const createdAt = new Date(v.createdAt ? timestamp(v.createdAt) + 28800000 : date.getTime())
            .toISOString()
            .slice(0, 19)
            .replace('T', ' ');
        const ranges = cfg.business?.amount?.ranges;
        const range =
            ranges?.[
                weighted(
                    ranges.map((x) => x.weight),
                    r,
                )
            ];
        const n = number(
            v.amount !== undefined
                ? cents(v.amount)
                : (v.amountCents ?? int(range?.minCents ?? 1, range?.maxCents ?? 500000)),
            999999999,
        );
        if (v.amountCents != null && +v.amountCents !== n) throw Error('金额冲突');
        const income = ['transfer_in', 'credit'].includes(k);
        const t = {
            id: v.id || v.transactionId || 'sim-' + digits(12),
            eventKind: k,
            createdAt,
            merchant: v.merchant || names[k],
            bank: v.bank || ['示例银行', '模拟银行'][int(0, 1)],
            tail: v.tail ?? digits(4),
            cardType: v.cardType || '储蓄卡',
            amountCents: n,
            direction: income ? 'income' : 'expense',
            status: income ? '入账通知' : '付款成功',
            summaryContribution: { incomeCents: income ? n : 0, expenseCents: income ? 0 : n },
        };
        if (
            typeof t.id !== 'string' ||
            !/^[\w-]+$/.test(t.id) ||
            typeof t.tail !== 'string' ||
            !/^\d{4}$/.test(t.tail) ||
            [t.bank, t.cardType, t.merchant].some(
                (x) => typeof x !== 'string' || !x.trim() || /\d{7,}/.test(x),
            )
        )
            throw Error('请使用模拟名称和四位字符串卡尾号');
        t.account = t.bank + (messages ? '银联' + t.cardType : '') + '[' + t.tail + ']';
        if (messages) t.sender = '支付助手';
        t.paymentMethod = input.paymentMethod || v.paymentMethod || '';
        return t;
    });
    if (input.groupId != null && (typeof input.groupId !== 'string' || !input.groupId.trim()))
        throw Error('模拟分组 ID 无效');
    if (new Set(rows.map((t) => t.id)).size !== rows.length) throw Error('交易编号重复');
    const selected = rows.filter((t) => allowed.includes(t.eventKind));
    if (!selected.length) throw Error('当前筛选无记录，请切换分类或添加记录');
    const all = paginate(
        selected,
        input.summaries,
        messages
            ? { top: 200, bottom: 2048, header: 0, row: 609, gap: 0 }
            : { top: 298, bottom: 2034, header: 166, row: 148, dayHeader: 68, gap: 31 },
    );
    const pages = (pagination === 'paginate' ? all : all.slice(0, 1)).map((page, pageIndex) => {
        const business = {
            ...page,
            referenceDate: ref,
            listType: filter,
            totalCount: selected.length,
            messages,
        };
        return {
            template: id,
            seed,
            device,
            theme,
            pageIndex,
            pageCount: all.length,
            groupId: input.groupId || 'union-' + seed,
            business,
            controls: { data: business, ...(amountLayout ? { amountLayout } : {}) },
            status: { styleId: 'none', leftTargets: [], rightTargets: [] },
        };
    });
    return { ...pages[0], pages, ledger: rows };
}
