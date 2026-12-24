---
title: Custom 自定义组件
outline: deep
---

# Custom 自定义组件

::: warning 实现进度 90% · 进行中
已按 Amis 6.13.0 `Custom.tsx` 补齐 `html`、`inline`、`className` / `style` / `id` 与 `onMount` / `onUpdate` / `onUnmount` 生命周期、表单 `name` / `onChange` 写值、`props.onAction` / `props.env` 桥接。字符串函数体仅 `env.trusted: true` 编译；差异见文末。
:::

`custom` 用于把一段 DOM 或 JS 挂到 Amis schema 里。Vamis 用 YAML 或 JSON 书写，字段名不改写；根节点和 Amis 一样直接落在页面上，没有额外皮肤或 FormItem 包装。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。

## 基本用法

设置 `type: custom`，在 `html` 里写初始 HTML，在 `onMount` 里拿到真实 DOM 操作它。`label` 等表单项字段会原样出现在 `props` 里，但 **Amis 6.13.0 的 Custom 不使用 FormItem 包装**，所以 `label` 不会渲染成可见标签；`name` 仍用于表单取值和 `onChange` 写回。

下面的示例对应 Amis 文档「onMount」：`onMount(dom, value, onChange, props)` 中的 `onChange(value, name)` 会写回 `name` 对应字段，表单提交时带上新值。

```schema
type: page
title: 表单页面
body:
  - type: form
    title: custom 组件
    body:
      - type: custom
        name: myName
        label: 自定义组件
        html: |
          <div class="custom-demo-card" style="padding: 12px; border: 1px solid #d9e1ea; border-radius: 6px;">
            <div>当前值：<strong id="custom-demo-value"></strong></div>
          </div>
        onMount: |
          const valueEl = dom.querySelector('#custom-demo-value')
          valueEl.textContent = value === undefined ? '（未设置）' : String(value)

          const button = document.createElement('button')
          button.type = 'button'
          button.textContent = '点击修改'
          button.addEventListener('click', (event) => {
            event.preventDefault()
            onChange('new', 'myName')
            valueEl.textContent = 'new'
          })
          dom.appendChild(button)
        onUpdate: |
          const valueEl = dom.querySelector('#custom-demo-value')
          valueEl.textContent = data.myName === undefined ? '（未设置）' : String(data.myName)
      - type: tpl
        tpl: '表单当前值：${myName}'
```

## onUpdate

`onUpdate(dom, data, prevData, props)` 在公共数据深比较发生变化，或 `onUpdate` 钩子本身被替换时调用。`data` 是当前数据，`prevData` 是上一次快照（Vamis 过滤了以 `__` 开头的内部字段）。下面的示例对应 Amis 文档「onUpdate」：邮箱或用户名变化都会触发。

```schema
type: page
title: 表单页面
body:
  - type: form
    title: custom 组件
    body:
      - type: input-text
        name: email
        label: 邮箱
      - type: input-text
        name: username
        label: 用户名
      - type: custom
        html: |
          <pre id="custom-update-log" style="margin: 0; white-space: pre-wrap;"></pre>
        onMount: |
          dom.querySelector('#custom-update-log').textContent =
            '当前数据：' + JSON.stringify(props.data)
        onUpdate: |
          dom.querySelector('#custom-update-log').textContent =
            '当前数据：' + JSON.stringify(data) + '\n之前数据：' + JSON.stringify(prevData)
```

## onUnmount

`onUnmount(props)` 在节点销毁前调用，适合清理事件监听、定时器或第三方实例。弹框关闭、`visibleOn` 隐藏导致组件卸载时也会触发。

```schema
type: page
body:
  - type: button
    label: 打开弹框
    actionType: dialog
    dialog:
      title: 生命周期
      body:
        - type: custom
          html: |
            <p id="custom-unmount-demo" style="margin: 0;">关闭弹框时触发 onUnmount</p>
          onUnmount: |
            props.env.notify('info', 'custom 已卸载')
      actions:
        - type: button
          label: 关闭
          actionType: close
```

