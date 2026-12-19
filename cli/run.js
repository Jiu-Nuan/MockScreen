import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import YAML from 'yaml';
import Ajv from 'ajv';
import { parse } from 'csv-parse';
import { createHash } from 'node:crypto';
import { STATUS_BAR_STYLES } from '../js/statusbar.js';
import { linkedGroups } from '../js/core/groups.js';
import { generate } from '../js/core/generator.js';
import { apps, templates } from '../js/core/registry.js';
import { DEVICES } from '../js/devices.js';
import { root, openPage, launch } from './browser.js';
import { atomic, hash, json, intact, finish, save, preview, imageBudget } from '../dataset/store.js';
export const example = fs.readFileSync(root + 'configs/dataset.yaml', 'utf8');
export function usage(msg) {
    throw Object.assign(Error(msg), { exitCode: 2 });
}
function merge(a, b) {
    for (const [k, v] of Object.entries(b)) {
        if (!Object.hasOwn(a, k)) usage('未知配置 ' + k);
        if (
            v &&
            typeof v === 'object' &&
            !Array.isArray(v) &&
            !['templates', 'weights', 'types', 'events'].includes(k)
        )
            merge(a[k], v);
        else a[k] = v;
    }
    return a;
}
const validate = new Ajv().compile(JSON.parse(fs.readFileSync(root + 'schemas/config.json')));
export function config(o, single) {
    const cfg = YAML.parse(example);
    for (const app of Object.values(apps))
        if (app.config) cfg[app.config.key] = structuredClone(app.config.defaults);
    if (o.config) {
        try {
            merge(cfg, YAML.parse(fs.readFileSync(o.config, 'utf8')));
        } catch (error) {
            usage(error.message);
        }
    } else {
        cfg.dataset.mode = 'mixed';
        cfg.dataset.count = 1;
        cfg.augmentation.enabled = false;
        cfg.runtime.workers = Math.max(
            1,
            Math.min(4, os.availableParallelism(), Math.floor(os.freemem() / 536870912)),
        );
        if (single) {
            cfg.templates = { [Object.keys(templates)[0]]: 1 };
            cfg.appearance.theme.strategy = 'light';
            cfg.devices.weights = { 'iphone-15-pro-max': 1 };
        }
    }
    if (o.mode) cfg.dataset.mode = o.mode;
    if (o.count) cfg.dataset.count = Number(o.count);
    if (o.seed) cfg.dataset.seed = Number(o.seed);
    if (o.workers) cfg.runtime.workers = Number(o.workers);
    if (o.output) cfg.output.directory = o.output;
    if (!validate(cfg)) usage(JSON.stringify(validate.errors));
    for (const [weights, keys] of [
        [cfg.templates, Object.keys(templates)],
        [cfg.devices.weights, DEVICES.map((d) => d.id)],
        [cfg.appearance.theme.weights, ['light', 'dark']],
        [cfg.business.paymentMethods.weights, ['wallet', 'credit-card', 'debit-card']],
    ]) {
        if (!Object.values(weights).some((w) => w > 0) || Object.keys(weights).some((k) => !keys.includes(k)))
            usage('配置权重错误');
    }
    for (const app of Object.values(apps))
        try {
            app.config?.validate?.(cfg);
        } catch (error) {
            usage(error.message);
        }
    const b = cfg.business;
    if (!STATUS_BAR_STYLES.some((s) => s.id === cfg.appearance.statusBar.style)) usage('未知状态栏样式');
    const { resize, blur, jpeg } = cfg.augmentation;
    for (const [a, z] of [
        cfg.appearance.statusBar.batteryRange,
        resize.scaleRange,
        blur.sigmaRange,
        jpeg.qualityRange,
    ])
        if (a > z) usage('区间上下限错误');
    if (
        !(Date.parse(b.time.start) < Date.parse(b.time.end)) ||
        b.amount.ranges.some((x) => x.minCents > x.maxCents) ||
        b.refund.minDelaySeconds > b.refund.maxDelaySeconds ||
        b.discount.minCents > b.discount.maxCents
    )
        usage('分布范围错误');
    const { train, validation, syntheticTest } = cfg.splits;
    if (Math.abs(train + validation + syntheticTest - 1) > 1e-9) usage('拆分比例错误');
    return cfg;
}
async function* inputs(file, n) {
    if (!file) {
        for (let i = 0; i < n; i++) yield {};
        return;
    }
    if (file.endsWith('.json')) {
        const data = JSON.parse(fs.readFileSync(file));
        yield* Array.isArray(data) ? data : [data];
        return;
    }
    if (!/\.(jsonl|csv)$/.test(file)) usage('输入仅支持 JSON、JSONL 或 CSV');
    const stream = fs.createReadStream(file);
    if (file.endsWith('.csv')) {
        for await (const row of stream.pipe(parse({ columns: true, bom: true, skip_empty_lines: true })))
            yield Object.fromEntries(Object.entries(row).filter(([, v]) => v !== ''));
    } else
        for await (const l of readline.createInterface({ input: stream })) if (l.trim()) yield JSON.parse(l);
}
async function inputHash(file) {
    const digest = createHash('sha256');
    for await (const bytes of fs.createReadStream(file)) digest.update(bytes);
    return digest.digest('hex');
}
function fingerprint() {
    const entries = {};
    for (const f of [
        'js',
        'templates',
        'css',
        'icons',
        'fonts',
        'cli',
        'dataset',
        'bin',
        'schemas',
        'package-lock.json',
    ]) {
        const files = f.endsWith('.json')
            ? [f]
            : fs
                  .readdirSync(root + f, { recursive: true })
                  .sort()
                  .map((v) => f + '/' + v);
        for (const file of files)
            if (fs.statSync(root + file).isFile()) entries[file] = hash(fs.readFileSync(root + file));
    }
    return entries;
}
async function timeout(task, ms) {
    let timer;
    try {
        return await Promise.race([
            task,
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(Error('渲染超时')), ms);
            }),
        ]);
    } finally {
        clearTimeout(timer);
    }
}
export async function run(o, single) {
    const cfg = config(o, single),
        runtime = cfg.runtime,
        dir = path.resolve(cfg.output.directory);
    const explicit = Object.fromEntries(
        [
            'template',
            'theme',
            'device',
            'amount',
            'merchant',
            'counterparty',
            'paymentMethod',
            'fundingMethod',
            'discountCents',
            'groupId',
            'listType',
            'months',
            'records',
            'pagination',
            'billMonth',
            'installments',
            'expanded',
            'ordersExpanded',
            'eventKind',
            'sheet',
            'referenceDate',
            'headerStyle',
            'balanceCents',
            'openingBalanceCents',
            'excluded',
            'survey',
        ]
            .filter((k) => o[k] !== undefined)
            .map((k) => [k, o[k]]),
    );
    const limit = single ? 1 : o.input && !o.count ? Infinity : cfg.dataset.count;
    let requested = 0,
        expected = 0;
    async function* source() {
        const grouped = new Map();
        for await (const row of inputs(o.input, cfg.dataset.count)) {
            const templateId = o.template || row.template,
                listTemplate = templates[templateId]?.fields.includes('transactions');
            if (o.input?.endsWith('.csv') && listTemplate) {
                const {
                    groupId,
                    template,
                    device,
                    theme,
                    listType,
                    pagination,
                    headerStyle,
                    openingBalanceCents,
                    ...transaction
                } = row;
                if (!groupId) usage('列表 CSV 必须有 groupId');
                if (!grouped.has(groupId))
                    grouped.set(groupId, {
                        groupId,
                        template,
                        device,
                        theme,
                        listType,
                        headerStyle,
                        openingBalanceCents,
                        pagination,
                        transactions: [],
                    });
                grouped.get(groupId).transactions.push(transaction);
            } else yield row;
        }
        yield* grouped.values();
    }
    const linked = linkedGroups();
    let groups;
    async function* jobs() {
        let i = 0;
        for await (const row of source()) {
            if (i >= limit) break;
            if (!row || typeof row !== 'object' || Array.isArray(row)) usage('输入记录必须是对象');
            const values = { ...row, ...explicit };
            if (explicit.amount !== undefined) delete values.amountCents;
            const job = generate(values, cfg, i);
            if (o.input && job.pages) {
                if (!groups) linked.add(i, values, job);
                else if (groups[i]) for (const page of job.pages) page.groupId = groups[i];
            }
            if (o.input && !job.pages && !values.groupId && !values.transactionId) {
                const { device, theme, ...source } = row;
                job.groupId =
                    'input-' + hash(JSON.stringify(source, Object.keys(source).sort())).slice(0, 24);
            }
            yield { i: i++, job };
        }
    }
    try {
        for await (const { job } of jobs()) {
            requested++;
            expected += (job.pages?.length || 1) * (job.theme === 'both' ? 2 : 1);
        }
        groups = linked.finish();
    } catch (e) {
        usage(e.message);
    }
    if (o.replay && (single || o.resume)) usage('重放校验使用独立目录，不能续写数据集');
    if (!requested) usage('没有输入记录');
    const dry = {
        requested,
        baseImages: expected,
        maxImages:
            expected *
            (1 + (!single && cfg.augmentation.enabled ? cfg.augmentation.variantsPerSelectedImage : 0)),
        dir,
    };
    if (o.dryRun) return dry;
    const log = dir + '/.state/completed.jsonl',
        completed = new Map(),
        errors = [];
    if (!single && fs.existsSync(dir) && fs.readdirSync(dir).length && !o.resume)
        usage('输出目录非空，请使用新目录或 --resume');
    if (
        single &&
        fs.existsSync(dir) &&
        fs.readdirSync(dir).some((f) => /^sample-(light|dark)(-p\d+)?\.(png|json)$/.test(f))
    )
        usage('样本已存在');
    const writeImage = imageBudget(dir, o.maxImageBytes, o.minFreeBytes);
    let browser = await launch();
    const pages = [];
    try {
        if (!single && !o.replay) {
            const files = fingerprint();
            const env = {
                files,
                version: 1,
                node: process.version,
                platform: process.platform,
                chromium: browser.version(),
                softwareCanvas: process.env.MOCKSCREEN_SOFTWARE_CANVAS === '1',
                input: o.input ? await inputHash(o.input) : null,
            };
            const signature = hash(json({ ...env, cfg: { ...cfg, runtime: null }, explicit }));
            if (o.resume) {
                if (JSON.parse(fs.readFileSync(dir + '/dataset.json')).signature !== signature)
                    usage('生成配置或环境不一致');
                for (const l of fs.readFileSync(log, 'utf8').split('\n')) {
                    if (!l) continue;
                    let entry;
                    try {
                        entry = JSON.parse(l);
                    } catch {
                        continue;
                    }
                    if (entry.rows.every((row) => intact(dir, row))) completed.set(entry.i, entry.rows);
                }
                fs.appendFileSync(log, '\n');
            } else {
                atomic(
                    dir + '/dataset.json',
                    json({ ...env, signature, source: 'synthetic', explicit, requested }),
                );
                atomic(dir + '/config.resolved.yaml', YAML.stringify(cfg));
                atomic(log, '');
            }
        }
        const resumed = completed.size;
        const retries = [];
        const iterator = jobs();
        let restarting;
        async function worker(slot) {
            let uses = 0;
            for await (const { i, job } of iterator) {
                if (completed.has(i)) continue;
                for (let retry = 0; retry <= runtime.maxRetries; retry++) {
                    try {
                        if (!browser.isConnected()) {
                            restarting ??= launch()
                                .then((b) => (browser = b))
                                .finally(() => (restarting = null));
                            await restarting;
                        }
                        if (!pages[slot] || pages[slot].isClosed() || uses >= runtime.recycleAfter) {
                            await pages[slot]?.close().catch(() => {});
                            pages[slot] = await openPage(browser);
                            uses = 0;
                        }
                        const rows = [];
                        for (const part of job.pages || [job])
                            for (const theme of job.theme === 'both' ? ['light', 'dark'] : [job.theme]) {
                                const data = { ...part, theme };
                                const result = await timeout(
                                    pages[slot].evaluate(
                                        async (j) => (await import('/js/render/capture.js')).capture(j),
                                        data,
                                    ),
                                    runtime.timeoutMs,
                                );
                                rows.push(...(await save(dir, cfg, data, i, result, single, o.replay, writeImage)));
                                uses++;
                            }
                        if (!single && !o.replay) fs.appendFileSync(log, json({ i, rows }));
                        completed.set(i, rows);
                        if (completed.size % cfg.output.progressEvery === 0)
                            console.error(completed.size + '/' + requested);
                        break;
                    } catch (e) {
                        if (e.code === 'IMAGE_BUDGET') throw e;
                        console.error('样本', i, '重试', retry, e.message);
                        retries.push({ index: i, retry, error: e.message });
                        await pages[slot]?.close().catch(() => {});
                        pages[slot] = null;
                        if (retry === runtime.maxRetries) errors.push({ index: i, error: e.message, retry });
                    }
                }
            }
        }
        await Promise.all(Array.from({ length: Math.min(requested, runtime.workers) }, (_, i) => worker(i)));
        if (single && errors.length) throw Error(errors[0].error);
        if (single) return { dir, images: completed.get(0) };
        if (o.replay) {
            if (errors.length || completed.size !== requested) throw Error('重放记录不完整');
            const records = [...completed.keys()].sort((a, b) => a - b).flatMap((i) => completed.get(i));
            fs.mkdirSync(dir, { recursive: true });
            atomic(path.join(dir, 'replay.jsonl'), records.map(json).join(''));
            return { dir, completed: completed.size, images: records.length };
        }
        const result = finish(dir, completed, errors, cfg);
        atomic(dir + '/reports/retries.jsonl', retries.map(json).join(''));
        if (result.failed || result.rejected) process.exitCode = 3;
        preview(dir, readRows(dir), cfg.output.previewCount);
        return { ...result, dir, resumed };
    } finally {
        await browser.close();
    }
}
export function readRows(dir) {
    return fs
        .readFileSync(dir + '/manifest.jsonl', 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l));
}
