---
title: Number 展示
outline: deep
---

# Number 展示

::: warning 实现进度 95% · 进行中
NumberField 精度 / 百分比 / 千分位 / 单位
:::

`number` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

用于展示数字

## 基本使用

```schema
{
  "type": "page",
  "body": {
    "type": "number",
    "value": "1591326307",
    "kilobitSeparator": true
  }
}
```

## 配置精度

配置 `precision` 属性来控制小数点位数

```schema
{
  "type": "page",
  "body": {
    "type": "number",
    "value": 13525646.295,
    "precision": 2
  }
}
```

## 百分比展示

配置 `percent` 来开启百分比展示，这个属性同时控制小数位数，如果是 `true` 则表示小数点位数为 `0`。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "number",
      "value": 0.8965,
      "percent": true
    },
    {
      "type": "divider"
    },
    {
      "type": "number",
      "value": 0.8965,
      "percent": 1
    }
  ]
}
```

## 前缀、后缀

配置 `prefix` 或者 `affix` 来控制前缀后缀，可以用来实现单位效果。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "number",
      "value": 1589.98,
      "prefix": "￥"
    },
    {
      "type": "divider"
    },
    {
      "type": "number",
      "value": 1589.98,
      "affix": "公里"
    }
  ]
}
```

## inputNumber 静态展示

inputNumber 配置 `static` 为 `true` 也会通过此组件来展示

```schema
{
  "type": "page",
  "body": [
    {
      "type": "input-number",
      "mode": "horizontal",
      "label": "数字1",
      "name": "num",
      "static": true,
      "value": 1589.98,
      "precision": 2,
      "prefix": "￥"
    },
    {
      "type": "input-number",
      "mode": "horizontal",
      "label": "数字2",
      "name": "num2",
      "static": true,
      "precision": 2,
      "prefix": "￥"
    },
    {
      "type": "input-number",
      "mode": "horizontal",
      "label": "数字3",
      "name": "num3",
      "static": true,
      "placeholder": "无"
    }
  ]
}
```

## 属性表

| 属性名           | 类型                  | 默认值 | 说明                                                                                                                          |
| ---------------- | --------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| type             | `string`              |        | 如果在 Table、Card 和 List 中，为`"number"`；在 Form 中用作静态展示，为`"static-number"` 或者 `input-number` 配置 static 属性 |
| className        | `string`              |        | 外层 CSS 类名                                                                                                                 |
| value            | `string`              |        | 数值                                                                                                                          |
| name             | `string`              |        | 在其他组件中，时，用作变量映射                                                                                                |
| placeholder      | `string`              | `-`    | 占位内容                                                                                                                      |
| kilobitSeparator | `boolean`             | `true` | 是否千分位展示                                                                                                                |
| precision        | `number`              |        | 用来控制小数点位数                                                                                                            |
| percent          | `boolean` \| `number` |        | 是否用百分比展示，如果是数字，还可以控制百分比小数点位数                                                                      |
| prefix           | `string`              |        | 前缀                                                                                                                          |
| affix            | `string`              |        | 后缀                                                                                                                          |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `Number.tsx`：`value` / `name`、`precision`（十进制 round-half-up，mini-decimal 语义）、`percent`（布尔或小数位）、`kilobitSeparator`（默认 true）、`prefix`、`suffix` / `affix`、`unitOptions`（字符串/数组/字典，剥离单位后显示）、`placeholder`（默认 `-`）、非法数字 `text-danger` 数字无效、`className` / `style`；Table / `static-number` / `input-number` 静态同源。

- 双站桌面浅色 5 例文案与字号/行高/颜色实测一致（`13,525,646.30`、`90%`/`89.6%`、`￥1,589.98`、`1,589.98公里`）。
- `inputNumber 静态展示` 示例 Vamis 文档与 Amis 文档 schema 不同（Vamis 用 input-number static 表单，未见 `￥1,589.98` 静态值），属文档示例编排差，不抬组件实现缺口。
- `themeCss` 走全局。