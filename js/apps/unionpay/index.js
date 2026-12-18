import * as capture from './capture.js';
import dataset from './dataset.js';
import { generate } from './generator.js';
import templates from './registry.js';

export default { platform: 'unionpay', name: '云闪付', templates, generate, capture, dataset };
