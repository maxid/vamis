---
title: InputSignature 签名面板
outline: deep
---

# InputSignature 签名面板

::: warning 实现进度 65% · 进行中
Canvas 签名面板：Pointer 事件 + DPR 缩放、二次曲线平滑笔画、撤销/清空/确认、`width`/`height`/`color`/`bgColor`、`clearBtnLabel`/`undoBtnLabel`/`confirmBtnLabel` 与默认图标按钮、全屏切换、`embed` 按钮/预览/删除/Modal 确认取消；确认写 dataURL PNG，清空写 undefined。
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
| width             | `number`                       |            | 组件宽度，最小 300                   |
| height            | `number`                       |            | 组件高度，最小 160                   |
| color             | `string`                       | `#000`     | 手写字体颜色                         |
| bgColor           | `string`                       | `#EFEFEF`  | 面板背景颜色                         |
| clearBtnLabel     | `string`                       | `清空`     | 清空按钮名称                         |
| undoBtnLabel      | `string`                       | `撤销`     | 撤销按钮名称                         |
| confirmBtnLabel   | `string`                       | `确认`     | 确认按钮名称                         |
| embed             | `boolean`                      |            | 是否内嵌                             |
| embedConfirmLabel | `string`                       | `确认`     | 内嵌容器确认按钮名称                 |
| ebmedCancelLabel  | `string`                       | `取消`     | 内嵌容器取消按钮名称                 |
| embedBtnIcon      | `string`                       |            | 内嵌按钮图标                         |
| embedBtnLabel     | `string`                       | `点击签名` | 内嵌按钮文案                         |
| uploadApi         | [API](/types/api) |            | 上传签名图片接口，仅在内嵌模式下生效 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：**精简**：canvas 涂鸦，无压感/导出配置。属性 / 事件 / 动作表按 Amis 主路径列出，运行时尚未接上的字段预览可能无对应行为。

## 与 Amis 的差异

- Amis 用 `smooth-signature`；Vamis 自实现二次曲线笔画与撤销栈，桌面截图画布/工具栏盒（桌面 764×~249 vs 762×~248）与按钮图标/文案对齐，双站点拖确认得 `data:image/png;base64,...`，清空为空。
- 差异/未接：笔迹平滑/压感算法与 `smooth-signature` 不逐字节一致（data URL 长度 7926 vs 8566）；`uploadApi` 上传映射未接；嵌入模式移动端自动全屏策略、相机旋转输出（-90°）未对齐；无 `clearBtnIcon`/`undoBtnIcon` 自定义图标名映射。
