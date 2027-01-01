# @maxid-open/vamis

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis/README.en.md)

Vamis 的主运行时包：Amis 兼容渲染器集合与 Vue 3 嵌入组件 **`VamisRoot`**。导入包入口即执行渲染器注册（`./register`），同时转出 `@maxid-open/vamis-core` 的常用 API（`SchemaRenderer`、`parseSchemaText`、`createDefaultEnv`、`runActions`、i18n 与主题方法等）。

Schema 字段与语义对齐 Amis；作者态同时支持 YAML 1.2 与 JSON，信封兼容 LCDP IR（`apiVersion: lcdp.ir/v1`）。

项目主页与文档：[GitHub](https://github.com/maxid/vamis) · [在线文档](https://maxid.github.io/vamis/)

> 早期 alpha。非百度官方实现（未获百度背书）；Schema 语义保持兼容，组件文档与示例部分改编自 Amis（Apache-2.0），详见 [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)。

## 安装

```bash
pnpm add @maxid-open/vamis @maxid-open/vamis-ui vue pinia
```

从私有 npm 私服安装时，在消费项目 `.npmrc` 中加（只让 `@maxid-open` 走私服，公共依赖仍走默认 npm registry）：

```ini
@maxid-open:registry=<私服地址，例如 http://localhost:4873/>
```

prerelease 版本默认挂在 `alpha` 等非 `latest` tag 上，安装时带 tag 或明确版本，例如 `pnpm add @maxid-open/vamis@alpha @maxid-open/vamis-ui@alpha`。

## 最小使用示例

必须挂载 Pinia（内部状态 hub 基于 Pinia）。

```ts
// main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis-ui/styles.css'

const schema = {
  type: 'page',
  title: '表单页面',
  body: {
    type: 'form',
    body: [{ type: 'input-text', name: 'name', label: '姓名', required: true }],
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

组件 Props（定义见 `src/VamisApp.vue`）：

| Prop | 类型 | 说明 |
|------|------|------|
| `schema` | `unknown`（必填） | Amis widget 树、YAML/JSON 解析结果或兼容 IR 信封 |
| `data` | `PlainObject` | 初始数据域 |
| `env` | `Partial<RendererEnv>` | 宿主环境覆盖（接口请求 `fetcher`、提示、跳转等） |

## 导出子路径

| 子路径 | 说明 |
|--------|------|
| `@maxid-open/vamis` | 默认入口：注册全部渲染器，导出 `VamisRoot`、Host 组件、编辑器封装与常用 core API |
| `@maxid-open/vamis/lazy` | 懒加载渲染器入口（按需注册场景） |
| `@maxid-open/vamis/contracts` | 组件契约相关类型与工具 |

## Vite 消费方注意事项（重要）

当前包入口指向 `./src/index.ts`（TS + Vue SFC **源码入口**，尚未编译为 `dist`），因此消费项目的 `vite.config.ts` 需同时配置：

1. **`optimizeDeps.exclude`**：排除 vamis 源码包，避免 esbuild 预构建直接处理 `.vue` 失败。
2. **Monaco CSS 别名**：`monaco-editor` 的 `exports` 不暴露 `min/vs/editor/editor.main.css` 子路径，代码编辑器组件在构建时会解析它，需要映射到实际 CSS 文件路径。
3. **样式扫描与依赖**：安装 `tailwindcss`、`@tailwindcss/vite`、`tw-animate-css`，并用 Tailwind 4 的 `@source` 扫描 `node_modules/@maxid-open/*/src`（详见 `@maxid-open/vamis-ui` README）。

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

对应入口 CSS（`../` 层级按你的 CSS 文件位置调整）：

```css
@import '@maxid-open/vamis-ui/styles.css';
@source "../node_modules/@maxid-open/vamis/src/**/*.{vue,ts}";
@source "../node_modules/@maxid-open/vamis-core/src/**/*.{vue,ts}";
@source "../node_modules/@maxid-open/vamis-ui/src/**/*.{vue,ts}";
```

其它：

- 渲染器内部**不直接 `fetch`**；schema 中的 `api` 请求由 `env.fetcher` 处理，可通过 `:env="{ fetcher }"` 注入自定义实现（携带鉴权头等）。
- `echarts`、`monaco-editor`、`exceljs` 为本包依赖，体积较大，首次构建请确认已正确走异步 chunk 拆分。

## License

Apache-2.0（见 [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis/LICENSE) 与根目录 [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)）。文档示例与部分数据/主题/字体资源来自或改写自 Amis（Apache-2.0）；`@maxid-open/vamis-formula` 为 MIT。
