import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { readRows } from '../cli/run.js';

fs.mkdirSync('.cache', { recursive: true });
const root = fs.mkdtempSync('.cache/layout-test-');
const rows = [];
for (const device of ['xiaomi-14', 'iphone-15-pro-max'])
    for (const align of ['left', 'center', 'right'])
        for (const size of [28, 37, 52])
            rows.push({
                device,
                template: 'unionpay-messages',
                globalIndex: 88,
                groupId: 'layout-test',
                amountLayout: { align, size },
            });
try {
    const source = root + '/input.jsonl';
    fs.writeFileSync(source, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    const dest = root + '/job';
    const proc = spawnSync(
        process.execPath,
        ['bin/mockscreen.js', 'batch', '--input', source, '--output', dest, '--workers', '3'],
        { encoding: 'utf8' },
    );
    assert.equal(proc.status, 0, proc.stderr);
    const generated = readRows(dest);
    assert.equal(generated.length, rows.length);
    let truth;
    for (const entry of generated) {
        const doc = JSON.parse(fs.readFileSync(dest + '/' + entry.annotation));
        truth ??= doc.business;
        assert.deepEqual(doc.business, truth);
        const layout = rows[entry.index].amountLayout;
        assert.deepEqual(doc.page.amountLayout, layout);
        const amounts = doc.annotations.lines.filter((l) => l.role === 'transaction_amount');
        assert.equal(amounts.length, 3);
        for (const line of amounts) {
            assert.equal(line.align, layout.align);
            assert.ok(line.font.includes(layout.size + 'px'));
            const [x, , r] = line.box;
            const anchor = { left: x, center: (x + r) / 2, right: r }[layout.align];
            assert.ok(
                Math.abs(anchor / doc.page.width - { left: 0.077, center: 0.5, right: 0.915 }[layout.align]) <
                    0.02,
            );
        }
    }
    console.log('18 个布局的业务、字号、对齐和物理坐标通过');
} finally {
    fs.rmSync(root, { recursive: true, force: true });
}
