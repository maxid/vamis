---
title: Office Viewer Excel
outline: deep
---

# OfficeViewer Excel

::: warning 实现进度 80% · 进行中
同一 `office-viewer` canonical 自动识别 `.xlsx` / `.csv` / `.tsv` 并走 `Excel` 渲染器（`office-viewer@0.3.14` + `office.css`）：`src` 经 `env.fetcher`（`responseType:'arraybuffer'`）读取；`excelOptions` 支持 `height`（默认 500）、`showFormulaBar`、`showSheetTabBar`、`fontURL`、`showRowColHeaders`、`data` 等；桌面/移动、深浅色与 compare 核对。
:::

`office-viewer-excel` 是 Amis 文档页名，实际 schema `type` 仍为 `office-viewer`。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。

## 基本用法

```schema: scope="body"
{
  "type": "office-viewer",
  "src": "/examples/static/all.xlsx",
  "excelOptions": {
    "height": 500
  }
}
```

除了 `xlsx`，也支持后缀为 `csv` 及 `tsv` 的文件。

## 配置项

```schema: scope="body"
{
  "type": "office-viewer",
  "excelOptions": {
    "showSheetTabBar": false,
    "showFormulaBar": false
  },
  "src": "/examples/static/all.xlsx"
}
```

| 属性名 | 类型 | 默认值 | 说明 |
| ------ | ---- | ------ | ---- |
| showFormulaBar | `boolean` | true | 是否显示公式栏 |
| showSheetTabBar | `boolean` | true | 是否显示底部 sheet 切换 |
| fontURL | `object` |  | 字体名称到字体文件地址的映射 |

其他 `excelOptions` 字段（`height`、`showRowColHeaders`、`rowColHeadersColor`、`gridLineColor`、`selectionBorderColor` 等）与 `office-viewer` 库保持一致，整体作为 JSON 传入。

## 字体配置

浏览器中缺少特定字体时展现会不一致；可通过 `fontURL` 映射字体文件地址（字体版权由宿主准备）：

```json
{
  "type": "office-viewer",
  "excelOptions": {
    "fontURL": {
      "等线": "/static/font/DengXian.ttf",
      "仿宋": "/static/font/STFANGSO.TTF",
      "黑体": "/static/font/simhei.ttf"
    }
  },
  "src": "/examples/static/all.xlsx"
}
```

## 属性表

与 [OfficeViewer Word](./office-viewer) 共用 `office-viewer` 契约：`src` / `url` / `name` / `display` / `loading` / `enableVar` / `trackExpression` / `wordOptions` / `excelOptions`。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：与 Amis 同源 `office-viewer@0.3.14` 解析 xlsx/csv/tsv，Excel 画布/公式栏/sheet 栏由库渲染；`excel.css` 样式随 Vamis 打包；`office-viewer-excel` 不是独立 type（保持 absent）。
- 差异：`themeCss`/`wrapperCustomStyle` 未接；`excelOptions` 不拆顶层字段；CSV/TSV 仅按 `src` 后缀或 `name` 文件名识别；字体不内置（`fontURL` 宿主提供）。

- 验证：[2026-12-29 OfficeViewer 完成验证](../../../docs/superpowers/specs/component/display/2026-12-29-office-viewer-completion-verify.md)；证据 `.gstack/office-viewer-completion-verify-2026-12-29/`。
