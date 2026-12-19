import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../js/core/generator.js';
import { unionAmount } from '../js/apps/unionpay/business.js';
import { linkedGroups } from '../js/core/groups.js';
const sample = (k) =>
    JSON.parse(
        readFileSync(
            new URL(
                '../examples/unionpay/' + (k === 'records' ? 'list' : k) + '/default.json',
                import.meta.url,
            ),
        ),
    );
test('交易记录按日期分段，月汇总独立且同额交易不去重', () => {
    const input = sample('records'),
        job = generate(input);
    assert.deepEqual(
        job.business.months.map((m) => [m.visibleCount, m.expenseCents, m.incomeCents]),
        [
            [4, 35655, 0],
            [1, 125030, 0],
            [1, 0, 210000],
        ],
    );
    assert.deepEqual(job.business, generate({ ...input, theme: 'dark' }).business);
    assert.equal(generate({ ...input, listType: 'transfer' }).business.transactions.length, 1);
});
test('消息金额没有符号，收入和支出通过状态区分，关联记录不跨组', () => {
    const links = linkedGroups();
    for (const [i, k] of ['messages', 'records'].entries()) {
        const row = sample(k),
            job = generate(row, {}, i);
        links.add(i, row, job);
        if (i === 0) {
            assert.deepEqual(
                job.ledger.map((t) => t.status),
                ['付款成功', '入账通知', '付款成功'],
            );
            for (const t of job.ledger) assert.match(unionAmount(t, true), /^¥/);
        }
    }
    assert.equal(new Set(links.finish()).size, 1);
});
test('跨月分页不截断、不重复，月卡延续完整汇总', () => {
    for (const template of ['unionpay-list', 'unionpay-messages']) {
        const j = generate({ template, months: 3, records: 45, pagination: 'paginate' });
        const ts = j.pages.flatMap((p) => p.business.transactions);
        assert.equal(ts.length, 45);
        assert.equal(new Set(ts.map((t) => t.id)).size, 45);
        for (const p of j.pages) {
            assert.equal(p.groupId, j.groupId);
            if (template === 'unionpay-messages') assert.equal(p.business.transactions.length, 3);
            for (const m of p.business.months) {
                assert.ok(m.visibleCount > 0 && m.y + m.height <= 2048);
                assert.equal(m.count, 15);
            }
        }
    }
});
test('只接受四位尾号，拒绝未脱敏长数字和重复编号', () => {
    const input = sample('messages');
    for (const tail of ['0'.repeat(16), 1234, '12'])
        assert.throws(() => generate({ ...input, transactions: [{ tail }] }));
    assert.throws(() => generate({ ...input, transactions: [{ merchant: '0'.repeat(16) }] }));
    assert.throws(() => generate({ ...input, transactions: [{ id: 'a' }, { id: 'a' }] }));
});

test('消息金额布局不改变业务数据和种子，并拒绝越界配置', () => {
    const input = { template: 'unionpay-messages', records: 3, globalIndex: 9 };
    const original = generate(input);
    const amountLayout = { align: 'left', size: 46 };
    const variant = generate({ ...input, amountLayout });
    assert.deepEqual(variant.ledger, original.ledger);
    assert.equal(variant.seed, original.seed);
    assert.deepEqual(variant.pages[0].controls.amountLayout, amountLayout);
    assert.ok(!('amountLayout' in variant.business));
    for (const invalid of [null, {}, { align: 'top', size: 32 }, { align: 'left', size: 99 }])
        assert.throws(() => generate({ ...input, amountLayout: invalid }), /金额布局/);
    assert.throws(() => generate({ ...input, template: 'unionpay-list', amountLayout }), /金额布局/);
});
