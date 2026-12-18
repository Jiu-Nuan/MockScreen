export const palettes = {
    light: {
        background: '#ededed',
        surface: '#ffffff',
        primary: '#191919',
        secondary: '#707070',
        hint: '#ababab',
        divider: '#e5e5e5',
        link: '#576b95',
        refund: '#fa5151',
        statusBar: '#000000',
    },
    dark: {
        background: '#111111',
        surface: '#191919',
        primary: '#d1d1d1',
        secondary: '#898989',
        hint: '#555555',
        divider: '#303030',
        link: '#7d90a9',
        refund: '#fa5151',
        statusBar: '#ffffff',
    },
};
export function themed(base, id, theme) {
    const config = structuredClone(base.config),
        assets = { ...base.assets };
    config.palette = palettes[theme];
    config.theme=theme;
    if(base.jd) config.jdTheme=theme;
    config.colors = {
        ...config.colors,
        statusBar: theme === 'dark' ? '#ffffff' : config.colors?.statusBar || '#000000',
    };
    if (theme === 'dark' && id === 'wechat-success') {
        for (const key in assets)
            assets[key] = assets[key].replace('wechat-success/', 'wechat-success-night/');
        Object.assign(config.mainContent, { amountY: 705, currencyFont: '100px "AlipayNumber"' });
        config.notification.amountColor = '#9e9e9e';
        Object.assign(config.colors, { mainText: '#9e9e9e', amountColor: '#ffffff', subText: '#9e9e9e' });
    }
    if (theme === 'dark' && id === 'alipay-success') {
        delete assets.bg;
        Object.assign(config, { canvasWidth: 1206, canvasHeight: 2622, night: true });
        Object.assign(config.paymentInfo, {
            amountY: 458,
            amountFont: '142px AlipayNumber',
            detailsAnchorY: 756,
            detailsRightX: 1134,
        });
    }
    return { ...base, config, assets, id, theme };
}
// 仅重绘旧模板的中性色背景和控件，保留彩色品牌、头像及营销图。
const converted = new WeakMap();
export function darkAsset(image) {
    if (converted.has(image)) return converted.get(image);
    const c = document.createElement('canvas');
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, c.width, c.height),
        d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
        const v = d[i];
        if (Math.max(v, d[i + 1], d[i + 2]) - Math.min(v, d[i + 1], d[i + 2]) > 13) continue;
        d[i] = d[i + 1] = d[i + 2] = v > 238 ? Math.max(17, v - 230) : Math.max(35, 209 - v * 0.68);
    }
    ctx.putImageData(pixels, 0, 0);
    converted.set(image, c);
    return c;
}
export function darkContext(ctx) {
    return new Proxy(ctx, {
        get(target, key) {
            const value = target[key];
            return typeof value === 'function' ? value.bind(target) : value;
        },
        set(target, key, value) {
            if (['fillStyle', 'strokeStyle'].includes(key) && /^#[a-f\d]{6}$/i.test(value)) {
                const [r, g, b] = value
                    .slice(1)
                    .match(/../g)
                    .map((x) => parseInt(x, 16));
                if (Math.max(r, g, b) - Math.min(r, g, b) < 21)
                    value = r > 235 ? '#202020' : r > 180 ? '#414141' : r > 100 ? '#999999' : '#d1d1d1';
            }
            target[key] = value;
            return true;
        },
    });
}
