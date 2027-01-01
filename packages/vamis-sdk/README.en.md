# @maxid-open/vamis-sdk

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-sdk/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-sdk/README.en.md)

The Vamis JS SDK: embed Vamis into any plain HTML page (no Vue build setup required) via the global **`vamis.embed`**. Internally it shares the exact same runtime kernel as `VamisRoot` from `@maxid-open/vamis`.

Project links: [GitHub](https://github.com/maxid/vamis) · [Online Docs](https://maxid.github.io/vamis/)

## Installation

```bash
pnpm add @maxid-open/vamis-sdk
```

To install from a private npm registry, add the following to your consumer project's `.npmrc`:

```ini
@maxid-open:registry=<private-registry-url, e.g. http://localhost:4873/>
```

For prerelease versions, specify the tag or an exact version (e.g. `@maxid-open/vamis-sdk@alpha`).

## Package Structure & How Loading Works

The package ships only the `dist/` directory (produced by `pnpm --filter @maxid-open/vamis-sdk build`):

| File / Export | Role |
|---------------|------|
| `dist/sdk.js` (`main`, `exports["."]`) | **Classic `<script>` bootstrapper (IIFE, not ESM).** Automatically loads `./sdk.esm.js` relative to the URL of `sdk.js`. Calls to `vamis.*` made before it finishes loading are queued and executed in order once ready. |
| `dist/sdk.esm.js` | The real ESM runtime entry (not separately mapped in `package.json` `exports`; loaded automatically by the bootstrapper). |
| `dist/sdk.css` (`exports["./sdk.css"]`) | Complete stylesheet (theme tokens, helpers, and Font Awesome). |
| `dist/assets/*` | Async dynamic-import chunks for `sdk.esm.js` and font / static assets. |

> **Deploy or statically serve the `dist/` folder as a whole.** `sdk.js` resolves `./sdk.esm.js` relative to its own URL, and `sdk.esm.js` in turn loads chunks from `assets/` relative to itself. Copying only `sdk.js` or inlining a single file will cause asset 404s.
>
> **Do not write `import { embed } from '@maxid-open/vamis-sdk'`.** The package entry `exports["."]` points to the classic bootstrap script `sdk.js` (which has no ESM exports). Use the `<script>` + `window.vamis` pattern below instead.

## Usage

### 1. Serve the SDK `dist` Folder Statically

Map `node_modules/@maxid-open/vamis-sdk/dist` to a URL prefix (e.g. `/vamis-sdk/`), or copy it into your host app's `public/vamis-sdk/` (Vite copies `public/` into build output as-is):

```bash
cp -r node_modules/@maxid-open/vamis-sdk/dist public/vamis-sdk
```

### 2. Embed in HTML

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="stylesheet" href="/vamis-sdk/sdk.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/vamis-sdk/sdk.js"></script>
    <script>
      var scoped = vamis.embed('#root', {
        type: 'page',
        title: 'Form Page',
        body: {
          type: 'form',
          body: [{ type: 'input-text', name: 'name', label: 'Name' }],
        },
      })

      // Optional: scoped handle methods (calls made before the SDK finishes loading are queued in order)
      // scoped.updateSchema({ ... })
      // scoped.updateProps({ ... })
      // scoped.getComponentByName('name')
      // scoped.doAction({ ... })
      // scoped.unmount()
    </script>
  </body>
</html>
```

`vamis.embed` accepts either a JSON object or a YAML string (normalized internally via `normalizeEmbedSchema`). The returned scoped handle provides `updateProps`, `updateSchema`, `unmount`, `getComponentByName`, `getComponentById`, `getComponents`, and `doAction`.

## License

Apache-2.0 (see [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis-sdk/LICENSE) and root [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)). The build output `dist/` ships `LICENSE`, `NOTICE` and `THIRD_PARTY_LICENSES.txt` (including the `amis-formula` MIT notice and Font Awesome Free CC BY 4.0 / SIL OFL 1.1 / MIT texts).
