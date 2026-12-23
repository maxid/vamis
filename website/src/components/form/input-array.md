---
title: InputArray 数组输入框
outline: deep
---

# InputArray 数组输入框

::: warning 实现进度 80% · 进行中
已接 `scaffold`、`addable` / `removable`、`addButtonText`、`minLength` / `maxLength`、`flat` 值转换与 `disabled` 透传。余 `draggable` / `draggableTip` 与多字段 `items`（Combo 领域）。
:::

`input-array` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

InputArray 是一种简化的 [Combo](./combo)，用于输入多个某种类型的[表单项](./formitem)，提交的时将以数组的形式提交。

## 基本用法

```schema: scope="form2"
[
  {
    "name": "array",
    "label": "颜色集合",
    "type": "input-array",
    "value": [
      "red"
    ],
    "inline": true,
    "items": {
      "type": "input-color",
      "clearable": false
    }
  }
]
```

## 新增成员默认值

部分情况下，期望新增元素时使用默认值，这时可以通过设置`scaffold`属性配置新增成员的默认值。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "debugConfig": {
    "levelExpand": 2
  },
  "body": [
    {
      "name": "array",
      "label": "整数集合",
      "mode": "horizontal",
      "type": "input-array",
      "value": [
        123,
        456
      ],
      "scaffold": 0,
      "inline": true,
      "items": {
        "type": "input-number",
        "clearable": false
      }
    }
  ]
}
```

## 属性表

除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名        | 类型                                        | 默认值    | 说明                                                                     |
| ------------- | ------------------------------------------- | --------- | ------------------------------------------------------------------------ |
| type          | `string`                                    | `"input-array"` | 指明为`array`组件                                                        |
| items         | [`SchemaNode`](/types/schemanode) |           | 配置单项表单类型                                                         |
| addable       | `boolean`                                   |           | 是否可新增。                                                             |
| removable     | `boolean`                                   |           | 是否可删除                                                               |
| draggable     | `boolean`                                   | `false`   | 是否可以拖动排序, 需要注意的是当启用拖动排序的时候，会多一个\$id 字段    |
| draggableTip  | `string`                                    |           | 可拖拽的提示文字，默认为：`"可通过拖动每行中的【交换】按钮进行顺序调整"` |
| addButtonText | `string`                                    | `"新增"`  | 新增按钮文字                                                             |
| minLength     | `number`                                    |           | 限制最小长度                                                             |
| maxLength     | `number`                                    |           | 限制最大长度                                                             |
| scaffold      | `any`                                       |           | 新增成员时的默认值，一般根据`items`的数据类型指定需要的默认值            |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 对齐 Amis：`input-array` 是 `flat` / `multiple` / `multiLine:false` 的 Combo 别名（复用共享 Combo 的 `draggable` / `draggableTip`、add/remove、`minLength` / `maxLength`、`scaffold`、`addButtonText`、`disabled` 透传、flat 值转换）。`items` 为数组时仅取首项，与 Amis 6.13.0 `InputArray.tsx` 的 `items.slice(0, 1)` 一致（Amis 不支持多字段 items）。
- `inline` 只给 Form-control 挂 `.is-inline`（不是表单项排版模式），Combo 根仍满宽、横向项 `itemInner` 不撑满，与 Amis 一致；桌面 / 375 × 浅 / 深注入核验镜头盒：Combo 高 72/108/144、新增 72×32、删除 14×30、拖拽 22×32、提示 72×18 与 Amis 相同。余 `themeCss`（全局皮肤任务）与 FormItem 横向标签 42px 差。