## props

钩子的第四个参数 `props` 包含当前 schema 字段以及：

- `schema` / `data` / `name` / `id` / `value` / `disabled`
- `env`：可调用 `notify` / `alert` / `confirm` / `fetcher` 等
- `onAction(event, action, data?)`：走共享动作管线，可打开弹框、发请求、弹 toast 等
- `onChange(value, name?, submit?, changeReason?)`：与 `onMount` 第三个参数同一个函数

下面的示例对应 Amis 文档「props」：点击按钮同时调用 `props.env.notify` 和 `props.onAction` 打开弹框。

```schema
type: page
body:
  - type: custom
    html: |
      <div class="custom-props-demo">
        <p id="custom-props-text" style="margin: 0 0 8px;">点击按钮打开弹框</p>
      </div>
    onMount: |
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = '点击修改姓名'
      button.addEventListener('click', (event) => {
        event.preventDefault()
        props.env.notify('success', '执行成功')
        props.onAction(event, {
          actionType: 'dialog',
          dialog: {
            title: '弹框',
            body: 'Hello World!'
          }
        }, {})
      })
      dom.appendChild(button)
```

## 根节点与 html

- 默认根节点是 `<div>`；`inline: true` 或任意 truthy 的 `wrapperComponent` → `<span>`（与 Amis 的 `wrapperComponent || inline ? 'span' : 'div'` 完全一致）。
- `id` / `className` / `style` 直接落在根节点；`className` 与 `style` 支持 Vamis 表达式；不做 `cxd-` 或 `vamis-html` 默认皮肤。
- `html` 通过 `innerHTML` 直通，支持初始 DOM，也可以由 `onMount` 继续 `appendChild`。`html` 更新会替换根节点内容；`html` 清空后保留由 Vue 管理的 `body`。
- `body` 是 Vamis 扩展：`html` 为空时把 `body` 作为 schema 渲染进同一个根节点；两者同时存在时以 `html` 为准（Amis 没有 `body` 字段）。

```schema: scope="body"
{
  "type": "flex",
  "gap": "normal",
  "items": [
    {
      "type": "custom",
      "inline": true,
      "html": "<b>inline span</b>"
    },
    {
      "type": "custom",
      "className": "custom-root-demo",
      "style": { "color": "#2468f2" },
      "html": "<b>block div</b>"
    },
    {
      "type": "custom",
      "body": [
        { "type": "tpl", "tpl": "由 body 渲染的 schema 节点" }
      ]
    }
  ]
}
```

## 安全边界

`custom` 是显式的代码逃生口，信任边界和 Amis 一样要由使用方控制：

1. **`html` 是可信作者内容**。Vamis 与 Amis 一样把它作为 `innerHTML` 插入（等价 Amis `dangerouslySetInnerHTML`），不要直接拼接用户输入；需要展示不可信文本时使用 `tpl` / 转义。
2. **函数值**由 JS 宿主直接传入 schema，无需 `env.trusted`，按原样调用。
3. **字符串函数体**（YAML / JSON schema）对齐 Amis 的 `new Function(...)` 参数名，但只在 `env.trusted === true` 时编译；未开启或语法错误会跳过并调用 `env.onDiagnostic`，不会执行。Playground 与文档预览默认开启，SDK `embed` 默认关闭。
4. **钩子抛错**会被捕获并写入 `env.onDiagnostic`，不会让页面空白；`onUnmount` 也走同样的诊断。
5. `onMount` / `props.onAction` 可以执行任意 JS / DOM 操作；给 `env.trusted` 或传入函数值的 schema 必须来自可信来源。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `'custom'` | | 组件类型 |
| id | `string` | | 根节点 id |
| name | `string` | | 表单字段名；`onMount` 的 `value` 与 `onChange` 默认读写这个字段 |
| className | `string` | | 根节点 class；支持表达式，不添加默认皮肤类 |
| style | `object` \| `string` | | 根节点内联样式 |
| inline | `boolean` | `false` | `true` 时根节点是 `<span>`，否则 `<div>` |
| wrapperComponent | `any` | | Amis 6.13.0 源码中在 truthy 时与 `inline` 一样选择 `<span>` |
| html | `string` | | 初始 HTML / 更新时替换根节点内容 |
| onMount | `string` \| `Function` | | `(dom, value, onChange, props)`，挂载后调用一次 |
| onUpdate | `string` \| `Function` | | `(dom, data, prevData, props)`，数据或钩子变化时调用 |
| onUnmount | `string` \| `Function` | | `(props)`，卸载前调用 |
| body | schema | | Vamis 扩展：无 `html` 时渲染子 schema |

