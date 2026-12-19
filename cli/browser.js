import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export const root = fileURLToPath(new URL('../', import.meta.url));
export function launch() {
    const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    return chromium.launch({
        timeout: 120000,
        // 固定 Canvas 光栅化后端，降低不同并发下细小字形和边缘像素漂移。
        args: process.env.MOCKSCREEN_SOFTWARE_CANVAS === '1' ? ['--disable-accelerated-2d-canvas'] : [],
        executablePath:
            process.env.MOCKSCREEN_BROWSER ||
            (!existsSync(chromium.executablePath()) && existsSync(chrome) ? chrome : undefined),
    });
}
export async function openPage(browser, web = false) {
    const page = await browser.newPage({ timezoneId: 'Asia/Shanghai', locale: 'zh-CN' });
    await page.route('**/*', (route) => {
        const { origin, pathname } = new URL(route.request().url());
        if (origin !== 'http://127.0.0.1') return route.abort();
        if (pathname === '/' && !web)
            return route.fulfill({
                contentType: 'text/html',
                body: '<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="/css/style.css"><canvas id="canvas"></canvas>',
            });
        const file = pathname === '/' ? 'index.html' : pathname.slice(1);
        if (!/^(index.html|(?:js|css|icons|fonts|templates)\/[\w.\/-]+)$/.test(file) || file.includes('..'))
            return route.abort();
        return route.fulfill({ path: root + file });
    });
    try {
        await page.goto('http://127.0.0.1/', { timeout: 120000 });
        await page.evaluate(async () => {
            for (const f of document.fonts) await f.load();
        });
        return page;
    } catch (e) {
        await page.close().catch(() => {});
        throw e;
    }
}
