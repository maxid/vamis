---
title: Icon 图标
outline: deep
---

# Icon 图标

::: info 实现进度 96% · 进行中
文档主路径已对齐：名称默认 FA v4、URL、内联 SVG、`vendor` 空给 FA5/6、颜色/字号、click / mouseenter / mouseleave。2026-12-24 补齐 Amis 6.13.0 的 `registerIcon` 组件表（107 个名字 → `@maxid-open/vamis-ui` 的 103 份同源 SVG）、Amis `iconfont` 字体与 796 个 `.icon-*`（来自 Amis SDK 的 iconfont.css，woff/ttf 随 `@maxid-open/vamis-ui`）、`iconContent` class 读 `content` 中 `<svg>` 的 CSS 通道。
:::

`icon` 对齐 Amis 同名 schema。作者态 YAML 与 JSON 同等有效。字形走 `sdk.css` 里的 Font Awesome + v4-shims。

图标基于字体，颜色和大小走 [文字颜色](/style/typography/text-color) / [字号](/style/typography/font-size)。不要为每个 `fa-*` 写 CSS 掩膜。

## 基本使用

`icon` 写 FA v4 名称。未写 `vendor` 时默认 `fa`，class 是 `fa fa-${icon}`。

```schema
type: page
body:
  type: icon
  icon: cloud
```

## 颜色及大小调整

```schema
type: page
body:
  type: icon
  icon: cloud
  className: text-info text-xl
```

## 使用图标链接

含 `.` 的地址当图片（对齐 Amis `indexOf('.')`）。可以从 iconfont 等站点下载 SVG 后用 URL。

```schema
type: page
body:
  type: icon
  icon: https://suda.cdn.bcebos.com/images%2F2021-01%2Fdiamond.svg
```

## 使用 v5/v6 版本的 fontawesome

`icon` 默认支持 [fontawesome v4](https://fontawesome.com/v4/icons/)。要 v5 / v6 时把 `vendor` 设成空字符串。

### fontawesome v5 版本

v5 用 `far` / `fas` 等前缀。

```schema
type: page
body:
  - type: icon
    icon: far fa-address-book
    vendor: ""
  - type: icon
    icon: fas fa-address-book
    vendor: ""
  - type: icon
    icon: far fa-address-book
    vendor: ""
    className: text-info text-xl
  - type: icon
    icon: fas fa-address-book
    vendor: ""
    className: text-info text-xl
  - type: divider
  - type: icon
    icon: far fa-bell
    vendor: ""
  - type: icon
    icon: fas fa-bell
    vendor: ""
  - type: icon
    icon: far fa-bell
    vendor: ""
    className: text-info text-xl
  - type: icon
    icon: fas fa-bell
    vendor: ""
    className: text-info text-xl
  - type: divider
  - type: icon
    icon: far fa-plus
    vendor: ""
  - type: icon
    icon: fas fa-plus
    vendor: ""
  - type: icon
    icon: far fa-plus
    vendor: ""
    className: text-info text-xl
  - type: icon
    icon: fas fa-plus
    vendor: ""
    className: text-info text-xl
  - type: divider
  - type: icon
    icon: far fa-question-circle
    vendor: ""
  - type: icon
    icon: fas fa-question-circle
    vendor: ""
  - type: icon
    icon: far fa-question-circle
    vendor: ""
    className: text-info text-xl
  - type: icon
    icon: fas fa-question-circle
    vendor: ""
    className: text-info text-xl
```

### fontawesome v6 版本

v6 用 `fa-regular` / `fa-solid` 等前缀。

```schema
type: page
body:
  - type: icon
    icon: fa-regular fa-address-book
    vendor: ""
  - type: icon
    icon: fa-solid fa-address-book
    vendor: ""
  - type: icon
    icon: fa-regular fa-address-book
    vendor: ""
    className: text-info text-xl
  - type: icon
    icon: fa-solid fa-address-book
    vendor: ""
    className: text-info text-xl
```

## 属性表

| 属性 | 说明 |
|------|------|
| `type` | `icon` |
| `icon` | 名称、URL、或 `<svg>…</svg>` 字符串 |
| `vendor` | 默认 `fa`。`iconfont` 需宿主自备字体；`""` 原样落下（FA5/6） |
| `className` | 附加 class，可改颜色 / 字号 |
| `badge` | 角标 |

## 事件表

宿主 `div.vamis-node` 派发。

| 事件 | 说明 |
|------|------|
| `click` | 点击 |
| `mouseenter` | 鼠标移入 |
| `mouseleave` | 鼠标移出 |

### click

```schema: scope="body"
type: icon
icon: cloud
onEvent:
  click:
    actions:
      - actionType: toast
        args:
          msgType: info
          msg: "${event.context.nativeEvent.target.className}"
```

### mouseenter

```schema: scope="body"
type: icon
icon: cloud
onEvent:
  mouseenter:
    actions:
      - actionType: toast
        args:
          msgType: info
          msg: "${event.context.nativeEvent.type}"
```

### mouseleave

```schema: scope="body"
type: icon
icon: cloud
onEvent:
  mouseleave:
    actions:
      - actionType: toast
        args:
          msgType: info
          msg: "${event.context.nativeEvent.type}"
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- Font Awesome 与 Amis `iconfont` 都随 `@maxid-open/vamis-ui` / `sdk.css` 提供，不必再单独引 `all.css` / `iconfont.css`。
- 已写完整 `fa fa-*` 时不再叠 `vendor: fa` 前缀。
- `registerIcon` 表由 Amis UI `src/components/icons.tsx` 的 109 条调用折叠为 107 个唯一名字；`iconContent` 与 Amis IconUI 一样给 div 挂 class 并读取计算样式 `content` 里的 `<svg>` 注入 innerHTML。
- 仍余全局 `text-info` 等调色板差、主题 `themeCss`；作者 `className` 挂在外层 `.vamis-node`（文本大小 / 行高通过继承对齐，Amis 直接挂图标元素）。
- 示例级差异：Amis 6.13.0 `icon.md` 的 fontawesome v5 / v6 示例还演示 bell / plus / question-circle 等图标，Vamis 文档精简为 address-book 的 4 例；字段、`vendor: ""` 前缀与 className 配置一致。
