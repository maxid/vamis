---
title: Grid 2D 布局
outline: deep
---

# Grid 2D 布局

::: warning 实现进度 80% · 进行中
全部章节已两站核对：`grids` 的 `x/y/w/h`、`cols`、列宽/行高、`height: auto`、`gap` / `gapRow`（含 `rowGap` 别名）、`align` / `valign`。余 `themeCss`。
:::

二维格子布局，用坐标摆组件。对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽。

## 基本用法

水平默认 12 列。`x/y` 是起点（从 1 起），`w/h` 是跨几格。

点「编辑 Schema」可切 JSON。

```schema: scope="body"
type: grid-2d
grids:
  - x: 1
    y: 1
    h: 1
    w: 6
    gridClassName: bg-green-300
    type: tpl
    tpl: "[grid-1] x:1 y:1 h:1 w:6"
  - x: 7
    y: 1
    h: 1
    w: 6
    gridClassName: bg-blue-300
    type: tpl
    tpl: "[grid-2] x:7 y:1 h:1 w:6"
  - x: 1
    y: 2
    h: 2
    w: 4
    gridClassName: bg-red-300
    type: tpl
    tpl: "[grid-3] x:1 y:2 h:2 w:4"
  - x: 5
    y: 2
    h: 1
    w: 8
    gridClassName: bg-purple-300
    type: tpl
    tpl: "[grid-4] x:5 y:2 h:1 w:8"
```

`grids` 里可以是任意组件。默认行高 `rowHeight` 是 `3.125rem`（50px）。

## 布局基础

`grids` 中可以是任意组件，这里为了简化使用 `tpl`。通过 `x/y/w/h` 四个属性控制格子的位置和大小：

```
        1   2   3   4   5   6   7   8   9  10  11  12
      ┌──────────────────┬──────────────────────────┐
y=1   │ grid-1（x1, w6） │ grid-2（x7, w6）         │
      ├──────────────┬───┴──────────────────────────┤
y=2   │ grid-3       │ grid-4（x5, w8, h1）         │
      │（x1, w4, h2）├──────────────────────────────┤
y=3   │              │                              │
      └──────────────┴──────────────────────────────┘
```

- `x/y` 决定格子的起点，`1,1` 就是左上角。
- `w` 是横跨几列；水平共 12 列，`w: 6` 就是一半。
- `h` 是横跨几行；默认每行高由 `rowHeight` 控制，也可以在某格上用 `height` 改整行高度。

比如 `[grid-2]` 从 x=7 开始、宽 6，和 `[grid-1]` 平分第一行；`[grid-3]` 从第二行起占 4 列 2 行。

## 独立设置高宽

格子的宽度默认按页面平分，高度固定。格子上的 `width` 会改变**整列**的宽度，`height` 会改变**整行**的高度：

```schema: scope="body"
{
  "type": "grid-2d",
  "cols": 3,
  "grids": [
    {
      "x": 1,
      "y": 1,
      "h": 1,
      "w": 1,
      "width": 100,
      "gridClassName": "bg-green-300",
      "type": "tpl",
      "tpl": "[grid-1] x:1 y:1 h:1 w:1"
    },
    {
      "x": 2,
      "y": 1,
      "h": 1,
      "w": 1,
      "height": 100,
      "gridClassName": "bg-blue-300",
      "type": "tpl",
      "tpl": "[grid-2] x:2 y:1 h:1 w:1"
    },
    {
      "x": 3,
      "y": 1,
      "h": 1,
      "w": 1,
      "width": 100,
      "gridClassName": "bg-red-300",
      "type": "tpl",
      "tpl": "[grid-3] x:3 y:1 h:1 w:1"
    },
    {
      "x": 2,
      "y": 2,
      "h": 1,
      "w": 1,
      "gridClassName": "bg-purple-300",
      "type": "tpl",
      "tpl": "[grid-4] x:2 y:2 h:1 w:1"
    }
  ]
}
```

例子中 `cols: 3`，`[grid-1]` 与 `[grid-3]` 的 `width: 100` 把第一、三列固定为 100px，剩余宽度留给 `[grid-2]`；`[grid-2]` 的 `height: 100` 把第一行改为 100px，而不是默认的 50px。

注意：`width` 影响一整列，`height` 影响一整行。

## 自适应内容高度

内容高度不确定时，把格子 `height` 设为 `auto`，行高会随内容撑开：

