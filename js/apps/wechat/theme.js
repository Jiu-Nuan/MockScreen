export function applyTheme({ id, theme, config, assets }) {
    if (theme !== 'dark' || id !== 'wechat-success') return;
    for (const key in assets) assets[key] = assets[key].replace('wechat/success/', 'wechat/success/night/');
    Object.assign(config.mainContent, { amountY: 705, currencyFont: '100px "AlipayNumber"' });
    config.notification.amountColor = '#9e9e9e';
    Object.assign(config.colors, { mainText: '#9e9e9e', amountColor: '#ffffff', subText: '#9e9e9e' });
}
