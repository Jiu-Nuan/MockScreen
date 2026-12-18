import { templates } from '../../../js/core/registry.js';
import { MERCHANT_ASSETS } from '../../../js/merchant-icons.js';
const labels = {
    counterparty: '交易对方',
    merchant: '商户',
    amount: '金额',
    note: '转账说明',
    paidAt: '转账时间',
    receivedAt: '收款时间',
    refundedAt: '退款时间',
    paymentMethod: '支付方式',
    transactionId: '交易单号',
    merchantId: '商户单号',
    refundId: '退款单号',
    merchantFullName: '商户全称',
    product: '商品',
    acquirer: '收单机构',
    paymentNote: '支付说明',
};
const defaults = {
    counterparty: '小林',
    merchant: '星槐咖啡',
    amount: '38.50',
    note: '微信转账',
    paidAt: '2026-05-01 14:30:00',
    receivedAt: '2026-05-01 14:32:00',
    refundedAt: '2026-05-02 14:30:00',
    paymentMethod: '零钱',
    transactionId: '100005000120260501123456789012345',
    merchantId: '046123456789012345678901',
    refundId: '5010202605021234567890123456',
    merchantFullName: '星槐咖啡有限公司',
    product: '拿铁',
    acquirer: '示例支付有限公司',
};
function controls(scene) {
    const fields = [...scene.fields];
    if (!fields.includes('paymentMethod')) fields.push('paymentMethod');
    if (scene.id === 'wechat-payment-refunded') fields.push('paymentNote');
    return (
        '<fieldset data-statusbar-controls><legend>顶部状态栏</legend><input type="time" class="control" data-id="time" value="18:45"><input type="number" min="0" max="100" class="control" data-id="battery" value="80"><!-- ICON_CONTROLS_PLACEHOLDER --></fieldset><fieldset><legend>' +
        scene.name +
        '</legend>' +
        fields
            .map(
                (k) =>
                    '<div class="input-group"><label>' +
                    (k === 'paymentMethod' && scene.direction === 'income' ? '收款 / 退款方式' : labels[k]) +
                    '</label><input class="control" data-id="' +
                    k +
                    '" value="' +
                    (defaults[k] || '') +
                    '"></div>',
            )
            .join('') +
        '<label>自定义头像<input type="file" accept="image/*" class="control" data-id="merchantIcon"></label></fieldset>'
    );
}
function avatar(ctx, c, assets, kind) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(603, 438, 72, 0, Math.PI * 2);
    ctx.clip();
    const img = c.merchantIcon || assets[c.merchantIconSelection || 'merchantCafe'];
    if (c.merchantIcon || (!c.counterparty && img)) ctx.drawImage(img, 531, 366, 144, 144);
    else if (kind === 'redpacket_received') {
        ctx.fillStyle = '#df604b';
        ctx.fillRect(531, 366, 144, 144);
        ctx.fillStyle = 'white';
        ctx.fillRect(575, 405, 56, 66);
        ctx.strokeStyle = '#df604b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(603, 401, 30, 0, Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(603, 430, 7, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
    } else {
        const sky = ctx.createLinearGradient(0, 366, 0, 510);
        sky.addColorStop(0, '#9ab8dc');
        sky.addColorStop(0.58, '#f3bd99');
        sky.addColorStop(1, '#25405a');
        ctx.fillStyle = sky;
        ctx.fillRect(531, 366, 144, 144);
        ctx.fillStyle = '#293848';
        ctx.fill(new Path2D('M531 466L566 435L613 470L654 438L675 448V510H531Z'));
    }
    ctx.restore();
}
function draw(ctx, p, c, assets, s) {
    const kind = s.eventKind,
        returned = kind === 'transfer_returned',
        paid = s.id === 'wechat-payment-refunded',
        transfer = kind === 'transfer_in' || returned;
    const amount = Number(c.amount).toFixed(2);
    const title =
        ({
            redpacket_received: '微信红包-来自',
            transfer_in: '转账-来自',
            transfer_returned: '转账-转给',
            merchant_transfer_in: '商家转账-来自',
        }[kind] || '') +
        (c.counterparty || c.merchant) +
        (kind === 'refund' ? '-退款' : '');
    function rect(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    }
    function text(str, x, y, color = p.primary, size = 42, field, align = 'left', max = 1014) {
        ctx.font = (size === 92 ? 'bold ' : '') + size + 'px PingFang';
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(String(str), x, y, max, field);
    }
    function rule(y) {
        rect(96, y, 1014, 2, p.divider);
    }
    ctx.strokeStyle = p.primary;
    ctx.lineWidth = 5;
    ctx.stroke(new Path2D('M63 207L105 249M105 207L63 249'));
    avatar(ctx, c, assets, kind);
    text(title, 603, 582, p.primary, 48, c.counterparty ? 'counterparty' : 'merchant', 'center');
    text((s.direction === 'income' ? '+' : '−') + amount, 603, 730, p.primary, 92, 'amountCents', 'center');
    rule(933);
    let y = 1040;
    if (returned || paid) {
        text('退款记录', 96, y, p.secondary);
        text('已退款¥' + amount, 357, y, p.refund, 42, 'refundCents');
        text('›', 380 + ctx.measureText('已退款¥' + amount).width, y, p.hint, 55);
        text(c.refundedAt, 357, y + 72, p.secondary, 42, 'refundedAt');
        rule(1212);
        y += 280;
    }
    // 每一行根据实际字宽换行，后续区块随内容自然下移。
    function row(label, value, field, link = false) {
        if (!value) return;
        text(label, 96, y, p.secondary);
        let line = '';
        for (const ch of String(value)) {
            if (ch === '\n' || ctx.measureText(line + ch).width > 753) {
                text(line, 357, y, link ? p.link : p.primary, 42, field);
                y += 60;
                line = '';
            }
            if (ch !== '\n') line += ch;
        }
        text(line, 357, y, link ? p.link : p.primary, 42, field);
        y += 84;
    }
    if (kind === 'merchant_transfer_in') {
        row('付款商家', c.merchantFullName, 'merchantFullName');
        row('收款方式', c.paymentMethod || '零钱', 'paymentMethod', true);
        row('转账时间', c.paidAt, 'paidAt');
        row('付款单号', c.transactionId, 'transactionId');
        row('付款备注', c.note, 'note');
    } else if (kind === 'refund') {
        row('退款状态', s.status, 'status');
        row('退款时间', c.refundedAt, 'refundedAt');
        row('退款方式', c.paymentMethod, 'paymentMethod', true);
        row('退款单号', c.refundId, 'refundId');
        row('交易单号', c.transactionId, 'transactionId');
        row('原订单', '查看原订单', null, true);
    } else {
        if (kind === 'transfer_in' || kind === 'redpacket_received') {
            row('当前状态', '已存入' + (c.paymentMethod || '零钱'), 'status');
        } else row('当前状态', s.status, 'status');
        if (transfer) {
            row('转账说明', c.note, 'note');
            row('转账时间', c.paidAt, 'paidAt');
            if (returned) row('支付方式', c.paymentMethod, 'paymentMethod', true);
            else row('收款时间', c.receivedAt, 'receivedAt');
            row('转账单号', c.transactionId, 'transactionId');
        } else if (paid) {
            row('支付时间', c.paidAt, 'paidAt');
            row('商品', c.product, 'product');
            row('商户全称', c.merchantFullName, 'merchantFullName');
            row('收单机构', c.acquirer, 'acquirer');
            row('支付方式', c.paymentMethod, 'paymentMethod', true);
            row('支付说明', c.paymentNote, 'paymentNote');
            row('交易单号', c.transactionId, 'transactionId');
            row('商户单号', '可在支持的商户扫码退款');
            rect(175, y, 856, 260, 'white');
            // 仅作视觉占位，条纹不编码交易信息。
            for (let x = 205; x < 993; x += 13) rect(x, y + 30, 2 + (x % 8), 150, 'black');
            text(c.merchantId, 603, y + 215, 'black', 44, 'merchantId', 'center', 800);
            y += 340;
        } else {
            row('红包详情', '查看', null, true);
            row('收款时间', c.receivedAt, 'receivedAt');
            row('交易单号', c.transactionId, 'transactionId');
            row('商户单号', c.merchantId, 'merchantId');
        }
    }
    y += 66;
    rect(0, y, 1206, 2622, p.background);
    if (transfer || paid) {
        y += 26;
        rect(0, y, 1206, returned ? 332 : 454, p.surface);
        text('账单服务', 96, y + 78);
        rule(y + 154);
        const items = paid
            ? ['查看往来交易']
            : returned
              ? ['定位到聊天位置', '查看往来交易']
              : ['定位到聊天位置', '申请转账电子凭证', '查看往来交易'];
        items.forEach((item, i) => {
            const x = 96 + (i % 2) * 538,
                top = y + 246 + Math.floor(i / 2) * 120;
            ctx.save();
            ctx.translate(x, top);
            ctx.strokeStyle = p.link;
            ctx.lineWidth = 3;
            ctx.stroke(
                new Path2D(
                    item.startsWith('定位')
                        ? 'M8 15Q-6 3 6 -12Q20 -26 36 -12Q51 8 28 15H16L8 21Z'
                        : item.startsWith('申请')
                          ? 'M20 -20L26 -6H41L29 4L33 19L20 10L7 19L11 4L0 -6H14Z'
                          : 'M0 -6H40M10 -16L0 -6M0 6H40L30 16',
                ),
            );
            ctx.restore();
            text(item, x + 72, top, p.link, 41);
        });
        y += returned ? 332 : 454;
    }
    if (y < 2360) text('本服务由财付通提供', 603, 2423, p.hint, 34, null, 'center');
}
export function makeBill(id) {
    const scene = templates[id];
    return {
        bill: true,
        assets: MERCHANT_ASSETS,
        config: { canvasWidth: 1206, canvasHeight: 2622 },
        getControlsHTML: () => controls(scene),
        draw: (ctx, config, c, a) => draw(ctx, config.palette, c, a, scene),
    };
}
