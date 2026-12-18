import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../js/core/generator.js';
const fixture = (i) => JSON.parse(readFileSync(new URL('../examples/icbc/0' + i + '.json', import.meta.url)));
test('九份示例的主题切换和列表详情共享同一笔业务', () => {
    for (let i = 1; i <= 9; i++) {
        const input = fixture(i),
            sample = generate(input);
        assert.deepEqual(sample.business, generate({ ...input, theme: 'dark' }).business);
    }
    for (const [list, detail] of [
        [2, 1],
        [4, 5],
        [4, 6],
        [4, 7],
        [4, 8],
        [4, 9],
    ]) {
        const one = generate(fixture(detail)).business,
            row = generate(fixture(list)).ledger.find((t) => t.id === one.id);
        for (const key of [
            'amountCents',
            'balanceCents',
            'createdAt',
            'eventKind',
            'card',
            'account',
            'excluded',
        ])
            assert.equal(one[key], row[key], key);
    }
});
test('不计入还款影响余额，不贡献统计支出', () => {
    const a = generate(fixture(2)).business;
    assert.equal(a.months[0].expenseCents, 3500);
    assert.equal(a.transactions[0].balanceCents, 14010);
    assert.equal(a.transactions[4].summaryContribution.expenseCents, 0);
    assert.throws(() =>
        generate({
            ...fixture(2),
            openingBalanceCents: 0,
            transactions: [{ eventKind: 'purchase', amount: '1' }],
        }),
    );
});
test('两个标题布局跨月分页不丢笔，余额跨页连续', () => {
    for (const headerStyle of ['banner', 'compact']) {
        const j = generate({
            template: 'icbc-list',
            records: 26,
            months: 4,
            pagination: 'paginate',
            headerStyle,
        });
        const rows = j.pages.flatMap((p) => p.business.transactions);
        assert.equal(new Set(rows.map((t) => t.id)).size, 26);
        let sum = j.business.openingBalanceCents;
        for (const t of rows.reverse()) {
            sum += (t.direction === 'income' ? 1 : -1) * t.amountCents;
            assert.equal(t.balanceCents, sum);
        }
        assert.ok(
            j.pages.every((p) => p.business.months.every((m) => m.visibleCount && m.y + m.height <= 2000)),
        );
    }
});
test('拒绝未掩码账号、长数字备注和矛盾余额', () => {
    for (const key of ['card', 'account', 'counterpartyAccount', 'note'])
        assert.throws(() => generate({ ...fixture(1), [key]: '0'.repeat(16) }));
    const j = fixture(4);
    j.transactions[0].balanceCents = 1;
    assert.throws(() => generate(j), /余额/);
});
