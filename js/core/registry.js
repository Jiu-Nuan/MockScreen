export const bills = {
    'wechat-redpacket-in': [
        '红包收入',
        'redpacket_received',
        'income',
        '已存入零钱',
        'counterparty receivedAt transactionId merchantId',
    ],
    'wechat-transfer-in': [
        '转账收款',
        'transfer_in',
        'income',
        '已存入零钱',
        'counterparty note paidAt receivedAt transactionId',
    ],
    'wechat-transfer-returned': [
        '转账过期退还',
        'transfer_returned',
        'expense',
        '过期已退还',
        'counterparty note paidAt refundedAt paymentMethod transactionId',
    ],
    'wechat-merchant-transfer-in': [
        '商家转账',
        'merchant_transfer_in',
        'income',
        '已到账',
        'merchant merchantFullName paidAt transactionId note',
    ],
    'wechat-refund-details': [
        '退款到账',
        'refund',
        'income',
        '已退款',
        'merchant refundedAt paymentMethod refundId transactionId',
    ],
    'wechat-payment-refunded': [
        '已全额退款',
        'payment',
        'expense',
        '已全额退款',
        'merchant paidAt refundedAt product merchantFullName acquirer paymentMethod transactionId merchantId',
    ],
};
export const templates = {};
for (const platform of ['wechat', 'alipay', 'unionpay']) {
    for (const kind of ['success', 'details']) {
        const id = platform + '-' + kind;
        const fields = ['merchant', 'amount'];
        if (id !== 'wechat-success') fields.push('paymentMethod');
        if (kind === 'details')
            fields.push(
                'paidAt',
                'transactionId',
                'merchantId',
                ...(platform === 'unionpay' ? [] : ['product', 'merchantFullName', 'acquirer']),
            );
        templates[id] = {
            id,
            platform,
            name: kind === 'success' ? '支付成功' : '账单详情',
            fields,
            eventKind: 'payment',
            direction: 'expense',
            status: '支付成功',
            themes: {
                light: 'existing',
                dark:
                    id === 'wechat-success' ? 'existing' : id === 'alipay-success' ? 'reference' : 'derived',
            },
        };
    }
}
for (const [id, [name, eventKind, direction, status, fields]] of Object.entries(bills)) {
    templates[id] = {
        id,
        name,
        eventKind,
        direction,
        status,
        platform: 'wechat',
        fields: ['amount', ...fields.split(' ')],
        themes: { light: id === 'wechat-merchant-transfer-in' ? 'derived' : 'reference', dark: 'reference' },
    };
}

for (const [kind, name] of Object.entries({
    purchase: '消费详情',
    refund: '退款详情',
    repayment: '还款详情',
    preauth: '预授权详情',
    list: '交易列表',
})) {
    const id = 'jd-baitiao-' + kind;
    templates[id] = {
        id,
        name,
        platform: 'jd-baitiao',
        eventKind: kind,
        fields: kind === 'list' ? ['transactions'] : ['amount', 'merchant', 'status'],
        themes: { light: 'reference', dark: 'derived' },
    };
}

for (const kind of ['details', 'list']) {
    const id = 'icbc-' + kind;
    templates[id] = {
        id,
        platform: 'icbc',
        name: kind === 'list' ? '收支列表' : '收支详情',
        eventKind: kind,
        fields: kind === 'list' ? ['transactions'] : ['amount', 'summary', 'balanceCents', 'createdAt'],
        themes: { light: 'reference', dark: 'derived' },
    };
}

for (const [id, name] of Object.entries({ 'unionpay-list': '交易记录', 'unionpay-messages': '支付消息' })) {
    templates[id] = {
        id,
        name,
        platform: 'unionpay',
        eventKind: 'list',
        fields: ['transactions'],
        themes: { light: 'reference', dark: 'derived' },
    };
}

for (const [kind, name] of Object.entries({
    mall: '商城订单详情',
    group: '团购订单详情',
    list: '全部订单',
})) {
    const id = 'douyin-' + kind;
    templates[id] = {
        id,
        name,
        platform: 'douyin',
        eventKind: kind,
        fields: kind === 'list' ? ['transactions'] : ['amount', 'product', 'status'],
        themes: { light: 'reference', dark: 'derived' },
    };
}

for (const t of Object.values(templates)) t.supportsPaymentMethod = true;

for (const kind of ['list', 'details']) {
    const id = 'pdd-' + kind;
    templates[id] = {
        id,
        platform: 'pdd',
        name: kind === 'list' ? '我的订单' : '订单详情',
        eventKind: 'purchase',
        supportsPaymentMethod: true,
        fields: kind === 'list' ? ['transactions'] : ['merchant', 'product', 'amount', 'paymentMethod'],
        themes: { light: 'reference', dark: 'derived' },
    };
}
for (const [kind, name] of Object.entries({ shopping: '购物详情', flash: '闪购详情', list: '订单列表' })) {
    const id = 'taobao-' + kind;
    templates[id] = {
        id,
        name,
        platform: 'taobao',
        eventKind: kind,
        fields: kind === 'list' ? ['transactions'] : ['amount', 'merchant', 'status', 'paymentMethod'],
        supportsPaymentMethod: true,
        themes: { light: 'reference', dark: kind === 'flash' ? 'derived' : 'reference' },
    };
}

// 使用完整的平台前缀，兼容 jd-baitiao 等带连字符的应用名。
export function templatePath(id) {
    const { platform } = templates[id] ?? {};
    if (!platform || !id.startsWith(platform + '-')) throw Error('未知模板 ' + id);
    return 'templates/' + platform + '/' + id.slice(platform.length + 1) + '/main.js';
}

export function loadTemplate(id) {
    return import(new URL('../../' + templatePath(id), import.meta.url).href);
}
