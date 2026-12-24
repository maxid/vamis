---
title: CSS 变量
---

# CSS 变量

::: warning 实现进度 70% · 进行中
`:root` / `[data-theme]` / `.dark` 换 `--colors-*` 色阶（云舍 / 仿 AntD / ang / dark）。`--primary` / `--success` / `--tag-*` 只 alias。`page.cssVars` 与 IR `cssVars` 能改画布、主色（含 `--primary-onHover` / `--primary-onActive`）、控件高、间距。`.vamis-root` 走 `--fonts-base-family`、`14px` / `line-height: 1.5`；浅色 `--border` 对齐 Amis line-8。完整 Amis 变量表未一一对照；JS `registerTheme` 已接，可注册 token 后用 `env.theme` 选择。
:::

主题切包 = 换 `[data-theme]` / `.dark` 的 `--colors-*` 色阶，不是换 class 前缀。`page.cssVars` 与 IR `metadata.style.cssVars` 都会写到根节点 style。实现见 `@maxid-open/vamis-core` 的 `resolveCssVars`。

## 颜色

| 变量 | 用途 |
|------|------|
| `--background` / `--foreground` | 画布与正文 |
| `--card` / `--card-foreground` | 面板 |
| `--primary` / `--primary-foreground` | 主色、主按钮。alias `--colors-brand-5`。顶栏 6 色点（云舍 / 仿 AntD / ang / 翠绿 / 琥珀 / 金色）换整套色阶，站点壳跟主色走 |
| `--primary-hover` / `--primary-active` | 主按钮悬停 / 按下。Amis `--primary-onHover` / `--primary-onActive` 会映射过来 |
| `--secondary` / `--muted` | 次要底 |
| `--destructive` | 危险（Amis `danger`） |
| `--success` / `--warning` / `--info` | 状态色。alias `--colors-success-5` / `--colors-warning-5` / `--colors-info-5`，跟主题包走 |
| `--border` / `--input` / `--ring` | 线、输入、聚焦。`--border` alias `--colors-neutral-line-8` |

Amis 名会映射过来：`--body-bg` → `--background`，`--text-color` → `--foreground`，`--borderColor` → `--border`。

## 尺寸

| 变量 | 用途 |
|------|------|
| `--control-h` | 控件高度（水标 32px）。Amis `--Form-input-height` 映射到这里 |
| `--form-item-h` | 表单项行高（24px） |
| `--form-label-w` | 横排 label 宽（98px） |
| `--radius` | 默认圆角 0.25rem |
| `--gap-xs` … `--gap-xl` | 4 / 8 / 12 / 16 / 20 / 24，给 `m-t-xs` 等 helper 用 |
| `--table-cell-px` | 表单元格左右内边距。Amis `--TableCell-paddingX` 映射到这里 |
| `--font-sans` / `--font-mono` | helper / Tailwind 字栈。`--fonts-base-family` 会映到 `--font-sans` |
| `--fontFamilyBase` / `--fontSizeBase` / `--lineHeightBase` | `.vamis-root` / SDK 根：`--fonts-base-family`、14px、1.5。html/body 不钉字族、不改根字号（避免 rem 塌缩） |

```schema
type: page
cssVars:
  --text-color: "#CD3632"
  --primary: "#CD3632"
  --primary-onHover: "#F23F3A"
  --primary-onActive: "#BB312D"
  --control-h: "36px"
  --radius: "0.5rem"
body:
  - type: form
    body:
      - type: input-text
        name: a
        label: 文本
      - type: button
        label: 主按钮
        level: primary
```
