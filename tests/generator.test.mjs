import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, cents } from '../js/core/generator.js';
import { templates, loadTemplate } from '../js/core/registry.js';
import { themed } from '../js/themes/index.js';
import { linkedGroups } from '../js/core/groups.js';
test('所有业务模板都有两种主题，并保留旧版别名', async () => {
    assert.equal(Object.keys(templates).length, 29);
    for (const id of Object.keys(templates)) {
        const { template } = await loadTemplate(id);
        for (const theme of ['light', 'dark']) {
            const page = themed(template, id, theme);
            assert.ok(page.config.palette.primary);
            assert.equal(page.theme, theme);
        }
    }
    const legacy = generate({ template: 'wechat-success-night' });
    assert.equal(legacy.template, 'wechat-success');
    assert.equal(legacy.theme, 'dark');
});
test('切换主题、设备不改变业务内容，按序号重放随机流', () => {
    for (const template of Object.keys(templates)) {
        const sample = generate({ template }, {}, 99);
        assert.deepEqual(sample, generate({ template }, {}, 99));
        assert.deepEqual(
            sample.business,
            generate({ template, theme: 'dark', device: 'xiaomi-15' }, {}, 99).business,
        );
    }
});
test('所有业务记录都保留人民币币种真值', () => {
    for (const template of Object.keys(templates)) {
        const { business } = generate({ template }, {}, 99);
        for (const row of [business, ...(business.transactions || [])])
            if (Number.isSafeInteger(row.amountCents)) assert.equal(row.currency, 'CNY');
    }
});
test('金额、时间与场景约束拒绝无效数据', () => {
    assert.equal(cents('0.01'), 1);
    for (const value of ['0', '-10', '0.001', 'Infinity', '3元']) assert.throws(() => cents(value));
    assert.throws(() => generate({ template: 'wechat-redpacket-in', merchant: '测试' }));
    assert.throws(() =>
        generate({
            template: 'wechat-transfer-in',
            paidAt: '2026-06-05 10:00',
            receivedAt: '2026-06-05 09:59',
        }),
    );
    assert.throws(() => generate({ template: 'wechat-refund-details' }, { dataset: { mode: 'manual' } }));
    const job = generate({ template: 'alipay-success', amount: '16.90', discountCents: 200 });
    assert.equal(job.business.grossCents, 1890);
    assert.equal(job.controls.amount, '18.90');
    assert.equal(job.controls.deductionAmount, '2.00');
});
test('退款详情与原支付共享交易分组，分别保留金额方向', () => {
    const input = { transactionId: '0000123', amount: '60.00' };
    const a = generate({ ...input, template: 'wechat-refund-details' });
    const b = generate({ ...input, template: 'wechat-payment-refunded' });
    assert.equal(a.groupId, b.groupId);
    assert.equal(a.business.direction, 'income');
    assert.equal(b.business.direction, 'expense');
    assert.equal(b.business.netCents, 0);
});

test('手动输入不静默接受无效日期、冲突金额和缺失标识', () => {
    const input = { template: 'wechat-redpacket-in', amount: '0.01' };
    assert.throws(() => generate({ ...input, receivedAt: '2026-02-30 14:00:00' }));
    assert.throws(() => generate({ ...input, amountCents: 100 }));
    assert.throws(() => generate({ ...input, groupId: ' ' }));
});

test('全额退还不会将历史负向支出改成正向收款', () => {
    const input = { template: 'wechat-transfer-returned', paidAt: '2026-12-01 08:00:00' };
    const { business } = generate(input);
    assert.equal(business.refundedAt, '2026-12-02 08:00:00');
    assert.equal(business.refundCents, business.amountCents);
    assert.equal(business.netCents, 0);
    assert.throws(() => generate({ ...input, refundedAt: '2026-12-01 08:00:01' }));
});

test('全局索引跨分片复用相同随机流并拒绝无效索引', () => {
    for (const template of Object.keys(templates)) {
        const row = { template, globalIndex: 999999 };
        assert.deepEqual(generate(row, {}, 0), generate({ template }, {}, 999999));
        assert.deepEqual(generate(row, {}, 42), generate(row, {}, 0));
    }
    for (const globalIndex of [-1, null, 1.5, '1', 2 ** 53])
        assert.throws(() => generate({ globalIndex }), /globalIndex/);
});

test('对照配方共享视觉种子并剥离语义覆盖元数据', () => {
    const base = {
        template: 'wechat-details',
        merchant: '测试商户',
        amount: '27.90',
        transactionId: 'test-1',
        merchantId: 'test-2',
    };
    const paid = generate(
        { ...base, globalIndex: 10, seedIndex: 100, contrast: { axis: 'time' }, timeLabel: '支付时间' },
        {},
        3,
    );
    const created = generate(
        { ...base, globalIndex: 11, seedIndex: 100, contrast: { axis: 'time' }, timeLabel: '创建时间' },
        {},
        4,
    );
    assert.equal(paid.seed, created.seed);
    assert.deepEqual(paid.business, created.business);
    assert.equal(paid.controls.timeLabel, '支付时间');
    assert.equal(created.controls.timeLabel, '创建时间');
    assert.deepEqual(templates['wechat-details'].optionalFields, ['timeLabel']);
    assert.throws(() => generate({ ...base, seedIndex: -1 }), /seedIndex/);
    assert.throws(() => generate({ ...base, contrast: [] }), /contrast/);
    assert.throws(() => generate({ template: 'alipay-success', timeLabel: '支付时间' }));
});

test('对照样本复用交易号时不会触发同页链接冲突', () => {
    const groups = linkedGroups();
    groups.add(
        0,
        {
            groupId: 'contrast-1',
            contrast: { axis: 'event' },
            transactions: [{ id: 'same', eventKind: 'purchase', amountCents: 100 }],
        },
        { ledger: [{ id: 'same', eventKind: 'purchase', amountCents: 100 }] },
    );
    groups.add(
        1,
        {
            groupId: 'contrast-2',
            contrast: { axis: 'event' },
            transactions: [{ id: 'same', eventKind: 'refund', amountCents: 100 }],
        },
        { ledger: [{ id: 'same', eventKind: 'refund', amountCents: 100 }] },
    );
    assert.deepEqual(groups.finish(), ['contrast-1', 'contrast-2']);
});
