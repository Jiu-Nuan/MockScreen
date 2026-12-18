import { assets, draw, backdrop } from './draw.js';
import { editor } from './editor.js';
export function createEditor(container, template, drawCanvas) {
    return editor(container.querySelector('.jd-editor'), template, drawCanvas);
}
export function jd(id) {
    return {
        jd: true,
        assets,
        draw,
        config: { canvasWidth: 1200, canvasHeight: 2670 },
        drawBackdrop: backdrop,
        getControlsHTML: () =>
            '<fieldset data-statusbar-controls><legend>顶部状态栏</legend><input class="control" type="time" data-id="time" value="00:36"><input class="control" type="number" data-id="battery" min="0" max="100" value="56"><label><input class="control" type="checkbox" checked data-id="survey">调研问卷</label><!-- ICON_CONTROLS_PLACEHOLDER --></fieldset><section class="jd-editor"></section>',
    };
}
