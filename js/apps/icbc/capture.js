export function transaction(t, get) {
    return {
        balance: get('balanceCents'),
        card: get('card'),
        venue: get('venue') ?? get('counterparty'),
        excluded: get('excluded'),
    };
}

export function month(m, b, get) {
    return { title: get('month') };
}

export function after({ b, annotations, display }) {
    if (!annotations.rows) return;
    let dateLineIds;
    for (const [i, row] of annotations.rows.entries()) {
        const lines = annotations.lines.filter((l) => l.transactionId === row.transactionId);
        const day = lines.filter((l) => ['day', 'weekday'].includes(l.role));
        if (day.length) dateLineIds = day.map((l) => l.id);
        row.dateLineIds = dateLineIds;
        display.transactions[i].createdAt = lines.find((l) => l.role === 'transaction_time').text;
    }
}

export function page({ b, job }) {
    return { pageIndex: job.pageIndex, pageCount: job.pageCount, headerStyle: b.headerStyle };
}
