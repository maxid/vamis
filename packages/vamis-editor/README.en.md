# @maxid-open/vamis-editor

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-editor/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-editor/README.en.md)

The Vamis visual editor: component palette, live canvas preview and drag-and-drop, component tree, property / event-action / style-appearance panels, bidirectional YAML and JSON source editing, and visual theme customization. Outputs plain Amis-compatible Vamis Schemas.

Project links: [GitHub](https://github.com/maxid/vamis) · [Online Docs](https://maxid.github.io/vamis/)

> Early alpha. Advanced editing subsystems are still being actively improved.

## Installation

```bash
pnpm add @maxid-open/vamis-editor @maxid-open/vamis @maxid-open/vamis-ui @maxid-open/vamis-core vue pinia
```

To install from a private npm registry, add the following to your consumer project's `.npmrc`:

```ini
@maxid-open:registry=<private-registry-url, e.g. http://localhost:4873/>
```

For prerelease versions, specify the tag or exact version (e.g. `@alpha`), and keep `@maxid-open/*` packages on matching versions.

## Minimal Example

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VamisEditor } from '@maxid-open/vamis-editor'
import '@maxid-open/vamis-ui/styles.css'

const schemaText = ref(`type: page
title: Sample Page
body:
  - type: form
    body:
      - type: input-text
        name: name
        label: Name
`)
</script>

<template>
  <div style="height: 800px; display: flex; flex-direction: column">
    <VamisEditor v-model="schemaText" class="min-h-0 flex-1" />
  </div>
</template>
```

Your host entry must register Pinia, and Vite must use `@vitejs/plugin-vue` and `@tailwindcss/vite` (stylesheet setup requirements match `@maxid-open/vamis`):

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'

createApp(App).use(createPinia()).mount('#app')
```

Common Props (full definition in `EditorProps` from `src/types.ts`):

| Prop | Description |
|------|-------------|
| `v-model` (`modelValue`) | Editor content: a `SchemaObject` or a string (emits `update:modelValue`). When initialized with a string, emits string output in the same format. |
| `value` | Controlled value alias; takes precedence over `modelValue` |
| `readonly` | Read-only mode |
| `preview` | Preview mode |
| `mini` | Compact mode (a separate `MiniEditor` component is also exported) |
| `vamisEnv` | Overrides for the canvas runtime `env` (such as request `fetcher`); `amisEnv` is a compatibility alias |

## Main Exports

- Components: `VamisEditor` (also exported as `default` and `Editor`), `MiniEditor`
- Panels & component metadata: `paletteGroups`, `snippetByType`, `buildSchemaTree`, `formPanelBody`, `panelTabDescriptorsForBody`
- Property / event / style contract helpers: `resolveEditorProperties`, `resolveEditorEvents`, `createAction`, `resolveEditorStyles`, etc.
- Locale registration: `registerEditorLocales`, `useEditorTranslate`

## Vite Consumer Setup (Source Entry)

This package and its dependencies (`@maxid-open/vamis`, `vamis-ui`, `vamis-core`) currently point to `./src/*.ts` (no compiled `dist`). Configure your consumer `vite.config.ts` with:

1. `optimizeDeps.exclude` including `@maxid-open/vamis-formula`, `@maxid-open/vamis-core`, `@maxid-open/vamis-ui`, `@maxid-open/vamis`, and `@maxid-open/vamis-editor`.
2. A `resolve.alias` mapping `monaco-editor/min/vs/editor/editor.main.css` to the real CSS file path (monaco's `exports` does not expose that subpath).
3. `tailwindcss`, `@tailwindcss/vite`, and `tw-animate-css` installed, plus `@source` rules in your entry CSS scanning `node_modules/@maxid-open/*/src` (including `vamis-editor/src`).

For ready-to-copy `vite.config.ts` and CSS snippets, see the [`@maxid-open/vamis` README](https://github.com/maxid/vamis/blob/main/packages/vamis/README.en.md).

## License

Apache-2.0
