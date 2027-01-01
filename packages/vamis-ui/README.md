# @maxid-open/vamis-ui

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-ui/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-ui/README.en.md)

Vamis 的 UI 原语、chrome 图标、主题 token / helper 与所有渲染器的默认皮肤。基于 **shadcn-vue**（reka-ui + Tailwind CSS 4），**不依赖 `@maxid-open/vamis-core` 或 Pinia**，其中的 Button / Input / Dialog / Table 等基础组件可以脱离低代码运行时单独使用。

项目主页与文档：[GitHub](https://github.com/maxid/vamis) · [在线文档](https://maxid.github.io/vamis/)

## 安装

```bash
pnpm add @maxid-open/vamis-ui vue
```

如需使用完整样式（`styles.css`），还需安装 Tailwind 4 与动画库：

```bash
pnpm add -D tailwindcss @tailwindcss/vite tw-animate-css
```

从私有 npm 私服安装时，在消费项目 `.npmrc` 中加：

```ini
@maxid-open:registry=<私服地址，例如 http://localhost:4873/>
```

## 导出子路径

| 子路径 | 当前指向 | 说明 |
|--------|----------|------|
| `@maxid-open/vamis-ui` | `./src/index.ts` | UI 原语、图标组件、`cn` 等工具函数 |
| `@maxid-open/vamis-ui/lib/utils` | `./src/lib/utils.ts` | `cn` 等 class 合并工具 |
| `@maxid-open/vamis-ui/styles.css` | `./src/styles.css` | 主题 token、helper、运行时与组件皮肤样式（Tailwind v4 源文件） |
| `@maxid-open/vamis-ui/fontawesome.css` | `./src/fontawesome.css` | Font Awesome 4/5 兼容类与图标字体引用（供 Amis 风格 `fa-*` 图标使用） |

## 样式接入

`styles.css` 内部通过 `@import "tailwindcss"` 与 `@import "tw-animate-css"` 引入 Tailwind v4，因此消费项目需配置 `@tailwindcss/vite` 插件，并用 `@source` 显式扫描 `node_modules` 中的 vamis 源码（Tailwind 默认不扫描 `node_modules`）：

```css
/* src/style.css —— 按你的目录层级调整 ../ 数量 */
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

说明：

- `styles.css` **故意不包含 Font Awesome**，避免构建器把 webfont 内联为巨大的 base64。需要 `fa-*` 图标时单独引入 `@maxid-open/vamis-ui/fontawesome.css`（通过 `@fortawesome/fontawesome-free` 加载字体文件），或在 HTML 中引入你自己的 FA CDN。
- 样式当前是 `src/` 下的源文件；消费项目若使用 Tailwind v4 之外的构建链，需自行用 PostCSS / Tailwind 编译。

## 单独使用 UI 组件

```vue
<script setup lang="ts">
import { Button, Input } from '@maxid-open/vamis-ui'
</script>

<template>
  <div class="flex gap-2">
    <Input placeholder="请输入名称" />
    <Button>确定</Button>
  </div>
</template>
```

## 包入口与打包现状

`main` / `types` / `exports` 当前均指向 `./src/*`（TS / Vue SFC 与 CSS 源文件）。消费方 Vite 配置请将 `@maxid-open/vamis-ui` 加入 `optimizeDeps.exclude`：

```ts
export default {
  optimizeDeps: {
    exclude: ['@maxid-open/vamis-ui'],
  },
}
```

## License

Apache-2.0（见 [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis-ui/LICENSE) 与根目录 [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)）。基于 shadcn-vue 的原语上游为 MIT（保留其署名）；`iconfont` 字体文件与部分样式 helper 来自或改写自 Amis（Apache-2.0）；Font Awesome Free 图标为 CC BY 4.0、字体为 SIL OFL 1.1、代码为 MIT。
