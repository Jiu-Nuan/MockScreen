import { createUnionPayTemplate, initializeUnionPay } from '../../../js/apps/unionpay/template.js';

export const template = createUnionPayTemplate(false);
export const initialize = initializeUnionPay;
export { randomize } from '../../../js/apps/unionpay/random.js';
