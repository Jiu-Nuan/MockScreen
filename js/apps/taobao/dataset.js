import { orderTotals, validateOrder } from '../../core/order.js';
import { taobaoPrice } from './business.js';

export default {
    check: ({ business }) => validateOrder(business),
    totals: (t) => orderTotals(t),
    amountText: (t) => taobaoPrice(t.amountCents),
    monthAmounts: () => false,
};
