import { CARD_TYPES } from '../../bank-picker.js';

export function formatUnionPayPayment(bank, type, tail = '0000') {
    const digits = /^\d{4}$/.test(tail) ? tail : '0000';
    const card = CARD_TYPES[type] ?? CARD_TYPES.debit;
    return `${bank}银联${card} [${digits}]`;
}