```schema: scope="body"
{
  "type": "grid-2d",
  "cols": 3,
  "grids": [
    {
      "x": 2,
      "y": 1,
      "h": 1,
      "w": 1,
      "height": "auto",
      "gridClassName": "bg-blue-300",
      "type": "tpl",
      "tpl": "1<br>2<br>3<br>4<br>5<br>6<br>"
    }
  ]
}
```

## 格子间距 gap / rowGap

`gap` 同时控制水平和垂直间距，默认 0。`gapRow` 只覆盖垂直间距；Amis 文档标题写 `rowGap`，源码字段是 `gapRow`，Vamis 两个都认。

```schema: scope="body"
{
  "type": "grid-2d",
  "gap": 10,
  "gapRow": 5,
  "grids": [
    {
      "x": 1,
      "y": 1,
      "h": 1,
      "w": 6,
      "gridClassName": "bg-green-300",
      "type": "tpl",
      "tpl": "[grid-1] x:1 y:1 h:1 w:6"
    },
    {
      "x": 7,
      "y": 1,
      "h": 1,
      "w": 6,
      "gridClassName": "bg-blue-300",
      "type": "tpl",
      "tpl": "[grid-2] x:7 y:1 h:1 w:6"
    },
    {
      "x": 1,
      "y": 2,
      "h": 2,
      "w": 4,
      "gridClassName": "bg-red-300",
      "type": "tpl",
      "tpl": "[grid-3] x:1 y:2 h:2 w:4"
    },
    {
      "x": 5,
      "y": 2,
      "h": 1,
      "w": 8,
      "gridClassName": "bg-purple-300",
      "type": "tpl",
      "tpl": "[grid-4] x:5 y:2 h:1 w:8"
    }
  ]
}
```

## 内容区域小于格子的摆放

默认内容撑满格子（`stretch`）。内容更小时，用 `align` 控制水平摆放、`valign` 控制垂直摆放：

```schema: scope="body"
{
  "type": "grid-2d",
  "cols": 3,
  "grids": [
    {
      "x": 1,
      "y": 1,
      "h": 1,
      "w": 1,
      "gridClassName": "bg-green-300",
      "type": "tpl",
      "tpl": "[grid-1] x:1 y:1 h:1 w:1"
    },
    {
      "x": 2,
      "y": 1,
      "h": 1,
      "w": 1,
      "align": "center",
      "valign": "middle",
      "gridClassName": "bg-blue-300",
      "type": "tpl",
      "tpl": "hello"
    },
    {
      "x": 3,
      "y": 1,
      "h": 1,
      "w": 1,
      "gridClassName": "bg-red-300",
      "type": "tpl",
      "tpl": "[grid-3] x:3 y:1 h:1 w:1"
    }
  ]
}
```

例子中间格子的 `align: center` + `valign: middle` 让文字水平、垂直居中。

## 属性表
| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `grid-2d` | 指定为 Grid 2D 渲染器 |
| width | `int` / `string` / `auto` | `auto` | 容器宽度 |
| gap | `int` / `string` | 0 | 格子间距，含水平和垂直 |
| cols | `int` | 12 | 水平划分几列 |
| rowHeight | `int` / `string` | `3.125rem` | 默认行高（50px） |
| gapRow / rowGap | `int` / `string` | 同 `gap` | 垂直间距 |
| grids | `Array` | | 格子集合 |
| grids[x] | [SchemaNode](/types/schemanode) | | 格子可以是其它渲染器 |
| grids[x].x | `int` | | 起点横坐标 |
| grids[x].y | `int` | | 起点纵坐标 |
| grids[x].w | `int` | | 横跨几列 |
| grids[x].h | `int` | | 横跨几行 |
| grids[x].width | `int` / `string` / `auto` | | 所在列宽，影响整列 |
| grids[x].height | `int` / `string` / `auto` | | 所在行高，影响整行，可 `auto` |
| grids[x].align | `left` / `center` / `right` / `auto` | `auto` | 内容水平摆放 |
| grids[x].valign | `top` / `bottom` / `middle` / `auto` | `auto` | 内容垂直摆放 |
| grids[x].gridClassName | `string` | | 格子容器 class |

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不搬 `.cxd-` 前缀；格子不再套一层 muted 边框，颜色走 `gridClassName`。
- 源码字段是 `gapRow`，Amis 文档表写成 `rowGap`；Vamis 两个都认。
