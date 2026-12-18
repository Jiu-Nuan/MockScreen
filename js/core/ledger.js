// 完整月汇总先于分页计算。分页只选取完整行，不缩放行高。
export function paginate(
    records,
    summaries = {},
    { top = 298, bottom = 2610, header = 268, row = 314, gap = 32 } = {},
) {
    if (!records.length || top + header + row > bottom) throw Error('列表至少需要一条可完整显示的记录');
    const groups = new Map(),
        ids = new Set();
    for (const t of [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
        if (ids.has(t.id)) throw Error('交易 ID 重复');
        ids.add(t.id);
        const month = t.createdAt.slice(0, 7);
        if (!groups.has(month)) groups.set(month, []);
        groups.get(month).push(t);
    }
    const pages = [];
    let y = bottom,
        remaining = records.length,
        page;
    for (const [month, items] of groups) {
        const summary = {
            month,
            count: items.length,
            expenseCents: 0,
            incomeCents: 0,
            summarySource: 'computed',
        };
        for (const t of items)
            for (const k of ['expenseCents', 'incomeCents']) summary[k] += t.summaryContribution[k];
        if (summaries[month]) {
            const override = summaries[month];
            for (const k of ['expenseCents', 'incomeCents', 'count'])
                if (override[k] != null) {
                    if (
                        !Number.isSafeInteger(override[k]) ||
                        override[k] < 0 ||
                        (k === 'count' && override[k] < items.length)
                    )
                        throw Error('汇总错误 ' + month);
                    summary[k] = override[k];
                }
            summary.summarySource = 'provided';
        }
        for (let i = 0; i < items.length;) {
            if (y + header + row > bottom) {
                page = { months: [], transactions: [] };
                pages.push(page);
                y = top;
            }
            const visible = items.slice(i, i + Math.floor((bottom - y - header) / row));
            const h = header + visible.length * row;
            page.months.push({ ...summary, y, height: h, visibleCount: visible.length });
            page.transactions.push(...visible);
            i += visible.length;
            remaining -= visible.length;
            page.remaining = remaining;
            y += h + gap;
        }
    }
    return pages;
}
