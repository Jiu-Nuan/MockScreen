export function applyTheme({ id, theme, config, assets }) {
    if (theme !== 'dark' || id !== 'alipay-success') return;
    delete assets.bg;
    Object.assign(config, { canvasWidth: 1206, canvasHeight: 2622, night: true });
    Object.assign(config.paymentInfo, {
        amountY: 458,
        amountFont: '142px AlipayNumber',
        detailsAnchorY: 756,
        detailsRightX: 1134,
    });
}
