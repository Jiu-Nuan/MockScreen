function integer(value, min = 0, max = 99999999) {
    if (!/^\d+$/.test(String(value)) || +value < min || +value > max) throw Error('订单数值无效');
    return +value;
}

export const price = (n) => '¥' + (n / 100).toFixed(2);

export function orderTotals(t) {
    return { incomeCents: 0, expenseCents: t.eventKind === 'cancelled' ? 0 : t.paidCents - t.refundCents };
}

export function validateOrder(business) {
    for (const t of business.transactions || [business])
        if (
            t.unitCents * t.quantity + t.shippingCents - t.discountCents !== t.amountCents ||
            t.paidCents !== (t.eventKind === 'cancelled' ? null : t.state === 'closed' ? 0 : t.amountCents) ||
            t.refundCents > t.paidCents
        )
            throw Error('订单金额不一致');
}

export function orderAmounts(v, { manual, mall, r, int, cents }) {
    const quantity = integer(v.quantity ?? 1, 1, 99),
        shippingCents = integer(v.shippingCents ?? 0),
        discountCents = integer(
            v.discountCents ??
                (!manual && v.unitCents == null && v.amount == null && v.amountCents == null && r() < 0.35
                    ? int(1, 300) * quantity
                    : 0),
        );
    const unit = v.unitCents == null ? undefined : integer(v.unitCents, 1);
    const n = integer(
        v.amount != null
            ? cents(v.amount)
            : (v.amountCents ??
                  (unit
                      ? unit * quantity + shippingCents - discountCents
                      : int(300, mall ? 39900 : 7900) * quantity)),
        1,
    );
    const gross = n + discountCents - shippingCents;
    if (
        gross <= 0 ||
        gross % quantity ||
        (unit && unit * quantity !== gross) ||
        (v.amountCents != null && +v.amountCents !== n)
    )
        throw Error('单价 × 数量 + 运费 − 优惠必须等于订单金额');
    return { quantity, shippingCents, discountCents, gross, n };
}
