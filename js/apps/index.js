import alipay from './alipay/index.js';
import douyin from './douyin/index.js';
import icbc from './icbc/index.js';
import jd from './jd-baitiao/index.js';
import pdd from './pdd/index.js';
import taobao from './taobao/index.js';
import unionpay from './unionpay/index.js';
import wechat from './wechat/index.js';

export const apps = {
    wechat,
    alipay,
    unionpay,
    'jd-baitiao': jd,
    icbc,
    douyin,
    pdd,
    taobao,
};
