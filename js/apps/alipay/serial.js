import { formatDate, randomDigits } from '../../core/serial.js';

export function createAlipayTradeNo(date = new Date()) {
    return `${formatDate(date)}2200${randomDigits(16)}`;
}

export function createAlipayMerchantOrderNo(date = new Date()) {
    return `${formatDate(date)}${randomDigits(10)}`;
}
