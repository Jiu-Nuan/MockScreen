import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { readRows } from '../cli/run.js';

fs.mkdirSync('.cache', { recursive: true });
const root = fs.mkdtempSync('.cache/integration-');
function cli(...args) {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['bin/mockscreen.js', '--json', ...args], {
        encoding: 'utf8',
    });
    assert.equal(status, 0, stdout + stderr);
    return JSON.parse(stdout).result;
}
try {
    const probe = join(root, 'overhang.jsonl');
    fs.writeFileSync(probe, JSON.stringify({
        template: 'jd-baitiao-list', globalIndex: 7, groupId: 'probe', records: 4,
        months: 1, listType: 'mixed', device: 'xiaomi-15', theme: 'weighted',
    }) + '\n');
    assert.equal(cli('batch', '--input', probe, '--seed', '7919', '--output', root + '/ink').images, 1);
    const two = join(root, 'reverse.jsonl');
    const first = JSON.parse(fs.readFileSync(probe, 'utf8'));
    fs.writeFileSync(two, [JSON.stringify({ ...first, globalIndex: 23, groupId: 'other' }),
        JSON.stringify(first)].join('\n') + '\n');
    cli('batch', '--input', two, '--workers', '2', '--seed', '7919', '--output', root + '/two');
    assert.equal(readRows(root + '/ink')[0].imageSha256, readRows(root + '/two')[1].imageSha256);
    const replay = root + '/replay';
    cli('batch', '--input', two, '--workers', '1', '--seed', '7919', '--replay', '--output', replay);
    const verified = fs.readFileSync(join(replay, 'replay.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
    const originals = readRows(root + '/two');
    assert.equal(verified.length, originals.length);
    for (const [i, r] of verified.entries()) {
        assert.equal(r.imageSha256, originals[i].imageSha256);
        assert.deepEqual(r.label, JSON.parse(fs.readFileSync(join(root + '/two', originals[i].annotation))));
    }
    for (const name of ['images', 'annotations', 'manifest.jsonl', '.state'])
        assert.ok(!fs.existsSync(join(replay, name)));
    const dry = cli(
        'batch',
        '--input',
        'examples/wechat/transfer/default.csv',
        '--dry-run',
        '--output',
        root + '/dry',
    );
    assert.equal(dry.baseImages, 3);
    assert.ok(!fs.existsSync(root + '/dry'));
    assert.equal(cli('list', 'templates').length, 29);
    const base = process.argv.includes('--legacy')
        ? ['batch', '--config', 'configs/dataset.yaml', '--count', '12', '--seed', '99']
        : [
              'batch',
              '--config',
              'configs/jd-baitiao/dataset.yaml',
              '--input',
              'examples/jd-baitiao/list/modes.jsonl',
              '--seed',
              '99',
          ];
    const dirs = [root + '/serial', root + '/parallel'];
    for (const [i, dir] of dirs.entries()) {
        const result = cli(...base, '--workers', i ? '4' : '1', '--output', dir);
        assert.equal(result.completed, process.argv.includes('--legacy') ? 12 : 5);
    }
    const rows = readRows(dirs[0]);
    assert.deepEqual(readRows(dirs[1]), rows, '并发改变了输出');
    // 修复一个损坏的文件并重放一个缺失的完成记录。
    const log = dirs[0] + '/.state/completed.jsonl';
    fs.writeFileSync(join(dirs[0], rows[0].image), 'broken');
    fs.writeFileSync(log, fs.readFileSync(log, 'utf8').trim().split('\n').slice(0, -1).join('\n') + '\n');
    const resumed = cli(...base, '--resume', '--workers', '2', '--output', dirs[0]);
    assert.equal(resumed.resumed, process.argv.includes('--legacy') ? 10 : 3);
    assert.deepEqual(readRows(dirs[0]), rows);
    assert.equal(cli('dataset', 'validate', dirs[0], '--strict').valid, rows.length);
    console.log('并发、恢复及校验通过');
    const dir = root + '/refund';
    cli('batch', '--input', 'examples/wechat/refund/default.jsonl', '--output', dir);
    const linked = readRows(dir);
    assert.equal(linked.length, 4);
    assert.equal(new Set(linked.map((r) => r.groupId)).size, 1);
    assert.equal(new Set(linked.map((r) => r.split)).size, 1);
    const example = cli(
        'generate',
        '--input',
        'examples/alipay/success/default.json',
        '--mode',
        'manual',
        '--output',
        root + '/manual',
    );
    assert.equal(example.images[0].amountCents, 1690);
    console.log('CSV、JSONL、手动 JSON 和退款配对通过');
} finally {
    fs.rmSync(root, { recursive: true, force: true });
}
