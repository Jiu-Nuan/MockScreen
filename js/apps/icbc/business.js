import { paginate } from '../../core/ledger.js';

// 摘要、方向、场所、分类、对方户名和行别按同一业务场景生成。
export const scenes = {
    purchase: ['消费', 'expense', '财付通-示例商店', '购物消费', '示例商店', '财付通支付科技有限公司'],
    repayment: ['还款', 'expense', '网银在线-京东白条', '信用卡还款', '京东白条', '网银在线-备付金账户'],
    refund: ['退款', 'income', '抖音支付-示例生活服务', '退款', '示例生活服务', '抖音支付科技有限公司'],
    recharge: ['充值', 'expense', '财付通-群收款', '充值缴费', '群收款', '财付通支付科技有限公司'],
    subsidy: ['社保补贴', 'income', '', '保险理赔', '代发', '中国工商银行', '社保补贴'],
    cardless: ['无卡支付', 'expense', '网上银行', '其他支出', '示例商户', '中国银联股份有限公司'],
    credit: ['银联入账', 'income', '网上银行', '其他收入', '■', '中国银联股份有限公司', '余额宝提现'],
    withdrawal: ['余额宝提现', 'income', '支付宝', '其他收入', '支付宝', '支付宝支付有限公司'],
};
function integer(v, min = 0, max = 999999999) {
    if (!/^\d+$/.test(String(v)) || +v < min || +v > max) throw Error('金额或数量超出范围');
    return Number(v);
}
function bool(v, def) {
    if (v == null) return def;
    if (!['true', 'false'].includes(String(v))) throw Error('开关需要布尔值');
    return String(v) === 'true';
}
function mask(value, defaultValue) {
    const s = value ?? defaultValue;
    if (!/^\d{4}\*{4}\d{4}$/.test(s)) throw Error('卡号及账户须使用四位前缀、四个星号和四位尾号');
    return s;
}
export function contribution(t) {
    return {
        expenseCents: !t.excluded && t.direction === 'expense' ? t.amountCents : 0,
        incomeCents: !t.excluded && t.direction === 'income' ? t.amountCents : 0,
    };
}
export function icbcJob(
    input,
    cfg,
    { seed, id, theme, device, r, int, bar, digits, cents, timestamp, status, styleId, icons, weighted },
) {
    const list = id === 'icbc-list',
        manual = cfg.dataset?.mode === 'manual';
    const headerRandom = r();
    const pagination = input.pagination || 'single',
        header = input.headerStyle || (headerRandom < 0.5 ? 'banner' : 'compact');
    if (!['single', 'paginate'].includes(pagination) || !['compact', 'banner'].includes(header))
        throw Error('分页或月份样式无效');
    if (
        input.transactions != null &&
        (!list || !Array.isArray(input.transactions) || !input.transactions.length)
    )
        throw Error('交易列表无效');
    if (list && (input.amount != null || input.amountCents != null || (manual && !input.transactions)))
        throw Error('请逐行指定工行交易');
    const count = list ? integer(input.transactions?.length ?? input.records ?? int(4, 12), 1, 1000) : 1;
    const months = integer(input.months ?? 1, 1, Math.min(100, count));
    const ref = input.referenceDate || '2025-06-26';
    const base = timestamp(ref + ' 23:59:59') + 28800000;
    const card = mask(input.card ?? input.transactions?.[0]?.card, '0000****' + digits(4)),
        account = mask(input.account ?? input.transactions?.[0]?.account, '0001****' + digits(4));
    const expanded = bool(input.expanded, r() < 0.6);
    if (input.groupId != null && !/^[\w-]+$/.test(input.groupId)) throw Error('请使用模拟分组编号');
    if (list && input.balanceCents != null) throw Error('请用 openingBalanceCents 指定列表期初余额');
    if (!list && (input.months || input.records)) throw Error('详情不支持列表参数');
    const rows = Array.from({ length: count }, (_, i) => {
        const v = list ? input.transactions?.[i] || {} : input;
        const eventKind =
            v.eventKind || input.eventKind || Object.keys(scenes)[int(0, Object.keys(scenes).length - 1)];
        if (!Object.hasOwn(scenes, eventKind)) throw Error('未知工行场景');
        if (manual && (!v.eventKind || !v.createdAt || (v.amount == null && v.amountCents == null)))
            throw Error('手动模式需要场景、金额、时间');
        const [summary, direction, venue, category, counterparty, bank, detail = ''] = scenes[eventKind];
        const month = new Date(base);
        month.setUTCDate(1);
        month.setUTCMonth(month.getUTCMonth() - (i % months));
        const day = Math.max(1, Math.min(28, new Date(base).getUTCDate()) - Math.floor(i / months / 2));
        month.setUTCDate(day);
        month.setUTCHours(int(1, 22), int(0, 59), int(0, 59));
        const createdAt = new Date(v.createdAt ? timestamp(v.createdAt) + 28800000 : month.getTime())
            .toISOString()
            .slice(0, 19)
            .replace('T', ' ');
        const ranges = cfg.business?.amount?.ranges;
        const range =
            ranges?.[
                weighted(
                    ranges.map((x) => x.weight),
                    r,
                )
            ];
        const n = integer(
            v.amount != null
                ? cents(v.amount)
                : (v.amountCents ?? int(range?.minCents ?? 100, range?.maxCents ?? 30000)),
            1,
        );
        if (v.amountCents != null && +v.amountCents !== n) throw Error('金额冲突');
        const key = String(v.id || v.transactionId || 'sim-' + digits(12));
        if (!/^[\w-]+$/.test(key)) throw Error('交易编号无效');
        const t = {
            id: key,
            paymentMethod: input.paymentMethod || v.paymentMethod || '',
            eventKind,
            summary: v.summary || summary,
            direction,
            amountCents: n,
            createdAt,
            category: v.category || category,
            venue: v.venue ?? venue,
            counterparty: v.counterparty ?? counterparty,
            detail: v.detail ?? detail,
            excluded: bool(v.excluded ?? input.excluded, eventKind === 'repayment'),
            card,
            account,
            cardType: v.cardType || input.cardType || '工银借记卡',
        };
        if (list) {
            if ((v.card && v.card !== card) || (v.account && v.account !== account))
                throw Error('同一账单须使用同一账户');
            if (v.balanceCents != null) t.balanceCents = integer(v.balanceCents);
        } else {
            Object.assign(t, {
                transactionId: key,
                expanded,
                counterparty: v.counterparty ?? counterparty,
                counterpartyBank: v.counterpartyBank || bank,
                counterpartyAccount: mask(v.counterpartyAccount, '0002****' + digits(4)),
                currency: '人民币',
                country: 'CHN',
                bookedCents: n,
                transactionCents: n,
                serial:
                    v.serial ??
                    (['refund', 'credit', 'subsidy'].includes(eventKind)
                        ? ''
                        : digits(eventKind === 'repayment' ? 28 : 16)),
                owner: v.owner || '',
                tag: v.tag || '',
                note: v.note || '',
                showOrder: bool(v.showOrder, eventKind === 'recharge'),
            });
            if ([...t.note].length > 50 || (t.serial && !/^\d{1,28}$/.test(t.serial)))
                throw Error('备注或流水号无效');
        }
        for (const value of [
            t.owner,
            t.note,
            t.venue,
            t.summary,
            t.counterparty,
            t.detail,
            t.tag,
            t.category,
            t.cardType,
            t.counterpartyBank,
        ]) {
            if (value != null && (typeof value !== 'string' || /\d{12,}/.test(value)))
                throw Error('文本字段请使用脱敏内容');
        }
        t.summaryContribution = contribution(t);
        return t;
    });
    // 不计入收支仍会影响银行余额；从任意一个已知余额反推期初，再逐笔校验。
    let delta = 0,
        lowest = 0,
        opening = input.openingBalanceCents != null ? integer(input.openingBalanceCents) : null;
    const chronological = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).reverse();
    for (const t of chronological) {
        delta += t.direction === 'income' ? t.amountCents : -t.amountCents;
        lowest = Math.min(lowest, delta);
        const known = list ? t.balanceCents : input.balanceCents;
        if (known != null) {
            const start = integer(known) - delta;
            if (opening != null && start !== opening) throw Error('余额与交易流水不一致');
            opening = start;
        }
        t.balanceCents = delta;
    }
    opening ??= int(500, 300000) - lowest;
    if (opening + lowest < 0) throw Error('账户余额不足');
    for (const t of rows) t.balanceCents += opening;
    const all = list
        ? paginate(
              rows,
              {},
              {
                  top: header === 'banner' ? 334 : 344,
                  bottom: 2000,
                  header: header === 'banner' ? 202 : 104,
                  row: 244,
                  gap: 0,
              },
          )
        : [null];
    const pages = (pagination === 'paginate' ? all : all.slice(0, 1)).map((p, pageIndex) => {
        const business = list
            ? { ...p, headerStyle: header, openingBalanceCents: opening, totalCount: count, listType: 'icbc' }
            : rows[0];
        return {
            template: id,
            device,
            theme,
            seed,
            groupId: input.groupId || (list ? 'icbc-' + seed : rows[0].id),
            pageIndex,
            pageCount: all.length,
            business,
            controls: {
                data: business,
                time: rows[0].createdAt.slice(11, 16),
                battery: int(...(status.batteryRange || [5, 100]), bar),
            },
            status: {
                styleId,
                foreground: status.foreground || 'auto',
                charging: bar() < (status.chargingProbability ?? 0.18),
                showBatteryPercent: true,
                leftTargets: icons.left,
                rightTargets: icons.right,
            },
        };
    });
    return { ...pages[0], pages, ledger: rows };
}
