import { createFormEditor } from '../../_shared/form-editor.js';
import { scenes } from '../../../js/apps/icbc/business.js';

const labels = {
    paymentMethod: '支付方式（可选）',
    eventKind: '业务场景',
    amount: '交易金额（元）',
    summary: '业务摘要',
    venue: '交易场所',
    category: '分类',
    createdAt: '交易时间',
    excluded: '不计入收支',
    card: '交易卡号（掩码）',
    account: '交易账户（掩码）',
    expanded: '展开详情',
    counterparty: '对方户名',
    counterpartyBank: '对方行别',
    counterpartyAccount: '对方账户（掩码）',
    serial: '模拟流水号',
    owner: '模拟户名',
    showOrder: '订单查询',
    note: '备注',
    tag: '标签',
    openingBalanceCents: '期初余额（分）',
    balanceCents: '交易后余额（分）',
    headerStyle: '月份样式',
    cardType: '卡种',
    pagination: '显示方式',
};

export function createEditor(container, template, draw) {
    const list = template === 'icbc-list';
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
        if (list) for (const key of ['card', 'account', 'cardType', 'balanceCents']) delete row[key];
        return row;
    };
    const adapter = {
        isList: list,
        labels,
        editable: clean,
        rebuildOnChange: ['amount', 'createdAt', 'summary'],
        pack(data, generated) {
            const first = generated.ledger[0];
            return list
                ? {
                      card: first.card,
                      account: first.account,
                      cardType: first.cardType,
                      headerStyle: generated.business.headerStyle,
                      pagination: data.pagination || 'paginate',
                      openingBalanceCents: generated.business.openingBalanceCents,
                      transactions: generated.ledger.map(clean),
                  }
                : clean(first);
        },
        defaultData: (_, isList) =>
            isList ? { records: 9, pagination: 'paginate' } : { eventKind: 'recharge', expanded: true },
        randomData: (input, isList) =>
            isList ? { pagination: input.pagination, headerStyle: input.headerStyle } : {},
        options(key) {
            if (key === 'eventKind')
                return Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, v[0]]));
            if (key === 'headerStyle') return { banner: '月份横幅', compact: '紧凑年月' };
            if (key === 'pagination') return { single: '单屏', paginate: '完整分页' };
        },
        afterChange({ key, row, list: isList, make, seed, editable: edit }) {
            if (key === 'eventKind') {
                const fresh = edit(
                    make(
                        isList
                            ? { transactions: [{ eventKind: row.eventKind }] }
                            : { eventKind: row.eventKind },
                        seed(),
                    ).ledger[0],
                );
                for (const name of [
                    'summary',
                    'venue',
                    'category',
                    'detail',
                    'counterparty',
                    'counterpartyBank',
                    'serial',
                    'showOrder',
                    'excluded',
                ])
                    if (name in fresh) row[name] = fresh[name];
            }
            return key === 'eventKind';
        },
        header({ panel, input, field, list: isList }) {
            const keys = isList
                ? ['card', 'account', 'cardType', 'openingBalanceCents', 'headerStyle', 'pagination']
                : ['card', 'account', 'cardType', 'balanceCents', 'expanded'];
            for (const key of keys) field(panel, input, key);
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
                row.createdAt.slice(0, 10) + ' · ' + row.summary + ' · ' + row.amount,
            );
            if (isList) field(box, row, 'paymentMethod');
            else field(box, row, 'paymentMethod');
            for (const key of [
                'eventKind',
                'amount',
                'createdAt',
                'summary',
                'venue',
                'category',
                'counterparty',
                'excluded',
                ...(isList
                    ? []
                    : [
                          'detail',
                          'owner',
                          'counterpartyBank',
                          'counterpartyAccount',
                          'serial',
                          'showOrder',
                          'tag',
                          'note',
                      ]),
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
        addLabel: '添加记录',
        addRow({ input, make, seed, editable: edit }) {
            input.transactions.push(edit(make({ records: 1 }, seed()).ledger[0]));
        },
    };
    return createFormEditor(container.querySelector('.icbc-editor'), template, draw, adapter);
}
