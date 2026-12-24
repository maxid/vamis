---
title: Flex 布局
outline: deep
---

# Flex 布局

::: info 实现进度 90% · 进行中
全部章节已双站核过：`justify` / `alignItems` / `alignContent` / `direction` / `items` / `mobile`；桌面 / 移动对照 **35/35**（P0 0），深色 / 浅色正常；`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）。整树 `envOverwrite` 已接共享内核（`applySchemaEnv`）：任意节点 `mobile` 覆盖按视口 `<=768px` 合并、`locale` 覆盖同节点优先；见 [验证规格](../../../docs/superpowers/specs/component/layout/2026-12-23-longtail-collapse-divider-verify.md)。
:::

基于 CSS Flex 的布局。对齐 Amis 同名 schema。默认主轴 `center`、交叉轴 `stretch`（与 Amis `defaultProps` 一致）。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽。

## 基本用法

`items` 里每一个都可以是其它 type。点「编辑 Schema」可切 JSON。

```schema: scope="body"
type: flex
items:
  - style:
      backgroundColor: "#1A5CFF"
      width: 100
      height: 50
      margin: 5
    type: tpl
    tpl: ""
  - style:
      backgroundColor: "#46C93A"
      width: 100
      height: 50
      margin: 5
    type: tpl
    tpl: ""
  - style:
      backgroundColor: "#FF4757"
      width: 100
      height: 50
      margin: 5
    type: tpl
    tpl: ""
```

## 子节点水平分布

`justify` 控制主轴分布，默认 `center`。

```schema: scope="body"
type: page
body:
  - center
  - type: flex
    justify: center
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - flex-start
  - type: flex
    justify: flex-start
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - flex-end
  - type: flex
    justify: flex-end
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - space-around
  - type: flex
    justify: space-around
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - width: 100
        height: 30
        style:
          backgroundColor: "#46C93A"
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - space-between
  - type: flex
    justify: space-between
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - space-evenly
  - type: flex
    justify: space-evenly
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
```

## 垂直方向位置

`alignItems` 改变交叉轴位置。Amis 源码默认是 `stretch`；要居中请显式写 `center`。

```schema: scope="body"
type: page
body:
  - center
  - type: flex
    alignItems: center
    style:
      height: 60
      backgroundColor: "#fff"
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - type: divider
  - flex-start
  - type: flex
    alignItems: flex-start
    style:
      height: 60
      backgroundColor: "#fff"
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - type: divider
  - flex-end
  - type: flex
    alignItems: flex-end
    style:
      height: 60
      backgroundColor: "#fff"
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
```

## 布局方向

默认是行。`"direction": "column"` 改成列。

```schema: scope="body"
type: page
body:
  - "direction: row"
  - type: flex
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
  - "direction: column"
  - type: flex
    direction: column
    items:
      - style:
          backgroundColor: "#1A5CFF"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#46C93A"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
      - style:
          backgroundColor: "#FF4757"
          width: 100
          height: 30
          margin: 5
        type: tpl
        tpl: ""
```

## 移动端支持

窄屏（`<768`，对齐 Amis `sm`）时把本节点 `mobile` 字段合进来，例如把 `direction` 改成 `column`：

```schema: scope="body"
{
  "type": "flex",
  "mobile": {
    "direction": "column"
  },
  "items": [{
      "style": {
          "backgroundColor": "#1A5CFF",
          "width": 100,
          "height": 50,
          "margin": 5
      },
      "type": "tpl",
      "tpl": ""
  }, {
      "style": {
          "backgroundColor": "#46C93A",
          "width": 100,
          "height": 50,
          "margin": 5
      },
      "type": "tpl",
      "tpl": ""
  }, {
      "style": {
          "backgroundColor": "#FF4757",
          "width": 100,
          "height": 50,
          "margin": 5
      },
      "type": "tpl",
      "tpl": ""
  }]
}
```

对照页切「移动」或把窗口缩到 767 以下可看到竖排。其它移动端定制见扩展文档。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `flex` | 指定为 Flex 渲染器 |
| className | `string` | | css 类名 |
| justify | `string` | `center` | `start` / `flex-start` / `center` / `end` / `flex-end` / `space-around` / `space-between` / `space-evenly` |
| alignItems | `string` | `stretch` | `stretch` / `start` / `flex-start` / `flex-end` / `end` / `center` / `baseline` |
| alignContent | `string` | `center` | 多行时的交叉轴分布 |
| direction | `string` | `row` | `row` / `column` / `row-reverse` / `column-reverse` |
| style | `object` | | 自定义样式 |
| items | [SchemaNode](/types/schemanode) | | 子节点 |
| mobile | `object` | | 窄屏覆盖的字段 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不搬 `.cxd-Flex` 前缀；布局用计算样式（`display:flex` + 对齐字段），不靠 `gap-3` / `flex-wrap` 近似。
- 文档写「默认垂直居中」，Amis 源码 `alignItems` 默认是 `stretch`。Vamis 跟源码。
- `mobile` 整树覆盖已对齐 Amis `envOverwrite`：根 `VamisRoot` / Service `schemaApi` / App `api` 在合并后移除 `mobile` 覆盖键；同节点 `locale` 优先于 `mobile`（Amis `if / else if`）。判断视口用 `matchMedia('(max-width: 768px)')`（Amis `envOverwrite.ts` 同宽；Flex 本地兜底仍保留 767 断点合并）。
- Vamis 根节点监听 `matchMedia('(max-width: 768px)')` 的 change 并重新应用整树覆盖（Amis 根是 memo 依赖 schema/locale，不随 resize 重算）；静态首帧与文档移动预览两边结果一致，此为一个 Vamis 增强，差异已登记。
- `themeCss` / `wrapperCustomStyle` 自定义皮肤已接共享 CustomStyle 管道（2026-12-20）。
- 全部章节与桌面 / 移动对照已核（35/35，P0 0）；窄屏判断 `max-width: 767px`，与 Amis 文档移动档一致；375 下 Vamis 文档壳左右 16px 内边距导致容器窄 22px，固定 `width:100px` 子项按比例 shrink（93.67 vs 100），来自全局移动 Page 内宽差，不属 Flex 规则。
