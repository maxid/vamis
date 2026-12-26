# @maxid-open/vamis-editor

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-editor/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-editor/README.en.md)

Vamis 可视化编辑器：组件面板、画布预览与拖拽、组件树、属性 / 事件动作 / 样式外观面板、YAML 与 JSON 源码编辑双向同步，输出普通 Amis 兼容的 Vamis Schema。

项目主页与文档：[GitHub](https://github.com/maxid/vamis) · [在线文档](https://maxid.github.io/vamis/)

> 早期 alpha。高级编辑子系统仍在持续完善中。

## 安装

```bash
pnpm add @maxid-open/vamis-editor @maxid-open/vamis @maxid-open/vamis-ui @maxid-open/vamis-core vue pinia
```

从私有 npm 私服安装时，在消费项目 `.npmrc` 中加：

```ini
@maxid-open:registry=<私服地址，例如 http://localhost:4873/>
```

prerelease 版本请带 tag 或明确版本（如 `@alpha`），并确保同 scope 的 `@maxid-open/*` 包版本一致。

## 最小使用示例

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VamisEditor } from '@maxid-open/vamis-editor'
import '@maxid-open/vamis-ui/styles.css'

const schemaText = ref(`type: page
title: 示例页面
body:
  - type: form
    body:
      - type: input-text
        name: name
        label: 姓名
`)
</script>

<template>
  <div style="height: 800px; display: flex; flex-direction: column">
    <VamisEditor v-model="schemaText" class="min-h-0 flex-1" />
  </div>
</template>
```

宿主入口需挂 Pinia，并配置 Vite 插件 `@vitejs/plugin-vue`、`@tailwindcss/vite`（样式接入要求与 `@maxid-open/vamis` 相同）：

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'

createApp(App).use(createPinia()).mount('#app')
```

常用 Props（完整定义见 `src/types.ts` 的 `EditorProps`）：

| Prop | 说明 |
|------|------|
| `v-model`（`modelValue`） | 编辑器内容：`SchemaObject` 或字符串（配合 `update:modelValue`）；初始为字符串时保持字符串输出 |
| `value` | 受控值别名，优先级高于 `modelValue` |
| `readonly` | 只读模式 |
| `preview` | 预览模式 |
| `mini` | 紧凑模式（另有独立导出的 `MiniEditor` 组件） |
| `vamisEnv` | 传给画布内运行时的 `env` 覆盖（请求 `fetcher` 等；`amisEnv` 为兼容别名） |

## 主要导出

- 组件：`VamisEditor`（同时是 default 导出与 `Editor` 别名）、`MiniEditor`
- 面板与组件元数据：`paletteGroups`、`snippetByType`、`buildSchemaTree`、`formPanelBody`、`panelTabDescriptorsForBody`
- 属性 / 事件 / 样式契约辅助：`resolveEditorProperties`、`resolveEditorEvents`、`createAction`、`resolveEditorStyles` 等
- 语言包注册：`registerEditorLocales`、`useEditorTranslate`

## Vite 消费方注意事项（源码入口）

本包及依赖的 `@maxid-open/vamis` / `vamis-ui` / `vamis-core` 当前入口均指向 `./src/*.ts`（未编译 `dist`）。消费项目 `vite.config.ts` 请配置：

1. `optimizeDeps.exclude` 包含 `@maxid-open/vamis-formula`、`@maxid-open/vamis-core`、`@maxid-open/vamis-ui`、`@maxid-open/vamis`、`@maxid-open/vamis-editor`。
2. `resolve.alias` 把 `monaco-editor/min/vs/editor/editor.main.css` 映射到实际 CSS 文件路径（monaco 的 `exports` 未暴露该子路径）。
3. 安装 `tailwindcss`、`@tailwindcss/vite`、`tw-animate-css`，并在入口 CSS 用 `@source` 扫描 `node_modules/@maxid-open/*/src`（含 `vamis-editor/src`）。

完整可复制的 `vite.config.ts` 与 CSS 片段参见 [`@maxid-open/vamis` README](https://github.com/maxid/vamis/tree/main/packages/vamis)。

## License

Apache-2.0