## 与 Amis 的差异

- **字符串函数体安全门**：Amis 6.13.0 `Custom.tsx` 用 `getFunction` 无条件 `new Function(...)` 编译 `onMount` / `onUpdate` / `onUnmount` 字符串；Vamis 只在 `env.trusted === true` 时编译，函数值不受影响（`Custom.tsx:64-131` 与 Vamis `resolveCustomHook`）。
- **`onMount` 的 `value`**：Amis 文档约定 `value` 是设置 `name` 后的初始值，但 6.13.0 `Custom.tsx:166-169` 实际取 `props.value`，而 `Form.renderChild` / `SchemaRenderer` 没有给 Custom 注入 `value`，浏览器实测为 `undefined`。Vamis 按文档约定传入 `name` 对应值（无 `name` 时取 `schema.value`），以可用行为为准。
- **`onUpdate` 的 `dom`**：Amis 6.13.0 `Custom.tsx:146-148` 传的是 React ref 对象 `this.dom`，没有取 `.current`；按文档把第一个参数当 DOM 节点调用 `dom.querySelector` 会在 Amis 抛错。Vamis 按文档约定传真实 `HTMLElement`（与 `onMount` 收到的 `dom` 为同一节点）。
- **`onChange` 省略 `name`**：Amis `Form.handleChange` 遇到非字符串 `name` 直接返回；Vamis 在未传 `name` 时回落到本组件 `schema.name`。传 `onChange(value, name)` 的 Amis 文档写法在两边都有效。
- **`props` 子集**：Amis 的 `props` 是完整 React RendererProps（含内部 `render` / `store` / 事件方法）；Vamis 提供公开可移植的 schema 字段、`data`、`schema`、`env`、`onAction`、`onChange` 等，不提供 React 专用的 `render` / `renderChild`。文档主路径的 `props.env.notify` 与 `props.onAction` 已接。
- **`body`**：Vamis 额外支持 `body` 子 schema；Amis Custom 只有 `html`。两者同时存在时 `html` 优先。
- **`onEvent`**：Vamis 在根节点上把 `click` / `mouseenter` / `mouseleave` 交给共享事件动作管线（Amis 未声明 Custom 自带事件）；不取代 `onMount` 里自行绑定 DOM 监听。
- **宿主全局样式**：Custom 自身不带 CSS；Vamis 的 Tailwind preflight 与全局主题 token 会影响原生 `button` 等元素的默认字体、内边距和深色色值，Amis 使用 cxd 全局样式。双站实测详见 [Custom 验证规格](https://github.com/maxid/vamis/blob/main/docs/superpowers/specs/component/functional/2026-12-24-custom-dual-site-verify.md)。
- **文档 Vue 2 示例**：Amis 文档通过外部 Vue 2 UMD 在 `onMount` 里挂载；Vamis 文档不加载外部脚本，直接用 `onMount` 操作 DOM 的活示例覆盖同一契约（`dom` 是标准 DOM，可自行挂第三方实例）。
