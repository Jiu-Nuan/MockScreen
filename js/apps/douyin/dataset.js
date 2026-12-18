import { orderTotals, price, validateOrder } from '../../core/order.js';

export default {
    check: ({ business }) => validateOrder(business),
    totals: (t) => orderTotals(t),
    amountText: (t) => price(t.amountCents),
    monthAmounts: () => false,
};
