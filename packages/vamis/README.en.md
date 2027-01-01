# @maxid-open/vamis

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis/README.en.md)

The main runtime package of Vamis: Amis-compatible renderers and the Vue 3 embedding component **`VamisRoot`**. Importing the package entry registers all renderers (`./register`) and re-exports commonly used `@maxid-open/vamis-core` APIs (`SchemaRenderer`, `parseSchemaText`, `createDefaultEnv`, `runActions`, i18n and theme helpers, etc.).

Schema field names and semantics align with Amis. The authoring format supports both YAML 1.2 and JSON, and envelopes are compatible with LCDP IR (`apiVersion: lcdp.ir/v1`).

Project links: [GitHub](https://github.com/maxid/vamis) · [Online Docs](https://maxid.github.io/vamis/)

> Early alpha. Not an official Baidu implementation and not endorsed by Baidu; schema semantics stay compatible, and parts of the docs and examples are adapted from Amis (Apache-2.0). See [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE).

## Installation

```bash
pnpm add @maxid-open/vamis @maxid-open/vamis-ui vue pinia
```

To install from a private npm registry, add the following to your consumer project's `.npmrc` (routes only `@maxid-open` to your private registry; public dependencies still use the default npm registry):

```ini
@maxid-open:registry=<private-registry-url, e.g. http://localhost:4873/>
```

Prerelease versions are published under non-`latest` tags such as `alpha`. Specify the tag or an exact version when installing, e.g. `pnpm add @maxid-open/vamis@alpha @maxid-open/vamis-ui@alpha`.

## Minimal Example

You must register Pinia (the internal state hub is built on Pinia).

```ts
// main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis-ui/styles.css'

const schema = {
  type: 'page',
  title: 'Form Page',
  body: {
    type: 'form',
    body: [{ type: 'input-text', name: 'name', label: 'Name', required: true }],
  },
}

createApp({
  components: { VamisRoot },
  data: () => ({ schema }),
  template: '<VamisRoot :schema="schema" />',
})
  .use(createPinia())
  .mount('#app')
```

Component Props (defined in `src/VamisApp.vue`):

| Prop | Type | Description |
|------|------|-------------|
| `schema` | `unknown` (required) | Amis widget tree, parsed YAML/JSON, or a compatible IR envelope |
| `data` | `PlainObject` | Initial data scope |
| `env` | `Partial<RendererEnv>` | Host environment overrides (API request `fetcher`, notifications, navigation, etc.) |

## Export Subpaths

| Subpath | Description |
|---------|-------------|
| `@maxid-open/vamis` | Main entry: registers all renderers; exports `VamisRoot`, host components, editor bindings, and common core APIs |
| `@maxid-open/vamis/lazy` | Lazy renderer entry for on-demand registration |
| `@maxid-open/vamis/contracts` | Component contract types and utilities |

## Vite Consumer Setup (Important)

This package currently points to `./src/index.ts` (TypeScript + Vue SFC **source entry**, not compiled to `dist` yet). In your consumer `vite.config.ts`, you must configure all three items below:

1. **`optimizeDeps.exclude`**: Exclude Vamis source packages so esbuild pre-bundling does not try to compile `.vue` files.
2. **Monaco CSS alias**: `monaco-editor` `exports` does not expose the `min/vs/editor/editor.main.css` subpath, which the code editor component resolves at build time. Map it to the real CSS file path.
3. **Styles scanning & dependencies**: Install `tailwindcss`, `@tailwindcss/vite`, and `tw-animate-css`, and use Tailwind CSS 4 `@source` to scan `node_modules/@maxid-open/*/src` (see the `@maxid-open/vamis-ui` README for details).

```ts
// vite.config.ts
import path from 'node:path'
import { createRequire } from 'node:module'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const rootRequire = createRequire(import.meta.url)
const vamisRequire = createRequire(rootRequire.resolve('@maxid-open/vamis'))
const monacoEntry = vamisRequire.resolve('monaco-editor')
const monacoEditorCss = path.resolve(path.dirname(monacoEntry), '../../min/vs/editor/editor.main.css')

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: [{ find: 'monaco-editor/min/vs/editor/editor.main.css', replacement: monacoEditorCss }],
  },
  optimizeDeps: {
    exclude: [
      '@maxid-open/vamis-formula',
      '@maxid-open/vamis-core',
      '@maxid-open/vamis-ui',
      '@maxid-open/vamis',
      '@maxid-open/vamis-editor',
    ],
  },
  build: { target: 'es2022' },
})
```

Matching entry CSS (adjust `../` depth relative to your CSS file):

```css
@import '@maxid-open/vamis-ui/styles.css';
@source "../node_modules/@maxid-open/vamis/src/**/*.{vue,ts}";
@source "../node_modules/@maxid-open/vamis-core/src/**/*.{vue,ts}";
@source "../node_modules/@maxid-open/vamis-ui/src/**/*.{vue,ts}";
```

Other notes:

- Renderers **never call `fetch` directly**. API requests declared in schemas are handled by `env.fetcher`, which you can override via `:env="{ fetcher }"` (e.g. to attach auth headers).
- `echarts`, `monaco-editor`, and `exceljs` are dependencies of this package and are large. Keep them in async chunks as configured in the default build.

## License

Apache-2.0 (see [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis/LICENSE) and root [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)). Documentation examples and parts of the data/theme/font assets come from or are adapted from Amis (Apache-2.0); `@maxid-open/vamis-formula` is MIT.
