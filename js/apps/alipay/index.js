import { generate } from './generator.js';
import templates from './registry.js';
import { applyTheme as theme } from './theme.js';

export default { platform: 'alipay', name: '支付宝', templates, generate, theme };
