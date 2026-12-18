import * as capture from './capture.js';
import config from './config.js';
import dataset from './dataset.js';
import { jdJob as generate } from './business.js';
import templates from './registry.js';
import { applyTheme as theme } from './theme.js';

export default {
    platform: 'jd-baitiao',
    name: '京东白条',
    templates,
    generate,
    capture,
    dataset,
    config,
    theme,
};
