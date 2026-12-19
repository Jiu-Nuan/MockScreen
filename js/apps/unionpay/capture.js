export function transaction(t, get) {
    return { account: get('account') };
}

export function month(m, b, get) {
    return b.messages ? {} : { title: get('month') };
}

export function after({ b, annotations }) {
    if (b.messages || !annotations.rows) return;
    for (const [i, row] of annotations.rows.entries()) {
        const date = b.transactions[i].createdAt.slice(0, 10);
        row.dateLineIds = annotations.fieldLinks['days.' + date];
    }
}

export function page({ b, job }) {
    return {
        pageIndex: job.pageIndex,
        pageCount: job.pageCount,
        view: b.messages ? 'messages' : 'records',
        ...(job.controls?.amountLayout ? { amountLayout: job.controls.amountLayout } : {}),
    };
}
