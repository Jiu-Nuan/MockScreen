import { examplePath } from './fixtures.mjs';
import { launch, openPage } from '../cli/browser.js';
import { generate } from '../js/core/generator.js';
import { templates } from '../js/core/registry.js';
import { check } from '../dataset/store.js';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const b = await launch();
try {
    const p = await openPage(b, true);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    for (const template of Object.keys(templates)) {
        await p.selectOption('#template-select', template);
        await p.waitForFunction(
            () =>
                document.querySelector('#template-controls-container').getAttribute('aria-busy') === 'false',
        );
        const method = p.locator('input[data-id="paymentMethod"],input[data-id="methodInput"]').first();
        assert.ok(await method.count(), template + ' 缺少方式输入框');
        await method.evaluate((el) => {
            el.value = '模拟储蓄卡';
            el.dispatchEvent(new Event('input', { bubbles: true }));
        });
        assert.equal(await method.inputValue(), '模拟储蓄卡');
        const amount = p.locator('.control[data-id="amount"]').first();
        if (template.startsWith('taobao-')) {
            const panel = p.locator('.dy-editor');
            const example = { 'taobao-list': '02', 'taobao-shopping': '08', 'taobao-flash': '04' }[template];
            await panel.locator('input[type=file]').setInputFiles(examplePath('taobao', example));
            await p.waitForFunction(() =>
                document.querySelector('.dy-editor input[data-id=createdAt]')?.value.includes('12:15:00'),
            );
            if (template === 'taobao-list') {
                await panel.getByText('下一页', { exact: true }).click();
                assert.match(await panel.innerText(), /本页 1 笔/);
                await panel.getByText('上一页', { exact: true }).click();
                await panel.locator('summary').first().click();
            }
            await panel.locator('[data-id=paymentMethod]').first().fill('模拟钱包');
            await p.selectOption('#theme-select', 'dark');
            assert.equal(await panel.locator('output').innerText(), '');
            continue;
        }
        if (template.startsWith('pdd-')) {
            const panel = p.locator('.dy-editor');
            const list = template === 'pdd-list';
            await panel.locator('input[type=file]').setInputFiles(examplePath('pdd', list ? '04' : '02'));
            await p.waitForFunction(() =>
                document.querySelector('.dy-editor input[data-id=createdAt]')?.value.endsWith('12:20:30'),
            );
            if (list) {
                await panel.getByText('下一页', { exact: true }).click();
                assert.match(await panel.innerText(), /本页 1 笔/);
                await panel.getByText('上一页', { exact: true }).click();
                await panel.locator('summary').first().click();
            } else {
                await panel.locator('[data-id=expanded]').uncheck();
                await panel.locator('[data-id=expanded]').check();
            }
            await panel.locator('[data-id=fundingMethod]').first().fill('模拟渠道');
            await p.selectOption('#theme-select', 'dark');
            assert.equal(await panel.locator('output').innerText(), '');
            continue;
        }
        if (template.startsWith('douyin-')) {
            const panel = p.locator('.dy-editor');
            const sample = { 'douyin-list': '08', 'douyin-group': '05', 'douyin-mall': '02' }[template];
            await panel.locator('input[type=file]').setInputFiles(examplePath('douyin', sample));
            await p.waitForFunction(() =>
                document.querySelector('.dy-editor input[data-id=createdAt]')?.value.endsWith('11:20:10'),
            );
            if (template === 'douyin-list') {
                await panel.getByText('添加订单', { exact: true }).click();
                await panel.getByText('下一页', { exact: true }).click();
                assert.equal(await panel.locator('details').count(), 4);
            } else if (template === 'douyin-group')
                await panel.locator('[data-id=sheet]').selectOption('refund');
            else await panel.locator('[data-id=expanded]').uncheck();
            await p.selectOption('#theme-select', 'dark');
            assert.equal(await panel.locator('output').innerText(), '');
            continue;
        }
        if (['unionpay-list', 'unionpay-messages'].includes(template)) {
            const panel = p.locator('.feed-editor');
            const messages = template === 'unionpay-messages';
            await panel
                .locator('input[type=file]')
                .setInputFiles('examples/unionpay/' + (messages ? 'messages' : 'list') + '/default.json');
            await p.waitForFunction(() =>
                document.querySelector('.feed-editor summary')?.innerText.includes('2025-07'),
            );
            if (messages) {
                await panel.getByText('添加记录', { exact: true }).click();
                await panel.getByText('下一页', { exact: true }).click();
                assert.match(await panel.innerText(), /本页 1 笔/);
            } else {
                await panel.locator('[data-id=listType]').selectOption('transfer');
                assert.match(await panel.innerText(), /本页 1 笔/);
            }
            await p.selectOption('#theme-select', 'dark');
            assert.equal(await panel.locator('output').innerText(), '');
            continue;
        }
        if (template === 'icbc-list') {
            const panel = p.locator('.icbc-editor');
            await panel.locator('input[type=file]').setInputFiles('examples/icbc/list/02-compact.json');
            await p.waitForFunction(() => document.querySelectorAll('.icbc-editor details').length === 6);
            await panel.locator('summary').first().click();
            await panel.getByText('复制', { exact: true }).first().click();
            await panel.getByText('下一页', { exact: true }).click();
            assert.match(await panel.innerText(), /本页 1 笔/);
            await panel.getByText('上一页', { exact: true }).click();
            await panel.locator('[data-id=headerStyle]').selectOption('banner');
            await p.selectOption('#theme-select', 'dark');
            assert.equal(await panel.locator('output').innerText(), '');
            continue;
        }
        if (template === 'jd-baitiao-list') {
            const editor = p.locator('.jd-editor');
            await editor
                .locator('input[accept=".json"]')
                .setInputFiles('examples/jd-baitiao/list/07-purchase-history.json');
            await p.waitForFunction(() => document.querySelectorAll('.jd-editor details').length === 7);
            await editor.locator('[data-id="pagination"]').selectOption('paginate');
            await editor.getByText('下一页', { exact: true }).click();
            assert.match(await editor.innerText(), /本页 1 笔/);
            await editor.getByText('上一页', { exact: true }).click();
            await editor.locator('summary').first().click();
            await editor.getByText('复制', { exact: true }).first().click();
            assert.equal(await editor.locator('details').count(), 8);
            await editor.getByText('添加月份', { exact: true }).click();
            assert.equal(await editor.locator('fieldset').count(), 2);
            await editor.getByText('删除月份', { exact: true }).last().click();
            await editor.getByText('恢复自动汇总', { exact: true }).click();
            await editor.getByText('手动汇总', { exact: true }).click();
            const [download] = await Promise.all([
                p.waitForEvent('download'),
                editor.getByText('导出 JSON', { exact: true }).click(),
            ]);
            assert.equal(download.suggestedFilename(), 'jd-baitiao-list.json');
            for (const mode of ['mixed', 'purchase', 'refund', 'repayment', 'preauth']) {
                await editor.locator('[data-id="listType"]').selectOption(mode);
                await p.click('#random-payment-btn');
                assert.equal(await editor.locator('output').innerText(), '');
            }
            continue;
        }
        await amount.fill('16.90');
        for (const theme of ['light', 'dark']) {
            await p.selectOption('#theme-select', theme);
            await p.evaluate(
                () =>
                    new Promise((resolve) =>
                        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
                    ),
            );
            assert.equal(await amount.inputValue(), '16.90');
            assert.ok(await p.evaluate(() => document.querySelector('canvas').width > 500));
        }
    }
    assert.deepEqual(errors, []);
    const q = await openPage(b);
    // 同一组表单值分别从 Web 和无界面入口绘制，逐字节比较实际导出。
    await p.selectOption('#template-select', 'wechat-transfer-in');
    await p.waitForFunction(
        () => document.querySelector('#template-controls-container').getAttribute('aria-busy') === 'false',
    );
    const paired = generate(
        { template: 'wechat-transfer-in', theme: 'dark' },
        { appearance: { statusBar: { style: 'none' } } },
    );
    await p.selectOption('#statusbar-style-select', 'none');
    const web = await p.evaluate(({ controls }) => {
        for (const el of document.querySelectorAll('.control[data-id]')) {
            const k = el.dataset.id;
            if (controls[k] !== undefined && el.type !== 'file') el.value = controls[k];
        }
        document.querySelector('.control[data-id="amount"]').dispatchEvent(new Event('input'));
        return document.querySelector('canvas').toDataURL().split(',')[1];
    }, paired);
    const cli = await q.evaluate(async (j) => (await import('/js/render/capture.js')).capture(j), paired);
    assert.ok(web === cli.png, '相同输入下 Web 与 CLI 不一致');
    for (const id of ['wechat-transfer-in', 'wechat-payment-refunded', 'alipay-success']) {
        await p.selectOption('#template-select', id);
        await p.waitForFunction(
            () =>
                document.querySelector('#template-controls-container').getAttribute('aria-busy') === 'false',
        );
        await p.click('#random-payment-btn');
    }
    assert.deepEqual(errors, []);
    for (const template of Object.keys(templates)) {
        for (const theme of ['light', 'dark']) {
            const j = generate({
                template,
                theme,
                paymentMethod: '模拟储蓄卡',
                ...(template === 'alipay-success'
                    ? { amount: '16.90', discountCents: 200, paymentMethod: '花呗' }
                    : {}),
            });
            const a = await q.evaluate(async (j) => (await import('/js/render/capture.js')).capture(j), j);
            check({ ...a, business: j.business });
            const expected = template === 'alipay-success' ? '花呗' : '模拟储蓄卡';
            for (const v of a.display.transactions || [a.display])
                assert.ok(
                    v.paymentMethod?.includes(expected),
                    template + ' 未显示支付方式 ' + JSON.stringify(v.paymentMethod),
                );
            const img = sharp(Buffer.from(a.png, 'base64'));
            assert.equal((await img.metadata()).width, a.page.width);
            if (template === 'alipay-success' && theme === 'dark') {
                assert.equal(a.display.amount, '16.90');
                assert.ok(a.annotations.lines.some((l) => l.text === '平台立减'));
                const pixel = await img
                    .extract({ left: 18, top: 450, width: 1, height: 1 })
                    .removeAlpha()
                    .raw()
                    .toBuffer();
                assert.deepEqual([...pixel], [23, 119, 255]);
            }
            console.log(template, theme, a.annotations.lines.length);
        }
    }
} finally {
    await b.close();
}
