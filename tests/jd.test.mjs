import test from 'node:test';
import assert from 'node:assert/strict';
import { exampleFor } from './fixtures.mjs';
import { generate } from '../js/core/generator.js';
import { linkedGroups } from '../js/core/groups.js';
import { amountText } from '../js/core/money.js';
const example = exampleFor('jd-baitiao');
test('11 个布局固定数据可重放，详情展开只影响可见字段', () => {
    for (let n = 1; n <= 11; n++) {
        const input = example(n);
        const j = generate(input);
        assert.deepEqual(generate({ ...input, theme: 'dark' }).business, j.business);
    }
    const open = generate(example(8)).business;
    assert.deepEqual({ ...open, expanded: false }, generate(example(9)).business);
    assert.equal(open.orders.length, 2);
    assert.equal(amountText(generate(example(3)).business), '1,228.56');
});
test('订单详情支持待支付、支付失败和已撤销状态', () => {
    for (const status of ['待支付', '支付失败', '已撤销']) {
        const job = generate({ template: 'jd-baitiao-purchase', amount: '16.80', status });
        assert.equal(job.business.status, status);
        assert.equal(job.business.amountCents, 1680);
    }
    assert.throws(() =>
        generate({ template: 'jd-baitiao-purchase', amount: '16.80', status: '未知' }),
    );
});
test('月卡保留完整汇总，分页从完整交易开始，不孤立月份标题', () => {
    for (const n of [2, 6, 7]) {
        const input = example(n),
            full = generate({ ...input, pagination: 'paginate' });
        const items = full.pages.flatMap((p) => p.business.transactions);
        assert.equal(items.length, input.transactions.length);
        assert.equal(new Set(items.map((t) => t.id)).size, items.length);
        for (const p of full.pages) {
            assert.equal(p.groupId, full.groupId);
            assert.ok(p.business.months.every((m) => m.visibleCount >= 1 && m.y + m.height <= 2610));
        }
    }
    const j = generate({ ...example(7), pagination: 'paginate' });
    assert.deepEqual(
        j.pages.map((p) => p.business.transactions.length),
        [6, 1],
    );
    assert.deepEqual(
        j.pages.map((p) => p.business.months[0].expenseCents),
        [17882, 17882],
    );
    assert.equal(j.business.remaining, 1);
});
test('还款、冻结和解冻不重复计入消费', () => {
    const j = generate(example(2));
    assert.deepEqual(
        j.business.months.map((m) => m.expenseCents),
        [0, 9900, 0],
    );
    assert.equal(amountText(j.business.transactions[1]), '0.00');
    assert.ok(generate(example(6)).business.months.every((m) => m.expenseCents === 0));
    assert.throws(() => generate({ template: 'jd-baitiao-purchase', amount: '0.00' }));
    assert.throws(() =>
        generate({ template: 'jd-baitiao-preauth', eventKind: 'preauth_release', amount: 1 }),
    );
});
test('不同视图通过交易编号连接，累计退款校验跨输入生效', () => {
    const groups = linkedGroups();
    const purchase = {
        template: 'jd-baitiao-purchase',
        transactionId: 'sale',
        amount: '12',
        createdAt: '2026-01-01 00:00',
    };
    const refund = {
        template: 'jd-baitiao-refund',
        transactionId: 'r1',
        originalTransactionId: 'sale',
        amount: '8',
        createdAt: '2026-01-02 00:00',
    };
    const add = (input, i) => groups.add(i, input, generate(input, {}, i));
    add(purchase, 0);
    add(refund, 1);
    add({ ...refund, theme: 'dark' }, 2);
    assert.equal(new Set(groups.finish()).size, 1);
    add({ ...refund, transactionId: 'r2' }, 3);
    assert.throws(() => groups.finish(), /累计退款/);
});
test('五种列表支持双主题、单屏和分页，月汇总按完整集合计算', () => {
    for (const listType of ['purchase', 'refund', 'repayment', 'preauth', 'mixed']) {
        const row = { template: 'jd-baitiao-list', listType, records: 18, months: 1, pagination: 'paginate' };
        const j = generate(row);
        assert.equal(j.pages.length, 3);
        for (const p of j.pages) {
            assert.equal(p.business.months[0].count, 18);
            for (const key of ['incomeCents', 'expenseCents'])
                assert.equal(
                    p.business.months[0][key],
                    j.ledger.reduce((s, t) => s + t.summaryContribution[key], 0),
                );
        }
    }
});
