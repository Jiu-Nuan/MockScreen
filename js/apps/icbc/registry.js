export default {
    'icbc-details': {
        name: '收支详情',
        eventKind: 'details',
        fields: ['amount', 'summary', 'balanceCents', 'createdAt'],
        themes: { light: 'reference', dark: 'derived' },
    },
    'icbc-list': {
        name: '收支列表',
        eventKind: 'list',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    },
};
