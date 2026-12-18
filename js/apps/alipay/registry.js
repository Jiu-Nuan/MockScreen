export default {
    'alipay-success': {
        name: '支付成功',
        fields: ['merchant', 'amount', 'paymentMethod'],
        eventKind: 'payment',
        direction: 'expense',
        status: '支付成功',
        discount: true,
        themes: { light: 'existing', dark: 'reference' },
    },
    'alipay-details': {
        name: '账单详情',
        fields: [
            'merchant',
            'amount',
            'paymentMethod',
            'paidAt',
            'transactionId',
            'merchantId',
            'product',
            'merchantFullName',
            'acquirer',
        ],
        eventKind: 'payment',
        direction: 'expense',
        status: '支付成功',
        themes: { light: 'existing', dark: 'derived' },
    },
};
