import { themed } from '../themes/index.js';
import { resources, render } from './renderer.js';
import { getDeviceById } from '../devices.js';
import { apps, templates, loadTemplate } from '../core/registry.js';
// 行框使用实际字形度量，先处理 maxWidth 压缩，再转换到物理像素。
function record(ctx, job, assets, height, result) {
    const { width, height: H } = ctx.canvas;
    const { business: b } = job;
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
        if (box[0] >= box[2] || box[1] >= box[3]) {
            if (field) throw Error('必填字段超出画布 ' + field);
            return;
        }
        const id = 'line-' + (lines.length + 1);
        const meta = field?.key ? field : {};
        field = meta.key ?? field;
        const owner = meta.transactionId
            ? { transactionId: meta.transactionId }
            : meta.month
              ? { month: meta.month }
              : {};
        const role = meta.role || (field === 'amountCents' ? 'primary_amount' : field || 'text');
        const line = {
            id,
            text,
            box,
            role,
            ...owner,
            clipped,
            font: ctx.font,
            align: ctx.textAlign,
            baseline: ctx.textBaseline,
        };
        if (clipped) {
            ignoredRegions.push({ box, role: 'clipped' });
            if (field) throw Error('字段裁剪 ' + field);
            return;
        }
        lines.push(line);
        if (meta.transactionId) result.rows.at(-1).lineIds.push(id);
        if (!field) return;
        (fieldLinks[field] ??= []).push(id);
        const token = field.endsWith('Cents')
            ? text.match(/[\d,]+(?:\.\d{1,2})?/)?.[0]
            : text.includes(meta.value ?? b[field])
              ? String(meta.value ?? b[field])
              : text;
        if (!token) return;
        const start = [...text.slice(0, text.indexOf(token))].length;
        const type = field.endsWith('Cents')
            ? 'AMOUNT'
            : field.endsWith('At')
              ? 'TIME'
              : field
                    .split('.')
                    .at(-1)
                    .replace(/([A-Z])/g, '_$1')
                    .toUpperCase();
        entities.push({
            type,
            ...owner,
            role,
            lineId: id,
            start,
            end: start + [...token].length,
            text: token,
            ...(type === 'AMOUNT' ? { valueCents: meta.value ?? b[field] } : {}),
        });
        if ((field === 'amountCents' || field.endsWith('.amountCents')) && /^[+−-]/.test(text))
            entities.push({ type: 'DIRECTION', ...owner, lineId: id, start: 0, end: 1, text: text[0] });
    }
    return new Proxy(ctx, {
        get(t, k) {
            if (k === 'beginRecord')
                return (transactionId, ...rect) =>
                    (result.rows ??= []).push({ transactionId, box: bounds(...rect).box, lineIds: [] });
            if (k === 'ignoreRegion')
                return (role, ...rect) => ignoredRegions.push({ role, box: bounds(...rect).box });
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
    const { template: base } = await loadTemplate(id);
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
    if (template.bill) display.title = annotations.lines[0]?.text;
    const b = job.business;
    const { platform, themes } = templates[id];
    const app = apps[platform],
        captureApp = app?.capture || {};
    const list = !!b.transactions;
    if (list) {
        display.visibleExpenseCents = b.transactions.reduce(
            (n, t) => n + t.summaryContribution.expenseCents,
            0,
        );
        display.visibleIncomeCents = b.transactions.reduce(
            (n, t) => n + t.summaryContribution.incomeCents,
            0,
        );
        display.visibleTransactionCount = b.transactions.length;
        display.remainingTransactionCount = b.remaining;
        display.transactions = b.transactions.map((t) => {
            const get = (k) => display['transactions.' + t.id + '.' + k];
            return {
                id: t.id,
                paymentMethod: get('paymentMethod'),
                title: get('merchant') ?? get('summary') ?? get('product'),
                ...(captureApp.transaction?.(t, get) || {}),
                amount: get('amountCents'),
                category: get('category'),
                createdAt: get('createdAt'),
                quantity: get('quantity'),
                status: get('status') || get('billMonth'),
            };
        });
        display.months = b.months.map((m) => {
            const get = (k) => display['months.' + m.month + '.' + k];
            return {
                month: m.month,
                ...(captureApp.month?.(m, b, get) || {}),
                expense: get('expenseCents'),
                income: get('incomeCents'),
            };
        });
        captureApp.after?.({ b, display, annotations, template, id, theme });
        for (const key of Object.keys(display)) if (key.includes('.')) delete display[key];
    } else {
        captureApp.after?.({ b, display, annotations, template, id, theme });
    }
    if (!list && !display.amount) throw Error('缺少主金额 ' + id);
    const extraPage = captureApp.page?.({ b, controls, job, list, id, template }) || {};
    const calibration =
        captureApp.calibration?.({ b, job, list, theme, themes, id, template, controls }) || themes[theme];
    return {
        png: canvas.toDataURL().split(',')[1],
        annotations,
        display,
        page: {
            template: id,
            platform,
            theme,
            kind: list ? 'transaction_list' : 'detail',
            ...extraPage,
            calibration,
            device,
            width: canvas.width,
            height: canvas.height,
            status: { ...status, time: controls.time, battery: controls.battery },
        },
    };
}
