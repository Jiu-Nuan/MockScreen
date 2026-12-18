import * as capture from './capture.js';
import dataset from './dataset.js';
import { icbcJob as generate } from './business.js';
import templates from './registry.js';

export default { platform: 'icbc', name: '工商银行', templates, generate, capture, dataset };
