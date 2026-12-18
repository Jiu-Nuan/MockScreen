import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { templatePath, templates } from '../js/core/registry.js';

const project = new URL('../', import.meta.url);
const apps = new Set(Object.values(templates).map(({ platform }) => platform));

function entries(path) {
    const root = new URL(path + '/', project);
    return readdirSync(root).map((name) => ({
        name,
        directory: statSync(new URL(name, root)).isDirectory(),
    }));
}

test('app-owned configuration, docs, examples and templates stay below registry app directories', () => {
    assert.deepEqual(
        entries('configs')
            .filter(({ name }) => !apps.has(name))
            .map(({ name }) => name),
        ['dataset.yaml'],
    );
    assert.deepEqual(
        entries('docs')
            .filter(({ name }) => !apps.has(name))
            .map(({ name }) => name)
            .sort(),
        ['cli.md', 'dataset.md'],
    );

    for (const { name, directory } of entries('examples')) {
        assert.ok(directory, name);
        assert.ok(apps.has(name), `examples/${name} 未使用注册表平台名`);
        for (const scene of entries('examples/' + name)) {
            assert.ok(scene.directory, `examples/${name}/${scene.name} 应按页面继续分目录`);
            assert.ok(entries(`examples/${name}/${scene.name}`).some((entry) => !entry.directory));
        }
    }

    for (const { name, directory } of entries('templates')) {
        assert.ok(directory, name);
        assert.ok(name === '_shared' || apps.has(name), `templates/${name} 未使用注册表平台名`);
        if (name === '_shared') continue;
        for (const page of entries('templates/' + name)) {
            assert.ok(page.directory, `templates/${name}/${page.name} 应按页面继续分目录`);
        }
    }

    for (const template of Object.values(templates)) {
        assert.equal(
            templatePath(template.id),
            `templates/${template.platform}/${template.id.slice(template.platform.length + 1)}/main.js`,
        );
    }
});
