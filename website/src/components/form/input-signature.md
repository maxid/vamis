---
title: InputSignature 签名面板
outline: deep
---

# InputSignature 签名面板

::: warning 实现进度 80% · 进行中
Canvas 签名面板：Pointer + DPR 坐标缩放、二次曲线平滑笔画、撤销/清空/确认、`width`/`height`/`color`/`bgColor`；按钮文案与图标（`clearBtnIcon`/`undoBtnIcon`/`confirmBtnIcon`/`embedConfirmIcon`/`ebmedCancelIcon`/`embedBtnIcon`，默认 `close`/`undo-normal`/`full-screen`/`fas fa-pen`）；内嵌模式 `embed` 全屏 Modal（1290×940、画布 1240×580、footer/overlay 对齐 Amis）与弹内全屏切换（旋转工具栏、-90° 导出）；`uploadApi` 以上传 PNG 的 form-data `file` 字段并回写 `value`/`url`/`data`，失败写空并 alert；移动 UA (<768px) 内嵌自动全屏。桌面 5 个文档示例/交互、深色与 375 移动逐章双站核对，SDK compare 桌面/移动 **5/5**。
:::

`input-signature` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "signature",
      "type": "input-signature",
      "label": "手写签名",
      "height": 200
    }
  ]
}
```

## 自定义按钮名称

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "signature",
      "type": "input-signature",
      "height": 160,
      "confirmBtnLabel": "确定",
      "undoBtnLabel": "上一步",
      "clearBtnLabel": "重置"
    }
  ]
}
```

## 自定义颜色

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "signature",
      "type": "input-signature",
      "label": "手写签名",
      "height": 200,
      "color": "#ff0000",
      "bgColor": "#fff"
    }
  ]
}
```

## 配合图片组件实现实时预览

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "signature",
      "type": "input-signature",
      "label": "手写签名",
      "height": 200
    },
    {
      "type": "image",
      "name": "signature"
    }
  ]
}
```

## 内嵌模式

在内嵌模式下，组件会以按钮的形式展示，点击按钮后弹出一个容器，用户可以在容器中完成签名。更适合在移动端使用。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "signature",
      "type": "input-signature",
      "label": "手写签名",
      "embed": true
    }
  ]
}
```

## 属性表

| 属性名            | 类型                           | 默认值     | 说明                                 |
| ----------------- | ------------------------------ | ---------- | ------------------------------------ |
| width             | `number`                       |            | 组件宽度，最小 200（源码 `max(width, 200)`） |
| height            | `number`                       |            | 组件高度，最小 160                   |
| color             | `string`                       | `#000`     | 手写字体颜色                         |
| bgColor           | `string`                       | `#EFEFEF`  | 面板背景颜色                         |
| clearBtnLabel     | `string`                       | `清空`     | 清空按钮名称                         |
| clearBtnIcon      | `string`                       | `close`    | 清空按钮图标（Amis 源码支持，文档表未列） |
| undoBtnLabel      | `string`                       | `撤销`     | 撤销按钮名称                         |
| undoBtnIcon       | `string`                       | `undo-normal` | 撤销按钮图标                      |
| confirmBtnLabel   | `string`                       | `确认`     | 确认按钮名称                         |
| confirmBtnIcon    | `string`                       |            | 确认按钮图标（显示在文案后）         |
| embed             | `boolean`                      |            | 是否内嵌                             |
| embedConfirmLabel | `string`                       | `确认`     | 内嵌容器确认按钮名称                 |
| embedConfirmIcon  | `string`                       |            | 内嵌容器确认按钮图标                 |
| ebmedCancelLabel  | `string`                       | `取消`     | 内嵌容器取消按钮名称（Amis 原始拼写） |
| ebmedCancelIcon   | `string`                       |            | 内嵌容器取消按钮图标                 |
| embedBtnIcon      | `string`                       |            | 内嵌按钮图标                         |
| embedBtnLabel     | `string`                       | `点击签名` | 内嵌按钮文案                         |
| uploadApi         | [API](/types/api) |            | 上传签名图片接口，仅在内嵌模式下生效 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现已覆盖文档 5 个示例（基本用法 / 自定义按钮名称 / 自定义颜色 / 搭配图片组件实时预览 / 内嵌模式）及 Amis 源码中的按钮图标、`uploadApi`、全屏、移动内嵌与 `change` 事件；属性表额外列出 Amis 源码已支持但文档表未列的 5 个图标字段。
- 事件与动作：`change` 在确认写值前派发（payload 含 `value` 与同名字段；`preventDefault()` 阻止写 store，普通内嵌弹窗保持打开）；宿主 `click` / `mouseenter` / `mouseleave` 由外层节点派发；清空/预览删除写 `undefined` 不派 `change`，`undo` 只操作本地笔画；`uploadApi` 上传成功以最终回写值（`value || url || data`）派 `change`，失败写 `''` 并 `env.alert` 不派 `change`。无独立动作表（Amis 同）。

