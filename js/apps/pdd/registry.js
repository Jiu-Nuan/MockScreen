export default {
    'pdd-details': {
        name: '订单详情',
        eventKind: 'purchase',
        fields: ['merchant', 'product', 'amount', 'paymentMethod'],
        themes: { light: 'reference', dark: 'derived' },
    },
    'pdd-list': {
        name: '我的订单',
        eventKind: 'purchase',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    },
};
