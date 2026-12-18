import * as capture from './capture.js';
import dataset from './dataset.js';
import { pddJob as generate } from './business.js';
import templates from './registry.js';

export default { platform: 'pdd', name: '拼多多', templates, generate, capture, dataset };
