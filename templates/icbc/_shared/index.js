import { draw, backdrop } from './draw.js';
export { createEditor } from './editor.js';
export const template = {
    icbc: true,
    assets: {},
    draw,
    drawBackdrop: backdrop,
    config: { canvasWidth: 920, canvasHeight: 2048 },
    getControlsHTML: () =>
        '<fieldset data-statusbar-controls><legend>顶部状态栏</legend><input type="time" class="control" data-id="time" value="12:00"><input type="number" min="0" max="100" class="control" data-id="battery" value="80"><!-- ICON_CONTROLS_PLACEHOLDER --></fieldset><section class="jd-editor icbc-editor"></section>',
};
