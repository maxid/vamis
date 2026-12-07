---
title: HBox 布局
outline: deep
---

# HBox 布局

::: warning 实现进度 80% · 进行中
全部章节已两站核对：列均分、`width` / `auto`、默认 `gap: xs`、`align` / `valign`、`columnClassName`、ListItem 字段模式，以及列 `mode` / `horizontal` 与根 `subFormMode` / `subFormHorizontal`。Amis 文档表未列出这几项，按源码 `HBox.tsx` 对齐。
:::

水平分栏，对齐 Amis 同名 schema（CSS flex，默认不换行）。未写 `width` 时各列均分。默认间距 `gap: xs`。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽。

## 基本用法

未写宽度时水平均分。列可以是其它渲染器，也可以直接写字符串。

```schema: scope="body"
[
    {
        "type": "hbox",
        "columns": [
            {
                "type": "plain",
                "text": "Col A",
                "columnClassName": "bg-green-300"
            },
            "Col B"
        ]
    },
    {
        "type": "hbox",
        "className": "m-t",
        "columns": [
            {
                "type": "plain",
                "text": "固定宽",
                "width": 120,
                "columnClassName": "bg-blue-300"
            },
            "..."
        ]
    }
]
```

点「编辑 Schema」可切 JSON。

```schema: scope="body"
type: hbox
columns:
  - type: plain
    text: Col A
    columnClassName: bg-green-300
  - Col B
```

## 列宽

列上的 `width` 钉死这一列；`auto` 按内容收缩。其余列继续均分剩下的空间。

```schema: scope="body"
{
  "type": "hbox",
  "columns": [
    {
      "width": 160,
      "columnClassName": "bg-green-300",
      "body": [{ "type": "plain", "text": "width: 160" }]
    },
    {
      "width": "auto",
      "columnClassName": "bg-blue-300",
      "body": [{ "type": "plain", "text": "auto" }]
    },
    {
      "columnClassName": "bg-red-300",
      "body": [{ "type": "plain", "text": "均分" }]
    }
  ]
}
```

## 间距与对齐

`gap`：`xs`（默认）/ `sm` / `base` / `none` / `md` / `lg`（列左右 padding，不是 CSS `gap`）。`align`：`left` / `right` / `center` / `between`。`valign`：`top` / `middle` / `bottom` / `between`。列也可以单独写 `valign`。

```schema: scope="body"
{
  "type": "hbox",
  "gap": "md",
  "align": "center",
  "valign": "middle",
  "columns": [
    {
      "columnClassName": "bg-green-300",
      "body": [{ "type": "plain", "text": "左" }]
    },
    {
      "columnClassName": "bg-blue-300",
      "body": [{ "type": "plain", "text": "右" }]
    }
  ]
}
```

## 列内表单模式

列上的 `mode` 决定这一列里表单项的展示方式，取 `normal` / `inline` / `horizontal`；列没写时用根上的 `subFormMode`，根也没写就跟随外层表单。`horizontal` 下可以用 `horizontal` / `subFormHorizontal` 调左右占比。这几个字段 Amis 文档表未列，源码在 `HBox.tsx`。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "hbox",
      "subFormMode": "row",
      "columns": [
        {
          "body": {
            "type": "input-text",
            "name": "a",
            "label": "跟随 subFormMode",
            "value": "row"
          }
        },
        {
          "mode": "inline",
          "body": {
            "type": "input-text",
            "name": "b",
            "label": "列 mode",
            "value": "inline"
          }
        }
      ]
    }
  ]
}
```

水平模式同理：根 `subFormHorizontal` 给所有列做默认，列上的 `horizontal` 覆盖它。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "type": "hbox",
      "subFormHorizontal": { "left": 3, "right": 8 },
      "columns": [
        {
          "horizontal": { "left": 4, "right": 7 },
          "body": { "type": "input-text", "name": "c", "label": "列 horizontal" }
        },
        {
          "body": { "type": "input-text", "name": "d", "label": "subFormHorizontal" }
        }
      ]
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `"hbox"` | 指定为 HBox 渲染器 |
| className | `string` | | 外层 Dom 的类名 |
| gap | `'xs' \| 'sm' \| 'base' \| 'none' \| 'md' \| 'lg'` | `xs` | 水平间距 |
| valign | `'top' \| 'middle' \| 'bottom' \| 'between'` | | 垂直对齐 |
| align | `'left' \| 'right' \| 'between' \| 'center'` | | 水平对齐 |
| subFormMode | `'normal' \| 'inline' \| 'horizontal'` | | 列内表单项的默认展示方式 |
| subFormHorizontal | `object` | | 水平展示时的左右占比默认值 |
| columns | `Array` | | 列集合 |
| columns[x] | [SchemaNode](/types/schemanode) | | 成员可以是其它渲染器 |
| columns[x].columnClassName | `string` | | 列上类名 |
| columns[x].width | `number` / `string` / `auto` | | 列宽；省略则均分 |
| columns[x].height | `number` / `string` | | 列高 |
| columns[x].valign | `'top' \| 'middle' \| 'bottom' \| 'between'` | | 当前列内容的垂直对齐 |
| columns[x].mode | `'normal' \| 'inline' \| 'horizontal'` | | 当前列内表单项的展示方式 |
| columns[x].horizontal | `object` | | 当前列水平展示时的左右占比 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不搬 `.cxd-Hbox-col` 前缀；用 `data-hbox-col` + 计算样式转写均分 / auto / 自定义宽。
- 列宽、`mode` / `horizontal`、`subFormMode` / `subFormHorizontal` 在 Amis 源码里有、文档表里没有；这里按源码补全。
- Amis 源码对字符串列不渲染内容；Vamis 把字符串当作文本节点显示。
- `columns` 之外也接受 `body`，两种写法等价。
