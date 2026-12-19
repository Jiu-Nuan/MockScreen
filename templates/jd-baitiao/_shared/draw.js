import { amountRole } from '../../../js/apps/jd-baitiao/business.js';
import { amountText, money } from '../../../js/core/money.js';
export const assets = { jd: 'icons/domestic/jd.jpg' };
for (const key of ['plus', 'delivery', 'repay', 'dog', 'member', 'meal', 'headphones', 'mask'])
    assets[key] = 'templates/jd-baitiao/_shared/icons/' + key + '.png';
const colors = {
    light: ['#f4f3f8', '#fff', '#000', '#999', '#bdbdbd', '#eee', '#df575a', '#5d9989', '#000'],
    dark: ['#111216', '#1c1d22', '#e8e8ea', '#999ba3', '#737680', '#303138', '#ff7277', '#76bba7', '#f2f2f4'],
};
export function draw(ctx, config, c, a) {
    const b = c.data;
    if (!b) return;
    const [bg, card, main, sub, hint, line, red, green, ink] = colors[config.jdTheme];
    const box = (x, y, w, h, r, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
    };
    function path(d, color, width = 4) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(new Path2D(d));
    }
    function arrow(x, y, down = false) {
        ctx.save();
        ctx.translate(x, y);
        if (down) ctx.rotate(Math.PI / 2);
        path('M0 -14L14 0L0 14', hint, 3);
        ctx.restore();
    }
    function text(
        value,
        x,
        y,
        size = 40,
        color = main,
        field = null,
        align = 'left',
        max = 1080,
        bold = false,
    ) {
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.font = (bold ? 'bold ' : '') + size + 'px PingFang';
        ctx.fillStyle = color;
        let str = String(value);
        if (ctx.measureText(str).width > max) {
            let short = '';
            for (const ch of str) {
                if (ctx.measureText(short + ch + '…').width > max) break;
                short += ch;
            }
            str = short + '…';
        }
        ctx.fillText(str, x, y, undefined, field);
        return ctx.measureText(str).width;
    }
    function image(img, x, y, w, r = w / 2) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, w, w, r);
        ctx.clip();
        ctx.drawImage(img, x, y, w, w);
        ctx.restore();
    }
    function icon(t, x, y, w) {
        const k = t.eventKind;
        if (k === 'refund') {
            box(x, y, w, w, w / 2, '#626beb');
            text('退', x + w / 2, y + w / 2, 0.46 * w, 'white', null, 'center');
            return;
        }
        image(
            k.startsWith('preauth')
                ? a.plus
                : k === 'repayment'
                  ? a.repay
                  : t.channel === 'delivery'
                    ? a.delivery
                    : a.dog,
            x,
            y,
            w,
        );
    }
    function dashed(y) {
        ctx.setLineDash([12, 9]);
        path('M38 ' + y + 'H1162', line, 2);
        ctx.setLineDash([]);
    }
    function list() {
        let index = 0,
            last;
        for (const m of b.months) {
            const y = m.y;
            last = y + m.height;
            box(38, y, 1124, m.height, 12, card);
            const prefix = 'months.' + m.month + '.';
            const same = m.month.slice(0, 4) === b.referenceDate.slice(0, 4);
            const month = same ? String(+m.month.slice(5)) : m.month.replace('-', '.');
            let x = 83 + text(month, 83, y + 90, same ? 66 : 40, main, prefix + 'month');
            if (same) x += text('月', x, y + 96, 42);
            ctx.fillStyle = sub;
            ctx.fill(new Path2D('M' + (x + 20) + ' ' + (y + 90) + 'h22l-11 12z'));
            x = 83;
            for (const [key, name] of [
                ['expenseCents', '支出'],
                ['incomeCents', '收入'],
            ]) {
                x +=
                    text(name + '¥' + money(m[key]), x, y + 189, 38, sub, {
                        key: prefix + key,
                        role: key === 'expenseCents' ? 'monthly_expense' : 'monthly_income',
                        value: m[key],
                        month: m.month,
                    }) + 38;
            }
            text('ⓘ', x - 23, y + 189, 36, sub);
            dashed(y + 268);
            for (let i = 0; i < m.visibleCount; i++) {
                const t = b.transactions[index++],
                    top = y + 268 + i * 314,
                    k = t.eventKind;
                if (i) box(178, top, 984, 2, 0, line);
                // 右对齐锚点为 1124，Windows 数字字形的实际墨迹可能向右伸出数像素。
                ctx.beginRecord?.(t.id, 76, top, 1054, 314);
                const link = (key, role) => ({
                    key: 'transactions.' + t.id + '.' + key,
                    transactionId: t.id,
                    role,
                    value: t[key],
                });
                icon(t, 76, top + 59, 102);
                const status = {
                    repayment: '已还款至' + t.billMonth.slice(-2) + '月账单',
                    preauth_freeze: '服务到期后扣款',
                    refund: '退款成功',
                }[k];
                const w = text(
                    amountText(t),
                    1124,
                    top + 88,
                    46,
                    ink,
                    link('amountCents', amountRole(k) || 'transaction_amount'),
                    'right',
                    550,
                    true,
                );
                const sw = status
                    ? text(
                          status,
                          1124,
                          top + 164,
                          37,
                          red,
                          link(k === 'repayment' ? 'billMonth' : 'status', 'row_status'),
                          'right',
                      )
                    : 0;
                const prefixText =
                    { refund: '退款-', preauth_freeze: '冻结-', preauth_release: '解冻-' }[k] || '';
                text(
                    prefixText + t.product,
                    217,
                    top + 89,
                    47,
                    main,
                    link('product', 'transaction_title'),
                    'left',
                    865 - Math.max(w, sw),
                );
                text(t.category, 217, top + 164, 37, sub, link('category', 'category'), 'left', 865 - sw);
                if (t.paymentMethod)
                    text(
                        t.paymentMethod,
                        1124,
                        top + 232,
                        34,
                        sub,
                        link('paymentMethod', 'payment_method'),
                        'right',
                        430,
                    );
                const date = t.createdAt.slice(5, 16);
                const dateW = text(date, 217, top + 232, 38, sub, link('createdAt', 'transaction_time'));
                if (k === 'purchase')
                    text(
                        '共' + t.quantity + '件',
                        230 + dateW,
                        top + 232,
                        37,
                        sub,
                        link('quantity', 'quantity'),
                    );
            }
        }
        if (!b.remaining && last + 120 < 2608)
            text('没有更多数据了', 600, last + 76, 36, hint, null, 'center');
    }
    function details() {
        const k = b.eventKind,
            purchase = ['purchase', 'preauth_capture'].includes(k),
            refund = k === 'refund',
            repay = k === 'repayment',
            hold = !purchase && !refund && !repay;
        // 先测量字段区高度，再将下方服务卡片定位到实际内容之后。
        const ops = [];
        let y = 840;
        function row(label, value, key, opts = {}) {
            const at = y;
            ctx.font = '40px PingFang';
            const lines = [''];
            for (const ch of String(value)) {
                if (ctx.measureText(lines.at(-1) + ch).width > 706) lines.push('');
                lines[lines.length - 1] += ch;
            }
            ops.push(() => {
                text(label, 90, at, 40, sub);
                for (const [i, v] of lines.entries()) {
                    if (opts.pill) {
                        box(390, at - 38, 518, 76, 38, config.jdTheme === 'dark' ? '#42272c' : '#fff0f1');
                        box(416, at - 18, 31, 36, 5, red);
                    }
                    const x = opts.pill ? 467 : 390;
                    const width = text(v, x, at + i * 60, 40, opts.red ? red : main, key);
                    if (opts.arrow && i === lines.length - 1) arrow(x + width + 18, at + i * 60);
                }
                if (opts.note) text(opts.note, 390, at + 60, 36, sub, opts.noteField);
            });
            y += 107 + (lines.length - 1) * 60 + (opts.note ? 57 : 0);
        }
        if (b.discountCents)
            row(
                '支付立减',
                '-' + money(b.discountCents),
                { key: 'discountCents', role: 'discount_amount', value: b.discountCents },
                { red: true },
            );
        if (hold) {
            row('冻结方式', b.paymentMethod, 'paymentMethod', { arrow: true });
            row('创建时间', b.createdAt, 'createdAt');
            row('预计扣款时间', b.expectedDate, 'expectedDate');
            row('订单编号', b.transactionId, 'transactionId');
        } else if (refund) {
            row('关联记录', '查看原支付账单', null, { arrow: true });
            y += 70;
            row('退款说明', '退款-' + b.product, 'product');
            row('退款至', b.paymentMethod, 'paymentMethod', { arrow: true });
            row('创建时间', b.createdAt, 'createdAt');
        } else {
            if (repay) {
                row('交易说明', '白条主动还款', 'product');
                row('还款详情', '已还款至' + b.billMonth.slice(-2) + '月账单', 'billMonth', { arrow: true });
            }
            row('支付方式', b.paymentMethod, 'paymentMethod', {
                arrow: true,
                note: b.passwordless ? '本单使用小额免密' : null,
            });
            if (purchase)
                row(
                    '入账情况',
                    b.installments > 1
                        ? '分期入账(分' + b.installments + '期)'
                        : '已计入' + b.billMonth.slice(-2) + '月账单(未分期)',
                    b.installments > 1 ? 'installments' : 'billMonth',
                    {
                        arrow: true,
                        note:
                            b.installments === 1
                                ? '还款日' + b.dueDate.slice(5, 7) + '月' + b.dueDate.slice(-2) + '日'
                                : null,
                        noteField: 'dueDate',
                    },
                );
            if (purchase || b.expanded) row('创建时间', b.createdAt, 'createdAt');
            if (purchase && b.expanded && b.cashbackCents)
                row(
                    '支付返利',
                    b.cashbackCents / 100 + '元返利红包已到账',
                    { key: 'cashbackCents', role: 'cashback_amount', value: b.cashbackCents },
                    { pill: true, arrow: true },
                );
            if (purchase && (b.expanded || b.channel === 'delivery'))
                row('服务类型', b.serviceType, 'serviceType');
            if (purchase && b.expanded) row('服务方', b.provider, 'provider');
            if (repay && b.expanded) {
                const top = y;
                ops.push(() => {
                    text('交易进度', 90, top, 40, sub);
                    box(412, top, 3, 154, 0, green);
                    ['支付成功', '还款成功'].forEach((v, i) => {
                        const py = top + i * 154;
                        box(390, py - 24, 48, 48, 24, green);
                        box(393, py - 21, 42, 42, 21, card);
                        path('M404 ' + py + 'l7 7l13 -14', green);
                        text(v, 458, py);
                        text(b.createdAt, 458, py + 55, 38, hint, 'createdAt');
                    });
                });
                y += 313;
            }
        }
        if (!hold && b.expanded) {
            row(purchase ? '总订单编号' : '订单编号', b.transactionId, 'transactionId');
            row('商户单号', b.merchantId, 'merchantId');
        }
        if (!hold && !b.expanded) {
            const at = y + 16;
            ops.push(() => {
                text('更多', 580, at, 40, sub, null, 'center');
                arrow(645, at, true);
            });
            y += 100;
        }
        const end =
            y - 24 + (!hold && !b.expanded ? 26 : 0) + (purchase && b.expanded && b.cashbackCents ? 18 : 0);
        box(38, 340, 1124, end - 340, 26, card);
        ctx.fillStyle = card;
        ctx.fill(new Path2D('M455 342C520 342 509 273 600 273C691 273 680 342 745 342Z'));
        icon(b, 534, 298, 131);
        text(b.merchant, 600, 499, 44, main, 'merchant', 'center', 1030);
        text(
            amountText(b),
            600,
            608,
            94,
            ink,
            { key: 'amountCents', role: amountRole(k) || 'primary_amount', value: b.amountCents },
            'center',
            1060,
            true,
        );
        const w = text(b.status, refund ? 584 : 600, 732, 44, main, 'status', 'center');
        if (refund) {
            arrow(600 + w / 2, 732);
            dashed(930);
        }
        ops.forEach((fn) => fn());
        y = end + 32;
        if (purchase || hold) {
            const orders = hold
                ? [{ product: (k === 'preauth_release' ? '解冻-' : '冻结-') + b.product }]
                : b.orders;
            const shown = b.ordersExpanded ? orders : orders.slice(0, 1);
            const h =
                (hold ? 352 : 358) + (shown.length - 1) * 184 + (shown.length < orders.length ? 148 : 0);
            box(38, y, 1124, h, 26, card);
            text('服务详情', 90, y + 76, 44);
            text(
                hold ? '预授权列表' : '共' + orders.length + '笔订单',
                hold ? 1076 : 1110,
                y + 76,
                40,
                sub,
                null,
                'right',
            );
            if (hold) arrow(1094, y + 76);
            for (const [i, o] of shown.entries()) {
                const top = y + 154 + 184 * i;
                if (top + 141 > 2608) break;
                const pic = hold
                    ? a.member
                    : c.thumbnail ||
                      (/口罩/.test(o.product)
                          ? a.mask
                          : /耳机/.test(o.product)
                            ? a.headphones
                            : /套餐|牛肉|面条|炒饭/.test(o.product)
                              ? a.meal
                              : a.jd);
                image(pic, 89, top, hold ? 160 : 141, 14);
                text(
                    o.product,
                    hold ? 282 : 262,
                    top + 52,
                    40,
                    main,
                    hold ? 'product' : 'orders.' + i + '.product',
                    'left',
                    760,
                );
                if (!hold)
                    text(
                        '共' + o.quantity + '件｜完成｜订单编号：' + o.orderId,
                        262,
                        top + 120,
                        33,
                        sub,
                        'orders.' + i + '.orderId',
                        'left',
                        820,
                    );
                arrow(1094, top + 81);
            }
            if (shown.length < orders.length && y + h < 2608) {
                text('更多', 580, y + h - 82, 40, sub, null, 'center');
                arrow(645, y + h - 82, true);
            }
            y += h + 32;
        }
        box(38, y, 1124, b.showInvoice ? 520 : 404, 26, card);
        text('其他服务', 90, y + 76, 44);
        const links = ['查看常见问题', '对此账单有疑问'];
        if (b.showInvoice) links.push('查看发票');
        links.forEach((v, i) => {
            const py = y + 190 + i * 116;
            if (py < 2580) {
                text(v, 90, py);
                arrow(1094, py);
            }
        });
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 1200, 2610);
    ctx.clip();
    path('M79 174L54 200L79 225', main, 6);
    text(b.transactions ? '账单' : '账单详情', 600, 200, 50, main, null, 'center');
    if (b.transactions) list();
    else details();
    ctx.restore();
    box(0, 2610, 1200, 60, 0, bg);
    box(404, 2629, 384, 15, 8, '#929196');
    if (c.survey) {
        box(1133, 2053, 88, 333, 16, '#9898a2');
        path('M1151 2102l3 -10l18 -18l7 7l-18 18zM1150 2108h34', 'white', 3);
        [...'调研问卷×'].forEach((v, i) => text(v, 1166, 2152 + i * 51, 35, 'white', null, 'center'));
        ctx.ignoreRegion?.('survey', 1133, 2053, 67, 333);
    }
}
export const backdrop = (ctx, w, h, theme) => {
    ctx.fillStyle = colors[theme][0];
    ctx.fillRect(0, 0, w, h);
};
