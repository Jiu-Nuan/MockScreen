import { createFormEditor } from '../../_shared/form-editor.js';
import { catalog } from '../../../js/apps/pdd/business.js';

const labels = {
    asset: '商品插画',
    product: '商品名称',
    merchant: '商家',
    spec: '规格',
    quantity: '数量',
    unitCents: '商品单价（分）',
    discountCents: '优惠（分）',
    shippingCents: '运费（分）',
    createdAt: '下单时间',
    paymentMethod: '支付方式',
    fundingMethod: '实际扣款渠道',
    team: '多人团',
    subsidy: '百亿补贴',
    assistant: '购后小助手',
    expanded: '展开订单信息',
    soldOut: '商品售罄',
    carrier: '物流公司',
    synced: '同步拼小圈',
    invoice: '申请发票入口',
    pagination: '分页',
    listType: '订单筛选',
};

export function createEditor(container, template, draw) {
    const list = template.endsWith('-list');
    const editable = (t) => {
        const row = { id: t.id };
        for (const key in labels) if (t[key] != null) row[key] = t[key];
        if (!t.showMethod && t.paymentMethod === '支付宝' && list) row.paymentMethod = '';
        if (t.refundCents && t.refundCents !== t.amountCents) row.refundCents = t.refundCents;
        return row;
    };
    const adapter = {
        isList: list,
        labels,
        editable,
        rebuildOnChange: ['product', 'createdAt'],
        pack(data, generated, isList) {
            return isList
                ? {
                      template,
                      pagination: data.pagination || 'paginate',
                      transactions: generated.ledger.map(editable),
                  }
                : { template, ...editable(generated.business) };
        },
        defaultData: (_, isList) => (isList ? { records: 5, pagination: 'paginate' } : {}),
        randomData: (input, isList) => (isList ? { pagination: input.pagination } : {}),
        options(key) {
            if (key === 'pagination') return { single: '单屏', paginate: '完整分页' };
            if (key === 'asset')
                return Object.fromEntries(Object.entries(catalog).map(([k, v]) => [k, v[1]]));
        },
        afterChange({ key, row }) {
            if (key === 'state') {
                row.sheet = 'none';
                delete row.refundedAt;
                delete row.refundCents;
                if (row.state !== 'closed') row.paymentMethod ??= '支付宝';
            }
            if (key === 'asset') [row.merchant, row.product, row.spec] = catalog[row.asset];
            return ['state', 'asset'].includes(key);
        },
        header({ panel, input, field, list: isList }) {
            if (!isList) return;
            field(panel, input, 'pagination');
        },
        rows(input, _job, isList) {
            return isList
                ? [...input.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                : [input];
        },
        row({ box, row, rows, input, list: isList, field, createElement, createButton, update, seed }) {
            createElement(box, isList ? 'summary' : 'legend', row.product + ' · 交易成功');
            field(box, row, 'asset');
            for (const key of [
                'merchant',
                'product',
                'spec',
                'quantity',
                'unitCents',
                'shippingCents',
                'discountCents',
                'createdAt',
            ])
                field(box, row, key);
            field(box, row, 'paymentMethod');
            field(box, row, 'fundingMethod');
            field(box, row, 'team');
            field(box, row, 'subsidy');
            for (const key of isList
                ? ['assistant']
                : ['expanded', 'soldOut', 'carrier', 'synced', 'invoice'])
                field(box, row, key);
            if (isList) {
                createButton(box, '复制', () => {
                    input.transactions.push({ ...row, id: 'sim-' + seed() });
                    update(true);
                });
                createButton(box, '删除', () => {
                    input.transactions.splice(input.transactions.indexOf(row), 1);
                    update(true);
                }).disabled = rows.length === 1;
            }
        },
        addLabel: '添加订单',
        addRow({ input, make, seed, editable: edit }) {
            input.transactions.push(edit(make({ records: 1 }, seed()).ledger[0]));
        },
    };
    return createFormEditor(container.querySelector('.dy-editor'), template, draw, adapter);
}
