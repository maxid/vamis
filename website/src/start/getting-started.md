---
title: 快速开始
---

# 快速开始

::: info 实现进度 95% · 已完成
Vue 与 JS SDK 双入口、环境前提、YAML / JSON / IR、env 注入和失败排查均已核对；不包含未发布的 npm / CDN 承诺。
:::

Vamis 有两种用法，和 Amis 一样：

- [JS SDK](/start/sdk)：任意 HTML 外链 `sdk.js`，`vamis.embed('#root', schema)`
- [Vue 3](#vue)：工程里用 `<VamisRoot :schema="..." />`

作者态同时支持 YAML 与 JSON（IR 信封也能进）。两条入口走同一套渲染器，不是两套运行时。

两条现在都能跑。JS SDK 先 `pnpm --filter @maxid-open/vamis-sdk build`，产物在 `packages/vamis-sdk/dist/`。

## 环境前提

- Node.js **≥20**；仓库 `.nvmrc` 当前指定 **24.14.1**。
- pnpm 按根目录 `packageManager` 使用 **10.33.3**。
- 使用支持现代 ESM 的浏览器，不支持 IE。
- 当前按 pnpm workspace 使用本仓库包；不要假设已经存在稳定的 npm / CDN 发布地址。发布状态见仓库发布材料。

## Vue

仓库是 pnpm workspace：

```bash
pnpm install
pnpm dev          # 同一应用：文档（首页）/ 组件 / 示例 / 编辑器，http://127.0.0.1:5173
```

在自己的 Vue 应用里引用 workspace 包（或之后发布的 npm 名）：

```typescript
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis-ui/styles.css'

const app = createApp({
  components: { VamisRoot },
  setup() {
    const schema = {
      type: 'page',
      title: 'Hello',
      body: '来自 schema 的页面',
    }
    return { schema }
  },
  template: '<VamisRoot :schema="schema" />',
})
app.use(createPinia())
app.mount('#app')
```

必须挂 Pinia：内部状态 hub 用它，不引入 MST。运行后应显示标题 `Hello` 和正文「来自 schema 的页面」。如果只有文字没有控件皮肤，先检查 `@maxid-open/vamis-ui/styles.css` 是否被构建工具实际加载；其它失败见 [常见问题](/start/faq)。

### 只使用 UI 组件

`@maxid-open/vamis-ui` 可脱离低代码运行时单独使用。它不依赖 `@maxid-open/vamis-core`、`@maxid-open/vamis` 或 Pinia；按钮、输入框、对话框等原语可以直接用于普通 Vue 页面，Vamis 编辑器自身外壳也使用这一层。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Button, Input } from '@maxid-open/vamis-ui'
import '@maxid-open/vamis-ui/styles.css'

const name = ref('')
</script>

<template>
  <div class="flex gap-2">
    <Input v-model="name" placeholder="名称" />
    <Button>保存</Button>
  </div>
</template>
```

需要 Schema 表单、数据域和动作时再引入 `@maxid-open/vamis` / `VamisRoot`；只使用 UI 原语不必挂载运行时。`@maxid-open/vamis-editor` 的属性面板则复用完整 Vamis 渲染器，证明两条使用方式可以组合。

## JS SDK

无 npm、无 Vite 的页面用 SDK。见 [JS SDK](/start/sdk)。外链 `sdk.js` / `sdk.css`：

```html
<link rel="stylesheet" href="sdk.css" />
<div id="root"></div>
<script src="sdk.js"></script>
<script>
  vamis.embed('#root', {
    type: 'page',
    title: '表单页面',
    body: { type: 'tpl', tpl: 'Hello' },
  })
</script>
```

## 作者态：YAML 或 JSON

两种写法同等有效，都交给 `parseSchemaText`（以 `{` / `[` 开头当 JSON）。

```yaml
type: page
title: Hello
body:
  - type: tpl
    tpl: 你好，点下面提交会打 mock API
  - type: form
    api: /api/mock2/form/saveForm
    body:
      - type: input-text
        name: name
        label: 名称
        value: Vamis
        required: true
```

同一份用 JSON：

```schema
{
  "type": "page",
  "title": "Hello JSON",
  "body": [
    { "type": "tpl", "tpl": "JSON 作者态，和 YAML 进同一运行时" }
  ]
}
```

```typescript
import { parseSchemaText, VamisRoot } from '@maxid-open/vamis'
const schema = parseSchemaText(text) // YAML 或 JSON 字符串
```

也可以直接喂对象。`jsonToIr()` 会包上信封：

```yaml
apiVersion: lcdp.ir/v1
kind: UiPage
metadata:
  name: hello
spec:
  type: page
  title: Hello
  body: []
```

`spec` 里仍是 Amis widget 树。字段名不改写。

## 注入 env

请求、跳转、提示都走 `env`，渲染器禁止自己 `fetch`：

```typescript
import { createDefaultEnv } from '@maxid-open/vamis-core'

const env = createDefaultEnv({
  fetcher: (api) => fetch(api.url).then((r) => r.json()),
  jumpTo: (to) => router.push(to),
})
```

```vue
<VamisRoot :schema="schema" :data="{ name: '操作员' }" :env="env" />
```

文档和 Playground 的 `/api/mock2/*` 是本地 mock，方便演示 form / crud。SDK 落地后不传 `env.fetcher` 时会用内置 `window.fetch`。

## 下一步

- [JS SDK](/start/sdk)
- [配置与组件](/concepts/schema)
- [Form 表单](/components/form/)
- [CRUD](/components/crud)
- [样式](/style/)
