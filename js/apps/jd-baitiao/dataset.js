import { contribution } from './business.js';
import { amountText } from '../../core/money.js';

export default {
    totals: (t) => contribution(t.eventKind, t.amountCents),
    amountText: (t) => amountText(t),
    monthAmounts: () => true,
    allowsZero: (t) => t.eventKind === 'preauth_release',
};
