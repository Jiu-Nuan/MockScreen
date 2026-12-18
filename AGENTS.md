# Repository Guidelines

## Project Structure

MockScreen is a static web app for creating mock payment screenshots. Start with `index.html` for the page layout, `css/style.css` for shared styles, and `js/main.js` for application setup.

- Use the registry platform names in paths: `wechat`, `alipay`, `unionpay`, `jd-baitiao`, `icbc`, `douyin`, `pdd`, and `taobao`. Keep cross-app material at a directory root, such as `configs/dataset.yaml`, `docs/cli.md`, `docs/dataset.md`, and `templates/_shared/`.
- Put app-specific material under its app: dataset presets in `configs/<app>/`, guides in `docs/<app>/README.md`, samples in `examples/<app>/<screen>/`, and screens in `templates/<app>/<screen>/main.js`. App-only shared code belongs in `templates/<app>/_shared/`; theme variants stay beside their screen, for example `templates/wechat/success/night/`.
- Keep template IDs as `<app>-<screen>`. `js/core/registry.js` owns platform prefixes and resolves screen paths through `templatePath()` and `loadTemplate()`; do not add flat `templates/<template-id>/` directories.
- Keep device definitions in `js/devices.js`, status bar rendering in `js/statusbar.js`, and icon selection rules in `js/statusbar-presets.js`. Store shared images in `icons/` and typefaces in `fonts/`. Keep automated checks in `tests/`.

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
