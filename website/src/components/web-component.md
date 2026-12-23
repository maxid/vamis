---
title: Web Component
outline: deep
---

# Web Component

::: warning 实现进度 80% · 进行中
已按 Amis 6.13.0 `WebComponent.tsx` 对齐 `tag`（默认 `div`）、`props` 字符串模板、`body` 子节点；并补齐宿主生命周期与事件回写：属性在 `connectedCallback` 之前写入（`prefix` 这类与 `Node.prefix` 同名的属性也走 attribute，不再被 Vue 当只读 property 丢掉），卸载触发 `disconnectedCallback`；`onEvent` 里声明的事件名会监听自定义元素派发的同名 DOM `CustomEvent`（`event.detail` 作为载荷），配置 `name`（Vamis 扩展）时 `change` 的 `detail` / `detail.value` 回写数据域字段。
:::

专门用来渲染 Web Component，用来扩展组件（比如接 Angular 自定义元素）。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **其他**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

`tag` 指定标签，属性放在 `props` 里。没注册的自定义元素仍会画出标签和子节点；宿主需要先 `customElements.define` 才有自定义元素自己的行为（生命周期 / DOM / 事件）。

## 基本用法

```schema: scope="body"
type: web-component
tag: random-number
props:
  prefix: hello
  class: my-class
body:
  type: tpl
  tpl: hello
```

## 属性支持变量

`props` 里的字符串走模板。下面 `prefix` 和正文都是 `World`。

```schema
type: page
data:
  text: World
body:
  type: web-component
  tag: random-number
  props:
    prefix: "${text}"
  body:
    type: tpl
    tpl: "${text}"
```

## 宿主生命周期与自定义事件回写

Vamis 文档宿主注册了一个 `vamis-doc-probe` 自定义元素：`connectedCallback` 读取 `prefix` 属性渲染内容（Shadow DOM），点击「选择」派发 `change`（`detail: { value }`）与 `pick` 两个 `CustomEvent`。下面的活示例把 `name` 设为 `probe`，点击后 `change` 的 `detail.value` 回写数据域，`onEvent.pick` 收到事件载荷并 toast。

```schema: scope="body"
{
  "type": "page",
  "data": { "text": "Vamis" },
  "body": [
    {
      "type": "web-component",
      "tag": "vamis-doc-probe",
      "name": "probe",
      "props": { "prefix": "${text}" },
      "onEvent": {
        "pick": {
          "actions": [
            { "actionType": "toast", "args": { "msg": "自定义事件：${event.data.value}" } }
          ]
        }
      }
    },
    { "type": "tpl", "tpl": "回写 probe = ${probe}" }
  ]
}
```

宿主侧的最小写法（在 Vamis 之外执行）：

```javascript
class MyElement extends HTMLElement {
  connectedCallback() {
    // Vamis 保证 props 已作为 attribute 写好在元素上，再触发 connectedCallback
    const prefix = this.getAttribute('prefix') || ''
    this.attachShadow({ mode: 'open' }).innerHTML = `<span>${prefix}</span>`
  }
  disconnectedCallback() {}
}
customElements.define('my-element', MyElement)
// 之后用 { type: 'web-component', tag: 'my-element', props: { prefix: 'hello' } }
```

事件桥接规则：

1. `onEvent` 里出现的每个事件名都会在元素上 `addEventListener(同名)`；元素 `dispatchEvent(new CustomEvent(name, { detail }))` 时按该名字派发 Vamis 事件，`event.data` 为当前数据域合并 `detail`（非对象 `detail` 归到 `event.data.value`）。
2. 配置 `name` 时额外监听 `change`：`detail` 为 `{ value }` 取 `detail.value`，否则取整个 `detail`，通过共享 `useFieldValue` 写回表单 / 数据域；之后再派发同名 Vamis `change` 事件。
3. 卸载时移除全部监听；元素离开文档会收到 `disconnectedCallback`。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `type` | `string` | `"web-component"` | 指定为 web-component 渲染器 |
| `tag` | `string` | `"div"` | 具体使用的 web-component 标签 |
| `props` | `object` | | 标签上的属性。字符串支持 `${}`；真值写空 attribute，`false` / `null` 跳过 |
| `body` | SchemaNode | | 子节点（light DOM） |
| `name` | `string` | | Vamis 扩展：`change` 事件回写的数据域字段 |
| `onEvent` | `object` | | 监听自定义元素派发的同名 `CustomEvent` |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不代注册 `random-number` 这类自定义元素；要宿主自己 `define`。Vamis 文档页的 `vamis-doc-probe` 是文档宿主示例，不属于运行时内置元素。
- Amis 6.13.0 `WebComponent.tsx` 只把 `props` 透传给 React 元素（由 React 设置属性）并渲染 `body`，没有事件桥接 / 回写；Vamis 用宿主 `customElements.define` + DOM `CustomEvent` 桥接补齐（`onEvent` / `name` 是 Vamis 能力，不改变 Amis 字段语义）。
- `NODE_PROPS` 同名属性（如 `prefix`）按 attribute 写入而非 setProperty，避免 Vue 把 `Node.prefix` 只读属性当 DOM prop；这是 `connectedCallback` 能读到 `props` 的关键。
