---
title: BarCode 条形码
outline: deep
---

# BarCode 条形码

::: warning 实现进度 88% · 进行中
BarCode JsBarcode 默认几何 / 选项 / CODE128 / CODE39 / pharmacode
:::

`barcode` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "barcode",
  "value": "vamis"
}
```

## 条形码配置

通过 options 属性配置，具体请参考[这里](https://github.com/lindell/JsBarcode/wiki/Options)，比如

```schema: scope="body"
{
  "type": "barcode",
  "value": "123",
  "options": {
    "format": "pharmacode",
    "lineColor": "#0aa",
    "width": "4",
    "height": "40"
  }
}
```

## 属性表

| 属性名    | 类型     | 默认值 | 说明                           |
| --------- | -------- | ------ | ------------------------------ |
| className | `string` |        | 外层 CSS 类名                  |
| value     | `string` |        | 显示的颜色值                   |
| name      | `string` |        | 在其他组件中，时，用作变量映射 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `BarCode.tsx` → JsBarcode：`value`/`name`、`className`/`style`、`options` 透传（format 默认 auto → CODE128；支持 CODE128 auto（B/C 偶数位）、CODE39、pharmacode；width 2、height 100、displayValue true、fontSize 20、textMargin 2、margin 10、background #fff、lineColor #000、font monospace、textAlign、textPosition top/bottom、marginTop/Bottom/Left/Right、text、fontOptions）；输出内联 SVG data URL 到 `<img>`（根 `data-testid="barcode"`，`> img` 居中），画布尺寸/文本宽度（canvas measureText，测试回退估算）与 bars 坐标按 JsBarcode SVG/canvas 计算。

- 双站桌面浅色 2 例：`pharmacode` 123 + width 4/height 40/lineColor #0aa 的图 116×82、默认 CODE128 例 Vamis 值 `@maxid-open/vamis` 200×142 vs Amis `amis` 178×142（Vamis 品牌值多 1 字符，公式一致）；根居中与 `display:block; margin:0 auto` 一致。
- 未移植 JsBarcode 全部 symbology（EAN/UPC/ITF/MSI/CODE93 等）与 canvas 位图渲染细节（用同尺寸 SVG data URL 等价呈现在 img）；`themeCss` 走全局。