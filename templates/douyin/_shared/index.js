import { draw } from './draw.js';
export { createEditor } from './editor.js';
export const template = {
    douyin: true,
    assets: {},
    config: { canvasWidth: 920, canvasHeight: 2048 },
    draw,
    drawBackdrop(ctx, w, h, theme) {
        ctx.fillStyle = theme === 'dark' ? '#101115' : '#f6f7fb';
        ctx.fillRect(0, 0, w, h);
    },
    getControlsHTML: () =>
        '<fieldset data-statusbar-controls><legend>顶部状态栏</legend><input class="control" type="time" data-id="time" value="12:00"><input class="control" type="number" data-id="battery" value="80"><!-- ICON_CONTROLS_PLACEHOLDER --></fieldset><section class="jd-editor dy-editor"></section>',
};
