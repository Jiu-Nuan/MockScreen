import { defaults } from './business.js';

export default {
    key: 'jdBaitiao',
    defaults,
    validate(cfg) {
        const jd = cfg.jdBaitiao;
        for (const w of [jd.details.installments.weights, jd.list.types, jd.list.events])
            if (!Object.values(w).some((n) => n > 0)) throw Error('京东权重无效');
        for (const [min, max] of [jd.list.recordRange, jd.list.monthRange])
            if (min > max) throw Error('列表范围无效');
    },
};
