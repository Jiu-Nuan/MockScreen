import * as capture from './capture.js';
import dataset from './dataset.js';
import { douyinJob as generate } from './business.js';
import templates from './registry.js';

export default { platform: 'douyin', name: '抖音', templates, generate, capture, dataset };
