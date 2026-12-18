import { themed } from '../themes/index.js';
import { resources, render } from './renderer.js';
import { getDeviceById } from '../devices.js';
import { templates } from '../core/registry.js';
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
    if (template.bill) display.title = annotations.lines[0]?.text;
    const b = job.business;
    if (['transfer_in', 'redpacket_received'].includes(b.eventKind) && display.status) {
        const method = b.destination;
        const [id] = annotations.fieldLinks.status;
        annotations.fieldLinks.paymentMethod = [id];
        display.paymentMethod = method;
        annotations.entities.push({
            type: 'PAYMENT_METHOD',
            lineId: id,
            start: 3,
            end: 3 + [...method].length,
            text: method,
        });
    }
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
                ...(template.taobao || template.pdd || template.douyin
                    ? {
                          product: get('product'),
                          unitPrice: get('unitCents'),
                          spec: get('spec'),
                          usedAt: get('usedAt'),
                          validUntil: get('validUntil'),
                      }
                    : {}),
                ...(template.feed ? { account: get('account') } : {}),
                ...(template.icbc
                    ? {
                          balance: get('balanceCents'),
                          card: get('card'),
                          venue: get('venue') ?? get('counterparty'),
                          excluded: get('excluded'),
                      }
                    : {}),
                amount: get('amountCents'),
                category: get('category'),
                createdAt: get('createdAt'),
                quantity: get('quantity'),
                status: get('status') || get('billMonth'),
            };
        });
        display.months = b.months.map((m) => ({
            month: m.month,
            ...(template.icbc || (template.feed && !b.messages)
                ? { title: display['months.' + m.month + '.month'] }
                : {}),
            expense: display['months.' + m.month + '.expenseCents'],
            income: display['months.' + m.month + '.incomeCents'],
        }));
        // 同日只绘制一次日期，后续交易引用原行，不重复制造 OCR 文本。
        if (template.feed && !b.messages) {
            for (const [i, row] of annotations.rows.entries()) {
                const date = b.transactions[i].createdAt.slice(0, 10);
                row.dateLineIds = annotations.fieldLinks['days.' + date];
            }
        }
        if (template.icbc) {
            let dateLineIds;
            for (const [i, row] of annotations.rows.entries()) {
                const lines = annotations.lines.filter((l) => l.transactionId === row.transactionId);
                const day = lines.filter((l) => ['day', 'weekday'].includes(l.role));
                if (day.length) dateLineIds = day.map((l) => l.id);
                row.dateLineIds = dateLineIds;
                display.transactions[i].createdAt = lines.find((l) => l.role === 'transaction_time').text;
            }
        }
        for (const key of Object.keys(display)) if (key.includes('.')) delete display[key];
    }
    if (!list && !display.amount) throw Error('缺少主金额 ' + id);
    const { platform, themes } = templates[id];
    return {
        png: canvas.toDataURL().split(',')[1],
        annotations,
        display,
        page: {
            template: id,
            platform,
            theme,
            kind: list ? 'transaction_list' : 'detail',
            ...(template.taobao || template.pdd || template.douyin
                ? {
                      pageIndex: job.pageIndex,
                      pageCount: job.pageCount,
                      view: list ? 'orders' : b.kind,
                      sheet: b.sheet,
                  }
                : {}),
            ...(template.feed
                ? {
                      pageIndex: job.pageIndex,
                      pageCount: job.pageCount,
                      view: b.messages ? 'messages' : 'records',
                  }
                : {}),
            ...(template.icbc
                ? { pageIndex: job.pageIndex, pageCount: job.pageCount, headerStyle: b.headerStyle }
                : {}),
            ...(template.jd
                ? { survey: controls.survey, pageIndex: job.pageIndex, pageCount: job.pageCount }
                : {}),
            calibration:
                (template.taobao &&
                    ((list && b.transactions.some((t) => t.kind === 'shopping')) ||
                        (!list && theme === 'dark' && b.state === 'closed'))) ||
                (template.jd &&
                    (['mixed', 'refund'].includes(b.listType) ||
                        b.eventKind === 'preauth_release' ||
                        b.eventKind === 'preauth_capture' ||
                        (b.eventKind === 'refund' && b.expanded) ||
                        b.ordersExpanded))
                    ? 'derived'
                    : themes[theme],
            device,
            width: canvas.width,
            height: canvas.height,
            status: { ...status, time: controls.time, battery: controls.battery },
        },
    };
}
