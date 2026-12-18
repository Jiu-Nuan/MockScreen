import { getStatusBarMetrics, drawStatusBarBackplate, drawStatusBar } from '../statusbar.js';
import { buildStatusIconAssets } from '../icon-library.js';
import { darkAsset, darkContext } from '../themes/index.js';
const cache = new Map();
export function foreground(template, override) {
    return { light: '#ffffff', dark: '#000000' }[override] || template.config.colors.statusBar;
}
export async function resources(template, override) {
    const suffix = foreground(template, override).toLowerCase() === '#000000' ? 'nighi' : '';
    const entries = { ...buildStatusIconAssets(suffix), ...template.assets };
    return Object.fromEntries(
        await Promise.all(
            Object.entries(entries).map(async ([key, path]) => {
                if (!cache.has(path))
                    cache.set(
                        path,
                        new Promise((resolve, reject) => {
                            const img = new Image();
                            img.onload = () => resolve(img);
                            img.onerror = () => {
                                cache.delete(path);
                                reject(Error(path));
                            };
                            img.src = new URL(path, new URL('../../', import.meta.url)).href;
                        }),
                    );
                let img = await cache.get(path);
                if (
                    template.theme === 'dark' &&
                    ['alipay-details', 'wechat-details'].includes(template.id) &&
                    /^(bg|billManagement|billService|reward)/.test(key)
                )
                    img = darkAsset(img);
                return [key, img];
            }),
        ),
    );
}
export function render(canvas, template, device, controls, assets, status, recorder) {
    const { config } = template;
    canvas.width = device.width;
    canvas.height = device.height;
    const ctx = canvas.getContext('2d');
    const dark =
        template.theme === 'dark' &&
        !template.taobao &&
        !template.pdd &&
        !template.douyin &&
        !template.feed &&
        !template.icbc &&
        !template.jd &&
        !template.bill &&
        template.id !== 'wechat-success';
    const paint = dark && template.id !== 'alipay-success' ? darkContext(ctx) : ctx;
    if (assets.bg) ctx.drawImage(assets.bg, 0, 0, canvas.width, canvas.height);
    else if (config.night) template.nightBackdrop(ctx, canvas.width, canvas.height);
    else if (template.drawBackdrop && !dark)
        template.drawBackdrop(ctx, canvas.width, canvas.height, template.theme);
    else {
        ctx.fillStyle = config.palette.surface;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (template.feed) status = { ...status, styleId: 'none' };
    const height = status.styleId === 'none' ? 0 : getStatusBarMetrics(device, status.styleId).height;
    drawStatusBarBackplate(ctx, assets.bg, device, height);
    drawStatusBar(ctx, {
        ...status,
        device,
        color: foreground(template, status.foreground),
        time: controls.time,
        battery: controls.battery,
        assets,
    });
    ctx.save();
    ctx.setTransform(device.width / config.canvasWidth, 0, 0, device.height / config.canvasHeight, 0, 0);
    const target = recorder ? recorder(paint, height) : paint;
    template.draw(target, config, controls, assets);
    ctx.restore();
}
