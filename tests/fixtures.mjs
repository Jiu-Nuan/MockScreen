import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 保留参考图序号，测试不需要重复维护各场景的路径表。
export function examplePath(app, number) {
    const root = new URL('../examples/' + app + '/', import.meta.url);
    const prefix = String(number).padStart(2, '0') + '-';
    const files = readdirSync(root, { recursive: true }).filter(
        (file) => file.split(/[\\/]/).at(-1).startsWith(prefix) && file.endsWith('.json'),
    );
    if (files.length !== 1) throw Error(app + ' 样例编号应唯一 ' + prefix);
    return fileURLToPath(new URL(files[0], root));
}
export const exampleFor = (app) => (number) => JSON.parse(readFileSync(examplePath(app, number), 'utf8'));
