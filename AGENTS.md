# Repository Guidelines

## Project Structure

MockScreen is a static payment screenshot editor. Start with `index.html`, `css/style.css`, and `js/main.js`.

- Use registry platform names: `wechat`, `alipay`, `unionpay`, `jd-baitiao`, `icbc`, `douyin`, `pdd`, and `taobao`. Keep cross-app defaults at roots such as `configs/dataset.yaml`, `docs/cli.md`, `docs/dataset.md`, and `templates/_shared/`.
- Each app owns `configs/<app>/`, `docs/<app>/README.md`, `examples/<app>/<screen>/`, `templates/<app>/<screen>/`, and `js/apps/<app>/`. App JS keeps `registry.js`, generation code, and optional `serial`, `theme`, `random`, `capture`, `dataset`, `config`, or `template` hooks; app editors/assets stay under `templates/<app>/_shared/`.
- Put app-agnostic JavaScript in `js/core/`: registry composition, generator orchestration, payment flow, order/money/serial helpers, grouping, and pagination. Shared modules must not branch on app names or template IDs. Generic form behavior lives in `templates/_shared/form-editor.js`; templates export `template`, `createEditor`, and `randomize` as needed.
- Keep template IDs as `<app>-<screen>`. `js/core/registry.js` composes app registries and resolves screens through `templatePath()` and `loadTemplate()`; do not add flat `templates/<template-id>/` directories. Keep device/status-bar/icon infrastructure in `js/` and shared images or fonts in `icons/` and `fonts/`.

## Local Development and Deployment

Run commands from the repository root. The static editor needs no build. For CLI work use Node 22, npm ci and npx playwright install chromium.

- `python3 -m http.server 5173 --bind 127.0.0.1` serves the app at <http://127.0.0.1:5173/>. Refresh the browser after edits.
- `node --test` runs the full suite. Use Node.js 22 to match CI.
- `node --test tests/pages-assets.test.mjs` checks asset references under the GitHub Pages project path.

The Pages workflow tests and publishes pushes to `main`. If you add a top-level runtime directory, include it in the copy step in `.github/workflows/pages.yml`.

## Coding Style and Naming

Use ES modules, four-space indentation, single-quoted JavaScript strings, and semicolons. Use camelCase for functions and variables, UPPER_SNAKE_CASE for shared constants, and kebab-case for module filenames. Follow nearby formatting because the repository has no configured formatter or linter.

Use relative asset URLs and match filename case exactly. Root-relative paths can break when deployed under `/MockScreen/`.

## Testing Guidelines

Name tests `tests/<feature>.test.mjs`. Use `node:test` and `node:assert/strict`, with test names describing observable behavior. Extend `statusbar-presets.test.mjs` for device or icon compatibility changes. No coverage threshold is configured. For visual changes, compare the preview and exported image on representative iOS and Android presets.

## Commits and Pull Requests

Use Conventional Commits with Chinese summaries, e.g. `feat(theme): 支持双主题`. Separate independent changes. Never commit private reference images or generated datasets.

In pull requests, summarize the change, link related issues when applicable, and report test results. For layout changes, include before-and-after screenshots labeled with the device preset and template.
