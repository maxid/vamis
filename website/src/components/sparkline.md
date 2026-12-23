---
title: Sparkline 走势图
outline: deep
---

# Sparkline 走势图

::: warning 实现进度 92% · 进行中
Sparkline 100×50 默认、走势/面积路径、clickAction/onEvent
:::

`sparkline` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

简单走势图，只做简单的展示，详细展示请采用 Chart 来完成。

## 基本使用

配置类型，然后设置值即可，值为数组格式。

当前例子为静态值，通常你会需要配置成 `name` 与当前环境数据关联。

```schema
{
  "type": "page",
  "body": {
    "type": "sparkline",
    "height": 30,
    "value": [
      3,
      5,
      2,
      4,
      1,
      8,
      3,
      7
    ]
  }
}
```

## 点击行为

可以通过配置`"clickAction": {}`，来指定图表节点的点击行为，支持 Vamis 的 [行为](./action)。

```schema
{
  "type": "page",
  "body": {
    "type": "sparkline",
    "value": [
      3,
      5,
      2,
      4,
      1,
      8,
      3,
      7
    ],
    "clickAction": {
      "actionType": "dialog",
      "dialog": {
        "title": "走势详情",
        "body": "这里你可以放个 chart 来展示详情。"
      }
    }
  }
}
```

## 空数据显示

通过 `placeholder` 可以设置空数据时显示的内容

```schema
{
  "type": "page",
  "body": {
    "type": "sparkline",
    "value": [],
    "placeholder": "无数据"
  }
}
```

## 属性表

| 属性名      | 类型     | 默认值 | 说明                 |
| ----------- | -------- | ------ | -------------------- |
| name        | `string` |        | 关联的变量           |
| width       | `number` |        | 宽度                 |
| height      | `number` |        | 高度                 |
| placeholder | `string` |        | 数据为空时显示的内容 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `SparkLine.tsx` + `Amis UI SparkLine`：`value` / `name`（`{value,label}` 支持）、`width` 默认 100、`height` 默认 50、折线/面积 d 与 viewBox 算法、`stroke-width:1px`、info 线色与 10% 面积色、空数据 `placeholder`（默认 `<空>`）、`className` / `style`、`clickAction` 与 `click` onEvent（disabled 生效）。

- 双站 3 例路径 d 字符串逐字符相同，根盒高度/行高/垂直对齐一致；面积色 Vamis 用 `color-mix(in srgb, var(--info) 10%, transparent)`，Amis 为 `rgba(0,123,255,.1)`（--info 全局色值差，见差异表）。
- Vamis docs 的固定的 `placeholder` 文案与 Amis 相同；`themeCss` 走全局。