import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { imageBudget } from '../dataset/store.js';

test('恢复任务按实际图片用量检查写入上限，含原子替换临时空间', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'image-budget-'));
    try {
        const image = path.join(dir, 'images', '000000', 'a.png');
        const other = path.join(dir, 'images', '000000', 'b.png');
        fs.mkdirSync(path.dirname(image), { recursive: true });
        fs.writeFileSync(image, '123');
        const write = imageBudget(dir, 7, 0);
        assert.throws(() => write(other, Buffer.alloc(5)), /预算/);
        assert.throws(() => write(image, Buffer.alloc(6)), /预算/);
        assert.equal(fs.readFileSync(image, 'utf8'), '123');
        write(image, Buffer.alloc(2));
        write(other, Buffer.alloc(5));
        assert.equal(fs.statSync(other).size, 5);
        assert.throws(() => write(other, Buffer.alloc(1)), /预算/);
        assert.throws(() => imageBudget(dir, -1, 0), /预算/);
        assert.throws(() => imageBudget(dir, 100, Number.MAX_SAFE_INTEGER)(image, Buffer.alloc(2)), /余量/);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
