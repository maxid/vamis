# @maxid-open/vamis-ui

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-ui/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-ui/README.en.md)

Vamis UI primitives, chrome icons, theme tokens / helpers, and the default skins for all renderers. Built on **shadcn-vue** (reka-ui + Tailwind CSS 4). It has **no dependency on `@maxid-open/vamis-core` or Pinia**, so primitives like Button, Input, Dialog, and Table can also be used standalone without the low-code runtime.

Project links: [GitHub](https://github.com/maxid/vamis) · [Online Docs](https://maxid.github.io/vamis/)

## Installation

```bash
pnpm add @maxid-open/vamis-ui vue
```

To use the full stylesheet (`styles.css`), also install Tailwind CSS 4 and the animation utilities:

```bash
pnpm add -D tailwindcss @tailwindcss/vite tw-animate-css
```

To install from a private npm registry, add the following to your consumer project's `.npmrc`:

```ini
@maxid-open:registry=<private-registry-url, e.g. http://localhost:4873/>
```

## Export Subpaths

| Subpath | Current Target | Description |
|---------|----------------|-------------|
| `@maxid-open/vamis-ui` | `./src/index.ts` | UI primitives, icon components, `cn` and other utilities |
| `@maxid-open/vamis-ui/lib/utils` | `./src/lib/utils.ts` | Utilities such as `cn` for merging class names |
| `@maxid-open/vamis-ui/styles.css` | `./src/styles.css` | Theme tokens, helpers, runtime and component skin styles (Tailwind v4 source stylesheet) |
| `@maxid-open/vamis-ui/fontawesome.css` | `./src/fontawesome.css` | Font Awesome 4/5 compatible classes and icon font imports (for Amis-style `fa-*` icons) |

## Styles Setup

`styles.css` imports `tailwindcss` and `tw-animate-css` internally (Tailwind v4). Your consumer project must use the `@tailwindcss/vite` plugin and explicitly scan the Vamis source files inside `node_modules` via `@source` (Tailwind does not scan `node_modules` by default):

```css
/* src/style.css — adjust the ../ depth to match your CSS file location */
@import '@maxid-open/vamis-ui/styles.css';
@source "../node_modules/@maxid-open/vamis-ui/src/**/*.{vue,ts}";
@source "../node_modules/@maxid-open/vamis/src/**/*.{vue,ts}";
@source "../node_modules/@maxid-open/vamis-core/src/**/*.{vue,ts}";
```

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default {
  plugins: [vue(), tailwindcss()],
}
```

Notes:

- `styles.css` **intentionally excludes Font Awesome** to prevent bundlers from inlining webfonts as huge base64 strings. If you need `fa-*` icons, import `@maxid-open/vamis-ui/fontawesome.css` separately (loads font files via `@fortawesome/fontawesome-free`) or include your own Font Awesome CDN link in HTML.
- Styles are currently shipped as source files under `src/`. If your toolchain does not use Tailwind v4, compile them with your own PostCSS / Tailwind pipeline.

## Using UI Primitives Standalone

```vue
<script setup lang="ts">
import { Button, Input } from '@maxid-open/vamis-ui'
</script>

<template>
  <div class="flex gap-2">
    <Input placeholder="Enter a name" />
    <Button>Submit</Button>
  </div>
</template>
```

## Entry Point & Packaging Status

`main` / `types` / `exports` currently point to `./src/*` (TypeScript / Vue SFC and CSS source files). Exclude `@maxid-open/vamis-ui` from Vite dependency pre-bundling:

```ts
export default {
  optimizeDeps: {
    exclude: ['@maxid-open/vamis-ui'],
  },
}
```

## License

Apache-2.0 (see [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis-ui/LICENSE) and root [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)). Primitives adapted from shadcn-vue retain their upstream MIT license; `iconfont` font files and some style helpers come from or are adapted from Amis (Apache-2.0); Font Awesome Free icons are CC BY 4.0, fonts SIL OFL 1.1, and code MIT.
