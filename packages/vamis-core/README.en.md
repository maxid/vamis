# @maxid-open/vamis-core

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-core/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-core/README.en.md)

The core runtime kernel of Vamis: LCDP IR / Schema conversion, the renderer registry and `SchemaRenderer`, the Pinia store hub, data scopes and `env`, formula wrappers, event and action execution, i18n / themes / RTL, and pure schema helper functions for components.

Project links: [GitHub](https://github.com/maxid/vamis) · [Online Docs](https://maxid.github.io/vamis/)

> Early alpha. `@maxid-open/vamis-core` does not include themed renderers for specific Amis types. To render pages out of the box, use [`@maxid-open/vamis`](https://github.com/maxid/vamis/tree/main/packages/vamis), which registers all renderers and re-exports the commonly used core APIs.

## Installation

```bash
pnpm add @maxid-open/vamis-core vue pinia
# The formula engine is installed automatically as a dependency: @maxid-open/vamis-formula
```

To install from a private npm registry, add the following to your consumer project's `.npmrc` (routes only `@maxid-open` to your registry and leaves other packages on the default npm registry):

```ini
@maxid-open:registry=<private-registry-url, e.g. http://localhost:4873/>
```

## Usage

```ts
import {
  parseSchemaText,
  parseToIr,
  jsonToIr,
  IR_API_VERSION,
  createDefaultEnv,
  registerRenderer,
  makeTranslator,
} from '@maxid-open/vamis-core'

// Auto-detects YAML 1.2 and JSON
const schema = parseSchemaText('type: page\ntitle: Hello\nbody: []\n')

// Convert between a plain widget tree and an IR envelope
const ir = jsonToIr(schema)
const irApiVersion = IR_API_VERSION // lcdp.ir/v1
const irFromWidget = parseToIr(schema)

// Runtime environment (fetcher, toast, navigation, theme, and other host capabilities)
const env = createDefaultEnv()
```

All internal state management is built on Pinia. Make sure your Vue app runs `app.use(createPinia())` before using `SchemaRenderer` or a custom host.

## Entry Point & Packaging Status

| Field / Subpath | Current Target |
|-----------------|----------------|
| `main` / `types` / `exports["."]` | `./src/index.ts` |

This package currently points to **TypeScript source files** (no compiled `dist` output or emitted `.d.ts` yet). When consuming from a Vite project, exclude the Vamis packages from dependency pre-bundling:

```ts
// vite.config.ts
export default {
  optimizeDeps: {
    exclude: [
      '@maxid-open/vamis-formula',
      '@maxid-open/vamis-core',
      '@maxid-open/vamis-ui',
      '@maxid-open/vamis',
      '@maxid-open/vamis-editor',
    ],
  },
}
```

## Related Packages

- [`@maxid-open/vamis-formula`](https://github.com/maxid/vamis/tree/main/packages/vamis-formula): Formula and template expression engine
- [`@maxid-open/vamis-ui`](https://github.com/maxid/vamis/tree/main/packages/vamis-ui): UI primitives and default skins
- [`@maxid-open/vamis`](https://github.com/maxid/vamis/tree/main/packages/vamis): Amis type renderers and `VamisRoot`

## License

Apache-2.0
