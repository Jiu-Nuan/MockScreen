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
        const amount = p.locator('.control[data-id="amount"]');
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
    for (const template of Object.keys(templates)) {
        for (const theme of ['light', 'dark']) {
            const j = generate({
                template,
                theme,
                ...(template === 'alipay-success'
                    ? { amount: '16.90', discountCents: 200, paymentMethod: '花呗' }
                    : {}),
            });
            const a = await q.evaluate(async (j) => (await import('/js/render/capture.js')).capture(j), j);
            check({ ...a, business: j.business });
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
