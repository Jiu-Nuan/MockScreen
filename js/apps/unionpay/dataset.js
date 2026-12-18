import { unionAmount } from './business.js';

export default {
    totals: (t) => t.summaryContribution,
    amountText: (t, b) => unionAmount(t, b.messages),
    monthAmounts: (b) => !b.messages,
    validateRow({ t, v, row, b, n }) {
        if (v.account !== t.account || !v.createdAt) throw Error('账户或时间关联错误');
        if (
            b.messages
                ? v.status !== t.status ||
                  v.createdAt !== t.createdAt.slice(0, 16).replace(/(\d+)-(\d+)-(\d+)/, '$1年$2月$3日')
                : v.createdAt !== t.createdAt.slice(11, 16) ||
                  !row.dateLineIds?.some((id) =>
                      n.lines.some(
                          (l) =>
                              l.id === id &&
                              l.month === t.createdAt.slice(0, 7) &&
                              l.text.startsWith(t.createdAt.slice(5, 10).replace('-', '.')),
                      ),
                  )
        )
            throw Error('消息状态或日期缺失');
    },
};
