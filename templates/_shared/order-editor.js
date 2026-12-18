import { goods, options as tbAssets } from '../../js/core/taobao.js';
import { catalog } from '../../js/core/pdd.js';
import { generate } from '../../js/core/generator.js';
import { products, states } from '../../js/core/douyin.js';

const labels = {
    banner: '搜索推荐',
    branch: '分店',
    extraAsset: '第二件商品',
    storeState: '门店提示',
    proof: '送达示意图',
    installments: '分期期数',
    fundingMethod: '实际扣款渠道',
    carrier: '物流公司',
    team: '多人团',
    subsidy: '百亿补贴',
    assistant: '购后小助手',
    synced: '同步拼小圈',
    invoice: '申请发票入口',
    soldOut: '商品售罄',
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
    refundedAt: '退款时间',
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
function el(parent, tag, str = '') {
    const n = document.createElement(tag);
    n.textContent = str;
    parent.append(n);
    return n;
}
function button(p, title, action) {
    const n = el(p, 'button', title);
    n.type = 'button';
    n.onclick = action;
    return n;
}
export function orderEditor(root, template, draw) {
    const tb = template.startsWith('taobao-');
    const pdd = template.startsWith('pdd-');
    const list = template.endsWith('-list'),
        error = el(root, 'output'),
        panel = el(root, 'section'),
        pager = el(root, 'div');
    let input,
        page = 0,
        job;
    const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
    function editable(t) {
        const row = { id: t.id };
        for (const k in labels) if (t[k] != null) row[k] = t[k];
        if (!t.showMethod && t.paymentMethod === '支付宝' && (t.kind === 'group' || list))
            row.paymentMethod = '';
        if (t.refundCents && t.refundCents !== t.amountCents) row.refundCents = t.refundCents;
        return row;
    }
    function load(data, random = 42) {
        const result = generate({ ...data, template }, { dataset: { seed: random } });
        input = list
            ? {
                  template,
                  listType: result.business.listType,
                  ...(tb ? { banner: result.business.banner } : {}),
                  pagination: data.pagination || 'paginate',
                  transactions: result.ledger.map(editable),
              }
            : { template, ...editable(result.business) };
        if (data.groupId) input.groupId = data.groupId;
        page = 0;
        update(true);
    }
    function update(rebuild = false) {
        try {
            job = generate(input);
            error.textContent = '';
            page = Math.min(page, job.pages.length - 1);
            if (rebuild) build();
            pager.replaceChildren();
            if (list) {
                button(pager, '上一页', () => {
                    page--;
                    update();
                }).disabled = page === 0;
                const b = job.pages[page].business;
                el(
                    pager,
                    'span',
                    page +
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
                    page++;
                    update();
                }).disabled = page + 1 >= job.pages.length;
            }
            draw();
        } catch (e) {
            error.textContent = e.message;
        }
    }
    function field(p, row, key, choices) {
        const wrap = el(p, 'label', labels[key]),
            node = el(wrap, choices ? 'select' : 'input');
        if (choices) for (const [k, v] of Object.entries(choices)) el(node, 'option', v).value = k;
        node.dataset.id = key;
        const val = row[key];
        if (typeof val === 'boolean') {
            node.type = 'checkbox';
            node.checked = val;
        } else {
            if (!choices && typeof val === 'number') node.type = 'number';
            node.value = val ?? '';
        }
        node.oninput = () => {
            row[key] =
                node.type === 'checkbox'
                    ? node.checked
                    : node.type === 'number'
                      ? Number(node.value)
                      : node.value;
            if (key === 'kind') {
                const fresh = editable(
                    generate(
                        { template: (tb ? 'taobao-' : 'douyin-') + row.kind },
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
            if (key === 'asset')
                [row.merchant, row.product, row.spec] = (tb ? goods : pdd ? catalog : products)[row.asset];
            update(['state', 'asset', 'kind'].includes(key));
        };
        if (list && ['product', 'createdAt'].includes(key)) node.onchange = () => update(true);
    }
    function build() {
        panel.replaceChildren();
        if (list) {
            if (tb) {
                field(panel, input, 'listType', { all: '全部', shopping: '购物', flash: '闪购' });
                field(panel, input, 'banner');
            } else if (!pdd) field(panel, input, 'listType', { all: '全部', ...kinds });
            field(panel, input, 'pagination', { single: '单屏', paginate: '完整分页' });
        }
        const rows = list
            ? [...input.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            : [input];
        for (const row of rows) {
            const block = el(panel, list ? 'details' : 'fieldset');
            const mall = row.kind === 'mall';
            if (tb) {
                el(block, list ? 'summary' : 'legend', row.product + ' · ' + states[row.state]);
                if (list) field(block, row, 'kind', { shopping: '购物', flash: '闪购' });
                field(block, row, 'state', { completed: '已完成', closed: '已关闭' });
                field(
                    block,
                    row,
                    'asset',
                    Object.fromEntries(tbAssets[row.kind].map((k) => [k, goods[k][1]])),
                );
            } else if (pdd) {
                el(block, list ? 'summary' : 'legend', row.product + ' · 交易成功');
                field(
                    block,
                    row,
                    'asset',
                    Object.fromEntries(Object.entries(catalog).map(([key, v]) => [key, v[1]])),
                );
            } else {
                el(block, list ? 'summary' : 'legend', row.product + ' · ' + states[row.state]);

                if (list) field(block, row, 'kind', kinds);
                field(
                    block,
                    row,
                    'state',
                    Object.fromEntries(
                        Object.entries(states).filter(([k]) =>
                            mall ? ['completed', 'closed'].includes(k) : k !== 'closed',
                        ),
                    ),
                );
                field(
                    block,
                    row,
                    'asset',
                    Object.fromEntries(
                        (mall ? ['coat', 'shoe', 'snack'] : ['coffee', 'noodles', 'fitness', 'fries']).map(
                            (k) => [k, products[k][1]],
                        ),
                    ),
                );
            }
            for (const k of [
                'merchant',
                'product',
                'spec',
                'quantity',
                'unitCents',
                'shippingCents',
                'discountCents',
                'createdAt',
            ])
                field(block, row, k);
            field(block, row, 'paymentMethod');
            if (tb) {
                if (row.kind === 'flash') {
                    field(block, row, 'branch');
                    field(block, row, 'extraAsset', {
                        '': '无',
                        ...Object.fromEntries(tbAssets.flash.map((k) => [k, goods[k][1]])),
                    });
                    field(block, row, 'storeState', {
                        '': '无',
                        接受预订: '接受预订',
                        超出配送范围: '超出配送范围',
                    });
                    if (!list) {
                        field(block, row, 'invoice');
                        field(block, row, 'proof');
                    }
                } else {
                    field(block, row, 'installments', {
                        1: '不分期',
                        3: '3期',
                        6: '6期',
                        12: '12期',
                        24: '24期',
                    });
                    if (!list) field(block, row, 'expanded');
                }
            } else if (pdd) {
                for (const k of [
                    'fundingMethod',
                    'team',
                    'subsidy',
                    ...(list ? ['assistant'] : ['expanded', 'soldOut', 'carrier', 'synced', 'invoice']),
                ])
                    field(block, row, k);
            } else {
                if (row.state === 'refunded') field(block, row, 'refundedAt');
                if (!list && !mall)
                    field(block, row, 'sheet', {
                        none: '无',
                        order: '订单信息',
                        ...(row.state === 'refunded' ? { refund: '退款详情' } : {}),
                    });
                for (const k of [
                    ...(mall ? ['recommended', 'flagship'] : []),
                    ...(list ? ['rating', 'live'] : mall ? ['expanded'] : []),
                ])
                    field(block, row, k);
            }
            if (list) {
                button(block, '复制', () => {
                    input.transactions.push({ ...row, id: 'sim-' + seed() });
                    update(true);
                });
                button(block, '删除', () => {
                    input.transactions.splice(input.transactions.indexOf(row), 1);
                    update(true);
                }).disabled = rows.length === 1;
            }
        }
        if (list)
            button(panel, '添加订单', () => {
                input.transactions.push(
                    editable(
                        generate(
                            { template, records: 1, listType: input.listType },
                            { dataset: { seed: seed() } },
                        ).ledger[0],
                    ),
                );
                update(true);
            });
        button(panel, '导出 JSON', () => {
            if (error.textContent) return;
            const a = document.createElement('a');
            a.href = URL.createObjectURL(
                new Blob([JSON.stringify(input, null, 2)], { type: 'application/json' }),
            );
            a.download = template + '.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        });
        const file = el(el(panel, 'label', '导入 JSON'), 'input');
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
    load(list ? { records: 5, pagination: 'paginate' } : {});
    return {
        read: () => ({ data: job.pages[page].business }),
        page: () => page,
        randomize: () => load(list ? { listType: input.listType, pagination: input.pagination } : {}, seed()),
    };
}
