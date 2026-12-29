---
title: 辅助类-响应式设计
---

# 辅助类-响应式设计

::: tip 实现进度 90% · 已完成
活示例对标 Amis `/style/responsive-design`：两档断点 `m:`（`max-width: 767px`）与 `pc:`（`min-width: 768px`）。Amis 6.13.0 helper 全矩阵已接入 `m:` / `pc:`：Layout、Flex、Grid、Box Alignment、Spacing、Sizing、Typography、Background、Border、Effect 与色盘（含状态组合）；Vamis 语义色扩展也支持两档。`font-family` 与 `box-sizing` 按 Amis 不生成设备前缀。
:::

响应式只有两档。什么前缀都不加，就是所有宽度都生效；`m:` 只给手机（`@media (max-width: 767px)`）；`pc:` 只给桌面（`@media (min-width: 768px)`）。同一元素同一属性同时写 `m:` 和 `pc:` 时两档互斥，不会同时命中。

对齐 Amis 的写法：桌面蓝、手机红——把窗口缩到 &lt;768px 再看。

```schema: scope="body"
type: tpl
className: text-blue-500 m:text-red-500
tpl: 这段文字在 pc 端是蓝色的，在移动端则是红色的。
```

## 颜色

调色盘、语义色（`primary` / `success` / `danger` 等）与 Vamis 语义 token（`text-foreground` / `bg-card` / `border-border` 等）都支持 `m:` / `pc:`。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="border-2 border-solid rounded-md p-sm m:bg-gray-200 pc:bg-blue-500 m:text-foreground pc:text-primary-foreground m:border-gray-400 pc:border-blue-700">调色盘 / 边框色</div>
  <div class="border-2 border-solid rounded-md p-sm m:bg-background pc:bg-card m:text-foreground pc:text-primary m:border-gray-300 pc:border-primary">语义 token</div>
```

## 间距与尺寸

`m-*` / `p-*` / `space-*` / `gap-*` 与 `w-*` / `h-*` 用同一套前缀。无前缀兜底，`m:` / `pc:` 覆盖对应档。

```schema
type: page
body:
  - type: tpl
    className: w-full pc:w-1/2 m:w-full bg-muted p-sm rounded-md
    tpl: 手机拉满，桌面一半
  - type: divider
  - type: tpl
    className: m:m-t-xs pc:m-t-lg
    tpl: 手机紧、桌面松
```

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="flex flex-col pc:flex-row gap-2 pc:gap-6">
    <div class="w-full m:p-2 pc:p-8 rounded-md bg-blue-200">p: 8 / 32</div>
    <div class="w-full m:p-2 pc:p-8 rounded-md bg-green-200">p: 8 / 32</div>
  </div>
```

`space-x-*` / `space-y-*` 的兄弟选择器同样生成两档；尺寸档位是 Tailwind rem 阶梯，不是 `--gap-xs` 组件密度阶梯。

## 布局

显示、可见性、溢出、定位与 `top` / `right` / `bottom` / `left` / `inset` 都可切档。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="m:block pc:flex m:items-start pc:items-center gap-2">
    <div class="m:hidden pc:block p-sm rounded-md bg-blue-200">桌面显示</div>
    <div class="m:block pc:hidden p-sm rounded-md bg-yellow-200">手机显示</div>
  </div>
  <div class="relative h-24 rounded-md bg-gray-200">
    <div class="m:relative pc:absolute pc:right-0 pc:top-0 m:left-0 m:bottom-0 p-sm rounded-md bg-green-200 m:overflow-visible pc:overflow-hidden">定位 / 溢出</div>
  </div>
```

## Flex 与 Grid

flex 方向、换行、`flex-*`、`grow` / `shrink`、`order`、`justify-*`、`items-*`、`self-*`，以及 grid 列数、跨列、行列起止、自动流、`gap-*` 与盒对齐都生成 `m:` / `pc:`。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="flex m:flex-col pc:flex-row m:items-start pc:items-center m:justify-start pc:justify-between gap-2 pc:gap-4">
    <div class="w-16 m:flex-none pc:flex-1 p-sm rounded-md bg-blue-200">A</div>
    <div class="w-16 m:flex-none pc:flex-1 p-sm rounded-md bg-green-200">B</div>
    <div class="w-16 m:flex-none pc:flex-1 p-sm rounded-md bg-yellow-200">C</div>
  </div>
```

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="grid gap-2 pc:gap-4 m:grid-cols-2 pc:grid-cols-4">
    <div class="m:col-span-2 pc:col-span-1 p-sm rounded-md bg-blue-200">1</div>
    <div class="m:col-span-2 pc:col-span-1 p-sm rounded-md bg-green-200">2</div>
    <div class="m:col-span-2 pc:col-span-2 p-sm rounded-md bg-yellow-200">3</div>
    <div class="m:col-span-2 pc:col-span-1 p-sm rounded-md bg-pink-200">4</div>
  </div>
```

## 盒对齐

`justify-content`、`justify-items`、`justify-self`、`content`、`items`、`self`、`place-*` 全部支持设备前缀。注意 `items-*` / `self-*` / `content-*` 用 `flex-start` / `flex-end`，`justify-*` / `place-*` 用 `start` / `end`，与 Amis 同值。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="flex h-20 p-sm rounded-md bg-gray-200 m:items-start pc:items-end m:justify-start pc:justify-end">
    <div class="m:self-start pc:self-end p-sm rounded-md bg-blue-200">self</div>
  </div>
```

## 文字

