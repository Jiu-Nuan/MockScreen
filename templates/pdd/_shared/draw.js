import { height, pddPrice } from '../../../js/apps/pdd/business.js';
import { price } from '../../../js/core/order.js';
export function draw(ctx, config, c) {
    const b = c.data;
    if (!b) return;
    const dark = config.theme === 'dark';
    const [card, bg, ink, sub, muted, red, green, border] = dark
        ? ['#1b1c20', '#101114', '#efefef', '#c6c6c9', '#999ba4', '#ff7064', '#85ce67', '#383a40']
        : ['#ffffff', '#f5f5f5', '#222222', '#606060', '#999999', '#cd3529', '#59a93c', '#e8e8e8'];
    function box(x, y, w, h, color, r = 0, stroke = false) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx[stroke ? 'stroke' : 'fill']();
    }
    function path(d, color, width = 3, fill = false) {
        ctx.strokeStyle = ctx.fillStyle = color;
        ctx.lineWidth = width;
        ctx[fill ? 'fill' : 'stroke'](new Path2D(d));
    }
    function text(v, x, y, size = 32, color = ink, key = null, max = 850, align = 'left', bold = false) {
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.font = (bold ? 'bold ' : '') + size + 'px PingFang';
        ctx.fillStyle = color;
        let s = String(v);
        if (ctx.measureText(s).width > max) {
            s = '';
            for (const ch of String(v)) {
                if (ctx.measureText(s + ch + '…').width > max) break;
                s += ch;
            }
            s += '…';
        }
        ctx.fillText(s, x, y, undefined, key);
        return ctx.measureText(s).width;
    }
    function lines(s, x, y, w, size, color, key) {
        let a = '';
        for (const ch of s) {
            if (ctx.measureText(a + ch).width > w) break;
            a += ch;
        }
        text(a, x, y, size, color, key, w);
        if (a.length < s.length) text(s.slice(a.length), x, y + size + 10, size, color, key, w);
    }
    function button(label, x, y, w, active = false, filled = false) {
        box(x, y, w, 74, filled ? red : active ? red : muted, 8, !filled);
        text(label, x + w / 2, y + 37, 34, filled ? 'white' : active ? red : ink, null, 220, 'center');
    }
    function badge(label, x, y, color, size = 27) {
        const w = [...label].length * size + 16;
        box(x, y - 19, w, 37, color, 4);
        text(label, x + 8, y, size, 'white');
        return w + 8;
    }
    function art(asset, x, y, size) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size / 200, size / 200);
        const g = ctx.createLinearGradient(0, 0, 180, 200);
        g.addColorStop(0, '#f6f4f3');
        g.addColorStop(1, '#dadde4');
        box(0, 0, 200, 200, g, 4);
        if (asset === 'spray') {
            box(0, 165, 200, 35, '#d6b493');
            path(
                'M76 79L76 98Q48 112 51 156Q52 181 99 181Q145 181 145 156Q147 112 119 98L119 79Z',
                '#b8c9d67a',
                2,
                true,
            );
            path(
                'M76 79L76 98Q48 112 51 156Q52 181 99 181Q145 181 145 156Q147 112 119 98L119 79Z',
                '#757a85',
                2,
            );
            box(78, 64, 41, 27, '#26242b', 4);
            path('M61 51L120 27L139 38L139 48L108 56L104 73L89 73L83 54Z', '#15141c', 2, true);
            path('M114 50L130 76', '#292831', 6);
            path('M94 90L101 166', '#fff', 3);
        } else if (asset === 'dryer') {
            box(0, 0, 200, 200, '#fae5e0');
            box(0, 153, 200, 47, '#d23d33');
            box(104, 65, 24, 90, '#c9cacf', 8);
            box(110, 69, 14, 80, '#fafafa', 6);
            box(72, 42, 83, 50, '#fefefe', 18);
            for (const [r, col] of [
                [27, '#c0c1c6'],
                [21, '#767982'],
                [14, '#484952'],
                [8, '#adaeb7'],
            ])
                box(124 - r, 67 - r, 2 * r, 2 * r, col, r);
            path('M116 151V200', '#777', 3);
        } else if (asset === 'case') {
            box(39, 52, 124, 102, '#c4c5c7', 21);
            box(42, 52, 118, 91, '#fff', 21);
            for (const dx of [42, 141]) for (const dy of [53, 126]) box(dx, dy, 19, 19, '#222', 5);
            path('M42 86H160', '#777', 2);
            box(87, 99, 28, 10, '#48494d', 4);
        } else {
            for (let i = 0; i < 6; i++) {
                const x = 8 + (i % 3) * 64,
                    y = 12 + Math.floor(i / 3) * 90;
                box(x, y, 57, 80, '#fff', 3);
                box(x, y, 57, 9, '#b12e2c', 3);
                ctx.save();
                ctx.translate(x + 28, y + 43);
                ctx.rotate(-0.4);
                box(
                    -20,
                    -12,
                    40,
                    24,
                    ['#d6b688', '#383c49', '#121315', '#bcbdbb', '#ca824c', '#c5d6dc'][i],
                    2,
                );
                for (let j = -9; j <= 9; j += 4) path('M-19 ' + j + 'h38', '#ffffff66', 1);
                ctx.restore();
            }
        }
        ctx.restore();
        ctx.ignoreRegion?.(
            'synthetic_product',
            x,
            y,
            size,
            Math.min(size, 1878 - y) > 0 && size === 456 ? Math.min(size, 1878 - y) : size,
        );
    }
    const field = (t, k, role = k) => ({
        key: b.transactions ? 'transactions.' + t.id + '.' + k : k,
        role,
        value: t[k],
        ...(b.transactions ? { transactionId: t.id } : {}),
    });
    function item(t, y, list) {
        const x = list ? 255 : 250;
        art(t.asset, 29, y, list ? 207 : 201);
        let left = x;
        if (t.subsidy) left += badge('百亿补贴', left, y + 23, red);
        if (t.subsidy || t.team) left += badge('品牌', left, y + 23, '#292929');
        if (t.team) left += badge('多人团', left, y + 23, red);
        const pw = text(
            pddPrice(t.unitCents),
            890,
            y + 26,
            32,
            muted,
            field(t, 'unitCents', 'unit_price'),
            220,
            'right',
        );
        text('×' + t.quantity, 890, y + 72, 29, muted, field(t, 'quantity'), 100, 'right');
        const right = Math.min(778, 874 - pw);
        ctx.font = '32px PingFang';
        let first = '';
        for (const ch of t.product) {
            if (ctx.measureText(first + ch).width > right - left) break;
            first += ch;
        }
        if (first) text(first, left, y + 24, 32, ink, field(t, 'product'), right - left);
        if (t.product.length > first.length)
            text(t.product.slice(first.length), x, y + 68, 32, ink, field(t, 'product'), right - x);
        text(t.spec, x, y + 122, 29, muted, field(t, 'spec'), 544);
        if (t.subsidy) {
            badge('7天价保', x, y + 177, green, 28);
            badge('极速发货', x + 138, y + 177, green, 28);
        } else if (t.assistant) badge('退货包运费保障中', x, y + 177, green, 27);
    }
    function store(t, y) {
        const branded = t.team || t.subsidy;
        const x = branded ? 98 : 30;
        if (branded) {
            box(29, y - 26, 54, 54, '#282828', 4);
            text('优选', 56, y, 22, 'white', null, 52, 'center');
        }
        const w = text(
            t.merchant,
            x,
            y,
            34,
            ink,
            field(t, 'merchant', 'transaction_title'),
            t.subsidy ? 475 : 605,
        );
        if (t.subsidy) badge('品牌', x + w + 9, y, '#333');
        else text('›', x + w + 12, y, 36, muted);
    }
    function amount(t, y, list) {
        const suffix = t.shippingCents ? '（含运费）' : '（免运费）';
        const edge = 890 - text(suffix, 890, y, 29, sub, null, 175, 'right');
        const w = text(
            pddPrice(t.amountCents),
            edge - 4,
            y,
            38,
            list ? ink : red,
            field(t, 'amountCents', 'paid_amount'),
            260,
            'right',
        );
        const pos = edge - w - 12;
        text('实付:', pos, y, 30, ink, null, 86, 'right');
        text(
            t.paymentMethod,
            pos - 88,
            y,
            31,
            list ? ink : green,
            field(t, 'paymentMethod', 'payment_method'),
            Math.max(100, pos - (list ? 270 : 330)),
            'right',
        );
        if (!list && t.discountCents)
            text(
                '共优惠' + price(t.discountCents),
                30,
                y,
                27,
                red,
                field(t, 'discountCents', 'discount_amount'),
                224,
            );
    }
    function avatars(x, y) {
        for (let i = 0; i < 3; i++) {
            box(x + 36 * i, y, 42, 42, card, 21);
            box(x + 36 * i + 2, y + 2, 38, 38, ['#84a6bd', '#bf936a', '#56657a'][i], 19);
        }
    }
    function list() {
        box(0, 95, 920, 211, card);
        text('我的订单', 460, 152, 38, ink, null, 450, 'center');
        box(656, 129, 46, 46, ink, 23, true);
        path(
            'M695 170L706 181M758 131H795V177H758ZM763 143H786M850 141V178H889V141M869 156V128L859 138M869 128L879 138',
            sub,
            2,
        );
        ['全部', '待付款', '拼团中', '打包中', '待收货', '评价'].forEach((s, i) =>
            text(s, [88, 225, 381, 538, 693, 833][i], 253, 35, i ? ink : red, null, 146, 'center', !i),
        );
        box(50, 300, 75, 5, red);
        if (b.banner) {
            box(0, 306, 920, 152, card);
            box(28, 327, 110, 111, red, 15);
            text('1元', 83, 361, 39, 'white', null, 100, 'center', true);
            text('专区', 83, 406, 37, 'white', null, 100, 'center', true);
            text('限时秒杀 低至1元', 166, 356, 35, ink, { key: 'banner', role: 'promotion_price' });
            text('手慢无 全场1元任选', 166, 409, 29, muted);
            button('去逛逛', 727, 347, 165, true, true);
        }
        let y = b.banner ? 472 : 318;
        for (const t of b.transactions) {
            const h = height(t);
            ctx.beginRecord?.(t.id, 0, y, 920, h);
            box(0, y, 920, h, card);
            store(t, y + 42);
            text(t.status, 890, y + 42, 34, red, field(t, 'status'), 210, 'right');
            item(t, y + 84, true);
            box(0, y + 311, 920, 1, border);
            avatars(29, y + 337);
            amount(t, y + 358, true);
            if (t.assistant) {
                box(0, y + 405, 920, 1, border);
                text('▣  购后小助手', 32, y + 457, 33, red);
                text('查看使用说明书  ›', 890, y + 457, 32, sub, null, 480, 'right');
            }
            const by = y + h - 91;
            box(0, by - 18, 920, 1, border);
            if (t.team || t.assistant) {
                box(745, by - 26, 146, 32, '#fde988', 14);
                text(t.team ? '多人团优惠' : '热销好物', 818, by - 10, 22, '#a53d25', null, 135, 'center');
            }
            text('更多', 244, by + 34);
            button('申请退款', 360, by, 165);
            button('追加评价', 543, by, 165);
            button('再次拼单', 727, by, 165, true, true);
            y += h + 14;
        }
    }
    function details(t) {
        box(0, 95, 920, 279, card);
        text(t.status, 460, 164, 41, green, 'status', 650, 'center', true);
        box(0, 221, 920, 1, border);
        path('M61 281V265L73 252H106V283H98M79 283H74M75 253V270H61', green, 2);
        for (const x of [68, 91]) box(x, 283, 11, 11, green, 6, true);
        text('已签收', 30, 322, 35, green);
        box(159, 246, 1, 99, border);
        text('匿名用户  000****0000    示例收货地址', 179, 270, 34, sub);
        text('模拟小区  示例楼栋', 179, 325, 34, sub);
        text('›', 876, 292, 37, muted);
        let y = 482 + (t.team ? 90 : 0);
        box(0, 388, 920, 1492, card);
        store(t, 434);
        if (t.team) {
            text('ϟ  多人团 享超值拼单优惠', 32, 527, 33, red);
            text('立享低价 ›', 887, 527, 32, red, null, 258, 'right');
        }
        item(t, y, false);
        y += 221;
        if (t.soldOut) {
            box(30, y, 860, 1, border);
            text('以上商品已售罄，推荐在售相似商品', 30, y + 48, 33);
            text('去看看 ›', 887, y + 48, 32, sub, null, 225, 'right');
            y += 117;
        }
        if (!t.soldOut) button('分享商品', 270, y, 176);
        button('联系商家', 466, y, 228);
        button('申请退款', 713, y, 177, true);
        y += 146;
        amount(t, y, false);
        y += 76;
        function info(label, value, key) {
            text(label, 30, y, 30, muted);
            text(value, 200, y, 30, muted, key, 675);
            y += 51;
        }
        info('订单号', t.orderNo + '  |  复制', 'orderNo');
        info('商品快照', '发生交易争议时，可作为判断依据  ›', null);
        text(t.expanded ? '收起 ︿' : '展开 ﹀', 887, y - 51, 29, muted, null, 120, 'right');
        if (t.expanded) {
            info('支付方式', t.paymentMethod, 'paymentMode');
            const offset = text('已从' + t.fundingMethod + '付款', 200, y, 29, muted, 'fundingMethod', 408);
            text(price(t.amountCents), 201 + offset, y, 29, muted, {
                key: 'debitCents',
                value: t.amountCents,
                role: 'debit_amount',
            });
            y += 51;
            info('物流公司', t.carrier, 'carrier');
            info('快递单号', t.trackingNo + '  |  复制', 'trackingNo');
            for (const [k, label] of Object.entries({
                createdAt: '下单时间',
                combinedAt: '拼单时间',
                shippedAt: '发货时间',
                completedAt: '成交时间',
            }))
                info(label, t[k], k);
            box(0, y, 920, 1, border);
            text(
                t.synced ? '拼单已同步到拼小圈  ›  查看' : '拼单未同步到拼小圈  ›  立即同步',
                30,
                y + 48,
                32,
                sub,
            );
            avatars(775, y + 28);
            y += 97;
        }
        box(0, y, 920, 15, bg);
        y += 15;
        for (const [i, key] of ['spray', 'dryer'].entries()) {
            const x = i * 464;
            if (y + 456 <= 1878) art(key, x, y, 456);
            else {
                ctx.save();
                ctx.beginPath();
                ctx.rect(x, y, 456, 1878 - y);
                ctx.clip();
                art(key, x, y, 456);
                ctx.restore();
            }
            if (y + 607 < 1878) {
                text(i ? '精选家电  便携吹风机' : '生活日用  多功能喷壶', x + 18, y + 495, 31);
                text('已包邮  先用后付', x + 18, y + 543, 27, green);
                text(i ? '券后 ¥39.80' : '大促价 ¥4.60', x + 18, y + 595, 30, red, {
                    key: 'offer.' + i,
                    role: 'promotion_price',
                });
            }
        }
        box(0, 1878, 920, 124, card);
        text('更多', 185, 1941, 35);
        button(t.invoice ? '申请发票' : '查看物流', 323, 1904, 176);
        button('追加评价', 519, 1904, 176);
        button('再次拼单', 715, 1904, 176);
    }
    ctx.lineJoin = 'round';
    if (b.transactions) list();
    else details(b);
    path('M63 142L38 165L63 190', sub, 2);
    box(310, 2019, 300, 12, muted, 6);
}
