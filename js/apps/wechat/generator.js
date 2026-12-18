import { generatePayment } from '../../core/payment.js';

const options = {
    wallet: '零钱',
    paymentTimeLength: 16,
    delay: ({ template, b, int }) =>
        template.eventKind === 'transfer_returned'
            ? 86400
            : int(b.refund?.minDelaySeconds ?? 60, b.refund?.maxDelaySeconds ?? 604800),
    transactionIdDigits: ({ int }) => int(31, 33),
    merchantIdDigits: ({ id, int }) => (id === 'wechat-payment-refunded' ? 24 : int(28, 33)),
    values: ({ template }) => ({ note: template.eventKind === 'merchant_transfer_in' ? '转账' : '微信转账' }),
    customizeBusiness(business, { input, env }) {
        if (
            business.eventKind === 'transfer_returned' &&
            env.timestamp(business.refundedAt) - env.timestamp(business.paidAt) < 86400000
        )
            throw Error('过期退还必须至少间隔一天');
        if (!['redpacket_received', 'transfer_in', 'merchant_transfer_in'].includes(business.eventKind))
            return;
        business.destination = input.paymentMethod || '零钱';
        business.paymentMethod = business.destination;
        if (business.eventKind !== 'merchant_transfer_in') business.status = '已存入' + business.destination;
    },
    customizeControls(controls, { pick }) {
        controls.billServiceSelection = pick(['style1', 'style2', 'style3']);
        controls.shakeBannerSelection = pick(['shakeBanner1', 'shakeBanner2', 'none']);
        controls.helpLinkText = '助力乡村儿童营养改善';
    },
};

export function generate(input, cfg, env) {
    return generatePayment(input, cfg, env, options);
}
