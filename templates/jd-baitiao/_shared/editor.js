import { generate } from '../../../js/core/generator.js';
import { modes, events } from '../../../js/apps/jd-baitiao/business.js';
import { money } from '../../../js/core/money.js';
const labels = {
    merchant: '商户名称',
    amount: '金额（元）',
    createdAt: '创建时间',
    eventKind: '事件类型',
    product: '商品或说明',
    category: '分类',
    quantity: '商品数量',
    channel: '渠道',
    paymentMethod: '支付方式',
    discountCents: '支付立减（分）',
    billMonth: '账单月份',
    dueDate: '还款日',
    expanded: '展开详情',
    ordersExpanded: '展开子订单',
    passwordless: '小额免密',
    installments: '分期期数',
    cashbackCents: '返利（分）',
    showInvoice: '发票入口',
    expectedDate: '预计扣款日期',
    provider: '服务方',
    serviceType: '服务类型',
    transactionId: '订单编号',
    merchantId: '商户单号',
    originalTransactionId: '关联原单',
    originalAmountCents: '原单金额（分）',
    authorizationId: '预授权关联',
    referenceDate: '参考日期',
    pagination: '分页',
    listType: '记录类型',
    expenseCents: '支出（分）',
    incomeCents: '收入（分）',
    orderId: '子订单号',
};
function el(parent, tag, value) {
    const node = document.createElement(tag);
    parent.append(node);
    if (value != null) node.textContent = value;
    return node;
}
export function editor(root, template, draw) {
    const list = template.endsWith('-list');
    let input,
        job,
        index = 0,
        thumb;
    const error = el(root, 'output'),
        panel = el(root, 'section'),
        pager = el(root, 'div');
    error.setAttribute('role', 'alert');
    const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
    const make = (data, random = 42) => generate({ ...data, template }, { dataset: { seed: random } });
    function button(parent, title, fn) {
        const b = el(parent, 'button', title);
        b.type = 'button';
        b.onclick = () => {
            try {
                fn();
            } catch (e) {
                error.textContent = e.message;
            }
        };
        return b;
    }
    function update(rebuild = false) {
        try {
            if (input.orders?.length) input.product = input.orders[0].product;
            job = make(input);
            error.textContent = '';
            index = Math.min(index, job.pages.length - 1);
            if (rebuild) build();
            pager.replaceChildren();
            if (list) {
                const page = job.pages[index].business;
                button(pager, '上一页', () => {
                    index--;
                    update();
                }).disabled = index === 0;
                el(
                    pager,
                    'span',
                    index +
                        1 +
                        ' / ' +
                        job.pageCount +
                        ' · 本页 ' +
                        page.transactions.length +
                        ' 笔，剩余 ' +
                        page.remaining +
                        ' 笔',
                );
                button(pager, '下一页', () => {
                    index++;
                    update();
                }).disabled = index + 1 >= job.pages.length;
            }
            draw();
        } catch (e) {
            error.textContent = e.message;
        }
    }
    function field(parent, obj, key, choices, rebuild = false, callback) {
        const label = el(parent, 'label', labels[key]);
        const node = el(label, choices ? 'select' : 'input');
        node.dataset.id = key;
        if (choices) for (const [k, title] of Object.entries(choices)) el(node, 'option', title).value = k;
        const val = obj[key];
        if (typeof val === 'boolean') {
            node.type = 'checkbox';
            node.checked = val;
        } else {
            node.value = val ?? '';
            if (typeof val === 'number') node.type = 'number';
        }
        if (key === 'amount') node.className = 'control';
        node.addEventListener(choices || node.type === 'checkbox' ? 'change' : 'input', () => {
            obj[key] =
                node.type === 'checkbox'
                    ? node.checked
                    : node.type === 'number'
                      ? Number(node.value)
                      : node.value;
            if (key === 'amount') delete obj.amountCents;
            if (callback) callback(obj[key]);
            else update(rebuild);
        });
        if (!choices && list && node.type !== 'checkbox') node.onchange = () => update(true);
    }
    function editable(t) {
        const row = { ...t, amount: (t.amountCents / 100).toFixed(2) };
        delete row.amountCents;
        delete row.summaryContribution;
        delete row.status;
        delete row.direction;
        if (!list) delete row.id;
        return row;
    }
    function sample(mode, month) {
        const row = editable(
            make({ listType: mode, records: 1, months: 1 }, seed()).business.transactions[0],
        );
        row.createdAt = month + '-01 12:00:00';
        row.billMonth = month;
        return row;
    }
    function randomize(first = false) {
        const opts = list
            ? {
                  listType: input?.listType || 'mixed',
                  pagination: input?.pagination || 'paginate',
                  referenceDate: input?.referenceDate || '2026-12-19',
              }
            : {};
        const result = make(list ? { ...opts, pagination: 'paginate' } : opts, first ? 42 : seed());
        input = list
            ? {
                  ...opts,
                  summaries: {},
                  transactions: result.pages.flatMap((p) => p.business.transactions.map(editable)),
              }
            : editable(result.business);
        index = 0;
        update(true);
    }
    function details() {
        const fields = el(panel, 'fieldset');
        el(fields, 'legend', '交易详情');
        if (template.endsWith('preauth'))
            field(
                fields,
                input,
                'eventKind',
                Object.fromEntries(Object.entries(events).filter(([k]) => k.startsWith('preauth'))),
                true,
                (kind) => {
                    input = editable(make({ eventKind: kind }).business);
                    update(true);
                },
            );
        for (const k of [
            'merchant',
            'amount',
            'createdAt',
            'product',
            'paymentMethod',
            'discountCents',
            'billMonth',
            'expectedDate',
            'installments',
            'dueDate',
            'cashbackCents',
            'passwordless',
            'showInvoice',
            'expanded',
            'ordersExpanded',
            'serviceType',
            'provider',
            'transactionId',
            'merchantId',
            'originalTransactionId',
            'authorizationId',
        ]) {
            if (k === 'product' && input.orders) continue;
            if (k in input) field(fields, input, k);
        }
        if (input.orders) {
            field(fields, input, 'channel', { mall: '京东商城', delivery: '京东外卖' });
            const upload = el(fields, 'label', '商品缩略图');
            const file = el(upload, 'input');
            file.type = 'file';
            file.accept = 'image/*';
            file.onchange = async () => {
                if (file.files.length) {
                    thumb = await createImageBitmap(file.files[0]);
                    draw();
                }
            };
            for (const [i, o] of input.orders.entries()) {
                const box = el(panel, 'fieldset');
                el(box, 'legend', '子订单 ' + (i + 1));
                for (const k of ['product', 'quantity', 'orderId']) field(box, o, k);
                button(box, '删除子订单', () => {
                    input.orders.splice(i, 1);
                    update(true);
                }).disabled = input.orders.length === 1;
            }
            button(panel, '添加子订单', () => {
                input.orders.push({ product: '新商品', quantity: 1, orderId: String(seed()) });
                update(true);
            });
        }
    }
    function ledger() {
        field(panel, input, 'listType', modes, true, () => randomize());
        field(panel, input, 'referenceDate');
        field(panel, input, 'pagination', { single: '单屏', paginate: '全部分页' }, true);
        const months = [...new Set(input.transactions.map((t) => t.createdAt.slice(0, 7)))].sort().reverse();
        const full = make({ ...input, pagination: 'paginate' }).pages.flatMap((p) => p.business.months);
        for (const m of months) {
            const section = el(panel, 'fieldset'),
                summary = full.find((s) => s.month === m);
            el(
                section,
                'legend',
                m + ' · 支出 ¥' + money(summary.expenseCents) + ' 收入 ¥' + money(summary.incomeCents),
            );
            button(section, '删除月份', () => {
                input.transactions = input.transactions.filter((t) => !t.createdAt.startsWith(m));
                delete input.summaries[m];
                update(true);
            }).disabled = months.length === 1;
            button(section, input.summaries[m] ? '恢复自动汇总' : '手动汇总', () => {
                if (input.summaries[m]) delete input.summaries[m];
                else
                    input.summaries[m] = {
                        incomeCents: summary.incomeCents,
                        expenseCents: summary.expenseCents,
                    };
                update(true);
            });
            if (input.summaries[m])
                for (const k of ['expenseCents', 'incomeCents']) field(section, input.summaries[m], k);
            for (const row of input.transactions
                .filter((t) => t.createdAt.startsWith(m))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
                const box = el(section, 'details');
                el(box, 'summary', row.product + ' · ' + row.amount);
                const options = Object.fromEntries(
                    Object.entries(events).filter(
                        ([k]) => input.listType === 'mixed' || k.startsWith(input.listType),
                    ),
                );
                field(box, row, 'eventKind', options, true, (k) => {
                    const fresh = sample(k.startsWith('preauth') ? 'preauth' : k, m);
                    input.transactions[input.transactions.indexOf(row)] = {
                        ...fresh,
                        id: row.id,
                        createdAt: row.createdAt,
                        eventKind: k,
                        amount:
                            k === 'preauth_release'
                                ? '0.00'
                                : fresh.amount === '0.00'
                                  ? '99.00'
                                  : fresh.amount,
                    };
                    update(true);
                });
                for (const k of [
                    'product',
                    'amount',
                    'paymentMethod',
                    'category',
                    'createdAt',
                    'quantity',
                    'billMonth',
                    'authorizationId',
                    'originalTransactionId',
                ])
                    if (k in row) field(box, row, k);
                field(box, row, 'channel', { mall: '京东商城', delivery: '京东外卖' });
                button(box, '复制', () => {
                    input.transactions.push({ ...row, id: String(seed()) });
                    update(true);
                });
                button(box, '删除', () => {
                    input.transactions.splice(input.transactions.indexOf(row), 1);
                    update(true);
                }).disabled = input.transactions.length === 1;
            }
            button(section, '添加记录', () => {
                input.transactions.push(sample(input.listType, m));
                update(true);
            });
        }
        button(panel, '添加月份', () => {
            const date = new Date(months.at(-1) + '-01T00:00:00Z');
            date.setUTCMonth(date.getUTCMonth() - 1);
            input.transactions.push(sample(input.listType, date.toISOString().slice(0, 7)));
            update(true);
        });
    }
    function build() {
        panel.replaceChildren();
        if (list) ledger();
        else details();
        button(panel, '导出 JSON', () => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(
                new Blob([JSON.stringify({ ...input, template }, null, 2)], { type: 'application/json' }),
            );
            link.download = template + '.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        });
        const label = el(panel, 'label', '导入 JSON');
        const file = el(label, 'input');
        file.type = 'file';
        file.accept = '.json';
        file.onchange = async () => {
            try {
                const data = JSON.parse(await file.files[0].text());
                const result = make({ ...data, pagination: 'paginate' });
                input = list
                    ? {
                          listType: result.business.listType,
                          referenceDate: result.business.referenceDate,
                          pagination: data.pagination || 'single',
                          summaries: data.summaries || {},
                          transactions: result.pages.flatMap((p) => p.business.transactions.map(editable)),
                      }
                    : editable(result.business);
                index = 0;
                update(true);
            } catch (e) {
                error.textContent = e.message;
            }
        };
    }
    randomize(true);
    return {
        read: () => ({ data: job.pages[index].business, thumbnail: thumb }),
        randomize: () => randomize(),
        page: () => index,
    };
}
