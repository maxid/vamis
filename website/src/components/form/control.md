---
title: Control 表单项包裹
---

# Control 表单项包裹

::: warning 实现进度 85% · 进行中
`body`（对象或数组）、`label` / `description`、`name` 取数据链值并以子节点 `value` props 传入、`disabled` 透传已接；2026-12-23 双站核对：`value` 与 Amis 一样作为子节点 props，不再注入 `${value}` 数据域；命名子表单项可受控展示并编辑回写。`name` 不注册为表单字段（对齐 Amis）。余 `themeCss` / `wrapperCustomStyle`（全局管道）。
:::

Amis 的 `type: control` 用来把任意展示组件包进表单项外壳（标签 + 错误位）。Vamis 按同名 type 注册；非常规控件优先直接用表单项 type。

## 基本用法

展示类组件直接放在表单项里时，不会有 `label` 和 `description` 等信息展示。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "type": "input-text",
      "label": "文本输入"
    },
    {
      "type": "image",
      "src": "https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692722/4f3cb4202335.jpeg@s_0,w_216,l_1,f_jpg,q_80"
    },
    {
      "type": "qr-code",
      "codeSize": 128,
      "backgroundColor": "#108cee",
      "foregroundColor": "#000",
      "value": "https://www.baidu.com"
    }
  ]
}
```

如果想像文本输入框一样带上 `label` 和 `description`，可以用 `control` 包裹。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "type": "input-text",
      "label": "文本输入"
    },
    {
      "type": "control",
      "label": "图片",
      "body": [
        {
          "type": "image",
          "src": "https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692722/4f3cb4202335.jpeg@s_0,w_216,l_1,f_jpg,q_80"
        }
      ]
    },
    {
      "type": "control",
      "label": "二维码",
      "description": "还可以来点描述",
      "body": [
        {
          "type": "qr-code",
          "codeSize": 128,
          "backgroundColor": "#108cee",
          "foregroundColor": "#000",
          "value": "https://www.baidu.com"
        }
      ]
    }
  ]
}
```

### name 与子节点 value props

对齐 Amis：`name` 指向的值作为子节点 `value` props（不写入子节点数据域）；命名子表单项会以该值作为受控初值，编辑后写回表单字段。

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
      "type": "control",
      "name": "owner",
      "label": "当前负责人",
      "description": "name 指向的值以 value props 传给子表单项",
      "body": [
        {
          "type": "input-text",
          "name": "displayName"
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
| name    | `string`                              |            | 从数据链取值，作为 `value` props 传给子节点 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- Amis 通过 `render('inner', body, { value })` 把值作为子节点 props；Vamis 用 `SchemaRenderer` 的 `value` prop 注入同等的字段受控覆盖，命名子表单项读取与写回行为一致；`${value}` 不再从数据域读取（与 Amis 相同，`tpl` 不消费 props.value）。
- `control` 是 Vamis 扩展别名；Amis 只认 `body`。
- 当前实现无独立事件 / 动作表；能力由子 schema 与 FormItem 决定。
- `themeCss` / `wrapperCustomStyle` 属全局皮肤管道，未重复实现。
