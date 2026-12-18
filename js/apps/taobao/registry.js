export default {
    'taobao-shopping': {
        name: '购物详情',
        eventKind: 'shopping',
        fields: ['amount', 'merchant', 'status', 'paymentMethod'],
        themes: { light: 'reference', dark: 'reference' },
    },
    'taobao-flash': {
        name: '闪购详情',
        eventKind: 'flash',
        fields: ['amount', 'merchant', 'status', 'paymentMethod'],
        themes: { light: 'reference', dark: 'derived' },
    },
    'taobao-list': {
        name: '订单列表',
        eventKind: 'list',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    },
};
