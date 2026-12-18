export default {
    'unionpay-success': {
        name: '支付成功',
        fields: ['merchant', 'amount', 'paymentMethod'],
        eventKind: 'payment',
        direction: 'expense',
        status: '支付成功',
        themes: { light: 'existing', dark: 'derived' },
    },
    'unionpay-details': {
        name: '账单详情',
        fields: ['merchant', 'amount', 'paymentMethod', 'paidAt', 'transactionId', 'merchantId'],
        eventKind: 'payment',
        direction: 'expense',
        status: '支付成功',
        discount: true,
        themes: { light: 'existing', dark: 'derived' },
    },
    'unionpay-list': {
        name: '交易记录',
        eventKind: 'list',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    },
    'unionpay-messages': {
        name: '支付消息',
        eventKind: 'list',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    },
};
