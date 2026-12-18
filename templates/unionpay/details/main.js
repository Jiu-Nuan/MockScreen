import { createUnionPayTemplate, initializeUnionPay } from '../../../js/apps/unionpay/template.js';

export const template = createUnionPayTemplate(true);
export const initialize = initializeUnionPay;
export { randomize } from '../../../js/apps/unionpay/random.js';
