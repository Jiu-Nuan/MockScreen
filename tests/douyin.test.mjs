import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../js/core/generator.js';
import { cardHeight } from '../js/core/douyin.js';
const sample = (i) =>
    JSON.parse(readFileSync(new URL('../examples/douyin/0' + i + '.json', import.meta.url)));
test('关闭订单有应付金额，但没有实付和现金支出', () => {
    const t = generate(sample(2)).business;
    assert.equal(t.amountCents, t.unitCents * t.quantity + t.shippingCents - t.discountCents);
    assert.equal(t.paidCents, 0);
    assert.equal(t.summaryContribution.expenseCents, 0);
    assert.equal(t.paidAt, undefined);
});
test('订单信息与退款弹层复用同一交易，区分实付与退款', () => {
    for (const i of [3, 5]) {
        const base = generate(sample(i), {}, i),
            overlay = generate(sample(i + 1), {}, i + 1);
        assert.equal(base.groupId, overlay.groupId);
        assert.deepEqual({ ...base.business, sheet: overlay.business.sheet }, overlay.business);
    }
    const t = generate({ ...sample(6), refundCents: 123 }).business;
    assert.equal(t.summaryContribution.expenseCents, t.amountCents - 123);
    assert.throws(() => generate({ ...sample(6), refundCents: 99999 }));
    assert.throws(() => generate({ ...sample(3), sheet: 'refund' }));
});
test('商城与团购混排按整卡分页，同一交易关联到详情', () => {
    for (const i of [1, 8, 9]) {
        const j = generate({ ...sample(i), pagination: 'paginate' });
        const rows = j.pages.flatMap((p) => p.business.transactions);
        assert.equal(rows.length, 3);
        assert.equal(new Set(rows.map((t) => t.id)).size, 3);
        for (const p of j.pages) {
            assert.ok(p.business.transactions.reduce((y, t) => y + cardHeight(t) + 20, 390) <= 2002);
            assert.equal(j.groupId, p.groupId);
        }
    }
    const j = generate(sample(8));
    assert.equal(j.ledger[0].orderNo, generate(sample(7)).business.orderNo);
});
test('拒绝真实收件字段和单价矛盾', () => {
    for (const key of ['address', 'phone', 'recipient', 'orderNo', 'coupon'])
        assert.throws(() => generate({ ...sample(2), [key]: '禁止输入' }));
    assert.throws(() => generate({ ...sample(7), amount: '1.00' }));
});

test('列表支持逐笔渠道、全局覆盖，关闭订单仍无实付', () => {
    for (const template of [
        'douyin-list',
        'jd-baitiao-list',
        'unionpay-list',
        'unionpay-messages',
        'icbc-list',
    ]) {
        const transactions = [{ paymentMethod: '模拟渠道甲' }, { paymentMethod: '模拟渠道乙' }];
        const j = generate({ template, transactions });
        assert.deepEqual(j.ledger.map((t) => t.paymentMethod).sort(), ['模拟渠道乙', '模拟渠道甲'].sort());
        assert.ok(
            generate({ template, transactions, paymentMethod: '统一渠道' }).ledger.every(
                (t) => t.paymentMethod === '统一渠道',
            ),
        );
    }
    const closed = generate({ ...sample(2), paymentMethod: '月付' }).business;
    assert.equal(closed.paymentMethod, '月付');
    assert.equal(closed.paidCents, 0);
    assert.throws(() => generate({ ...sample(4), paymentMethod: '0'.repeat(16) }));
});
