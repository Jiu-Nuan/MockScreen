export function transaction(t, get) {
    return {
        product: get('product'),
        unitPrice: get('unitCents'),
        spec: get('spec'),
        usedAt: get('usedAt'),
        validUntil: get('validUntil'),
    };
}

export function page({ b, job, list }) {
    return {
        pageIndex: job.pageIndex,
        pageCount: job.pageCount,
        view: list ? 'orders' : b.kind,
        sheet: b.sheet,
    };
}
