import { taobaoPrice as price, cardHeight } from '../../../js/apps/taobao/business.js';
import { price as fixed } from '../../../js/core/order.js';
export function draw(ctx, config, c) {
    const b = c.data;
    if (!b) return;
    const dark = config.theme === 'dark';
    const [bg, card, ink, muted, soft, orange, pale, green, line] = dark
        ? ['#20242e', '#11141b', '#f5f6fa', '#9195a3', '#20242e', '#ff863d', '#312219', '#63b680', '#2b303a']
        : ['#f4f5f7', '#ffffff', '#191b2a', '#8d919d', '#f5f6f8', '#ec7025', '#fff0e6', '#52a775', '#efeff1'];
    function box(x, y, w, h, color, r = 0, outline = false) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx[outline ? 'stroke' : 'fill']();
    }
    function path(d, color = ink, width = 4) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(new Path2D(d));
    }
    function text(value, x, y, size = 32, color = ink, key = null, max = 840, align = 'left', bold = false) {
        if (!value) return 0;
        ctx.font = (bold ? 'bold ' : '') + size + 'px PingFang';
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        let s = String(value);
        if (ctx.measureText(s).width > max) {
            s = '';
            for (const ch of value) {
                if (ctx.measureText(s + ch + '…').width > max) break;
                s += ch;
            }
            s += '…';
        }
        ctx.fillText(s, x, y, undefined, key);
        return ctx.measureText(s).width;
    }
    function button(label, x, y, w, accent = false, solid = false) {
        box(x, y, w, 79, solid ? '#ee752a' : accent ? pale : soft, 13);
        text(label, x + w / 2, y + 39, 32, solid ? 'white' : accent ? orange : ink, null, w - 12, 'center');
    }
    function art(key, x, y, w) {
        const [symbol, color] = {
            soil: ['🪴', '#bdc5ac'],
            laptop: ['💻', '#e0e1e4'],
            pot: ['🍲', '#b9492c'],
            burger: ['🍔', '#eea13b'],
            drink: ['🥤', '#b0e4d9'],
            noodles: ['🍜', '#ae774d'],
            toy: ['🧸', '#f0cddd'],
            bag: ['🛍️', '#cce6f3'],
        }[key];
        const g = ctx.createLinearGradient(x, y, x + w, y + w);
        g.addColorStop(0, color);
        g.addColorStop(1, '#fff1cf');
        box(x, y, w, w, g, 13);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = Math.floor(w * 0.7) + 'px system-ui';
        ctx.fillText(symbol, x + w / 2, y + w * 0.52);
        ctx.restore();
        ctx.ignoreRegion?.('synthetic_product', x, y, w, w);
    }
    const field = (t, k, role = k) => ({
        key: b.transactions ? 'transactions.' + t.id + '.' + k : k,
        value: t[k],
        role,
        ...(b.transactions ? { transactionId: t.id } : {}),
    });
    function back() {
        path('M61 138L45 154L61 170M46 154H81');
        for (let i = 0; i < 3; i++) box(841 + 17 * i, 149, 9, 9, ink, 5);
        box(864, 105, 46, 40, orange, 22);
        text('3', 887, 125, 23, 'white', null, 40, 'center');
    }
    function list() {
        box(0, 92, 920, 210, card);
        back();
        box(126, 111, 499, 88, soft, 23);
        box(151, 142, 25, 25, muted, 13, true);
        path('M173 164l7 7', muted, 3);
        text('搜索订单', 195, 155, 32, muted);
        path('M665 124H698L687 143V154M665 124L677 143V154');
        for (let i = 0; i < 4; i++)
            box(761 + (i % 2) * 19, 121 + Math.floor(i / 2) * 19, 14, 14, ink, 3, true);
        text('筛选', 657, 180, 24);
        text('管理', 754, 180, 24);
        const active = b.listType === 'flash';
        text('闪购', 38, 256, 31, active ? orange : ink);
        ['全部订单', '待付款', '待发货', '待收货', '待评价'].forEach((s, i) => {
            const x = i ? 311 + (i - 1) * 164 : 118,
                w = i ? 145 : 175;
            box(x, 223, w, 66, !i && !active ? pale : soft, 13);
            text(s, x + w / 2, 255, 30, !i && !active ? orange : ink, null, 160, 'center');
        });
        if (b.banner) {
            box(0, 302, 920, 253, card);
            text('闪购用户都在搜', 34, 335, 35);
            text('查看全部  ›', 311, 335, 30, muted);
            for (const [i, s] of ['日用好物', '夏日饮品'].entries()) {
                const x = 39 + 427 * i;
                box(x, 391, 408, 124, soft, 14);
                art(i ? 'drink' : 'bag', x, 391, 124);
                text(s, x + 146, 429);
                text(i ? '回头客5000+' : '已售1万+', x + 146, 483, 28, orange);
            }
        }
        let y = b.banner ? 575 : 308;
        for (const t of b.transactions) {
            const h = cardHeight(t),
                flash = t.kind === 'flash',
                closed = t.state === 'closed';
            ctx.beginRecord?.(t.id, 0, y, 920, h);
            box(0, y, 920, h, card);
            let x = 39;
            if (flash) {
                box(39, y + 23, 139, 44, orange, 8);
                text('闪购  ♨', 49, y + 45, 30, 'white', null, 120, 'left', true);
                x = 196;
            }
            const mw = text(
                t.merchant,
                x,
                y + 45,
                35,
                ink,
                field(t, 'merchant', 'transaction_title'),
                t.branch ? 325 : 505,
            );
            text(
                t.branch + ' ›',
                x + mw + 14,
                y + 45,
                32,
                muted,
                t.branch ? field(t, 'branch') : null,
                704 - x - mw,
            );
            text(t.status, 880, y + 46, 34, orange, field(t, 'status'), 178, 'right');
            if (t.storeState) text('门店  ' + t.storeState, 40, y + 114, 28, muted, field(t, 'storeState'));
            const top = y + 103 + (t.storeState ? 60 : 0);
            art(t.asset, 39, top, 219);
            if (t.extraAsset) {
                art(t.extraAsset, 277, top, 219);
                text(
                    '共' + t.itemCount + '件',
                    880,
                    top + 110,
                    31,
                    muted,
                    field(t, 'itemCount'),
                    230,
                    'right',
                );
            } else {
                const width = text(
                    price(t.unitCents),
                    880,
                    top + 18,
                    37,
                    ink,
                    field(t, 'unitCents', 'unit_price'),
                    250,
                    'right',
                );
                text(t.product, 287, top + 18, 32, ink, field(t, 'product'), 572 - width);
                text(t.spec, 287, top + 76, 29, muted, field(t, 'spec'), 449);
                text('×' + t.quantity, 880, top + 76, 29, muted, field(t, 'quantity'), 110, 'right');
                text(
                    flash ? '食品安全理赔  慢必赔' : '退货宝   15天价保   假一赔四',
                    288,
                    top + 128,
                    27,
                    green,
                );
            }
            const by = y + h - 105;
            const w = text(
                price(t.amountCents),
                881,
                by - 61,
                36,
                ink,
                field(t, 'amountCents', closed ? 'amount_due' : 'paid_amount'),
                250,
                'right',
                true,
            );
            text(closed ? '应付款' : '实付款', 872 - w, by - 61, 28, ink, null, 100, 'right');
            const date = t.createdAt.slice(5, 10).replace('-', '.');
            text(
                date + ' ｜ 共' + t.itemCount + '件' + (flash ? '(含包装/配送费)' : ''),
                779 - w,
                by - 61,
                26,
                muted,
                field(t, 'createdAt', 'order_date'),
                500 - w,
                'right',
            );
            if (t.showMethod) text(t.paymentMethod, 39, by + 39, 27, muted, field(t, 'paymentMethod'), 412);
            button('删除订单', 488, by, 186);
            button('查看订单', 694, by, 187, true);
            y += h + 20;
        }
    }
    function flash(t) {
        const closed = t.state === 'closed',
            dy = closed ? -49 : 0;
        box(0, 95, 920, 510 + dy, card);
        back();
        text('客服', 745, 176, 23);
        path('M749 144a19 19 0 1 1 38 0M749 136v13M787 136v13');
        text(t.status, 40, 268, 56, ink, 'status', 780, 'left', true);
        if (closed) text('抱歉，我们会努力改进', 40, 371, 47, ink, null, 800, 'left', true);
        else {
            text(
                '送至  示例商圈 · 虚构配送点（请放置于指定位置）',
                40,
                378,
                31,
                ink,
                null,
                t.proof ? 707 : 825,
            );
            text('匿名用户  000****0000', 114, 428, 31);
            if (t.proof) {
                box(783, 355, 98, 98, soft, 14);
                text('示意图', 795, 402, 24, muted);
            }
        }
        const center = t.invoice && !closed ? 244 : 460;
        text(closed ? '☎' : '◉', center, 511 + dy, 36, ink, null, 90, 'center');
        text(closed ? '电话商家' : '联系商家', center, 558 + dy, 29, ink, null, 220, 'center');
        if (t.invoice && !closed) {
            text('▤', 675, 511, 36);
            text('开发票', 675, 558, 29, ink, null, 180, 'center');
        }
        const g = ctx.createLinearGradient(0, 623 + dy, 0, 772 + dy);
        g.addColorStop(0, pale);
        g.addColorStop(1, card);
        box(0, 623 + dy, 920, 376, g);
        text('淘金币福利', 40, 677 + dy, 39, ink, null, 550, 'left', true);
        ['toy', 'laptop', 'bag', 'drink'].forEach((asset, i) => {
            const x = 40 + i * 215;
            art(asset, x, 720 + dy, 195);
            box(x, 878 + dy, 152, 36, pale, 6);
            text('可抵' + ['1.2', '12.5', '3.9', '0.6'][i] + '元', x + 8, 896 + dy, 23, orange);
            text(
                ['¥128.50', '¥3299.00', '¥56.80', '¥12.50'][i],
                x + 4,
                947 + dy,
                31,
                orange,
                { key: 'offer.' + i, role: 'promotion_price' },
                196,
                'left',
                true,
            );
        });
        box(0, 1018 + dy, 920, 984 - dy, card);
        text('闪购', 39, 1066 + dy, 34, orange);
        text(t.merchant + '  ›', 126, 1066 + dy, 34, ink, 'merchant', 630, 'left', true);
        art(t.asset, 39, 1124 + dy, 99);
        if (t.extraAsset) art(t.extraAsset, 150, 1124 + dy, 99);
        text('共' + t.itemCount + '件', 880, 1172 + dy, 29, muted, 'itemCount', 200, 'right');
        text('价格明细 ﹀', 39, 1283 + dy, 34);
        const width = text(
            '实付 ' + price(t.amountCents),
            880,
            1283 + dy,
            37,
            ink,
            field(t, 'amountCents', closed ? 'cancelled_display' : 'paid_amount'),
            318,
            'right',
            true,
        );
        text(
            '总优惠 ' + price(t.discountCents),
            856 - width,
            1283 + dy,
            35,
            '#ea5c4f',
            field(t, 'discountCents', 'discount_amount'),
            317,
            'right',
        );
        box(39, 1345 + dy, 842, 1, line);
        function row(name, value, y, k) {
            text(name, 39, y + dy, 31, muted);
            text(value, 881, y + dy, 31, ink, k, 638, 'right');
        }
        row('收货信息', '示例商圈  虚构配送点（指定位置）', 1407);
        row('', '匿名用户  000****0000', 1450);
        row('备注', '按需提供餐具', 1534);
        if (!closed)
            row('发票', t.invoice ? '未添加开票信息  ›' : '本店支持纸质发票，请联系商户获取  ›', 1617);
        row('订单号', t.orderNo + ' ｜ 复制', closed ? 1617 : 1700, 'orderNo');
        row('送达时间', '尽快送达', closed ? 1700 : 1783);
        row('下单时间', t.createdAt, closed ? 1783 : 1866, 'createdAt');
        row('支付方式', t.paymentMethod, closed ? 1866 : 1949, 'paymentMethod');
        if (closed) text('订单信息 ︿', 40, 1934, 35);
    }
    function shop(t) {
        const closed = t.state === 'closed',
            dy = closed ? 17 : 0;
        path('M56 152L39 169L56 186');
        text('•••', 838, 168, 28);
        text(t.status, 460, 169 - dy, 48, ink, 'status', 690, 'center', true);
        if (closed) text('其他', 460, 208, 31, ink, null, 200, 'center');
        box(20, 226 + dy, 880, 178, card, 16);
        text('◉', 52, 290 + dy, 32);
        if (!closed) text('已签收', 107, 290, 35, green);
        text('示例小区 · 模拟收货地址', closed ? 107 : 227, 290 + dy, 35);
        text('匿名用户   000****0000   号码保护中', 107, 347 + dy, 30, muted);
        box(0, 423 + dy, 920, closed ? 712 : 596, card);
        art(t.asset, 39, 457 + dy, 84);
        text(t.merchant, 147, 475 + dy, 35, ink, 'merchant', 543, 'left', true);
        text('进店逛逛 ›', 720, 496 + dy, 30, muted);
        text('店铺好评率高，客服快速回复', 147, 526 + dy, 28, muted);
        box(39, 571 + dy, 842, 1, line);
        art(t.asset, 39, 602 + dy, 206);
        const w = text(price(t.unitCents), 880, 628 + dy, 32, muted, 'unitCents', 235, 'right');
        text(t.product, 275, 626 + dy, 32, ink, 'product', 583 - w, 'left', true);
        text(t.spec, 275, 683 + dy, 29, muted, 'spec', 468);
        text('×' + t.quantity, 880, 683 + dy, 30, muted, 'quantity', 120, 'right');
        text('退货宝   假一赔十   极速退款  ›', 273, 733 + dy, 26, green);
        text(
            '实付价 ' + price(t.priceCents) + '  价格明细 ›',
            275,
            787 + dy,
            31,
            orange,
            field(t, 'priceCents', 'item_offer'),
            580,
        );
        if (closed) {
            text('商品总价  共' + t.quantity + '件', 39, 898, 34);
            text(price(t.grossCents), 881, 898, 39, ink, 'grossCents', 350, 'right');
            box(39, 952, 842, 1, line);
            text('平台优惠  官方限时补贴', 39, 1007, 31);
            text('−' + price(t.discountCents), 881, 1007, 36, orange, 'discountCents', 350, 'right');
            text('应付款', 39, 1099, 35);
            text(
                price(t.amountCents),
                865,
                1099,
                42,
                ink,
                field(t, 'amountCents', 'amount_due'),
                420,
                'right',
            );
        } else {
            ['闲鱼转卖', '申请售后', '加入购物车'].forEach((v, i) =>
                button(v, 263 + i * 211, 822, 196, i === 2),
            );
            text('共减' + price(t.discountCents), 46, 963, 37, orange, 'discountCents');
            text(
                '合计' + price(t.amountCents),
                880,
                963,
                41,
                ink,
                field(t, 'amountCents', 'paid_amount'),
                440,
                'right',
                true,
            );
        }
        const start = closed ? 1171 : 1039;
        box(0, start, 920, 1858 - start, card);
        text('订单信息', 39, start + 49, 35, ink, null, 270, 'left', true);
        text(t.orderNo + ' ｜ 复制', 880, start + 49, 31, muted, 'orderNo', 600, 'right');
        function row(name, value, y, key) {
            text(name, 39, y, 32);
            text(value, 880, y, 31, muted, key, 625, 'right');
        }
        row(closed ? '拟用方式' : '支付方式', t.paymentMethod, start + 132, 'paymentMethod');
        if (t.expanded) {
            row('收货信息', '匿名用户  000****0000  示例收货点', start + 208);
            if (closed)
                row(
                    '分期付款',
                    t.installments > 1
                        ? '分期金额 ' + fixed(t.amountCents) + '，' + t.installments + '期'
                        : '未分期',
                    1448,
                    t.installments > 1 ? 'installments' : null,
                );
            else row('天猫积分', '获得积分  ›', 1379);
            row('交易号', t.tradeNo, closed ? 1554 : 1463, 'tradeNo');
            row('创建时间', t.createdAt, closed ? 1637 : 1546, 'createdAt');
            if (!closed) {
                row('付款时间', t.paidAt, 1629, 'paidAt');
                row('发货时间', t.shippedAt, 1712, 'shippedAt');
            }
            row(
                closed ? '关闭时间' : '成交时间',
                closed ? t.cancelledAt : t.completedAt,
                closed ? 1720 : 1795,
                closed ? 'cancelledAt' : 'completedAt',
            );
        }
        box(0, 1858, 920, 144, card);
        box(0, 1858, 920, 1, line);
        text('客服', 39, 1946, 25, orange);
        if (!closed) {
            button('申请开票', 188, 1881, 211);
            button('闲鱼转卖', 418, 1881, 211);
        }
        button(closed ? '删除订单' : '加入购物车', 679, 1881, 211, false, true);
    }
    if (b.transactions) list();
    else if (b.kind === 'flash') flash(b);
    else shop(b);
    box(0, 2002, 920, 46, dark ? '#000' : card);
    box(313, 2019, 294, 12, '#888', 6);
}