字号、字重、字距、行高、对齐、换行、断词与文本溢出都有两档；字号档位与 Amis 运行态 token 对齐（`text-xs` / `text-sm` 12px，`text-base` / `text-md` 14px，`text-lg` 16px，`text-xl` 18px）。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <p class="m:text-sm pc:text-xl m:text-left pc:text-right m:font-normal pc:font-bold">字号 / 对齐 / 字重</p>
  <p class="w-40 m:truncate pc:whitespace-normal rounded-md bg-gray-200 p-sm">这是一段用于演示溢出截断和正常换行的长文案</p>
```

## 边框与效果

圆角、边框宽度 / 线型 / 颜色、阴影（含 `hover:` / `active:` / `focus:` / `disabled:` / `group-hover:` 状态矩阵）与透明度都支持 `m:` / `pc:`。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <div class="border-2 border-solid p-sm text-center rounded-md m:rounded-none pc:rounded-full m:border-gray-400 pc:border-blue-500 m:shadow-none pc:shadow-lg m:opacity-75 pc:opacity-100 bg-yellow-200">边框 / 圆角 / 阴影 / 透明度</div>
```

## 结合状态前缀

先写设备前缀，再写状态前缀：`pc:hover:bg-pink-500`、`m:hover:bg-blue-500`、`m:focus:border-dark`、`pc:active:bg-gray-600`。状态矩阵与默认态由同一份生成器产出，更多状态见 [辅助类-状态样式](/style/state)。

```schema: scope="body"
type: tpl
inline: false
tpl: |
  <button class="Button border-0 rounded-xl text-light p-4 pc:bg-pink-400 pc:hover:bg-pink-500 m:bg-blue-400 m:hover:bg-blue-500">响应式 + hover</button>
```

## 全矩阵与边界

| 分类 | 已生成 `m:` / `pc:` 的 helper | 不生成设备前缀（与 Amis 一致） |
| --- | --- | --- |
| Layout | display / float / clear / overflow / position / inset / visibility / z-index | `box-sizing` |
| Flex / Grid | direction / wrap / flex / grow / shrink / order；columns / columns span & start/end / rows / rows span & start/end / auto-flow / auto-cols / auto-rows / gap | — |
| Box Alignment | justify / align / place 的 content / items / self 全部 9 类 | — |
| Spacing & Sizing | padding / margin（含负值与 auto）/ space-x / space-y / width / height（含 min / max） | — |
| Typography | font-size / style / weight / letter-spacing / line-height / list / align / color / decoration / transform / vertical-align / whitespace / word-break / text-overflow | `font-family`（`font-sans` / `font-serif` / `font-mono`） |
| Background / Border / Effect | 颜色（语义色 + 完整色盘与 `-transparent` / `-current`）、radius / width / style、shadow / opacity | — |
| Vamis 语义扩展 | `text-foreground` / `bg-card` / `border-border` 等 shadcn token 别名 | `text-muted` / `text-loud` / `text-ellipsis`、`b-*` / `avatar` / `thumb-*` / `pull-*`、固定 `w-xxs` 等来自 Amis `_utilities.scss` 的工具类 |

- **SDK** 自带 `helpers-*.css` 生成后的完整矩阵，无需 Tailwind 扫描也能用 `m:` / `pc:`。
- **Playground** 里其它 Tailwind 工具类可继续通过 `styles.css` 的 `@custom-variant m` / `@custom-variant pc` 使用设备前缀。
- **状态前缀**与设备前缀的组合（`pc:hover:` / `m:active:` / `pc:disabled:` / `m:group-hover:`）已进 `helpers-palette.css` 与 `helpers-effect.css`。

## 表单控件的 size 与响应式

表单项默认吃满值列，不用写 `size`。`size: xs|sm|md|lg` 才是可选收窄：只在 **≥576px** 钉死档位（80/160/240/320），窄屏不钉、`max-width: 100%` 会缩。`size: full` 与默认铺满同效果，留给 inline / 多列剩余。这是表单控件的独立断点，不是 `m:` / `pc:` 两档。

## 与 Amis 的差异

| 项 | Amis 6.13.0 | Vamis | 依据 / 处置 |
| --- | --- | --- | --- |
| 断点边界 | `$devices`: `m: max-width: 768px`、`pc: min-width: 769px` | `m: max-width: 767px`、`pc: min-width: 768px` | 与仓内表单 `@media (max-width: 767px)` 及 `@custom-variant` 统一；768px 处 Amis 算 `m`，Vamis 算 `pc` |
| 语义色 | `$colors` 固定 hex（`primary` `#007bff` 等） | 走 token（`--primary` / `--success` / `--destructive` …） | 主题色点与深浅色跟随；见 [Text Color](/style/typography/text-color) |
| 字号档位 | helper SCSS 默认 `text-base` 16px 等 | 对齐 Amis 运行态 `--fontSize*`（12 / 14 / 16 / 18） | 见 [Font Size](/style/typography/font-size) |
| 语义扩展 | 无 `text-foreground` / `bg-card` / `border-border` | 有，且同样支持 `m:` / `pc:` | shadcn token 别名，不覆盖 Amis 同名类 |

## 相关

- [状态样式](/style/state)
- [Layout](/style/layout/display) · [Flex](/style/flex/direction) · [Grid](/style/grid/columns) · [Box Alignment](/style/box-alignment/justify-content) · [Spacing](/style/spacing/padding) · [Sizing](/style/sizing/width) · [Typography](/style/typography/font-size) · [Background](/style/background/background-color) · [Border](/style/border/border-radius) · [Effect](/style/effect/box-shadow)
