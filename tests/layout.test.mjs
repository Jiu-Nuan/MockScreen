import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { apps as appRegistry, templatePath, templates } from '../js/core/registry.js';

const project = new URL('../', import.meta.url);
const apps = new Set(Object.values(templates).map(({ platform }) => platform));

function entries(path) {
    const root = new URL(path + '/', project);
    return readdirSync(root).map((name) => ({
        name,
        directory: statSync(new URL(name, root)).isDirectory(),
    }));
}

function files(path) {
    return entries(path).flatMap(({ name, directory }) =>
        directory ? files(`${path}/${name}`) : [`${path}/${name}`],
    );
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

    for (const app of apps) {
        assert.ok(
            entries(`configs/${app}`).some(({ directory }) => !directory),
            `configs/${app}`,
        );
        assert.ok(
            entries(`docs/${app}`).some(({ name }) => name === 'README.md'),
            `docs/${app}/README.md`,
        );
    }

    const exampleApps = entries('examples');
    assert.deepEqual(exampleApps.map(({ name }) => name).sort(), [...apps].sort());
    for (const { name, directory } of exampleApps) {
        assert.ok(directory, name);
        assert.ok(apps.has(name), `examples/${name} 未使用注册表平台名`);
        for (const scene of entries('examples/' + name)) {
            assert.ok(scene.directory, `examples/${name}/${scene.name} 应按页面继续分目录`);
            assert.ok(entries(`examples/${name}/${scene.name}`).some((entry) => !entry.directory));
        }
    }

    const templateApps = entries('templates');
    assert.deepEqual(
        templateApps
            .map(({ name }) => name)
            .filter((name) => name !== '_shared')
            .sort(),
        [...apps].sort(),
    );
    for (const { name, directory } of templateApps) {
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

test('JavaScript app logic lives under its registry platform directory', () => {
    assert.deepEqual(
        entries('js/apps')
            .filter(({ directory }) => directory)
            .map(({ name }) => name)
            .sort(),
        Object.keys(appRegistry).sort(),
    );
    for (const app of Object.keys(appRegistry)) {
        const files = entries(`js/apps/${app}`);
        assert.ok(
            files.every(({ directory }) => !directory),
            `js/apps/${app} 不应再嵌套应用目录`,
        );
        assert.ok(
            files.some(({ name }) => name === 'index.js'),
            `js/apps/${app}/index.js`,
        );
        assert.ok(
            files.some(({ name }) => name === 'registry.js'),
            `js/apps/${app}/registry.js`,
        );
        assert.ok(!entries('js').some(({ name, directory }) => directory && name === app));
        assert.ok(!entries('js/core').some(({ name }) => name === app + '.js'));
    }
});

test('shared JavaScript, CLI and dataset code do not branch on concrete apps', () => {
    const shared = [
        ...files('js/core'),
        ...files('js/render'),
        ...files('js/themes'),
        'js/main.js',
        'js/bank-picker.js',
        'dataset/store.js',
        'cli/run.js',
        ...files('templates/_shared'),
    ];
    const concreteApp = /\b(wechat|alipay|unionpay|jd-baitiao|icbc|douyin|pdd|taobao)\b/i;
    for (const file of shared) {
        const source = readFileSync(new URL(file, project), 'utf8');
        assert.ok(!concreteApp.test(source), `${file} 不应包含具体 app 分支`);
    }
});
