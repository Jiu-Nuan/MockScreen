import { amountText, money } from '../../core/money.js';
import { contribution } from './business.js';

export default {
    totals: (t) => contribution(t),
    amountText: (t) => amountText(t),
    monthAmounts: () => false,
    validateRow({ i, t, v, row, b, n }) {
        const day = n.lines.find((l) => l.id === row.dateLineIds?.[0]);
        if (
            day?.role !== 'day' ||
            Number(day.text) !== Number(t.createdAt.slice(8, 10)) ||
            v.createdAt !== t.createdAt.slice(11) ||
            v.card !== t.cardType + t.card.slice(-4)
        )
            throw Error('日期或卡号关联错误');
        if (t.balanceCents < 0 || !Number.isSafeInteger(t.balanceCents)) throw Error('交易后余额无效');
        if (v.balance !== '余额: ' + money(t.balanceCents) || Boolean(v.excluded) !== t.excluded)
            throw Error('余额或排除标志错误');
        if (
            i > 0 &&
            b.transactions[i - 1].balanceCents !==
                t.balanceCents +
                    (b.transactions[i - 1].direction === 'income' ? 1 : -1) *
                        b.transactions[i - 1].amountCents
        )
            throw Error('流水余额不连续');
    },
};
