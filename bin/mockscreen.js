#!/usr/bin/env node
import { Command } from 'commander';
import fs from 'node:fs';
import path from 'node:path';
import { run, config, usage, readRows, example } from '../cli/run.js';
import { launch, openPage } from '../cli/browser.js';
import { stats, validate, preview } from '../dataset/store.js';
import { templates } from '../js/core/registry.js';
import { DEVICES } from '../js/devices.js';
import { MERCHANT_PRESETS } from '../js/merchant-icons.js';
const program = new Command()
    .name('mockscreen')
    .version('1.0.0')
    .option('--json', '机器可读输出')
    .option('--dry-run', '仅检查')
    .exitOverride();
const print = (result) =>
    console.log(JSON.stringify({ ok: !process.exitCode, result }, null, program.opts().json ? 0 : 2));
const lists = {
    templates: Object.values(templates),
    devices: DEVICES,
    themes: ['light', 'dark', 'both', 'random'],
    scenes: [...new Set(Object.values(templates).map((t) => t.eventKind))],
    merchants: MERCHANT_PRESETS.map(({ file, ...rest }) => rest),
    'payment-methods': ['wallet', 'credit-card', 'debit-card'],
};
program
    .command('list <kind>')
    .description(Object.keys(lists).join(' | '))
    .action((k) => print(Object.hasOwn(lists, k) ? lists[k] : usage('未知列表')));
program
    .command('describe template <id>')
    .action((kind, id) =>
        print(kind === 'template' && Object.hasOwn(templates, id) ? templates[id] : usage('未知模板')),
    );
program
    .command('doctor')
    .option('--output <directory>')
    .action(async (o) => {
        let b;
        try {
            b = await launch();
            const p = await openPage(b);
            let folder = path.resolve(o.output || '.');
            while (!fs.existsSync(folder)) folder = path.dirname(folder);
            if (!fs.statSync(folder).isDirectory()) throw Error('输出路径不是目录');
            fs.accessSync(folder, fs.constants.W_OK);
            await p.evaluate(async (ids) => {
                const { loadTemplate } = await import('/js/core/registry.js');
                const { resources } = await import('/js/render/renderer.js');
                const { themed } = await import('/js/themes/index.js');
                for (const id of ids) {
                    const { template } = await loadTemplate(id);
                    for (const theme of ['light', 'dark']) await resources(themed(template, id, theme));
                }
            }, Object.keys(templates));
            if (parseInt(process.versions.node) < 22) process.exitCode = 3;
            print({ node: process.version, chromium: b.version(), fonts: true, resources: true });
        } catch (e) {
            process.exitCode = 3;
            print({ error: e.message });
        } finally {
            await b?.close();
        }
    });
for (const name of ['generate', 'batch']) {
    const cmd = program.command(name).description(name === 'batch' ? '批量生成数据集' : '生成单张或配对截图');
    for (const key of [
        'config',
        'template',
        'device',
        'theme',
        'amount',
        'merchant',
        'counterparty',
        'payment-method',
        'funding-method',
        'discount-cents',
        'group-id',
        'records',
        'months',
        'list-type',
        'pagination',
        'bill-month',
        'installments',
        'event-kind',
        'sheet',
        'reference-date',
        'header-style',
        'balance-cents',
        'opening-balance-cents',
        'input',
        'mode',
        'output',
        'seed',
        'workers',
    ])
        cmd.option('--' + key + ' <value>');
    cmd.option('--excluded').option('--expanded').option('--orders-expanded').option('--survey');
    if (name === 'batch')
        cmd.option('--count <number>')
            .option('--resume')
            .option('--max-image-bytes <bytes>', '限制本任务的图片字节数')
            .option('--min-free-bytes <bytes>', '保留磁盘空闲字节数')
            .option('--replay', '仅重绘并输出标注和图片摘要');
    cmd.action(async (o) => print(await run({ ...o, ...program.opts() }, name === 'generate')));
}
const conf = program.command('config');
conf.command('init')
    .option('--output <file>', '配置文件', 'dataset.yaml')
    .action((o) => {
        if (!program.opts().dryRun) fs.writeFileSync(o.output, example, { flag: 'wx' });
        print(o);
    });
conf.command('validate <file>').action((file) => {
    config({ config: file });
    print({ valid: true });
});
const dataset = program.command('dataset');
dataset
    .command('validate <directory>')
    .option('--strict')
    .action(async (dir, o) => {
        try {
            print(await validate(dir, readRows(dir), o.strict));
        } catch (e) {
            process.exitCode = 3;
            print({ error: e.message });
        }
    });
dataset.command('stats <directory>').action((dir) => print(stats(readRows(dir))));
dataset
    .command('preview <directory>')
    .option('--count <number>', '抽样数', '100')
    .action((dir, o) => {
        if (!program.opts().dryRun) preview(dir, readRows(dir), +o.count);
        print({ path: dir + '/reports/preview.html' });
    });
try {
    await program.parseAsync();
} catch (e) {
    if (e.exitCode === 0) process.exitCode = 0;
    else {
        process.exitCode = e.code?.startsWith('commander.') ? 2 : e.exitCode || 1;
        print({ error: e.message });
    }
}
