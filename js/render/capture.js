import { themed } from '../themes/index.js';
import { resources, render } from './renderer.js';
import { getDeviceById } from '../devices.js';
import { templates } from '../core/registry.js';
// 行框使用实际字形度量，先处理 maxWidth 压缩，再转换到物理像素。
function record(ctx, job, assets, height, result) {
    const { width, height: H } = ctx.canvas;
    const { business: b, controls: c } = job;
    const { lines, entities, fieldLinks, ignoredRegions } = result;
    if (height) ignoredRegions.push({ role: 'statusBar', box: [0, 0, width, height] });
    if (assets.bg)
        ignoredRegions.push({ role: 'staticBackground', layer: 'background', box: [0, 0, width, H] });
    function bounds(x, y, w, h) {
        const m = ctx.getTransform();
        const pts = [
            [x, y],
            [x + w, y],
            [x, y + h],
            [x + w, y + h],
        ].map(([x, y]) => m.transformPoint({ x, y }));
        const xs = pts.map((p) => p.x),
            ys = pts.map((p) => p.y);
        const raw = [
            Math.floor(Math.min(...xs)),
            Math.floor(Math.min(...ys)),
            Math.ceil(Math.max(...xs)),
            Math.ceil(Math.max(...ys)),
        ];
        const box = [Math.max(0, raw[0]), Math.max(0, raw[1]), Math.min(width, raw[2]), Math.min(H, raw[3])];
        return { box, clipped: raw.some((v, i) => v !== box[i]) };
    }
    function drawImage(img, ...args) {
        ctx.drawImage(img, ...args);
        const [x, y, w = img.width, h = img.height] = args.length === 8 ? args.slice(4) : args;
        const { box } = bounds(x, y, w, h);
        if (box[0] < box[2] && box[1] < box[3])
            ignoredRegions.push({ role: img === assets.currency ? 'currencyIcon' : 'asset', box });
    }
    function fillText(value, x, y, max, field) {
        const text = String(value ?? '');
        if (!text.trim()) return;
        ctx.fillText(text, x, y, max);
        const m = ctx.measureText(text),
            scale = Math.min(1, (max ?? Infinity) / m.width);
        const { box, clipped } = bounds(
            x - m.actualBoundingBoxLeft * scale,
            y - m.actualBoundingBoxAscent,
            (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * scale,
            m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
        );
        if (box[0] >= box[2] || box[1] >= box[3]) return;
        if (field === undefined) {
            field = Object.keys(b).find((k) => typeof b[k] === 'string' && b[k] === text);
            if (/^\d{4}[-年/]/.test(text)) field = 'paidAt';
            const n = text.replace(/,/g, '').match(/\d+\.\d{2}/);
            if (n && !field)
                field =
                    !fieldLinks.amountCents && Math.round(Number(n[0]) * 100) === b.amountCents
                        ? 'amountCents'
                        : text.includes('优惠') || text.includes('立减') || text.includes('-')
                          ? 'discountCents'
                          : 'grossCents';
            if (!field && text.length > 1)
                field = ['product', 'merchantFullName', 'transactionId', 'merchantId', 'paymentMethod'].find(
                    (k) => b[k]?.includes(text),
                );
        }
        const id = 'line-' + (lines.length + 1);
        const role = field === 'amountCents' ? 'primary_amount' : field || 'text';
        const line = {
            id,
            text,
            box,
            role,
            clipped,
            font: ctx.font,
            align: ctx.textAlign,
            baseline: ctx.textBaseline,
        };
        if (clipped) {
            ignoredRegions.push({ box, role: 'clipped' });
            if (field === 'amountCents') throw Error('主金额裁剪');
            return;
        }
        lines.push(line);
        if (!field) return;
        (fieldLinks[field] ??= []).push(id);
        const token = field.endsWith('Cents')
            ? text.match(/[\d,]+\.\d{2}/)?.[0]
            : text.includes(b[field])
              ? String(b[field])
              : text;
        if (!token) return;
        const start = [...text.slice(0, text.indexOf(token))].length;
        const type = field.endsWith('Cents')
            ? 'AMOUNT'
            : field.endsWith('At')
              ? 'TIME'
              : field.replace(/([A-Z])/g, '_$1').toUpperCase();
        entities.push({
            type,
            lineId: id,
            start,
            end: start + [...token].length,
            text: token,
            ...(type === 'AMOUNT' ? { valueCents: b[field] } : {}),
        });
        if (field === 'amountCents' && /^[+−-]/.test(text))
            entities.push({ type: 'DIRECTION', lineId: id, start: 0, end: 1, text: text[0] });
    }
    return new Proxy(ctx, {
        get(t, k) {
            if (k === 'fillText') return fillText;
            if (k === 'drawImage') return drawImage;
            const v = t[k];
            return typeof v === 'function' ? v.bind(t) : v;
        },
        set(t, k, v) {
            t[k] = v;
            return true;
        },
    });
}
export async function capture(job) {
    const { template: id, theme, controls, device, status } = job;
    const { template: base } = await import('../../templates/' + id + '/main.js');
    const template = themed(base, id, theme);
    const assets = await resources(template, status.foreground);
    const canvas = document.querySelector('canvas');
    const annotations = { coverage: 'partial', lines: [], entities: [], fieldLinks: {}, ignoredRegions: [] };
    render(canvas, template, getDeviceById(device), controls, assets, status, (ctx, h) =>
        record(ctx, job, assets, h, annotations),
    );
    const display = {};
    for (const [key, ids] of Object.entries(annotations.fieldLinks))
        display[key === 'amountCents' ? 'amount' : key] = ids
            .map((id) => annotations.lines.find((l) => l.id === id).text)
            .join('\n');
    if (!display.amount) throw Error('缺少主金额 ' + id);
    const { platform, themes } = templates[id];
    return {
        png: canvas.toDataURL().split(',')[1],
        annotations,
        display,
        page: {
            template: id,
            platform,
            theme,
            calibration: themes[theme],
            device,
            width: canvas.width,
            height: canvas.height,
            status,
        },
    };
}
