import { formatDate, randomDigits } from '../../core/serial.js';

export function createWechatTransactionId() {
    return `4200${randomDigits(24)}`;
}

export function createWechatMerchantId(date = new Date()) {
    return `${formatDate(date)}${randomDigits(10)}`;
}
