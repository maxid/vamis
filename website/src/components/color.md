---
title: Color 颜色
outline: deep
---

# Color 颜色

::: warning 实现进度 92% · 进行中
ColorField 色块 + 值；对齐 Amis Color.tsx
:::

`color` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

用于展示颜色

## 基本用法

```schema
{
  "type": "page",
  "body": {
    "type": "color",
    "value": "#108cee"
  }
}
```

## 用作 Field 时

当用在 Table 的列配置 Column、List 的内容、Card 卡片的内容和表单的 Static-XXX 中时，可以设置`name`属性，映射同名变量

### Table 中的列类型

```schema: scope="body"
{
  "type": "table",
  "data": {
    "items": [
      {
        "id": "1",
        "color": "#108cee"
      },
      {
        "id": "2",
        "color": "#f38900"
      },
      {
        "id": "3",
        "color": "#04c1ba"
      }
    ]
  },
  "columns": [
    {
      "name": "id",
      "label": "Id"
    },
    {
      "name": "color",
      "label": "颜色",
      "type": "color"
    }
  ]
}
```

List 的内容、Card 卡片的内容配置同上

### Form 中静态展示

```schema: scope="body"
{
  "type": "form",
  "data": {
    "color": "#108cee"
  },
  "body": [
    {
      "type": "static-color",
      "name": "color",
      "label": "颜色"
    }
  ]
}
```

## 属性表

| 属性名                   | 类型      | 默认值 | 说明                                                                                   | |
| ------------------------ | --------- | ------ | -------------------------------------------------------------------------------------- | ------- |
| type                     | `string`  |        | 如果在 Table、Card 和 List 中，为`"color"`；在 Form 中用作静态展示，为`"static-color"` |
| className                | `string`  |        | 外层 CSS 类名                                                                          |
| value                    | `string`  |        | 显示的颜色值                                                                           |
| name                     | `string`  |        | 在其他组件中，时，用作变量映射                                                         |
| defaultColor             | `string`  |        | 默认颜色值                                                                             |
| showValue                | `boolean` | `true` | 是否显示右边的颜色值                                                                   |
| popOverContainerSelector | `string`  |        | 弹层挂载位置选择器，会通过`querySelector`获取                                          | `6.4.2` |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `Color.tsx`：`<i>` 16×16 色块（`box-shadow: 0 2px 4px rgba(0,0,0,.075)`，`vertical-align: middle`）+ 10px 间距值文本；`value` / `name` / 数据域、`defaultColor`、`showValue`（默认 true）、`className` / `style`。`ColorField` 行高 21px、14px 字号与 Amis 一致；Table / Form `static-color` 走同渲染器。

- 双站桌面浅色 3 例实测：色块 16×16、颜色、10px 间距、字号/行高/阴影计算样式一致；Table 内值字号 Amis 12px vs Vamis 表格继承 14px（既有 Table 基础字号差）。
- `popOverContainerSelector` 在 Amis 6.13.0 `Color.tsx` 仅列在文档属性表、源码未消费；Vamis 不新增。`themeCss` 走全局 CustomStyle 任务。