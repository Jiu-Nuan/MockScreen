import { apps } from '../apps/index.js';

export { apps };
export const templates = {};
export const aliases = {};

for (const [platform, app] of Object.entries(apps)) {
    for (const [id, meta] of Object.entries(app.templates)) {
        if (!id.startsWith(platform + '-')) throw Error(`模板 ${id} 与平台 ${platform} 前缀不一致`);
        templates[id] = { ...meta, id, platform, supportsPaymentMethod: true };
    }
    Object.assign(aliases, app.aliases || {});
}

// 使用完整的平台前缀，兼容带连字符的应用名。
export function templatePath(id) {
    const { platform } = templates[id] ?? {};
    if (!platform || !id.startsWith(platform + '-')) throw Error('未知模板 ' + id);
    return 'templates/' + platform + '/' + id.slice(platform.length + 1) + '/main.js';
}

export function loadTemplate(id) {
    return import(new URL('../../' + templatePath(id), import.meta.url).href);
}
