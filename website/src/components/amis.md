---
title: Schema 内嵌渲染器
outline: deep
---

# Schema 内嵌渲染器

::: warning 实现进度 80% · 进行中
按 Amis 6.13.0 `AMIS.tsx` / `getPropValue` 对齐取值顺序：`value` → `name`（支持路径 / 纯变量）→ `defaultValue` → `schema` / `body`，falsy 回落 `schema`；`props` 向下盖到内层；JSON 字符串解析；与 `form` + `editor` 同一 `name` 时随表单数据实时重渲染；非法 JSON 走 `console.warn`（英文提示 value 必须是 JSON 字符串）并上报 `env.onDiagnostic`（`type: 'renderer'`，D8 调试面板可见），内层不渲染。
:::

用来渲染数据里的另一份 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **其他**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

设置 `schema` 或 `name`。值可以是对象，或字符串 JSON。`type: amis` 是 Amis 兼容 type，显示名为「Schema 内嵌渲染器」。

## 基本使用

```schema: scope="body"
{
  "type": "amis",
  "schema": {
    "type": "tpl",
    "tpl": "内嵌渲染"
  }
}
```

## 通过 name 绑定动态数据

`name` 从数据域取同一份配置，下面用 `editor` 编辑 JSON，右侧 `type: amis` 使用同一个 `name`，输入后（表单默认 250ms lazy 提交）实时重渲染。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "title": "实时测试内嵌渲染效果",
  "body": [
    {
      "type": "group",
      "body": [
        {
          "type": "editor",
          "name": "vamis",
          "language": "json",
          "value": {
            "label": "弹框",
            "type": "button",
            "actionType": "dialog",
            "dialog": {
              "title": "弹框",
              "body": "这是个简单的弹框。"
            }
          }
        },
        {
          "type": "amis",
          "name": "vamis"
        }
      ]
    }
  ]
}
```

编辑成合法 JSON 后会立刻渲染新配置；删成非法 JSON 时内层清空，同时 `console.warn` 与宿主 `env.onDiagnostic` 给出「内嵌 schema JSON 解析失败」诊断（`path` 为 `name`）。

## 非法 JSON 诊断

```schema: scope="body"
type: amis
name: badSchema
value: "{not-json"
```

这段 schema 不画任何内容（与 Amis 一致），但会打一条 `console.warn`（英文提示 value 必须是 JSON 字符串），并在 Vamis 调试模式（`enableVamisDebug` / `vamisDebug=1`）的 Debug 面板记录 renderer 级诊断；宿主也可以用 `env.onDiagnostic` 收集结构化错误（`type: 'renderer'`、`message`、`path`、`error`、`detail.raw`）。

## 向下传递 props

通过设置 props 向下传递，这个 props 会作为默认值。

```schema: scope="body"
{
  "type": "amis",
  "props": {
    "tpl": "内嵌渲染"
  },
  "value": {
    "type": "tpl"
  }
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `type` | `string` | `"amis"` | 指定为内嵌 schema 渲染器 |
| `name` | `string` | | 绑定上下文变量名，支持 `a.b` 路径与 `${expr}` 纯变量 |
| `value` | `object` / `string` | | 内嵌 schema（优先级最高，falsy 回落 `schema`） |
| `schema` | `object` / `string` | | 内嵌 schema；未写 `value` / 解析不到 `name` 时使用 |
| `defaultValue` | `object` / `string` | | `name` 解析不到时的默认值 |
| `props` | `object` | | 向下传递，盖到内层（数组时盖到每一项） |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- Amis 6.13.0 `AMISRenderer` 在 JSON 解析失败时只 `console.warn`；Vamis 额外调用 `env.onDiagnostic`（D8 调试面板）给出结构化诊断，行为上仍不渲染内层，不改变可见 UI。
- 取值顺序按 Amis `getPropValue(props) || schema` 对齐：`value` > `name` > `defaultValue`；此前 Vamis 先 `name` 再 `value`，已修正。
- `schema` / `value` 可以是数组，Vamis 会用 `type: container` 包一层（Amis `render` 也可直接吃数组）。
