import { taobaoPrice } from '../js/core/taobao.js';
import { pddPrice } from '../js/core/pdd.js';
import { orderTotals, price } from '../js/core/douyin.js';
import { unionAmount } from '../js/core/unionpay.js';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { random } from '../js/core/generator.js';
import { variants, dhash } from './augment.js';

import { contribution as bankContribution } from '../js/core/icbc.js';
import { amountText, contribution, money } from '../js/core/jd.js';
import sharp from 'sharp';
export const hash = (v) => createHash('sha256').update(v).digest('hex');
export const json = (v) => JSON.stringify(v) + '\n';
export function atomic(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.tmp', data);
    fs.renameSync(file + '.tmp', file);
}
export function check(a) {
    const { page: p, annotations: n, business: b } = a;
    if (['douyin', 'pdd', 'taobao'].includes(p.platform)) {
        for (const t of b.transactions || [b]) {
            if (
                t.unitCents * t.quantity + t.shippingCents - t.discountCents !== t.amountCents ||
                t.paidCents !==
                    (t.eventKind === 'cancelled' ? null : t.state === 'closed' ? 0 : t.amountCents) ||
                t.refundCents > t.paidCents
            )
                throw Error('订单金额不一致');
        }
    }
    if (p.kind === 'transaction_list') {
        if (
            !b.transactions.length ||
            n.rows.length !== b.transactions.length ||
            a.display.transactions.length !== n.rows.length
        )
            throw Error('列表笔数错误');
        const ids = new Set();
        for (const [i, t] of b.transactions.entries()) {
            const row = n.rows[i],
                v = a.display.transactions[i],
                totals = ['douyin', 'pdd', 'taobao'].includes(p.platform)
                    ? orderTotals(t)
                    : ['icbc', 'unionpay'].includes(p.platform)
                      ? bankContribution(t)
                      : contribution(t.eventKind, t.amountCents);
            if (
                ids.has(t.id) ||
                t.id !== row.transactionId ||
                v.id !== t.id ||
                v.amount !==
                    (['douyin', 'pdd', 'taobao'].includes(p.platform)
                        ? p.platform === 'taobao'
                            ? taobaoPrice(t.amountCents)
                            : p.platform === 'pdd'
                              ? pddPrice(t.amountCents)
                              : price(t.amountCents)
                        : p.platform === 'unionpay'
                          ? unionAmount(t, b.messages)
                          : amountText(t)) ||
                !v.title ||
                !Number.isSafeInteger(t.amountCents) ||
                (t.eventKind === 'preauth_release' ? t.amountCents !== 0 : t.amountCents <= 0) ||
                totals.expenseCents !== t.summaryContribution.expenseCents ||
                totals.incomeCents !== t.summaryContribution.incomeCents
            )
                throw Error('交易行错误 ' + t.id);
            if (p.platform === 'unionpay') {
                if (v.account !== t.account || !v.createdAt) throw Error('账户或时间关联错误');
                if (
                    b.messages
                        ? v.status !== t.status ||
                          v.createdAt !==
                              t.createdAt.slice(0, 16).replace(/(\d+)-(\d+)-(\d+)/, '$1年$2月$3日')
                        : v.createdAt !== t.createdAt.slice(11, 16) ||
                          !row.dateLineIds?.some((id) =>
                              n.lines.some(
                                  (l) =>
                                      l.id === id &&
                                      l.month === t.createdAt.slice(0, 7) &&
                                      l.text.startsWith(t.createdAt.slice(5, 10).replace('-', '.')),
                              ),
                          )
                )
                    throw Error('消息状态或日期缺失');
            }
            if (p.platform === 'icbc') {
                const day = n.lines.find((l) => l.id === row.dateLineIds?.[0]);
                if (
                    day?.role !== 'day' ||
                    Number(day.text) !== Number(t.createdAt.slice(8, 10)) ||
                    v.createdAt !== t.createdAt.slice(11) ||
                    v.card !== t.cardType + t.card.slice(-4)
                )
                    throw Error('日期或卡号关联错误');
                if (t.balanceCents < 0 || !Number.isSafeInteger(t.balanceCents))
                    throw Error('交易后余额无效');
                if (v.balance !== '余额: ' + money(t.balanceCents) || Boolean(v.excluded) !== t.excluded)
                    throw Error('余额或排除标志错误');
                if (
                    i > 0 &&
                    b.transactions[i - 1].balanceCents !==
                        t.balanceCents +
                            (b.transactions[i - 1].direction === 'income' ? 1 : -1) *
                                b.transactions[i - 1].amountCents
                )
                    throw Error('流水余额不连续');
            }
            ids.add(t.id);
            const amountIds = n.fieldLinks['transactions.' + t.id + '.amountCents'];
            if (amountIds?.length !== 1 || !row.lineIds.includes(amountIds[0])) throw Error('金额关联错误');
            for (const id of row.lineIds) {
                const line = n.lines.find((l) => l.id === id);
                if (
                    line?.transactionId !== t.id ||
                    line.box.some((v, k) => (k < 2 ? v < row.box[k] : v > row.box[k])) ||
                    (id === amountIds[0] && line.text !== v.amount)
                )
                    throw Error('跨行或截断 ' + id);
            }
        }
        for (const [i, m] of b.months.entries()) {
            const items = b.transactions.filter((t) => t.createdAt.startsWith(m.month));
            if (items.length !== m.visibleCount || !items.length || m.count < items.length)
                throw Error('月份分组错误');
            for (const key of ['expense', 'income']) {
                const value = m[key + 'Cents'];
                if (
                    p.platform !== 'icbc' &&
                    !b.messages &&
                    !a.display.months[i][key].endsWith('¥' + money(value))
                )
                    throw Error('汇总显示错误');
                if (
                    m.summarySource === 'computed' &&
                    m.count === items.length &&
                    items.reduce((s, t) => s + t.summaryContribution[key + 'Cents'], 0) !== value
                )
                    throw Error('汇总错误');
            }
        }
    } else if (
        !a.display.amount ||
        !Number.isSafeInteger(b.amountCents) ||
        (b.eventKind === 'preauth_release' ? b.amountCents !== 0 : b.amountCents <= 0) ||
        Math.round(Number(a.display.amount.replace(/[^0-9.]/g, '')) * 100) !== b.amountCents
    )
        throw Error('金额与显示不符');
    for (const {
        box: [x, y, r, d],
    } of [...n.lines, ...n.ignoredRegions, ...(n.rows || [])])
        if (!(x >= 0 && y >= 0 && r <= p.width && d <= p.height && r > x && d > y)) throw Error('坐标越界');
    if (!b.transactions && !n.fieldLinks.amountCents?.length) throw Error('缺少主金额关联');
    for (const ids of Object.values(n.fieldLinks))
        for (const id of ids) if (!n.lines.some((l) => l.id === id)) throw Error('字段关联缺失');
    for (const e of n.entities) {
        if (e.type === 'AMOUNT' && Math.round(Number(e.text.replace(/,/g, '')) * 100) !== e.valueCents)
            throw Error('金额实体不匹配');
        const line = n.lines.find((l) => l.id === e.lineId);
        if (!line || [...line.text].slice(e.start, e.end).join('') !== e.text) throw Error('实体错位');
    }
}
function groups(g, c) {
    const r = random('split:' + g)();
    return r < c.train ? 'train' : r < c.train + c.validation ? 'validation' : 'synthetic-test';
}
export async function save(dir, cfg, job, index, capture, single) {
    const { png, ...data } = capture;
    const sampleId =
        (single ? 'sample' : 'ms-' + String(index + 1).padStart(8, '0')) +
        '-' +
        job.theme +
        (job.pageCount > 1 ? '-p' + (job.pageIndex + 1) : '');
    const a = {
        schemaVersion: job.business.transactions ? 2 : 1,
        source: 'synthetic',
        generator: 'mockscreen',
        sampleId,
        groupId: job.groupId,
        seed: job.seed,
        business: job.business,
        ...data,
    };
    const rows = [];
    for await (const { image, label, ext } of variants(
        Buffer.from(png, 'base64'),
        a,
        single ? null : cfg.augmentation,
    )) {
        check(label);
        const shard = String(Math.floor(index / cfg.output.shardSize)).padStart(6, '0');
        const file = label.sampleId + '.' + ext,
            meta = label.sampleId + '.json';
        const row = {
            id: label.sampleId,
            index,
            groupId: a.groupId,
            source: a.source,
            seed: a.seed,
            split: groups(a.groupId, cfg.splits),
            image: single ? file : 'images/' + shard + '/' + file,
            annotation: single ? meta : 'annotations/' + shard + '/' + meta,
            imageSha256: hash(image),
            annotationSha256: hash(json(label)),
            dhash: cfg.quality.reportNearDuplicates ? await dhash(image) : null,
            template: job.template,
            device: job.device,
            theme: job.theme,
            pageKind: label.page.kind,
            ...(a.business.transactions
                ? {
                      transactionCount: a.business.transactions.length,
                      monthCount: a.business.months.length,
                      eventKinds: a.business.transactions.map((t) => t.eventKind),
                      pageIndex: job.pageIndex,
                      listType: a.business.listType,
                      amounts: a.business.transactions.map((t) => t.amountCents),
                      summaries: a.business.months.map((m) => [m.expenseCents, m.incomeCents]),
                      shortened: a.display.transactions.filter((t) => t.title.endsWith('…')).length,
                  }
                : {
                      eventKind: a.business.eventKind,
                      amountCents: a.business.amountCents,
                      expanded: a.business.expanded,
                      installments: a.business.installments,
                      discount: !!a.business.discountCents,
                      cashback: !!a.business.cashbackCents,
                  }),
        };
        atomic(path.join(dir, row.image), image);
        atomic(path.join(dir, row.annotation), json(label));
        rows.push(row);
    }
    return rows;
}
export function intact(dir, row) {
    try {
        return (
            hash(fs.readFileSync(path.join(dir, row.image))) === row.imageSha256 &&
            hash(fs.readFileSync(path.join(dir, row.annotation))) === row.annotationSha256
        );
    } catch {
        return false;
    }
}
export function finish(dir, completed, errors, cfg) {
    const accepted = [],
        dups = [],
        seen = new Map(),
        near = new Map();
    for (const [, rows] of [...completed].sort(([i], [j]) => i - j))
        for (const row of rows) {
            const exact = seen.get(row.imageSha256),
                similar = row.dhash && near.get(row.dhash);
            if (exact || similar) dups.push({ id: row.id, other: exact || similar, exact: !!exact });
            if (exact && cfg.quality.rejectExactDuplicates) continue;
            seen.set(row.imageSha256, row.id);
            near.set(row.dhash, row.id);
            accepted.push(row);
        }
    atomic(dir + '/manifest.jsonl', accepted.map(json).join(''));
    for (const split of ['train', 'validation', 'synthetic-test'])
        atomic(
            dir + '/splits/' + split + '.jsonl',
            accepted
                .filter((r) => r.split === split)
                .map(json)
                .join(''),
        );
    const reports = {
        duplicates: dups,
        failures: errors,
        rejects: dups.filter((r) => r.exact && cfg.quality.rejectExactDuplicates),
    };
    for (const [name, items] of Object.entries(reports))
        atomic(dir + '/reports/' + name + '.jsonl', items.map(json).join(''));
    const result = {
        completed: completed.size,
        images: accepted.length,
        failed: errors.length,
        rejected: reports.rejects.length,
    };
    atomic(dir + '/reports/quality.json', json(result));
    atomic(dir + '/.state/checkpoint.json', json(result));
    atomic(dir + '/reports/statistics.json', json(stats(accepted)));
    return result;
}
export function stats(rows) {
    const out = { images: rows.length };
    function add(key, v) {
        if (v == null) return;
        const map = (out[key] ??= {});
        map[v] = (map[v] || 0) + 1;
    }
    for (const r of rows) {
        for (const k of [
            'template',
            'theme',
            'device',
            'split',
            'pageKind',
            'transactionCount',
            'monthCount',
            'listType',
            'expanded',
            'installments',
            'discount',
            'cashback',
            'shortened',
        ])
            add(k, r[k]);
        for (const k of r.eventKinds || [r.eventKind]) add('eventKind', k);
        for (const n of r.amounts || [r.amountCents])
            add('amount', n === 0 ? 'zero' : [100, 2000, 10000, 100000].find((x) => n < x) || '100000+');
        for (const [expense, income] of r.summaries || []) {
            add('monthlyExpenseCents', expense);
            add('monthlyIncomeCents', income);
        }
    }
    return out;
}
export async function validate(dir, rows, strict) {
    const ids = new Set(),
        group = new Map(),
        images = new Set();
    for (const r of rows) {
        if (
            ids.has(r.id) ||
            !intact(dir, r) ||
            images.has(r.imageSha256) ||
            (group.has(r.groupId) && group.get(r.groupId) !== r.split)
        )
            throw Error('索引或文件校验失败 ' + r.id);
        ids.add(r.id);
        images.add(r.imageSha256);
        group.set(r.groupId, r.split);
        const a = JSON.parse(fs.readFileSync(path.join(dir, r.annotation)));
        check(a);
        if (a.sampleId !== r.id || a.groupId !== r.groupId) throw Error('标注对应错误');
        if (strict) {
            const m = await sharp(path.join(dir, r.image)).metadata();
            if (m.width !== a.page.width || m.height !== a.page.height) throw Error('图片尺寸错误');
        }
    }
    if (strict) {
        const q = JSON.parse(fs.readFileSync(dir + '/reports/quality.json'));
        if (q.images !== rows.length || q.failed || q.rejected) throw Error('数据集不完整');
        for (const split of ['train', 'validation', 'synthetic-test'])
            if (
                fs.readFileSync(dir + '/splits/' + split + '.jsonl', 'utf8') !==
                rows
                    .filter((r) => r.split === split)
                    .map(json)
                    .join('')
            )
                throw Error('分组不一致');
    }
    return { valid: rows.length };
}
export function preview(dir, rows, count) {
    const esc = (v) =>
        String(v)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');
    function overlay({ box: [x, y, right, bottom], role, transactionId }, row) {
        const label = esc([transactionId, role].filter(Boolean).join(' '));
        return (
            '<g class="' +
            (row ? 'row' : 'line') +
            '"><title>' +
            label +
            '</title><rect x="' +
            x +
            '" y="' +
            y +
            '" width="' +
            (right - x) +
            '" height="' +
            (bottom - y) +
            '"/>' +
            (row ? '<text x="' + x + '" y="' + (y + 32) + '">' + label + '</text>' : '') +
            '</g>'
        );
    }

    const html = rows.slice(0, count).map((r) => {
        const { page: p, annotations: a } = JSON.parse(fs.readFileSync(path.join(dir, r.annotation)));
        return (
            '<figure data-events="' +
            esc((r.eventKinds || [r.eventKind]).join(' ')) +
            '" data-count="' +
            (r.transactionCount || 1) +
            '"><figcaption>' +
            esc(r.id) +
            '</figcaption><svg viewBox="0 0 ' +
            p.width +
            ' ' +
            p.height +
            '"><image href="../' +
            esc(r.image) +
            '" width="100%" height="100%"/>' +
            (a.rows || []).map((x) => overlay(x, true)).join('') +
            a.lines.map((x) => overlay(x, false)).join('') +
            '</svg></figure>'
        );
    });
    const events = new Set(rows.slice(0, count).flatMap((r) => r.eventKinds || [r.eventKind]));
    atomic(
        dir + '/reports/preview.html',
        `<!DOCTYPE html><meta charset="utf-8"><style>body{font:15px system-ui}figure{display:inline-block;width:320px;margin:12px}figure[hidden]{display:none}rect{fill:none;stroke:#00b591;stroke-width:3;pointer-events:all}.row rect{stroke:#ed802a}text{font-size:30px;fill:#ed802a}#lines:checked~figure .line,#rows:checked~figure .row{display:none}</style>
    <select id="event"><option value="">全部事件</option>${[...events].map((e) => '<option>' + esc(e) + '</option>').join('')}</select>
    <input type="number" min="1" placeholder="交易笔数" id="count"><input type="checkbox" id="lines">隐藏文字框 <input type="checkbox" id="rows">隐藏行框 · 悬停查看金额角色<hr>
    ${html.join('')}<script>document.oninput=()=>{const e=document.querySelector('#event').value,c=document.querySelector('#count').value;for(const f of document.querySelectorAll('figure'))f.hidden=!!((e&&!f.dataset.events.split(' ').includes(e))||(c&&c!==f.dataset.count))}</script>`,
    );
}
