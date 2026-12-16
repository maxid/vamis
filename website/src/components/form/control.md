---
title: Control 表单项包裹
---

# Control 表单项包裹

::: warning 实现进度 80% · 进行中
`body`（对象或数组）、`label` / `description`、`name` 取数据链值并以 `${value}` 暴露给子节点、`disabled` 透传已接；`name` 不注册为表单字段（对齐 Amis）。桌面 / 移动对照 **1/1**。
:::

Amis 的 `type: control` 用来把任意组件包进表单项外壳（标签 + 错误位）。Vamis 按同名 type 注册；非常规控件优先直接用表单项 type。

需要「左边标签、右边是自定义节点」时再写 `control`，并给 `name` 以便进表单数据。

## 基本使用

`name` 指向的数据会以 `value` 传给 `body`，子节点可直接用 `${value}`。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "type": "hidden",
      "name": "owner",
      "value": "Alice"
    },
    {
      "type": "input-text",
      "name": "keyword",
      "label": "文本输入"
    },
    {
      "type": "control",
      "name": "owner",
      "label": "当前负责人",
      "description": "name 指向的值会以 value 传给 body",
      "body": [
        {
          "type": "tpl",
          "tpl": "只读展示：${value}"
        }
      ]
    }
  ]
}
```

## 属性表

除了支持 [普通表单项属性表](./formitem#属性表) 中的配置以外，还支持下面一些配置。

| 属性名  | 类型                                  | 默认值     | 说明                                  |
| ------- | ------------------------------------- | ---------- | ------------------------------------- |
| type    | `string`                              | `"control"` | 指定为 Control 组件                   |
| body    | `SchemaNode` 或 `Array<SchemaNode>`   |            | 子节点；数组会依次渲染                |
| control | `SchemaNode`                          |            | Vamis 扩展，`body` 的别名             |
| name    | `string`                              |            | 从数据链取值，作为 `value` 传给子节点 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- Amis 通过 `render('inner', body, { value })` 把值作为子节点 props；Vamis 把 `value` 合入子节点数据域，子 schema 用 `${value}` 读取。
- `name` 只用于取值，不把 `control` 注册成表单字段（对齐 Amis）。
- `control` 是 Vamis 扩展别名；Amis 只认 `body`。
- 当前实现无独立事件 / 动作表；能力由子 schema 与 FormItem 决定。