## 与 Amis 的差异

- 笔迹算法：Amis 用 `smooth-signature`（贝塞尔历史栈 + 压感笔宽）；Vamis 自实现 Pointer + DPR 坐标缩放与二次曲线笔画，撤销/清空/确认/颜色/按钮/弹窗行为一致但 dataURL 字节不逐字节相同（同笔画 Vamis/Amis 约 8.5k 字符，长度略差）。
- 非内嵌全屏：Vamis 用固定视口浮层（内边距 24、工具栏横排），稳定可关闭；Amis 6.13 在容器内切 `is-fullScreen`（row-reverse + 工具栏旋转 90°），且实测其 `setSign(null)` + `resizeSensor` 触发高度持续自增（212→232→268→340→462→…不收敛），Vamis 不复刻该循环。两站全屏确认导出均按 `-90°` 旋转画布（Vamis 实测尺寸互换）。
- 宿主几何：文档桌面宿主宽 Vamis 736 vs Amis 738（全局预览 2px 差）；画布边框 Vamis 用 token `--colors-neutral-fill-6`（`rgb(184,186,191)`）vs Amis `#aaa`；Vamis 画布高严格 200px（`box-sizing` 固定）vs Amis 含边框 201.5px；内嵌子弹层画布 580 vs 581.1。按钮尺寸/间距/图标尺寸（40×32 icon、12px 内边距、14px 图标、4px 间距）对齐。
- 内嵌弹窗：Vamis 保留 `sr-only` DialogTitle 供可访问性（视觉无标题），Amis Modal 无标题；弹窗主体盒结构不同（Vamis 在 `.vamis-signature__dialog-body` 上合并 Amis Modal-body + Signature-Embed-Body 的 padding/fullscreen 样式）但可见几何对齐：弹窗 1290×940 @ (30,30)、画布 x55 y71 1240×580、工具栏 y659（Amis 660.1）、footer 按钮 x1143/1223 y913 72×32、遮罩 `rgba(0,0,0,0.7)`；弹内全屏均切 row-reverse + 工具栏旋转矩阵 `matrix(0,1,-1,0,0,0)`、footer 隐藏、右侧取消/确认出现，工具栏 x55 y71 32×850、画布 1200×850。
- 移动内嵌：普通 375 视口无移动 UA 时两站均不自动全屏（文档移动 iframe 行为一致，弹窗 30px inset、footer 按钮移动高 44px 均分）；iPhone UA + `<768px` 时 Amis/Vamis 都初始全屏且隐藏全屏切换，Vamis SDK 实测左侧清空/撤销 32×40、右侧取消/确认 32×54、旋转工具栏一致。
- `embedBtnLabel`：Vamis 作者自定义文案始终优先（按属性说明/既有契约）；Amis 6.13 JSX 写作 `embedBtnLabel || data ? update : label`，提供自定义文案时也显示“更新签名”，属 Amis 排版优先级差异，Vamis 保留更符合属性语义的行为。
- 未接/非目标：`themeCss` / `wrapperCustomStyle` 走全局 CustomStyle 管道未接；`backgroundColor` / `fullScreen` / `embedCancelLabel` 非真实字段（meta 列明）；`readOnly` 为 Vamis 扩展（Amis 未处理）；`uploadApi` 自定义 `api.data` 原样提交（默认表单字段为 `file`、文件名 `signature.png`、`dataType: form-data`）。
- 验证：[2026-12-29 InputSignature 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-input-signature-completion-verify.md)；证据 `.gstack/input-signature-completion-verify-2026-12-29/`。
