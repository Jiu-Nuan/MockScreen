// 分层抽查所有主题，核对业务字段与文字标注并生成方便逐张检查的预览。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { templates } from '../js/core/registry.js';
import { readRows } from '../cli/run.js';
import { preview, check } from '../dataset/store.js';
const dir = process.argv[2];
if (!dir) throw Error('请传入数据集目录');
const groups = new Map();
const manifest = readRows(dir);
const jdOnly = manifest.every((r) => r.template.startsWith('jd-baitiao-'));
const active = Object.keys(templates).filter((id) =>
    jdOnly ? id.startsWith('jd-baitiao-') : manifest.some((r) => r.template === id),
);
if (jdOnly)
    active.splice(
        active.indexOf('jd-baitiao-list'),
        1,
        ...['purchase', 'refund', 'repayment', 'preauth', 'mixed'].map((k) => 'jd-baitiao-list-' + k),
    );
for (const template of active) for (const theme of ['light', 'dark']) groups.set(template + '-' + theme, []);
for (const row of manifest) {
    if (row.id.includes('-aug')) continue;
    const list = groups.get(
        row.template + (jdOnly && row.listType ? '-' + row.listType : '') + '-' + row.theme,
    );
    if (list.length >= 20) continue;
    const a = JSON.parse(fs.readFileSync(path.join(dir, row.annotation)));
    check(a);
    for (const k of templates[row.template].fields) {
        assert.ok(a.display[k], row.id + ' 缺少 ' + k);
        if (k.endsWith('Id')) assert.equal(a.display[k].replaceAll('\n', ''), a.business[k]);
    }
    list.push(row);
}
for (const [key, items] of groups) assert.equal(items.length, 20, key);
const selected = [...groups.values()].flat();
preview(dir, selected, selected.length);
console.log('通过字段抽查，已更新叠框预览', selected.length);
