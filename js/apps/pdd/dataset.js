import { orderTotals, validateOrder } from '../../core/order.js';
import { pddPrice } from './business.js';

export default {
    check: ({ business }) => validateOrder(business),
    totals: (t) => orderTotals(t),
    amountText: (t) => pddPrice(t.amountCents),
    monthAmounts: () => false,
};
