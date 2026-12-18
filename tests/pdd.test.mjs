import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../js/core/generator.js';
import { height } from '../js/core/pdd.js';
const fixture = (i) => JSON.parse(readFileSync(new URL('../examples/pdd/0' + i + '.json', import.meta.url)));
test('列表与详情的订单、实付、模拟编号可关联，先用后付保留独立扣款方式', () => {
    const list = generate(fixture(4));
    assert.deepEqual(
        list.pages.map((p) => p.business.transactions.length),
        [2, 1],
    );
    for (const i of [2, 3]) {
        const detail = generate(fixture(i)).business;
        const row = list.ledger.find((t) => t.id === detail.id);
        assert.deepEqual(row, detail);
        assert.equal(detail.paymentMethod, '先用后付');
        assert.equal(detail.fundingMethod, '微信支付');
    }
    const direct = generate({ ...fixture(1), paymentMethod: '模拟钱包' }).business;
    assert.equal(direct.fundingMethod, '模拟钱包');
    assert.equal(direct.amountCents, direct.grossCents - direct.discountCents);
});
test('不同渠道可逐笔编辑，分页不拆卡，增强前主题共享账单', () => {
    const input = fixture(4);
    input.transactions[0].paymentMethod = '示例渠道甲';
    input.transactions[1].paymentMethod = '示例渠道乙';
    const job = generate(input);
    assert.deepEqual(
        job.ledger.map((t) => t.paymentMethod),
        ['示例渠道甲', '示例渠道乙', '先用后付'],
    );
    assert.deepEqual(generate({ ...input, theme: 'dark' }).ledger, job.ledger);
    for (const p of job.pages) {
        assert.equal(job.groupId, p.groupId);
        assert.ok(
            p.business.transactions.reduce((y, t) => y + height(t) + 14, p.business.banner ? 458 : 304) <=
                2002,
        );
    }
});
test('拒绝敏感收件字段、矛盾金额及逆序物流时间', () => {
    for (const key of ['address', 'phone', 'recipient', 'avatar', 'orderNo', 'trackingNo'])
        assert.throws(() => generate({ ...fixture(1), [key]: '不可导入' }));
    assert.throws(() => generate({ ...fixture(1), amount: '0.01' }));
    assert.throws(() => generate({ ...fixture(1), shippedAt: '2024-01-01 12:00' }));
});
