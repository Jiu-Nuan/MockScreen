import { draw } from './draw.js';
export { createEditor } from './editor.js';
export const template = {
    taobao: true,
    draw,
    assets: {},
    config: { canvasWidth: 920, canvasHeight: 2048 },
    drawBackdrop(ctx, w, h, theme) {
        ctx.fillStyle = theme === 'dark' ? '#20242e' : '#f4f5f7';
        ctx.fillRect(0, 0, w, h);
    },
    getControlsHTML: () =>
        '<fieldset data-statusbar-controls><legend>顶部状态栏</legend><input class="control" type="time" data-id="time" value="12:00"><input class="control" type="number" data-id="battery" min="0" max="100" value="80"><!-- ICON_CONTROLS_PLACEHOLDER --></fieldset><section class="jd-editor dy-editor"></section>',
};
