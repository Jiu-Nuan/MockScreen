import { unionAmount } from '../../../js/apps/unionpay/business.js';
import { money } from '../../../js/core/money.js';

export function draw(ctx, config, controls, assets) {
    const b = controls.data;
    if (!b) return;
    const dark = config.theme === 'dark',
        messages = b.messages;
    const [bg, card, ink, sub, muted, divider, accent, blue, soft] = dark
        ? ['#111318', '#202329', '#eff1f5', '#c3c6cc', '#989da8', '#363941', '#ff7774', '#9fb6ff', '#292d36']
        : ['#f5f5f5', '#ffffff', '#18191c', '#56585b', '#aaaeb2', '#e6e6e6', '#c73533', '#162560', '#f6f6f7'];
    function box(x, y, w, h, r, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
    }
    function path(d, color = ink, w = 3, fill = false) {
        ctx.strokeStyle = ctx.fillStyle = color;
        ctx.lineWidth = w;
        if (fill) ctx.fill(new Path2D(d));
        else ctx.stroke(new Path2D(d));
    }
    function circle(x, y, r, color, w = 2) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    function text(v, x, y, size, color = ink, key = null, align = 'left', max = 820, bold = false) {
        ctx.font = (bold ? 'bold ' : '') + size + 'px PingFang';
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        let s = String(v);
        if (ctx.measureText(s).width > max) {
            let prefix = '';
            for (const ch of s) {
                if (ctx.measureText(prefix + ch + '…').width > max) break;
                prefix += ch;
            }
            s = prefix + '…';
        }
        ctx.fillText(s, x, y, undefined, key);
        return ctx.measureText(s).width;
    }
    const field = (t, k, role = k) => ({
        key: 'transactions.' + t.id + '.' + k,
        value: t[k],
        transactionId: t.id,
        role,
    });
    function gradient(y, h, from, to) {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, from);
        g.addColorStop(1, to);
        return g;
    }
    ctx.lineJoin = ctx.lineCap = 'round';
    function assistant(y) {
        ctx.save();
        ctx.translate(100, y);
        box(-40, -40, 80, 80, 40, dark ? '#303950' : '#eef1f7');
        path(
            'M-14 -23H14Q20 -23 20 -17V18Q20 25 14 25H-14Q-20 25 -20 18V-17Q-20 -23 -14 -23ZM-10 -27V-16M10 -27V-16',
            blue,
        );
        for (let i = -7; i <= 13; i += 10) {
            box(-13, i - 1, 3, 3, 2, blue);
            box(-5, i - 1, 18, 3, 1, blue);
        }
        box(14, 14, 26, 26, 13, '#337de5');
        path('M21 27L25 31L34 22', 'white', 2);
        ctx.restore();
    }
    function notifications() {
        box(0, 0, 887, 2048, 0, bg);
        path('M85 46L66 64L85 83', ink, 4);
        box(137, 31, 637, 67, 34, card);
        circle(178, 64, 12, muted, 3);
        path('M187 73L193 79', muted);
        text('搜索消息号', 205, 63, 31, muted);
        circle(828, 52, 8, ink, 2.5);
        path('M829 83H819Q810 83 812 73Q814 66 820 66H838Q845 66 846 72M835 79L839 83L846 76', ink, 2.5);
        for (const [x, label] of [
            [160, '服务通知'],
            [443, '支付消息'],
            [726, '精彩动态'],
        ])
            text(label, x, 145, x === 443 ? 39 : 35, x === 443 ? ink : sub, null, 'center', 250, x === 443);
        const g = ctx.createLinearGradient(416, 0, 471, 0);
        g.addColorStop(0, '#ee8757');
        g.addColorStop(1, '#df4871');
        path('M416 180Q443 195 471 180', g, 11);
        b.transactions.forEach((t, i) => {
            const y = 281 + i * 609;
            ctx.beginRecord?.(t.id, 33, y - 75, 821, 596);
            const stamp = t.createdAt.slice(0, 16).replace(/(\d+)-(\d+)-(\d+)/, '$1年$2月$3日');
            text(stamp, 443, y - 38, 28, muted, field(t, 'createdAt', 'transaction_time'), 'center');
            box(33, y, 821, 521, 22, card);
            assistant(y + 67);
            text(t.sender, 147, y + 67, 31, blue, field(t, 'sender', 'sender'));
            for (let j = 0; j < 3; j++) box(775 + j * 15, y + 64, 7, 7, 4, ink);
            box(68, y + 120, 748, 1, 0, divider);
            text(t.status, 68, y + 178, 35, sub, field(t, 'status', 'transaction_status'));
            const layout = controls.amountLayout ?? { align: 'center', size: 37 };
            text(
                unionAmount(t, true),
                { left: 68, center: 443, right: 811 }[layout.align],
                y + 243,
                layout.size,
                accent,
                field(t, 'amountCents', 'transaction_amount'),
                layout.align,
                730,
                true,
            );
            text('交易对象', 68, y + 308, 31, sub);
            text(t.merchant, 285, y + 310, 31, ink, field(t, 'merchant', 'transaction_title'), 'left', 530);
            text('交易账户', 68, y + 356, 31, sub);
            if (t.paymentMethod)
                text(
                    t.paymentMethod,
                    811,
                    y + 176,
                    28,
                    sub,
                    field(t, 'paymentMethod', 'payment_method'),
                    'right',
                    470,
                );
            text(t.account, 285, y + 357, 31, ink, field(t, 'account', 'masked_account'), 'left', 530);
            box(68, y + 413, 748, 1, 0, divider);
            text('查看详情', 68, y + 468, 31, sub);
            path('M808 ' + (y + 457) + 'l11 11l-11 11', muted, 4);
        });
    }
    function icon(t, y) {
        ctx.save();
        ctx.translate(89, y);
        if (t.merchant.includes('京东')) {
            ctx.beginPath();
            ctx.roundRect(-26, -26, 52, 52, 11);
            ctx.clip();
            ctx.drawImage(assets.jd, -26, -26, 52, 52);
        } else if (t.eventKind.startsWith('transfer') || t.direction === 'income') {
            const gold = dark ? '#f5c46d' : '#dba940';
            box(-26, -26, 52, 52, 11, dark ? '#403626' : '#fcf7eb');
            path(
                'M14 -9A17 17 0 0 0 -16 0L-11 -4M-14 9A17 17 0 0 0 16 0L11 4M-5 -6L0 0L5 -6M0 0V8M-5 2H5',
                gold,
                2,
            );
        } else {
            box(-26, -26, 52, 52, 11, dark ? '#48272c' : '#faeded');
            path(
                t.eventKind === 'repayment'
                    ? 'M-16 -11H16V11H-16ZM-16 -4H16M-10 4H-4'
                    : 'M-10 -9H10L13 15H-13ZM-5 -9C-5 -20 5 -20 5 -9M-3 4Q0 7 3 4',
                accent,
                2.2,
            );
        }
        ctx.restore();
    }
    function records() {
        box(0, 0, 848, 2048, 0, gradient(0, 540, dark ? '#1c2634' : '#e9f0f7', bg));
        path('M70 35L53 52L70 69', ink, 4);
        text('交易记录', 424, 51, 38, ink, null, 'center');
        circle(785, 52, 17, sub, 3);
        text('i', 785, 51, 24, sub, null, 'center');
        const month = b.months[0].month;
        for (const [x, s] of [
            [32, month.replace('-', '年') + '月'],
            [264, '云闪付APP'],
        ]) {
            const w = text(s, x, 146, 30, sub);
            path('M' + (x + w + 11) + ' 143h15l-7 10z', sub, 2, true);
        }
        text('筛选', 708, 145, 30, sub);
        path('M780 135H804L795 148V159H790V148ZM805 152H811M805 157H808', sub);
        let x = 32;
        for (const [key, label, w] of [
            ['all', '全部', 110],
            ['online', '网购', 110],
            ['offline', '线下消费', 170],
            ['transfer', '转账', 110],
            ['repayment', '信用卡还款', 199],
            ['other', '其他', 110],
        ]) {
            const active = b.listType === key;
            box(x, 199, w, 67, 34, active ? (dark ? '#462b35' : '#ecdde2') : card);
            if (x + w <= 848) text(label, x + w / 2, 231, 29, active ? accent : sub, null, 'center');
            x += w + 20;
        }
        let index = 0,
            last;
        for (const m of b.months) {
            const y = m.y;
            last = y + m.height;
            box(32, y, 784, m.height, 18, card);
            box(32, y, 784, 166, [18, 18, 0, 0], gradient(y, 166, card, dark ? '#202834' : '#f5f8fc'));
            const key = 'months.' + m.month + '.';
            text(
                +m.month.slice(-2) +
                    '月' +
                    (month.slice(0, 4) === m.month.slice(0, 4) ? '' : '/' + m.month.slice(0, 4)),
                64,
                y + 55,
                37,
                ink,
                key + 'month',
                'left',
                740,
                true,
            );
            for (const [name, label, align] of [
                ['expense', '支出', 'left'],
                ['income', '收入', 'right'],
            ]) {
                const value = m[name + 'Cents'];
                text(
                    label + ' ¥' + money(value),
                    align === 'left' ? 64 : 784,
                    y + 118,
                    26,
                    sub,
                    { key: key + name + 'Cents', month: m.month, value, role: 'monthly_' + name },
                    align,
                    352,
                );
            }
            let top = y + 166,
                day = '';
            for (let i = 0; i < m.visibleCount; i++) {
                const t = b.transactions[index++],
                    date = t.createdAt.slice(0, 10);
                if (day !== date) {
                    day = date;
                    box(64, top + 31, 128, 38, 5, soft);
                    text(
                        date.slice(5).replace('-', '.') +
                            '  周' +
                            '日一二三四五六'[new Date(date).getUTCDay()],
                        128,
                        top + 50,
                        22,
                        sub,
                        { key: 'days.' + date, role: 'day', month: m.month },
                        'center',
                    );
                    top += 68;
                }
                ctx.beginRecord?.(t.id, 63, top, 722, 148);
                icon(t, top + 61);
                const w = text(
                    unionAmount(t, false),
                    784,
                    top + 51,
                    32,
                    t.direction === 'income' ? accent : ink,
                    field(t, 'amountCents', 'transaction_amount'),
                    'right',
                    410,
                    true,
                );
                const prefix = { transfer_in: '收到转账：来自 ', transfer_out: '转账给 ' }[t.eventKind] || '';
                text(
                    prefix + t.merchant,
                    141,
                    top + 51,
                    33,
                    ink,
                    field(t, 'merchant', 'transaction_title'),
                    'left',
                    620 - w,
                );
                const width = text(
                    t.account,
                    141,
                    top + 105,
                    26,
                    muted,
                    field(t, 'account', 'masked_account'),
                    'left',
                    460,
                );
                text('·', 152 + width, top + 105, 24, muted);
                text(
                    t.createdAt.slice(11, 16),
                    167 + width,
                    top + 105,
                    26,
                    muted,
                    field(t, 'createdAt', 'transaction_time'),
                );
                if (t.paymentMethod)
                    text(
                        t.paymentMethod,
                        784,
                        top + 105,
                        25,
                        sub,
                        field(t, 'paymentMethod', 'payment_method'),
                        'right',
                        285,
                    );
                top += 148;
                if (i < m.visibleCount - 1) box(64, top, 752, 1, 0, divider);
            }
        }
        if (!b.remaining && last + 80 < 2048)
            text('没有更多交易了', 424, last + 58, 23, muted, null, 'center');
    }
    if (messages) notifications();
    else records();
}
