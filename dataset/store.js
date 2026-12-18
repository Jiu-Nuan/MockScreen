import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { random } from '../js/core/generator.js';
import { variants, dhash } from './augment.js';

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
    if (
        !a.display.amount ||
        !Number.isSafeInteger(b.amountCents) ||
        b.amountCents <= 0 ||
        Math.round(Number(a.display.amount.replace(/[^0-9.]/g, '')) * 100) !== b.amountCents
    )
        throw Error('金额与显示不符');
    for (const {
        box: [x, y, r, d],
    } of [...n.lines, ...n.ignoredRegions])
        if (!(x >= 0 && y >= 0 && r <= p.width && d <= p.height && r > x && d > y)) throw Error('坐标越界');
    if (!n.fieldLinks.amountCents?.length) throw Error('缺少主金额关联');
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
    const sampleId = (single ? 'sample' : 'ms-' + String(index + 1).padStart(8, '0')) + '-' + job.theme;
    const a = {
        schemaVersion: 1,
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
            eventKind: a.business.eventKind,
            amountCents: a.business.amountCents,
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
    for (const r of rows)
        for (const k of ['template', 'theme', 'device', 'eventKind', 'split', 'amount']) {
            const name =
                k === 'amount'
                    ? [100, 2000, 10000, 100000].find((n) => r.amountCents < n) || '100000+'
                    : r[k];
            const map = (out[k] ??= {});
            map[name] = (map[name] || 0) + 1;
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
    const html = rows.slice(0, count).map((r) => {
        const { page: p, annotations: a } = JSON.parse(fs.readFileSync(path.join(dir, r.annotation)));
        return (
            '<figure><figcaption>' +
            r.id +
            '</figcaption><svg viewBox="0 0 ' +
            p.width +
            ' ' +
            p.height +
            '"><image href="../' +
            r.image +
            '" width="100%" height="100%"/>' +
            a.lines
                .map(
                    ({ box: [x, y, w, h] }) =>
                        '<rect x="' +
                        x +
                        '" y="' +
                        y +
                        '" width="' +
                        (w - x) +
                        '" height="' +
                        (h - y) +
                        '"/>',
                )
                .join('') +
            '</svg></figure>'
        );
    });
    atomic(
        dir + '/reports/preview.html',
        '<!DOCTYPE html><meta charset="utf-8"><style>figure{display:inline-block;width:300px}rect{fill:none;stroke:#00b591;stroke-width:3}input:checked~figure rect{display:none}</style><input type="checkbox">隐藏文字框<hr>' +
            html.join(''),
    );
}
