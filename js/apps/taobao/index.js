import * as capture from './capture.js';
import dataset from './dataset.js';
import { taobaoJob as generate } from './business.js';
import templates from './registry.js';

export default { platform: 'taobao', name: '淘宝', templates, generate, capture, dataset };
