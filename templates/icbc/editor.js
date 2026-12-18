import { kinds } from '../../js/core/unionpay.js';
import { generate } from '../../js/core/generator.js';
import { scenes } from '../../js/core/icbc.js';

const labels = {
    paymentMethod: '支付方式（可选）',
    merchant: '交易对象',
    bank: '银行名称',
    tail: '模拟卡尾号',
    listType: '筛选分类',
    eventKind: '业务场景',
    amount: '交易金额（元）',
    summary: '业务摘要',
    venue: '交易场所',
    detail: '交易详情',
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
const commonOptions = {
    eventKind: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, v[0]])),
    headerStyle: { banner: '月份横幅', compact: '紧凑年月' },
    pagination: { single: '单屏', paginate: '完整分页' },
};
function node(parent, kind, text = '') {
    const el = document.createElement(kind);
    el.textContent = text;
    parent.append(el);
    return el;
}
function button(parent, title, action) {
    const el = node(parent, 'button', title);
    el.type = 'button';
    el.onclick = action;
    return el;
}
export function bankEditor(root, template, draw) {
    const feed = template.startsWith('unionpay-');
    const options = feed
        ? {
              ...commonOptions,
              eventKind: kinds,
              listType: {
                  all: '全部',
                  online: '网购',
                  offline: '线下消费',
                  transfer: '转账',
                  repayment: '信用卡还款',
              },
          }
        : commonOptions;
    const list = feed || template === 'icbc-list',
        error = node(root, 'output'),
        panel = node(root, 'section'),
        pager = node(root, 'div');
    let input,
        index = 0,
        job;
    const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
    const make = (data, random = 42) => generate({ ...data, template }, { dataset: { seed: random } });
    function clean(t) {
        const row = { ...t, amount: (t.amountCents / 100).toFixed(2) };
        for (const k of [
            'amountCents',
            'bookedCents',
            'transactionCents',
            'direction',
            'summaryContribution',
            'transactionId',
        ])
            delete row[k];
        if (feed) return row;
        if (list) for (const k of ['card', 'account', 'cardType', 'balanceCents']) delete row[k];
        return row;
    }
    function load(data, random) {
        const generated = make(data, random),
            first = generated.ledger[0];
        input = feed
            ? {
                  transactions: generated.ledger.map(clean),
                  pagination: data.pagination || 'paginate',
                  listType: generated.business.listType,
                  summaries: data.summaries,
              }
            : list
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
        if (data.groupId) input.groupId = data.groupId;
        index = 0;
        update(true);
    }
    function update(rebuild = false) {
        try {
            job = make(input);
            error.textContent = '';
            index = Math.min(index, job.pages.length - 1);
            if (rebuild) build();
            pager.replaceChildren();
            if (list) {
                const b = job.pages[index].business;
                button(pager, '上一页', () => {
                    index--;
                    update();
                }).disabled = index === 0;
                node(
                    pager,
                    'span',
                    index +
                        1 +
                        ' / ' +
                        job.pageCount +
                        ' · 本页 ' +
                        b.transactions.length +
                        ' 笔，剩余 ' +
                        b.remaining +
                        ' 笔',
                );
                button(pager, '下一页', () => {
                    index++;
                    update();
                }).disabled = index === job.pages.length - 1;
            }
            draw();
        } catch (e) {
            error.textContent = e.message;
        }
    }
    function field(parent, row, k) {
        const label = node(parent, 'label', labels[k]),
            el = node(label, options[k] ? 'select' : 'input');
        if (options[k])
            for (const [v, title] of Object.entries(options[k])) node(el, 'option', title).value = v;
        el.dataset.id = k;
        if (k === 'amount') el.className = 'control';
        if (typeof row[k] === 'boolean') {
            el.type = 'checkbox';
            el.checked = row[k];
        } else el.value = row[k] ?? '';
        el.oninput = () => {
            row[k] = el.type === 'checkbox' ? el.checked : el.value;
            if (!feed && k === 'eventKind') {
                const fresh = clean(
                    make(list ? { transactions: [{ eventKind: row[k] }] } : { eventKind: row[k] }, seed())
                        .ledger[0],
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
            update(k === 'eventKind' || k === 'listType');
        };
        if (list && ['amount', 'createdAt', 'summary', 'merchant'].includes(k))
            el.onchange = () => update(true);
    }
    function build() {
        panel.replaceChildren();
        for (const k of feed
            ? template === 'unionpay-list'
                ? ['listType', 'pagination']
                : ['pagination']
            : [
                  'card',
                  'account',
                  'cardType',
                  ...(list
                      ? ['openingBalanceCents', 'headerStyle', 'pagination']
                      : ['balanceCents', 'expanded']),
              ])
            field(panel, input, k);
        const rows = list
            ? [...input.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            : [input];
        for (const t of rows) {
            const box = node(panel, list ? 'details' : 'fieldset');
            if (list)
                node(
                    box,
                    'summary',
                    t.createdAt.slice(0, 10) + ' · ' + (feed ? t.merchant : t.summary) + ' · ' + t.amount,
                );
            field(box, t, 'paymentMethod');
            for (const k of feed
                ? ['eventKind', 'merchant', 'amount', 'bank', 'tail', 'cardType', 'createdAt']
                : [
                      'eventKind',
                      'amount',
                      'createdAt',
                      'summary',
                      'venue',
                      'category',
                      'counterparty',
                      'excluded',
                      ...(list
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
                field(box, t, k);
            if (list) {
                button(box, '复制', () => {
                    input.transactions.push({ ...t, id: 'sim-' + seed() });
                    update(true);
                });
                button(box, '删除', () => {
                    input.transactions.splice(input.transactions.indexOf(t), 1);
                    update(true);
                }).disabled = rows.length === 1;
            }
        }
        if (list)
            button(panel, '添加记录', () => {
                input.transactions.push(
                    clean(
                        make({ records: 1, ...(feed ? { listType: input.listType } : {}) }, seed()).ledger[0],
                    ),
                );
                update(true);
            });
        button(panel, '导出 JSON', () => {
            if (error.textContent) return;
            const a = document.createElement('a');
            a.href = URL.createObjectURL(
                new Blob([JSON.stringify({ ...input, template }, null, 2)], { type: 'application/json' }),
            );
            a.download = template + '.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        });
        const file = node(node(panel, 'label', '导入 JSON'), 'input');
        file.type = 'file';
        file.accept = '.json';
        file.onchange = async () => {
            try {
                load(JSON.parse(await file.files[0].text()));
            } catch (e) {
                error.textContent = e.message;
            }
        };
    }
    load(
        feed
            ? { records: template === 'unionpay-list' ? 6 : 3, pagination: 'paginate' }
            : list
              ? { records: 9, pagination: 'paginate' }
              : { eventKind: 'recharge', expanded: true },
    );
    return {
        page: () => index,
        read: () => ({ data: job.pages[index].business }),
        randomize: () =>
            load(
                feed
                    ? { pagination: input.pagination, listType: input.listType }
                    : list
                      ? { pagination: input.pagination, headerStyle: input.headerStyle }
                      : {},
                seed(),
            ),
    };
}
