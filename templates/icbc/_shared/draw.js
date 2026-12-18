import { money, amountText } from '../../../js/core/money.js';
const palette = {
    light: [
        '#fff',
        '#333',
        '#666',
        '#999',
        '#e6e6e6',
        '#fafafa',
        '#f4f4f4',
        '#4b807c',
        '#b7453c',
        '#878597',
        '#42679d',
        '#637383',
    ],
    dark: [
        '#15161a',
        '#ededf1',
        '#bcc0cb',
        '#979ba8',
        '#34363d',
        '#191b21',
        '#21232a',
        '#72c2b6',
        '#ff8275',
        '#a5a1be',
        '#8fb8ff',
        '#afbdce',
    ],
};
export function backdrop(ctx, w, h, theme) {
    ctx.fillStyle = palette[theme][0];
    ctx.fillRect(0, 0, w, h);
}
export function draw(ctx, config, c) {
    const b = c.data;
    if (!b) return;
    const dark = config.theme === 'dark';
    const [bg, fg, sub, muted, line, side, soft, green, red, grey, blue, nav] = palette[config.theme];
    const tint = (t) => (t.excluded ? grey : t.direction === 'income' ? red : green);
    const box = (x, y, w, h, color, r = 0) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
    };
    function path(d, color = nav, width = 3, fill = false) {
        ctx.lineWidth = width;
        ctx.strokeStyle = ctx.fillStyle = color;
        if (fill) ctx.fill(new Path2D(d));
        else ctx.stroke(new Path2D(d));
    }
    function circle(x, y, r, color, w = 2) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        ctx.stroke();
    }
    function txt(value, x, y, size = 32, color = fg, align = 'left', key = null, max = 860) {
        if (value == null || value === '') return 0;
        ctx.textBaseline = 'middle';
        ctx.textAlign = align;
        ctx.font = size + 'px PingFang';
        let str = String(value);
        if (ctx.measureText(str).width > max) {
            let prefix = '';
            for (const ch of str) {
                if (ctx.measureText(prefix + ch + '…').width > max) break;
                prefix += ch;
            }
            str = prefix + '…';
        }
        ctx.fillStyle = color;
        ctx.fillText(str, x, y, undefined, key);
        return ctx.measureText(str).width;
    }
    function arrow(x, y, up = false) {
        path('M' + (x - 8) + ' ' + y + 'h16l-8 ' + (up ? -8 : 8) + 'z', sub, 2, true);
    }
    function icon(x, y, t) {
        const color = tint(t);
        circle(x, y, 32, line);
        ctx.save();
        ctx.translate(x, y);
        switch (t.eventKind) {
            case 'recharge':
                path('M-11 -17h22v34h-22zM-4 -11h8M-4 12h8', color, 2);
                break;
            case 'repayment':
                path('M-15 10V-12H15V0M-15 -5H15M-15 10H-5M14 7H3L8 2M3 7L8 12M14 7V15', color, 2);
                break;
            case 'refund':
            case 'withdrawal':
            case 'subsidy':
                if (t.eventKind === 'subsidy') path('M0 -19L16 -11V3Q16 12 0 20Q-16 12 -16 3V-11Z', color, 2);
                else circle(0, 0, 17, color);
                txt('¥', 0, 0, 21, color, 'center');
                break;
            default:
                circle(0, 0, 16, color);
                for (const dx of [-7, 0, 7]) box(dx - 2, -2, 4, 4, color, 2);
        }
        ctx.restore();
    }
    function toggle(y, on = false) {
        box(768, y - 33, 110, 66, on ? green : line, 33);
        if (!on) box(771, y - 30, 104, 60, bg, 30);
        ctx.save();
        ctx.shadowColor = '#0004';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
        box(on ? 815 : 770, y - 30, 60, 60, 'white', 30);
        ctx.restore();
    }
    function bar(list) {
        path('M73 140L52 160L73 181', nav, 3.5);
        ctx.save();
        ctx.translate(list ? 775 : 757, 159);
        if (list) ctx.scale(0.8, 0.8);
        path('M-22 1A22 25 0 0 1 22 1Q22 20 0 23', nav, 3);
        for (const x of [-27, 18]) box(x, -7, 9, 17, nav, 5);
        box(-5, 19, 12, 8, nav, 4);
        ctx.restore();
        if (!list) {
            txt('收支详情', 460, 158, 43, nav, 'center');
            path('M858 136V174M841 157L858 174L875 157M835 163V183H881V163', nav, 4);
            box(0, 215, 920, 2, nav + '66');
            return;
        }
        box(113, 126, 605, 69, soft, 36);
        circle(145, 159, 15, muted);
        path('M156 170L163 177', muted, 2);
        txt('搜索关键词', 180, 159, 32, muted);
        for (let x = 839; x < 880; x += 14) box(x - 3, 157, 7, 7, nav, 4);
        for (const [x, v] of [
            [27, '*某'],
            [135, '全部账户'],
            [326, '筛选'],
            [438, '选择时间'],
        ]) {
            const w = txt(v, x, 274);
            arrow(x + w + 18, 271);
        }
    }
    function list() {
        let index = 0;
        for (const m of b.months) {
            const compact = b.headerStyle === 'compact',
                top = m.y;
            const month = Number(m.month.slice(-2)),
                key = 'months.' + m.month + '.month';
            if (compact) {
                box(23, top, 874, 80, dark ? '#353221' : '#fffdeb', 12);
                txt(m.month.replace('-', '年') + '月', 47, top + 39, 34, fg, 'left', key);
            } else {
                const gradient = ctx.createLinearGradient(0, top, 920, top + 202);
                gradient.addColorStop(0, dark ? '#222636' : '#efeff6');
                gradient.addColorStop(0.55, dark ? '#292f39' : '#f6f6fa');
                gradient.addColorStop(1, dark ? '#272331' : '#f1edf4');
                box(0, top, 920, 202, gradient);
                ctx.save();
                ctx.beginPath();
                ctx.rect(0, top, 920, 202);
                ctx.clip();
                ctx.translate(438, top + 218);
                for (let i = -4; i <= 4; i++) {
                    ctx.rotate(i * 0.012);
                    path('M0 0Q' + i * 24 + ' -70 ' + i * 34 + ' -162', blue + '12', 4);
                    for (let j = 0; j < 3; j++) box(i * 32 + j * 12, -165 + j * 19, 18, 10, blue + '0c', 5);
                }
                ctx.restore();
                const width = txt(month, 34, top + 96, 70, blue, 'left', key);
                txt('月', 36 + width, top + 115, 29, blue);
                box(34, top + 126, width + 28, 2, blue + '55');
            }
            const y = top + (compact ? 104 : 202);
            box(0, y, 91, m.visibleCount * 244, side);
            let prev = '';
            for (let i = 0; i < m.visibleCount; i++) {
                const t = b.transactions[index++],
                    py = y + i * 244,
                    date = t.createdAt.slice(0, 10),
                    newDay = prev !== date;
                if (i) box(newDay ? 0 : 126, py, newDay ? 920 : 760, 2, line);
                ctx.beginRecord?.(t.id, 0, py, 920, 244);
                const link = (k, role = k) => ({
                    key: 'transactions.' + t.id + '.' + k,
                    transactionId: t.id,
                    role,
                    value: t[k],
                });
                if (newDay) {
                    txt(+date.slice(-2), 45, py + 75, 40, blue, 'center', link('createdAt', 'day'));
                    txt(
                        '周' + '日一二三四五六'[new Date(date).getUTCDay()],
                        45,
                        py + 126,
                        22,
                        blue,
                        'center',
                        link('createdAt', 'weekday'),
                    );
                    prev = date;
                }
                icon(148, py + 92, t);
                if (t.paymentMethod)
                    txt(
                        t.paymentMethod,
                        886,
                        py + 120,
                        26,
                        sub,
                        'right',
                        link('paymentMethod', 'payment_method'),
                        319,
                    );
                const width = txt(
                    amountText(t),
                    886,
                    py + 68,
                    49,
                    tint(t),
                    'right',
                    link('amountCents', 'transaction_amount'),
                );
                if (t.excluded) {
                    const left = 879 - width - 80;
                    box(left, py + 52, 80, 32, muted, 16);
                    box(left + 1.5, py + 53.5, 77, 29, bg, 15);
                    txt('不计入', left + 40, py + 68, 20, muted, 'center', link('excluded', 'excluded'));
                }
                txt(
                    t.summary,
                    206,
                    py + 68,
                    32,
                    fg,
                    'left',
                    link('summary', 'transaction_title'),
                    650 - width - (t.excluded ? 90 : 0),
                );
                txt(
                    t.venue || t.counterparty,
                    206,
                    py + 120,
                    30,
                    fg,
                    'left',
                    link(t.venue ? 'venue' : 'counterparty'),
                    t.paymentMethod ? 340 : 665,
                );
                const x =
                    206 +
                    txt(
                        t.cardType + t.card.slice(-4),
                        206,
                        py + 187,
                        28,
                        sub,
                        'left',
                        link('card', 'card_suffix'),
                        250,
                    );
                txt(
                    t.createdAt.slice(11),
                    x + 12,
                    py + 187,
                    28,
                    sub,
                    'left',
                    link('createdAt', 'transaction_time'),
                );
                txt(
                    '余额: ' + money(t.balanceCents),
                    886,
                    py + 187,
                    28,
                    sub,
                    'right',
                    link('balanceCents', 'balance_amount'),
                );
            }
        }
    }
    function detail() {
        txt(amountText(b), 470, 333, 75, tint(b), 'center', 'amountCents');
        txt('余额：' + money(b.balanceCents), 460, 406, 32, sub, 'center', {
            key: 'balanceCents',
            role: 'balance_amount',
            value: b.balanceCents,
        });
        let y = 469;
        function row(label, k, value = b[k], color = fg) {
            txt(label, 35, y, 32, sub);
            txt(value, 885, y, 32, color, 'right', k, 795 - label.length * 32);
            y += 80;
        }
        row('交易卡号', 'card');
        row('交易账户', 'account');
        if (b.paymentMethod) row('支付方式', 'paymentMethod');
        if (!b.paymentMethod || b.owner) row('交易户名', 'owner');
        row('交易时间', 'createdAt');
        row('业务摘要', 'summary', b.summary, blue);
        if (b.detail) row('交易详情', 'detail');
        if (b.venue) row('交易场所', 'venue');
        row(
            '交易金额',
            { key: 'transactionCents', value: b.amountCents, role: 'transaction_amount' },
            money(b.amountCents),
        );
        if (b.expanded) {
            row('交易国家或地区简称', 'country');
            row(
                '记账金额',
                { key: 'bookedCents', value: b.bookedCents, role: 'booked_amount' },
                money(b.bookedCents),
            );
            row('记账币种', 'currency');
            if (b.serial) row('流水号', 'serial');
            box(35, y - 40, 850, 2, line);
            row('对方账户', 'counterpartyAccount');
            row('对方户名', 'counterparty');
            row('对方账户行别', 'counterpartyBank');
            box(35, y - 40, 850, 2, line);
            txt('查询完整交易卡号或账户', 35, y + 6, 32, sub);
            toggle(y + 6);
            y += 92;
        }
        box(35, y - 40, 850, 2, line);
        txt(b.expanded ? '收起' : '查看全部', 446, y + 19, 32, sub, 'center');
        arrow(b.expanded ? 497 : 528, y + 18, b.expanded);
        y += 80;
        box(0, y, 920, 18, soft);
        y += 77;
        txt('详情设置', 35, y, 34, fg);
        circle(204, y, 16, blue, 3);
        txt('i', 204, y, 24, blue, 'center');
        y += 94;
        function setting(name, fn) {
            if (y > 1982) return;
            txt(name, 35, y, 32, muted);
            fn();
            box(35, y + 62, 850, 2, line);
            y += 124;
        }
        setting('分类', () => {
            const w = txt(b.category, 854, y, 32, fg, 'right', 'category', 530);
            icon(814 - w, y, b);
            txt('›', 866, y, 37, muted);
        });
        if (b.showOrder) setting('订单查询', () => txt('›', 866, y, 37, muted));
        setting('不计入收支', () => {
            circle(228, y, 16, blue);
            txt('i', 228, y, 24, blue, 'center');
            toggle(y, b.excluded);
        });
        setting('标签', () => {
            txt(b.tag, 854, y, 32, fg, 'right', 'tag', 610);
            txt('›', 866, y, 37, muted);
        });
        if (y < 1850) {
            txt('备注 ' + [...b.note].length + '/50', 35, y, 31, muted);
            txt(b.note || '点击写备注', 35, y + 108, 32, muted, 'left', b.note ? 'note' : null, 715);
            box(793, y + 68, 80, 80, line, 4);
            box(795, y + 70, 76, 76, bg, 4);
            box(816, y + 96, 34, 24, muted, 4);
            circle(833, y + 108, 8, bg);
            box(0, y + 193, 920, 18, soft);
        }
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    bar(!!b.transactions);
    if (b.transactions) list();
    else detail();
    box(0, 2002, 920, 46, bg);
    box(310, 2019, 294, 12, '#999', 6);
    ctx.restore();
}
