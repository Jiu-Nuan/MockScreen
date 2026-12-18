import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../js/core/generator.js';
import { cardHeight, taobaoPrice } from '../js/core/taobao.js';
const fixture = (i) =>
    JSON.parse(readFileSync(new URL('../examples/taobao/0' + i + '.json', import.meta.url)));
test('购物和闪购双主题复用订单；列表与详情共享标识和金额', () => {
    for (let i = 1; i <= 9; i++) {
        const v = fixture(i);
        assert.deepEqual(generate(v).business, generate({ ...v, theme: 'both' }).business);
    }
    const list = generate(fixture(2));
    for (const i of [3, 4, 5]) {
        const detail = generate(fixture(i)).business;
        const item = list.ledger.find((t) => t.id === detail.id);
        for (const k of ['amountCents', 'discountCents', 'orderNo', 'createdAt', 'paymentMethod'])
            assert.equal(item[k], detail[k], k);
    }
    assert.deepEqual(generate(fixture(7)).business, generate(fixture(9)).business);
});
test('已取消闪购金额不能推断真实扣款；关闭的购物分期订单不计支出', () => {
    const cancelled = generate(fixture(5)).business;
    assert.equal(cancelled.paidCents, null);
    assert.equal(cancelled.refundCents, null);
    assert.equal(cancelled.summaryContribution.expenseCents, 0);
    const closed = generate(fixture(8)).business;
    assert.equal(closed.installments, 12);
    assert.equal(closed.paidCents, 0);
    assert.equal(taobaoPrice(30000), '¥300');
});
test('混合列表完整分页、筛选及逐笔渠道', () => {
    const a = fixture(3),
        b = fixture(7);
    const v = {
        template: 'taobao-list',
        pagination: 'paginate',
        transactions: [a, b, fixture(4), fixture(5)],
        banner: true,
    };
    const job = generate(v);
    assert.equal(job.pages.flatMap((p) => p.business.transactions).length, 4);
    for (const page of job.pages)
        assert.ok(
            page.business.transactions.reduce(
                (s, t) => s + cardHeight(t) + 20,
                page.business.banner ? 555 : 288,
            ) <= 2002,
        );
    assert.equal(generate({ ...v, listType: 'shopping' }).business.transactions.length, 1);
    assert.ok(
        generate({ ...v, paymentMethod: '模拟钱包' }).ledger.every((t) => t.paymentMethod === '模拟钱包'),
    );
});
test('拒绝私人字段、错误类型及重复交易', () => {
    for (const k of ['address', 'phone', 'recipient', 'photo', 'tradeNo', 'orderNo', 'trackingNo', 'avatar'])
        assert.throws(() => generate({ ...fixture(4), [k]: '不允许' }));
    assert.throws(() => generate({ ...fixture(3), installments: 12 }));
    assert.throws(() => generate({ ...fixture(1), transactions: [fixture(3), fixture(3)] }));
});
