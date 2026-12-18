import { launch, openPage } from '../cli/browser.js';
import { writeFileSync } from 'node:fs';
const browser = await launch();
try {
    const page = await openPage(browser, true);
    page.on('pageerror', console.error);
    for (const id of await page
        .locator('#template-select option')
        .evaluateAll((options) => options.map((o) => o.value))) {
        await page.selectOption('#template-select', id);
        await page.waitForFunction(
            () =>
                document.querySelector('#template-controls-container').getAttribute('aria-busy') === 'false',
        );
        const png = await page.evaluate(() => document.querySelector('canvas').toDataURL().split(',')[1]);
        writeFileSync(process.argv[2] + '/' + id + '.png', Buffer.from(png, 'base64'));
    }
} finally {
    await browser.close();
}
