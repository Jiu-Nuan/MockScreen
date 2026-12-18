const templates = {};
for (const [kind, name] of Object.entries({
    purchase: '消费详情',
    refund: '退款详情',
    repayment: '还款详情',
    preauth: '预授权详情',
    list: '交易列表',
})) {
    const id = 'jd-baitiao-' + kind;
    templates[id] = {
        name,
        eventKind: kind,
        fields: kind === 'list' ? ['transactions'] : ['amount', 'merchant', 'status'],
        themes: { light: 'reference', dark: 'derived' },
    };
}
export default templates;
