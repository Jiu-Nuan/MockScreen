import { generatePayment } from '../../core/payment.js';
import { unionJob } from './business.js';
import { formatUnionPayPayment } from './format.js';

const options = {
    wallet: '云闪付余额',
    bankPayment: formatUnionPayPayment,
    transactionIdDigits: ({ int }) => int(31, 33),
    merchantIdDigits: ({ int }) => int(28, 33),
};

export function generate(input, cfg, env) {
    if (env.id === 'unionpay-list' || env.id === 'unionpay-messages') return unionJob(input, cfg, env);
    return generatePayment(input, cfg, env, options);
}
