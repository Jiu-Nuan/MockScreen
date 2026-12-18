import { createFormEditor } from '../../_shared/form-editor.js';
import { kinds } from '../../../js/apps/unionpay/business.js';

const labels = {
    paymentMethod: '支付方式（可选）',
    eventKind: '业务场景',
    merchant: '交易对象',
    amount: '交易金额（元）',
    bank: '银行名称',
    tail: '模拟卡尾号',
    cardType: '卡种',
    createdAt: '交易时间',
    listType: '筛选分类',
    pagination: '显示方式',
};

export function createEditor(container, template, draw) {
    const list = true;
    const clean = (t) => {
        const row = { ...t, amount: (t.amountCents / 100).toFixed(2) };
        for (const key of [
            'amountCents',
            'bookedCents',
            'transactionCents',
            'direction',
            'summaryContribution',
            'transactionId',
        ])
            delete row[key];
        return row;
    };
    const adapter = {
        isList: list,
        labels,
        editable: clean,
        rebuildOnChange: ['amount', 'createdAt', 'merchant'],
        pack(data, generated) {
            return {
                transactions: generated.ledger.map(clean),
                pagination: data.pagination || 'paginate',
                listType: generated.business.listType,
                summaries: data.summaries,
            };
        },
        defaultData: () => ({ records: template === 'unionpay-list' ? 6 : 3, pagination: 'paginate' }),
        randomData: (input) => ({ pagination: input.pagination, listType: input.listType }),
        options(key) {
            if (key === 'eventKind') return kinds;
            if (key === 'listType')
                return {
                    all: '全部',
                    online: '网购',
                    offline: '线下消费',
                    transfer: '转账',
                    repayment: '信用卡还款',
                };
            if (key === 'pagination') return { single: '单屏', paginate: '完整分页' };
        },
        afterChange({ key }) {
            return key === 'eventKind' || key === 'listType';
        },
        header({ panel, input, field }) {
            for (const key of template === 'unionpay-list' ? ['listType', 'pagination'] : ['pagination'])
                field(panel, input, key);
        },
        rows(input) {
            return [...input.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        },
        row({ box, row, rows, input, field, createElement, createButton, update, seed }) {
            createElement(
                box,
                'summary',
                row.createdAt.slice(0, 10) + ' · ' + row.merchant + ' · ' + row.amount,
            );
            field(box, row, 'paymentMethod');
            for (const key of ['eventKind', 'merchant', 'amount', 'bank', 'tail', 'cardType', 'createdAt'])
                field(box, row, key);
            createButton(box, '复制', () => {
                input.transactions.push({ ...row, id: 'sim-' + seed() });
                update(true);
            });
            createButton(box, '删除', () => {
                input.transactions.splice(input.transactions.indexOf(row), 1);
                update(true);
            }).disabled = rows.length === 1;
        },
        addLabel: '添加记录',
        addRow({ input, make, seed, editable: edit }) {
            input.transactions.push(
                edit(
                    make(
                        { records: 1, ...(template === 'unionpay-list' ? { listType: input.listType } : {}) },
                        seed(),
                    ).ledger[0],
                ),
            );
        },
    };
    return createFormEditor(container.querySelector('.feed-editor'), template, draw, adapter);
}
