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
            // 对照样本由显式语义覆盖驱动，视觉种子相同但属于独立开发样本，
            // 不能因复用布局内的交易号而互相判成同页多视图。
            if (Object.hasOwn(input, 'contrast')) {
                keys[i] = 'contrast:' + (input.groupId || i);
                return;
            }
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
