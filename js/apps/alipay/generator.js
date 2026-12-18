import { generatePayment } from '../../core/payment.js';

const options = {
    wallet: '余额',
    transactionIdDigits: () => 28,
    merchantIdDigits: ({ int }) => int(28, 33),
    customizeBusiness(business, { id }) {
        if (id !== 'alipay-details') return;
        business.clearingHouse = '网联清算有限公司';
        business.category = '其他';
    },
    customizeControls(controls, { id, business }) {
        if (id === 'alipay-success') controls.rewards = ['reward1', 'reward2', 'reward3', 'reward4'];
        if (id === 'alipay-details') {
            controls.billCategoryName = business.category;
            controls.clearingHouse = business.clearingHouse;
            controls.billManagementChoice = 'style1';
        }
    },
};

export function generate(input, cfg, env) {
    return generatePayment(input, cfg, env, options);
}
