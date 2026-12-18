import * as capture from './capture.js';
import { generate } from './generator.js';
import templates from './registry.js';
import { applyTheme as theme } from './theme.js';

export default {
    platform: 'wechat',
    name: '微信',
    aliases: { 'wechat-success-night': { id: 'wechat-success', theme: 'dark' } },
    templates,
    generate,
    theme,
    capture,
};
