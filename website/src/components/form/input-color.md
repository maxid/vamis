---
title: InputColor 颜色选择器
outline: deep
---

# InputColor 颜色选择器

::: warning 实现进度 80% · 进行中
色盘触发器、默认预设、`presetColors`、`format`（hex / rgba / hexa）和清除已接。完整 Sketch 取色器和移动端底栏还未对齐。
:::

`input-color` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-color",
      "name": "color",
      "label": "普通色盘"
    }
  ]
}
```

## 选择器预设颜色值

颜色选择器底部预设有会写可选的颜色值，默认为：

```
['#D0021B', '#F5A623', '#F8E71C', '#8B572A', '#7ED321', '#417505', '#BD10E0', '#9013FE', '#4A90E2', '#50E3C2', '#B8E986', '#000000', '#4A4A4A', '#9B9B9B', '#FFFFFF']
```

你可以配置`presetColors`数组进行自定义。颜色支持两种格式`string` 和 `{color: string; title: string}`，并支持两种格式混合使用。`string`格式支持所有合法的 CSS 颜色码，`object`类型下的`color`属性为 CSS 颜色码，`title`属性为颜色名称，鼠标悬浮于色块时会显示对应颜色名称。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-color",
      "name": "color",
      "label": "自定义预设色盘",
      "presetColors": [
        {
          "color": "#d4380d",
          "title": "熔岩红"
        },
        {
          "color": "#ffa940",
          "title": "金桔橙"
        },
        {
          "color": "#ffec3d",
          "title": "土豪金"
        },
        {
          "color": "#73d13d",
          "title": "苹果绿"
        },
        {
          "color": "#73E3EC",
          "title": "蒂芙尼青"
        },
        {
          "color": "#2f54eb",
          "title": "冰川蓝"
        },
        {
          "color": "#9254de",
          "title": "薰衣草紫"
        },
        {
          "color": "#ffc0cb",
          "title": "樱花粉"
        },
        "rgb(212, 56, 13)",
        "rgba(255, 169, 64, 1.0)",
        "hsl(54,100%,62%)",
        "hsla(98, 62%, 53%, 1.0)",
        "#73E3EC",
        "#2f54eb",
        "#9254de",
        "pink"
      ]
    }
  ]
}
```

## rgba

将 `format` 设置为 rgba 就能改变颜色透明度。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-color",
      "name": "color",
      "label": "带透明度调节的色盘",
      "format": "rgba"
    }
  ]
}
```

## hexa (8 digits HEX)

将 `format` 设置为 hexa 支持 8位 HEX，参考 `https://drafts.csswg.org/css-color/`。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-color",
      "name": "color",
      "label": "带透明度调节的色盘, 8 digits HEX",
      "value": "#73E3EC88",
      "format": "hexa"
    }
  ]
}
```

## 属性表

当做选择器表单项使用时，除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名           | 类型            | 默认值                                                                                                     | 说明                                                          |
| ---------------- | --------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| format           | `string`        | `hex`                                                                                                      | 请选择 `hex`、`hexa`、`hls`、`rgb`或者`rgba`。                        |
| presetColors     | `Array<string>` | [选择器预设颜色值](./input-color#%E9%80%89%E6%8B%A9%E5%99%A8%E9%A2%84%E8%AE%BE%E9%A2%9C%E8%89%B2%E5%80%BC) | 选择器底部的默认颜色，数组内为空则不显示默认颜色              |
| allowCustomColor | `boolean`       | `true`                                                                                                     | 为`false`时只能选择颜色，使用 `presetColors` 设定颜色选择范围 |
| clearable        | `boolean`       | `"label"`                                                                                                  | 是否显示清除按钮                                              |
| resetValue       | `string`        | `""`                                                                                                       | 清除后，表单项值调整成该值                                    |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 触发器对齐 Amis ColorPicker 盒模型（padding 4×10、16px 预览、输入、清除、箭头 16×10），弹出层按 react-color SketchPicker DOM / 内联样式复刻：220×289.5（hex）、303.5（rgba/hexa），平面 200×150、色相条、透明度条、Hex/RGB/A 字段与 15/自定义预设；空值默认黑、HSV 保留浮点避免 RGB ±1 漂移、字段 content-box、`.sketch-picker` 阴影按 Amis 覆盖。
- 移动端用 `VamisPopUp` 500px 底栏 + 草稿：Sketch 占满底栏（`width:auto`、flex 撑满高）、预设 18px/间距 16×10，确认才写字段、取消还原草稿。桌面 / 375 × 浅 / 深双站截图与盒模型证据见验证规格。余 `themeCss`（全局）；react-color 字段拖拽等非主路径交互未复刻。
