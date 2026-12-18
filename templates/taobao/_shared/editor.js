import { createFormEditor } from '../../_shared/form-editor.js';
import { generate } from '../../../js/core/generator.js';
import { goods, options as assets } from '../../../js/apps/taobao/business.js';

const labels = {
    banner: '搜索推荐',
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
    branch: '分店',
    extraAsset: '第二件商品',
    storeState: '门店提示',
    invoice: '申请发票入口',
    proof: '送达示意图',
    installments: '分期期数',
    expanded: '展开订单信息',
    listType: '订单筛选',
    pagination: '分页',
};
const states = { completed: '交易完成', closed: '交易关闭' };

export function createEditor(container, template, draw) {
    const list = template.endsWith('-list');
    const editable = (t) => {
        const row = { id: t.id };
        for (const key in labels) if (t[key] != null) row[key] = t[key];
        if (!t.showMethod && t.paymentMethod === '支付宝' && list) row.paymentMethod = '';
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
                      banner: generated.business.banner,
                      pagination: data.pagination || 'paginate',
                      transactions: generated.ledger.map(editable),
                  }
                : { template, ...editable(generated.business) };
        },
        defaultData: (_, isList) => (isList ? { records: 5, pagination: 'paginate' } : {}),
        randomData: (input, isList) =>
            isList ? { listType: input.listType, pagination: input.pagination } : {},
        options(key, row) {
            if (key === 'listType') return { all: '全部', shopping: '购物', flash: '闪购' };
            if (key === 'pagination') return { single: '单屏', paginate: '完整分页' };
            if (key === 'kind') return { shopping: '购物', flash: '闪购' };
            if (key === 'state') return { completed: '已完成', closed: '已关闭' };
            if (key === 'asset') return Object.fromEntries(assets[row.kind].map((k) => [k, goods[k][1]]));
            if (key === 'extraAsset')
                return { '': '无', ...Object.fromEntries(assets.flash.map((k) => [k, goods[k][1]])) };
            if (key === 'storeState') return { '': '无', 接受预订: '接受预订', 超出配送范围: '超出配送范围' };
            if (key === 'installments') return { 1: '不分期', 3: '3期', 6: '6期', 12: '12期', 24: '24期' };
        },
        afterChange({ key, row, seed, editable: edit }) {
            if (key === 'kind') {
                const fresh = edit(
                    generate(
                        { template: 'taobao-' + row.kind, theme: 'light' },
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
            if (key === 'asset') [row.merchant, row.product, row.spec] = goods[row.asset];
            return ['kind', 'state', 'asset'].includes(key);
        },
        header({ panel, input, field, list: isList }) {
            if (!isList) return;
            field(panel, input, 'listType');
            field(panel, input, 'banner');
            field(panel, input, 'pagination');
        },
        rows(input, _job, isList) {
            return isList
                ? [...input.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                : [input];
        },
        row({ box, row, rows, input, list: isList, field, createElement, createButton, update, seed }) {
            const summary = createElement(
                box,
                isList ? 'summary' : 'legend',
                row.product + ' · ' + states[row.state],
            );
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
            if (row.kind === 'flash') {
                field(box, row, 'branch');
                field(box, row, 'extraAsset');
                field(box, row, 'storeState');
                if (!isList) {
                    field(box, row, 'invoice');
                    field(box, row, 'proof');
                }
            } else {
                field(box, row, 'installments');
                if (!isList) field(box, row, 'expanded');
            }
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
        addRow({ input, list: isList, make, seed, editable: edit }) {
            input.transactions.push(
                edit(make({ template, records: 1, listType: input.listType }, seed()).ledger[0]),
            );
        },
    };
    return createFormEditor(container.querySelector('.dy-editor'), template, draw, adapter);
}
