// 支付宝夜间成功页保留蓝色品牌背景，状态栏与卡片采用各自的前景色。
export function backdrop(ctx, w, h) {
    const gradient = ctx.createLinearGradient(0, h * 0.254, 0, h * 0.846);
    gradient.addColorStop(0, '#1777ff');
    gradient.addColorStop(1, '#f0f3f8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
}
export function nightChrome(ctx, assets, selected) {
    ctx.save();
    function text(s, x, y, size, color = '#fff', align = 'center') {
        ctx.font = size + 'px PingFang';
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(s, x, y, undefined, null);
    }
    function panel(x, y, w, h, r, color, stroke = false) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = color;
        ctx.fill();
        if (stroke) ctx.stroke();
    }
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(487, 244, 25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.stroke(new Path2D('M475 240L485 250L501 234'));
    text('支付成功', 638, 242, 52);
    text('回首页', 1092, 235, 44);
    const card = ctx.createLinearGradient(0, 808, 0, 950);
    card.addColorStop(0, '#ffdee5');
    card.addColorStop(1, 'white');
    panel(40, 808, 1126, 428, 48, card);
    text('支付有礼', 76, 868, 44, '#30262c', 'left');
    ctx.drawImage(assets.reward2, 0, 0, 110, 148, 72, 916, 170, 222);
    text('领', 286, 991, 50, '#292929');
    text('0.01元', 384, 991, 50, '#ff1726');
    text('红包 下笔支付立减', 668, 991, 48, '#242424');
    text('扫码遇财神 支付有红包', 264, 1068, 38, '#999', 'left');
    panel(922, 986, 193, 84, 42, '#fa394e');
    text('去参与', 1018, 1028, 40);
    panel(574, 1200, 34, 10, 4, '#f85d91');
    panel(619, 1200, 12, 10, 4, '#eee');
    const offers = selected.length ? selected : ['reward5', 'reward6', 'reward4'];
    offers.slice(0, 4).forEach((id, i) => {
        const y = 1272 + i * 251;
        panel(40, y, 1126, 225, 44, 'white');
        ctx.drawImage(assets[id], 68, y + 36, 1070, 153);
    });
    ctx.strokeStyle = '#1777e5';
    ctx.lineWidth = 3;
    panel(295, 2376, 614, 128, 64, '#f6f6f6', true);
    text('完成', 602, 2440, 50, '#1777e5');
    ctx.restore();
}
