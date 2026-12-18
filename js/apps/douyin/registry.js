export default {
    'douyin-mall': {
        name: '商城订单详情',
        eventKind: 'mall',
        fields: ['amount', 'product', 'status'],
        themes: { light: 'reference', dark: 'derived' },
    },
    'douyin-group': {
        name: '团购订单详情',
        eventKind: 'group',
        fields: ['amount', 'product', 'status'],
        themes: { light: 'reference', dark: 'derived' },
    },
    'douyin-list': {
        name: '全部订单',
        eventKind: 'list',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    },
};
