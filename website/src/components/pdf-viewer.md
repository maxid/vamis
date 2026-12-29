---
title: PDF Viewer
outline: deep
---

# PDFViewer

::: warning 实现进度 80% · 进行中
接入 `pdfjs-dist` 4.x 真实渲染 PDF（lazy chunk + 独立 worker）：`src` URL / `url` 别名 / `name` 表单文件（`asBlob: true` File/Blob/ArrayBuffer）解析为 ArrayBuffer 后渲染单页 canvas；支持工具条上一页/下一页/页码输入（失焦校验）/总页数/缩放 1.2× 与 0.8×、加载 Spinner、「加载失败 url:...」错误态、空配置 SVG 占位、`width`/`height`/`background`；桌面与 375 移动、深浅色核对，SDK compare **2/2**。
:::

`pdf-viewer` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。

## 基本用法

```schema: scope="body"
{
  "type": "pdf-viewer",
  "id": "pdf-viewer",
  "src": "/examples/static/simple.pdf",
  "width": 500
}
```

## 配合文件上传实现预览功能

配置和 `input-file` 相同的 `name` 即可

```schema: scope="body"
{
  "type": "form",
  "title": "",
  "wrapWithPanel": false,
  "body": [
    {
      "type": "input-file",
      "name": "file",
      "label": "File",
      "asBlob": true,
      "accept": ".pdf"
    },
    {
      "type": "pdf-viewer",
      "id": "pdf-viewer",
      "name": "file",
      "width": 500
    }
  ]
}
```

## 属性表

| 属性名     | 类型   | 默认值 | 说明       |
| ---------- | ------ | ------ | ---------- |
| src        | Api    |        | 文档地址   |
| width      | number |        | 宽度       |
| height     | number | -      | 高度       |
| background | string | #fff   | PDF 背景色 |

## 事件表

当前组件无专有表单/预览事件；`onEvent` 的 click / mouseenter / mouseleave 由外层宿主节点派发并带 `context.nativeEvent`。

## 动作表

当前组件未暴露组件专有动作。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：真实 `pdfjs-dist` 渲染单页 canvas；`src` 经 `env.fetcher`（`responseType:'arraybuffer'`）读取，`name` 支持 File/Blob/ArrayBuffer（`input-file` 的 `asBlob: true`）。源码/加载竞态、组件卸载销毁 PDF 文档与 render task。

## 与 Amis 的差异

- Amis 通过 `setGlobalOptions({pdfjsWorkerSrc})` 要求宿主提供 worker；Vamis 内置 `pdfjs-dist` worker（Vite `?url` 资产）开箱即用，同时支持 `env.pdfjsWorkerSrc` 覆盖，不显示「pdfjsWorkerSrc is required」配置提示。
- Amis 使用 `react-pdf` 的 `Document/Page`；Vamis 直接用 `pdfjs-dist` 渲染 canvas，不渲染文本层与注释层（与 Amis `renderTextLayer={false}` / `renderAnnotationLayer={false}` 一致）。
- 页码输入校验为正整数且 1..总页数；非法输入失焦恢复当前页；缩放工具条与 Amis 相同（1.2× / 0.8×）。`height` 作为画布 `max-height` 限制（Amis 传给 react-pdf Page）。窄容器/375 移动下按容器宽度等比适配（311×440）避免横向裁剪。
- Amis 文档移动 iframe 未注入 `pdfjsWorkerSrc` 时只显示配置提示；Vamis 内置 worker 正常渲染。
- 加载失败时 Vamis 显示本地化 `loadingFailed` + `url:<解析后的源>`；空 `src`/`name` 显示 100px 高、`rgb(247,247,249)` 底、18px 等宽字体「PDF viewer」占位（与 Amis SVG 占位同尺寸/配色，改用 CSS 块以通过样式守卫）；有 `name` 但字段尚为空时保持空容器等待表单值。
- 深色主题下容器/工具条沿用 Vamis 深色 token（Amis 固定深灰工具条 #444 + 白页，Vamis 保持同样 #444 工具条与 PDF 页背景 `background` 默认 #fff）；宿主文档宽差约 2px。

- 验证：[2026-12-29 PDFViewer 完成验证](../../../docs/superpowers/specs/component/display/2026-12-29-pdf-viewer-completion-verify.md)；证据 `.gstack/pdf-viewer-completion-verify-2026-12-29/`。
