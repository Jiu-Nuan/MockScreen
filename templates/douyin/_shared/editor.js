import { createFormEditor } from '../../_shared/form-editor.js';
import { generate } from '../../../js/core/generator.js';
import { products, states } from '../../../js/apps/douyin/business.js';

const labels = {
    kind: '订单类型',
    state: '交易状态',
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
    sheet: '底部弹层',
    recommended: '达人推荐',
    flagship: '旗舰店',
    live: '直播中',
    rating: '评价栏',
    expanded: '展开订单信息',
    listType: '订单筛选',
    pagination: '分页',
};
const kinds = { mall: '商城', group: '团购' };

export function createEditor(container, template, draw) {
    const list = template.endsWith('-list');
    const editable = (t) => {
        const row = { id: t.id };
        for (const key in labels) if (t[key] != null) row[key] = t[key];
        if (!t.showMethod && t.paymentMethod === '支付宝' && (t.kind === 'group' || list))
            row.paymentMethod = '';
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
                      listType: generated.business.listType,
                      pagination: data.pagination || 'paginate',
                      transactions: generated.ledger.map(editable),
                  }
                : { template, ...editable(generated.business) };
        },
        defaultData: (_, isList) => (isList ? { records: 5, pagination: 'paginate' } : {}),
        randomData: (input, isList) =>
            isList ? { listType: input.listType, pagination: input.pagination } : {},
        options(key, row) {
            if (key === 'listType') return { all: '全部', ...kinds };
            if (key === 'pagination') return { single: '单屏', paginate: '完整分页' };
            if (key === 'kind') return kinds;
            if (key === 'state') {
                const mall = row.kind === 'mall';
                return Object.fromEntries(
                    Object.entries(states).filter(([k]) =>
                        mall ? ['completed', 'closed'].includes(k) : k !== 'closed',
                    ),
                );
            }
            if (key === 'asset') {
                const keys =
                    row.kind === 'mall'
                        ? ['coat', 'shoe', 'snack']
                        : ['coffee', 'noodles', 'fitness', 'fries'];
                return Object.fromEntries(keys.map((k) => [k, products[k][1]]));
            }
            if (key === 'sheet') {
                return {
                    none: '无',
                    order: '订单信息',
                    ...(row.state === 'refunded' ? { refund: '退款详情' } : {}),
                };
            }
        },
        afterChange({ key, row, seed, editable: edit }) {
            if (key === 'kind') {
                const fresh = edit(
                    generate(
                        { template: 'douyin-' + row.kind, theme: 'light' },
                        { dataset: { seed: seed() } },
                    ).business,
                );
                const id = row.id;
                for (const k of Object.keys(row)) delete row[k];
                Object.assign(row, fresh, { id });
            }
            if (key === 'state') {
                row.sheet = 'none';
                delete row.refundedAt;
                delete row.refundCents;
                if (row.state !== 'closed') row.paymentMethod ??= '支付宝';
            }
            if (key === 'asset') [row.merchant, row.product, row.spec] = products[row.asset];
            return ['kind', 'state', 'asset'].includes(key);
        },
        header({ panel, input, field, list: isList }) {
            if (!isList) return;
            field(panel, input, 'listType');
            field(panel, input, 'pagination');
        },
        rows(input, _job, isList) {
            return isList
                ? [...input.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                : [input];
        },
        row({ box, row, rows, input, list: isList, field, createElement, createButton, update, seed }) {
            const mall = row.kind === 'mall';
            createElement(box, isList ? 'summary' : 'legend', row.product + ' · ' + states[row.state]);
            if (isList) field(box, row, 'kind');
            field(box, row, 'state');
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
            if (row.state === 'refunded') field(box, row, 'refundedAt');
            if (!isList && !mall) field(box, row, 'sheet');
            for (const key of [
                ...(mall ? ['recommended', 'flagship'] : []),
                ...(isList ? ['rating', 'live'] : mall ? ['expanded'] : []),
            ])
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
            input.transactions.push(edit(make({ records: 1, listType: input.listType }, seed()).ledger[0]));
        },
    };
    return createFormEditor(container.querySelector('.dy-editor'), template, draw, adapter);
}
