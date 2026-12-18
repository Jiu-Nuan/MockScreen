import { draw } from './draw.js';
export { createEditor } from './editor.js';
export function feed(messages) {
    return {
        feed: true,
        draw,
        assets: { jd: 'icons/domestic/jd.jpg' },
        config: { canvasWidth: messages ? 887 : 848, canvasHeight: 2048 },
        getControlsHTML: () =>
            '<fieldset data-statusbar-controls><legend>截图范围</legend>仅显示应用内容，不含系统状态栏。<!-- ICON_CONTROLS_PLACEHOLDER --></fieldset><section class="jd-editor feed-editor"></section>',
    };
}
