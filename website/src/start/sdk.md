---
title: JS SDK
---

# JS SDK

::: info 实现进度 90% · 已完成
嵌入、更新、卸载、组件查询 / 动作、主题、locale 与加载失败排查均已按 SDK 源码核对；`updateProps` 可合并 `data` 并切换 `locale`，`context` 仍不参与运行时更新。
:::

任意 HTML 页面用 `<script>` 嵌入 Vamis，对齐 Amis 的 `amis.embed`。内部仍是 `VamisRoot`，不是第二套运行时。

构建：`pnpm --filter @maxid-open/vamis-sdk build`，产物在 `packages/vamis-sdk/dist/`（`sdk.js` 小 loader + `sdk.esm.js` 与 chunks + `sdk.css` + `hello.html`）。外链仍是 `sdk.js`，monaco / echarts 用到才加载。Playground 在 `/sdk/hello.html` 提供同一份无构建示例。和 Amis 对同一份 schema 时打开 [`/sdk/compare.html`](/sdk/compare.html)（`amis.embed` 与 `vamis.embed` 各一栏；Amis 侧并行拉官方 `sdk.css` / `helper.css` / `iconfont.css`；视口可切桌面（≥768）/ 移动（375）；用例按 Amis 侧栏 **文档 / 组件 / 样式**；**组件**按 schema 树结点对值 / name / 动作，不是整页 smoke；结果表按用例量测类型换列；**编辑 Schema** YAML / JSON 双 Tab）。命令：`pnpm compare:p0` / `pnpm compare`（全局修完必须全量）/ `pnpm compare --page button`（组件修完只跑自身）/ `pnpm compare --mobile`（375px 窄屏），报告见仓库 `docs/superpowers/specs/2026-10-24-sdk-compare-report.md`。Vue 工程请走 [快速开始](/start/getting-started)。

下面 iframe 跑打包后的 `sdk.js`：

<iframe class="doc-sdk-hello" data-visual-height="420" src="/sdk/hello.html" title="Vamis JS SDK hello"></iframe>

## 用法

```html
<link rel="stylesheet" href="sdk.css" />
<div id="root"></div>
<script src="sdk.js"></script>
<script>
  const scoped = vamis.embed('#root', {
    type: 'page',
    title: '表单页面',
    body: {
      type: 'form',
      mode: 'horizontal',
      body: [
        { type: 'input-text', name: 'name', label: 'Name' },
      ],
    },
  })
</script>
```

`schema` 可以是裸 widget（`{ type: 'page', ... }`）、JSON 字符串、YAML 字符串，或 IR 信封（`apiVersion: lcdp.ir/v1`）。

## API

```ts
vamis.embed(container, schema, props?, env?) → VamisScoped
```

参数顺序对齐 Amis：`(container, schema, props, env)`。

| 方法 | 说明 |
|------|------|
| `updateProps(props)` | 合并 `data`、切换 `locale`，不重挂应用；当前不应用 `context` |
| `updateSchema(schema, props?)` | 换整页 schema，可同时合并 `data`、切换 `locale` |
| `unmount()` | 卸 Vue app；之后不能再调用实例方法 |
| `getComponentByName(name)` | 按 `name` / `id` 取已注册组件；找不到返回 `undefined` |
| `getComponents()` | 返回当前根实例已注册组件数组 |
| `doAction(actions, ctx?)` | 跑动作列表（`toast` / `reload` / `setValue` 等） |

全局辅助：`vamis.registerRenderer`、`vamis.registerTheme`、`vamis.createThemeChrome`、`vamis.registerLocale`、`vamis.parseSchemaText`、`vamis.yamlFromUnknown`。主题注册与持久化命名空间见[样式](/concepts/style#注册运行时主题)，多语言见[国际化](/extend/i18n)。

不传 `env.fetcher` 时，SDK 用 `window.fetch`，按 `{ status, msg, data }` 解析。`notify` / `alert` / `confirm` / `jumpTo` 有默认实现，宿主可覆盖。

## 加载失败怎么排查

- `vamis is not defined`：确认先加载 `sdk.js`，并等待脚本执行后再调用 `embed`；loader 会再加载同目录的 ESM chunks，不能只复制单个 `sdk.js`。
- 页面没有样式：确认同目录的 `sdk.css` 已加载，且资源路径与 HTML 的相对位置正确。
- `container not found`：先确认容器元素已经存在；选择器找不到时 `embed` 会直接抛错。
- 未知 type：先检查内置 `@maxid-open/vamis` 注册是否加载；自定义 type 还要在 `embed` 前调用 `vamis.registerRenderer`。
- 接口失败：检查网络状态、CORS 与 `{ status, msg, data }` 返回格式；需要自定义请求时注入 `env.fetcher`。

## 和 Vue 的关系

```
任意 HTML  →  sdk.js（loader → sdk.esm.js + chunks）  ─┐
Vue 应用   →  vamis ESM                               ─┴→  VamisRoot → registerRenderer
```

Playground 和文档站点继续走 ESM，不必改成 SDK。

## 明确不搬

- 没有 `amisRequire` AMD，只有 `window.vamis`
- 没有单独的 `cxd.css` / `antd.css` 换肤包；皮肤是 shadcn token，cxd 能力打进 `sdk.css`
- 不支持 IE
- 自定义组件走 Vue 组件或已有 `custom` DOM，不把 React 打进 SDK
- `embed` 不会自动包 [LazyComponent](/concepts/schema#lazycomponent)；要进视口再挂，用 Vue 入口自己包一层

完整契约见仓库 `docs/superpowers/specs/2026-10-21-vamis-js-sdk.md`。
