import { cardHeight } from '../../../js/apps/douyin/business.js';
import { price } from '../../../js/core/order.js';
export function draw(ctx, config, c) {
    const b = c.data;
    if (!b) return;
    const dark = config.theme === 'dark';
    const [bg, card, ink, sub, soft, pink, rose, blue] = dark
        ? ['#101115', '#1d1e24', '#f3f3f6', '#a3a4af', '#2c2e35', '#ff627e', '#43252f', '#8bc6ff']
        : ['#f6f7fb', '#fff', '#191922', '#959599', '#f3f3f4', '#ef405b', '#fff3f5', '#539aca'];
    function rect(x, y, w, h, r, color, stroke = false) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        stroke ? ctx.stroke() : ctx.fill();
    }
    function path(d, color = ink, w = 4, fill = false) {
        ctx.strokeStyle = ctx.fillStyle = color;
        ctx.lineWidth = w;
        ctx[fill ? 'fill' : 'stroke'](new Path2D(d));
    }
    function text(v, x, y, size = 32, color = ink, key = null, align = 'left', max = 810, bold = false) {
        if (!v) return 0;
        ctx.font = (bold ? 'bold ' : '') + size + 'px PingFang';
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        let s = String(v);
        if (ctx.measureText(s).width > max) {
            let short = '';
            for (const ch of s) {
                if (ctx.measureText(short + ch + '…').width > max) break;
                short += ch;
            }
            s = short + '…';
        }
        ctx.fillText(s, x, y, undefined, key);
        return ctx.measureText(s).width;
    }
    function art(key, x, y, w, h = w) {
        const [emoji, label, from, to] = {
            coffee: ['☕', '果咖随心选', '#f6d8ad', '#fffaf1'],
            noodles: ['🍜', '招牌拌面', '#683b23', '#e9ba81'],
            fitness: ['🏋️', '单次体验卡', '#19a5ef', '#bef4ff'],
            fries: ['🍟', '分享套餐', '#a2673d', '#efbe75'],
            coat: ['🧥', '冬日系列', '#f9f6f3', '#dedada'],
            shoe: ['👟', '运动系列', '#9c715a', '#ead8c6'],
            snack: ['🍗', '香烤组合', '#964236', '#e3b267'],
        }[key];
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, from);
        g.addColorStop(1, to);
        rect(x, y, w, h, w * 0.12, g);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#543626';
        ctx.font = 'bold ' + Math.floor(w * 0.127) + 'px PingFang';
        ctx.fillText(label, x + w / 2, y + h * 0.18);
        ctx.font = Math.floor(h * 0.54) + 'px system-ui';
        ctx.fillText(emoji, x + w / 2, y + h * 0.61);
        ctx.restore();
    }
    function pill(s, x, y, w = 196, h = 88, active = false, solid = false) {
        rect(x, y, w, h, solid ? 20 : h / 2, solid ? pink : active ? rose : soft);
        text(s, x + w / 2, y + h / 2, 33, solid ? 'white' : active ? pink : ink, null, 'center');
    }
    function buttons(items, y, right = 871) {
        items
            .slice()
            .reverse()
            .forEach((s, i) => pill(s, right - 196 - i * 210, y, 196, 88, i === 0));
    }
    function tags(items, x, y, max = 820) {
        for (const s of items) {
            const w = [...s].length * 25 + 15;
            if (x + w > max) break;
            rect(x, y, w, 36, 5, blue + '66', true);
            text(s, x + 7, y + 18, 24, blue);
            x += w + 7;
        }
    }
    const link = (t, k, role = k) => ({
        key: b.transactions ? 'transactions.' + t.id + '.' + k : k,
        value: t[k],
        role,
        ...(b.transactions ? { transactionId: t.id } : {}),
    });
    const status = (t) => link(t, 'status', 'order_status');
    const primary = (t) =>
        link(
            t,
            'amountCents',
            t.state === 'closed'
                ? 'amount_due'
                : b.transactions && t.kind === 'group' && t.state !== 'used'
                  ? 'order_total'
                  : 'paid_amount',
        );
    const short = (n) => price(n).replace(/(\.\d)0$/, '$1');
    function list() {
        rect(0, 100, 920, 298, 0, card);
        rect(109, 118, 603, 87, 44, bg);
        rect(138, 147, 28, 28, 14, sub, true);
        path('M161 171l9 9', sub, 3);
        text('商品名/订单号/快递单号', 182, 160, 36, sub);
        path('M753 135l14 -8l14 8v16l-14 9l-14 -9zM753 135l14 8l14 -8M767 143v16', ink, 3);
        text('包裹', 766, 180, 24, sub, null, 'center');
        text('工具', 855, 180, 24, sub, null, 'center');
        for (const [x, key, s] of [
            [40, 'all', '全部订单'],
            [238, 'mall', '商城'],
            [360, 'group', '团购'],
            [483, 'service', '服务'],
        ]) {
            const chosen = b.listType === key;
            const w = text(s, x, 264, 36, chosen ? ink : sub, null, 'left', 200, chosen);
            if (chosen) rect(x + w / 2 - 20, 297, 40, 5, 3, pink);
        }
        let x = 30;
        for (const [i, s] of ['全部', '待支付', '待发货', '待收货/使用', '售后'].entries()) {
            const w = [125, 158, 158, 240, 125][i];
            pill(s, x, 319, w, 69, i === 0);
            x += w + 20;
        }
        let y = 410;
        for (const t of b.transactions) {
            const h = cardHeight(t),
                mall = t.kind === 'mall',
                ref = t.state === 'refunded',
                closed = t.state === 'closed';
            ctx.beginRecord?.(t.id, 20, y, 880, h);
            rect(20, y, 880, h, 33, card);
            if (t.recommended) text('◉  好物分享官推荐  ›', 49, y + 24, 27, sub);
            const top = y + (t.recommended ? 24 : 0);
            const mw = text(
                t.merchant,
                48,
                top + 52,
                34,
                ink,
                link(t, 'merchant', 'transaction_title'),
                'left',
                645 - (t.flagship ? 140 : 0) - (t.live ? 115 : 0),
            );
            let badge = 58 + mw;
            if (t.flagship) {
                rect(badge, top + 33, 126, 35, 6, '#44271c');
                text('抖音旗舰', badge + 9, top + 51, 26, '#ffe7cf');
                badge += 138;
            }
            if (t.live) {
                text('▥ 直播中', badge, top + 52, 24, pink);
                badge += 110;
            }
            text('›', badge, top + 51, 35, sub);
            text(t.status, 871, top + 52, 33, t.state === 'used' ? pink : sub, status(t), 'right');
            art(t.asset, 49, top + 108, 221);
            const pw = text(
                price(t.unitCents),
                871,
                top + 132,
                34,
                ink,
                link(t, 'unitCents', 'unit_price'),
                'right',
                270,
                true,
            );
            text(t.product, 295, top + 132, 36, ink, link(t, 'product'), 'left', 560 - pw);
            text('x' + t.quantity, 871, top + 183, 29, sub, link(t, 'quantity'), 'right');
            const k = mall || t.state === 'used' ? 'spec' : ref ? 'validUntil' : 'usedAt';
            text(
                k === 'spec'
                    ? t.spec
                    : (ref ? '有效期至' : '消费时间') + t[k].slice(0, 10).replaceAll('-', '.'),
                295,
                top + 182,
                29,
                sub,
                link(t, k),
                'left',
                476,
            );
            tags(
                mall
                    ? ['7天无理由退货']
                    : ref
                      ? ['全周可用', '免预约', '随时退', '过期退']
                      : ['可在线点单', '全周可用'],
                295,
                top + 214,
            );
            if (t.showMethod)
                text(
                    t.paymentMethod,
                    295,
                    top + 306,
                    26,
                    sub,
                    link(t, 'paymentMethod', 'payment_method'),
                    'left',
                    260,
                );
            const w = text(price(t.amountCents), 871, top + 306, 41, ink, primary(t), 'right', 320, true);
            text(
                closed ? '应付' : mall || t.state === 'used' ? '实付' : '合计',
                860 - w,
                top + 308,
                29,
                ink,
                null,
                'right',
            );
            if (t.rating) {
                rect(49, top + 350, 823, 90, 20, bg);
                text('体验如何，评价一下', 70, top + 395, 29);
                text('★ ★ ★ ★ ★', 846, top + 395, 42, sub + '77', null, 'right');
            }
            buttons(
                ref
                    ? ['删除订单', '退款详情', '再来一单']
                    : closed
                      ? ['删除订单', '再买一单']
                      : mall
                        ? ['申请售后', '追加评价', '再买一单']
                        : ['删除订单', '再来一单', '去评价'],
                y + h - 117,
            );
            y += h + 20;
        }
    }
    function mall(t) {
        const closed = t.state === 'closed';
        rect(0, 100, 920, 200, 0, card);
        text(t.status, 460, closed ? 132 : 156, 41, ink, status(t), 'center', 550, true);
        if (closed) text('取消原因：其他理由', 460, 184, 28, sub, null, 'center');
        rect(20, 222, 880, 198, 34, card);
        text(closed ? '⌖  模拟收货地址' : '☑  已签收  ｜  模拟收货地址', 52, 269, 34);
        for (const [x, w] of [
            [122, 220],
            [360, 174],
            [557, 208],
        ])
            rect(x, 306, w, 27, 4, sub + '44');
        text('匿名用户    000****0000    号码保护中', 110, 369, 27, sub);
        const shift = t.recommended ? 66 : 0;
        rect(20, 440, 880, closed ? 1150 : 1400, 34, card);
        if (t.recommended) text('◉  好物分享官推荐  ›', 49, 488, 29, sub);
        const mw = text(t.merchant, 52, 496 + shift, 36, ink, 'merchant', 'left', 620);
        if (t.flagship) {
            rect(62 + mw, 478 + shift, 126, 35, 6, '#44271c');
            text('抖音旗舰', 70 + mw, 496 + shift, 26, '#ffe7cf');
        }
        art(t.asset, 51, 551 + shift, 196);
        const w = text(
            price(t.unitCents),
            869,
            576 + shift,
            36,
            ink,
            link(t, 'unitCents', 'unit_price'),
            'right',
            280,
            true,
        );
        text(t.product, 268, 576 + shift, 35, ink, 'product', 'left', 586 - w);
        text(t.spec, 268, 636 + shift, 30, sub, 'spec', 'left', 476);
        text('x' + t.quantity, 869, 636 + shift, 29, sub, 'quantity', 'right');
        tags(['7天无理由退货'], 268, 691 + shift);
        buttons(closed ? ['再买一单'] : ['再来一单', '申请售后'], 776 + shift);
        let y = 916 + shift;
        function row(label, value, key, strong = false) {
            text(label, 52, y, 29, sub);
            text(
                value,
                868,
                y,
                strong ? 41 : 30,
                strong ? ink : key?.key ? ink : sub,
                key,
                'right',
                600,
                strong,
            );
            y += 63;
        }
        row('商品总价', price(t.grossCents), link(t, 'grossCents', 'goods_total'));
        row('订单运费', price(t.shippingCents), link(t, 'shippingCents', 'shipping'));
        row(
            closed ? '平台优惠' : '店铺优惠',
            '−' + price(t.discountCents),
            link(t, 'discountCents', 'discount_amount'),
        );
        row(closed ? '应付' : '实付', price(t.amountCents), primary(t), true);
        rect(52, y - 20, 816, 1, 0, soft);
        y += 22;
        row('订单编号', t.orderNo + ' ｜ 复制', 'orderNo');
        row('交易快照', '发生争议时可作为判断依据  ›', null);
        if (!t.expanded && t.showMethod)
            row(closed ? '拟用方式' : '支付方式', t.paymentMethod, 'paymentMethod');
        if (t.expanded) {
            if (t.paymentMethod)
                row(closed ? '拟用方式' : '支付方式', t.paymentMethod + ' ›', 'paymentMethod');
            for (const [key, label] of Object.entries({
                createdAt: '下单时间',
                cancelledAt: '订单取消时间',
                paidAt: '付款时间',
                shippedAt: '发货时间',
                completedAt: '成交时间',
            }))
                if (t[key]) row(label, t[key], key);
        }
        row('更多信息', t.expanded ? '收起 ︿' : '展开 ﹀', null);
        rect(52, y - 22, 816, 1, 0, soft);
        text('◉ 联系商家', 460, y + 32, 34, ink, null, 'center');
        if (y < 1610) {
            rect(20, y + 89, 880, 20, 0, bg);
            text('服务保障', 52, y + 166, 35);
            text('含号码保护等3项服务  ﹀', 856, y + 166, 30, sub, null, 'right');
            rect(20, y + 224, 880, 20, 0, bg);
            art('snack', 20, y + 244, 430, 160);
            art('shoe', 470, y + 244, 430, 160);
        }
        rect(0, 1860, 920, 142, 0, card);
        buttons(closed ? ['删除订单', '再买一单'] : ['删除订单', '追加评价', '再买一单'], 1881, 890);
    }
    function group(t) {
        const refund = t.state === 'refunded',
            sheet = t.sheet !== 'none';
        text(
            refund ? '退款成功' : t.state === 'used' ? '已使用' : '交易成功',
            111,
            147,
            49,
            ink,
            'status',
            'left',
            600,
            true,
        );
        text(refund ? '钱款已退回' : '感谢购买，期待再次光临', 111, 209, 30, sub);
        text('客服', 860, 174, 22, sub, null, 'center');
        rect(28, 259, 864, refund ? 277 : 312, 31, card);
        art(t.asset, 57, 288, 150);
        const title = [...t.product];
        const limit = t.unitCents >= 100000 ? 10 : 12;
        text(title.slice(0, limit).join(''), 237, 312, 36, ink, 'product', 'left', 465, true);
        if (title.length > limit)
            text(title.slice(limit).join(''), 237, 363, 36, ink, 'product', 'left', 465, true);
        text(short(t.unitCents), 862, 314, 30, sub, link(t, 'unitCents', 'unit_price'), 'right');
        text('x' + t.quantity, 862, 368, 30, sub, 'quantity', 'right');
        if (!sheet && t.showMethod) text(t.paymentMethod, 237, 419, 26, sub, 'paymentMethod', 'left', 316);
        const w = text(short(t.amountCents), 823, 419, 33, ink, primary(t), 'right');
        text('实付', 812 - w, 419, 27, ink, null, 'right');
        text('›', 845, 419, 37, sub);
        if (refund) {
            text('全周可用 · 免预约 · 随时退 · 过期退', 57, 486, 30);
            rect(28, 555, 864, 108, 30, card);
            text('退款记录', 57, 607, 36, ink);
            text('已退款1次  ›', 850, 607, 30, sub, null, 'right');
        } else {
            rect(38, 467, 844, 75, 15, rose);
            text('核销抽奖', 58, 505, 30, pink);
            text('核销后可参与抽奖  ›', 210, 505, 29);
            rect(28, 590, 864, 250, 30, card);
            text('评价一下，帮助商家做得更好', 57, 636, 35);
            text('写评价最高得10元券', 57, 680, 28, pink);
            text('♥    ♥    ♥    ♥    ♥', 460, 747, 65, sub + '66', null, 'center');
        }
        let y = refund ? 682 : 859;
        rect(28, y, 864, refund ? 260 : 545, 30, card);
        text('适用门店', 57, y + 53, 35);
        art(t.asset, 57, y + 99, 137);
        text(t.merchant, 220, y + 126, 33, ink, 'merchant', 'left', 469, true);
        text('休息中   请确认后前往', 220, y + 170, 28, sub);
        text('附近门店   示例商业街', 220, y + 211, 28, pink);
        text('➤     ☎', 736, y + 143, 32);
        if (!refund)
            for (let i = 0; i < 4; i++) {
                const x = 56 + 207 * i;
                art('coffee', x, 1132, 192, 148);
                text(['果茶任选', '招牌拿铁', '杨枝甘露', '美式双杯'][i], x, 1315, 29);
                text(['¥8.60', '¥9.20', '¥7.50', '¥6.80'][i], x, 1360, 30, pink, {
                    key: 'offers.' + i,
                    role: 'promotion_price',
                });
            }
        const top = t.sheet === 'refund' ? 1360 : 1398;
        if (!sheet || refund) {
            y = refund ? 962 : 1424;
            rect(28, y, 864, refund ? 145 : 194, 30, card);
            text('交易快照   可作为交易争执的判断依据', 57, y + 48, 30, sub);
            if (!refund) text('使用情况   已使用' + t.quantity + '份', 57, y + 96, 30, sub);
            text('订单详情', 57, y + (refund ? 96 : 145), 30, sub);
            text('订单号:' + t.orderNo + ' · 复制', 209, y + (refund ? 96 : 145), 29, ink, 'orderNo');
            text('更多 ›', 763, y + (refund ? 96 : 145), 29, sub);
            for (let i = 0; i < (sheet ? 1 : refund ? 3 : 1); i++) {
                const py = (refund ? 1126 : 1638) + i * 220;
                rect(28, py, 864, 220, 25, card);
                art(i === 1 ? 'fitness' : t.asset, 57, py + 34, 181);
                text(
                    i === 1 ? '运动体验卡' : '精选推荐 ｜ ' + t.product,
                    268,
                    py + 60,
                    31,
                    ink,
                    null,
                    'left',
                    565,
                );
                tags(['随时退', '免预约', '全周可用'], 268, py + 99);
                text(['¥29.90', '¥129.00', '¥24.50'][i], 268, py + 173, 37, pink, {
                    key: 'recommendation.' + i,
                    role: 'promotion_price',
                });
                pill('抢购', 713, py + 137, 151, 66, true, true);
            }
        }
        if (sheet) {
            rect(0, 0, 920, 2048, 0, '#0008');
            rect(0, top, 920, 2048 - top, [30, 30, 0, 0], bg);
            text(t.sheet === 'refund' ? '详情' : '订单信息', 29, top + 60, 39);
            pill('×', 825, top + 28, 66, 66);
            rect(29, top + 122, 862, t.sheet === 'refund' ? 484 : 344, 28, card);
            let py = top + 172;
            function item(label, v, key, step = 49) {
                text(label, 58, py, 30, sub);
                const width = text(v, 208, py, 30, ink, key, 'left', 630);
                if (key === 'coupon') rect(208, py, width, 2, 0, ink);
                py += step;
            }
            if (t.sheet === 'refund') {
                text('退款成功', 58, py, 36);
                text('退款详情  ›', 854, py, 30, sub, null, 'right');
                py += 74;
                item('退款份数', t.quantity + '份', 'quantityRefunded', 76);
                item('退款金额', short(t.refundCents), link(t, 'refundCents', 'refund_amount'), 76);
                item('退款方式', t.paymentMethod, 'paymentMethod', 76);
                item('到账时间', t.refundedAt.slice(0, 16).replaceAll('-', '.'), 'refundedAt', 76);
                item('券       号', t.coupon, 'coupon');
            } else {
                item('订单编号', t.orderNo + ' · 复制', 'orderNo');
                item('交易快照', '可作为交易争执的判断依据', null);
                item('购买份数', t.quantity + '份', 'purchaseQuantity');
                item('下单时间', t.createdAt, 'createdAt');
                item('手机号码', '000****0000', null);
                item('支付方式', t.paymentMethod, 'paymentMethod');
            }
        } else {
            rect(0, 1860, 920, 142, 0, card);
            if (!refund) {
                pill('开发票', 190, 1875, 221, 98);
                pill('再来一单', 430, 1875, 221, 98);
            }
            pill(refund ? '再来一单' : '去评价', 670, 1875, 221, 98, true, true);
        }
    }
    if (b.transactions) list();
    else if (b.kind === 'mall') mall(b);
    else group(b);
    path('M64 135L44 154L64 174');
    if (b.transactions || b.kind === 'mall')
        for (let i = 0; i < 4; i++)
            rect(842 + Math.floor(i / 2) * 22, 135 + (i % 2) * 23, 16, 16, 4, ink, true);
    rect(0, 2002, 920, 46, 0, b.kind === 'mall' ? '#000' : bg);
    rect(310, 2019, 294, 12, 6, '#888');
}
