import { generate } from '../../js/core/generator.js';

export function createElement(parent, kind, text = '') {
    const node = document.createElement(kind);
    node.textContent = text;
    parent.append(node);
    return node;
}

export function createButton(parent, title, action) {
    const node = createElement(parent, 'button', title);
    node.type = 'button';
    node.onclick = action;
    return node;
}

export function createFormEditor(root, template, draw, adapter) {
    const list = adapter.isList;
    const error = createElement(root, 'output');
    const panel = createElement(root, 'section');
    const pager = createElement(root, 'div');
    let input,
        page = 0,
        job;
    const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
    const make = (data, random = 42) => generate({ ...data, template }, { dataset: { seed: random } });
    const api = { input, list, template, page, job, make, seed };

    function update(rebuild = false) {
        try {
            job = make(input);
            error.textContent = '';
            page = Math.min(page, job.pages.length - 1);
            if (rebuild) build();
            pager.replaceChildren();
            if (list) {
                createButton(pager, '上一页', () => {
                    page--;
                    update();
                }).disabled = page === 0;
                const b = job.pages[page].business;
                createElement(
                    pager,
                    'span',
                    page +
                        1 +
                        ' / ' +
                        job.pageCount +
                        ' · 本页 ' +
                        b.transactions.length +
                        ' 笔，剩余 ' +
                        b.remaining +
                        ' 笔',
                );
                createButton(pager, '下一页', () => {
                    page++;
                    update();
                }).disabled = page + 1 >= job.pages.length;
            }
            draw();
        } catch (e) {
            error.textContent = e.message;
        }
    }

    function load(data, random = 42) {
        const generated = make(data, random);
        input = adapter.pack(data, generated, list);
        if (data.groupId) input.groupId = data.groupId;
        page = 0;
        update(true);
    }

    function field(parent, row, key) {
        const label = adapter.labels[key] ?? key;
        const choices = adapter.options?.(key, row, input, { list, page, job });
        const wrap = createElement(parent, 'label', label);
        const node = createElement(wrap, choices ? 'select' : 'input');
        if (choices)
            for (const [value, title] of Object.entries(choices))
                createElement(node, 'option', title).value = value;
        node.dataset.id = key;
        if (key === 'amount') node.className = 'control';
        const val = row[key];
        if (typeof val === 'boolean') {
            node.type = 'checkbox';
            node.checked = val;
        } else {
            if (!choices && typeof val === 'number') node.type = 'number';
            node.value = val ?? '';
        }
        node.oninput = () => {
            row[key] =
                node.type === 'checkbox'
                    ? node.checked
                    : node.type === 'number'
                      ? Number(node.value)
                      : node.value;
            api.input = input;
            api.page = page;
            api.job = job;
            const rebuild = adapter.afterChange?.({
                key,
                row,
                input,
                template,
                list,
                make,
                seed,
                editable: adapter.editable,
                field,
            });
            update(rebuild === true);
        };
        if (list && adapter.rebuildOnChange?.includes(key)) node.onchange = () => update(true);
        return node;
    }

    function build() {
        panel.replaceChildren();
        adapter.header?.({
            panel,
            input,
            field,
            createElement,
            createButton,
            list,
            template,
            update,
            make,
            seed,
        });
        const rows = adapter.rows(input, job, list);
        for (const row of rows)
            adapter.row({
                box: createElement(panel, list ? 'details' : 'fieldset'),
                row,
                rows,
                input,
                list,
                template,
                field,
                createElement,
                createButton,
                update,
                make,
                seed,
                editable: adapter.editable,
            });
        if (adapter.addRow)
            createButton(panel, adapter.addLabel, () => {
                adapter.addRow({ input, list, template, make, seed, editable: adapter.editable });
                update(true);
            });
        createButton(panel, '导出 JSON', () => {
            if (error.textContent) return;
            const a = document.createElement('a');
            a.href = URL.createObjectURL(
                new Blob([JSON.stringify({ ...input, template }, null, 2)], { type: 'application/json' }),
            );
            a.download = template + '.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        });
        const file = createElement(createElement(panel, 'label', '导入 JSON'), 'input');
        file.type = 'file';
        file.accept = '.json';
        file.onchange = async () => {
            try {
                load(JSON.parse(await file.files[0].text()));
            } catch (e) {
                error.textContent = e.message;
            }
        };
    }

    load(adapter.defaultData(template, list), seed());
    return {
        read: () => ({ data: job.pages[page].business }),
        page: () => page,
        paged: list,
        randomize: () => load(adapter.randomData(input, list, template), seed()),
    };
}
