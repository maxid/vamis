---
title: PopOver 弹出提示
outline: deep
---

# PopOver 弹出提示

::: info 实现进度 95% · 进行中
文档主路径已对齐 Amis 同名页并双站核过（2026-12-23，4 示例 × 4 配置）：不是独立 type，挂在 `static` / `table` 列 / `tpl` / list·cards 字段；基本配置 CRUD 截断 + 精简写法、在其它组件里 form / list / cards、`trigger` / `showIcon` / `title` / `position` / `offset`、`popOverEnableOn`（仅 id==1 行有按钮）。浮层走 `VamisOverlay` + `--popover-layer-*`：浅色 320×47（无标题）/ 320×82（标题，标题带 318×35 + fill-10 背景 + text-3 字 + 14/18）、1px line-9 边 / 圆角 4 / 阴影 / body padding 12 全等；hover 500ms 关闭、外点关闭。CRUD 默认表头对齐 Amis 44px / padding 11 10 / 首末列 12 / 1px fill-11 底线 / fill-10 底 / 14/400/21，移动 0.5px hairline；list/card 皮肤 5 项字段 PopOver host 同构。余：全局 dark token、全局移动字阶、`className` 宿主与 `themeCss`（全局任务）。
:::

popover 不是一个独立组件，它是嵌入到其它组件中使用的，目前可以在以下组件中配置

- table 的 column
- list 的 column
- static
- cards 里的字段

Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本配置

比如在 CRUD 的 tpl 中，可以默认截断显示，然后加上 popOver 来显示全部内容

```schema: scope="body"
type: crud
api: /api/mock2/sample?waitSeconds=1
columns:
  - type: tpl
    name: engine
    label: Rendering engine
    tpl: ${engine|truncate:6}
    popOver: ${engine}
```

字符串精简写法等于 `{ body: "…" }`。更早写法是 `"popOver": { "body": "$engine" }`。

## 在其它组件里的示例

```schema: scope="body"
- type: form
  body:
    - name: static
      type: static
      label: 静态展示
      value: static
      popOver: 弹出内容
- type: service
  api: /api/mock2/sample?perPage=5
  body:
    - type: list
      source: $rows
      listItem:
        body:
          - type: hbox
            columns:
              - label: Engine
                name: engine
                popOver: 弹出内容
- type: service
  api: /api/mock2/sample?perPage=5
  body:
    type: cards
    source: $rows
    card:
      body:
        - label: Engine
          name: engine
          popOver: 弹出内容
```

## 更多配置

可以配置触发条件，是否显示 icon，title 等，具体请参考后面的配置列表

```schema: scope="body"
type: crud
api: /api/mock2/sample?waitSeconds=1
columns:
  - type: tpl
    name: engine
    label: Rendering engine
    tpl: ${engine|truncate:6}
    popOver:
      trigger: hover
      position: left-top
      showIcon: false
      title: 标题
      body:
        type: tpl
        tpl: ${engine}
```

## popOverEnableOn

可以给列上配置 `popOverEnableOn` 属性，该属性为[表达式](/concepts/expression)，通过表达式配置当前行是否启用 `popOver` 功能。

```schema: scope="body"
type: crud
api: /api/mock2/sample?waitSeconds=1
columns:
  - name: id
    label: ID
    popOver:
      body:
        type: tpl
        tpl: ${id}
    popOverEnableOn: this.id == 1
  - name: engine
    label: Rendering engine
    popOver:
      body:
        type: tpl
        tpl: ${engine}
```

## 属性列表

- `mode` 可配置成 `popOver`、`dialog` 或者 `drawer`。默认为 `popOver`。
- `size` 当配置成 `dialog` 或者 `drawer` 的时候有用。
- `position` 配置弹出位置，只有 `popOver` 模式有用，默认是 `center`（浮层盖在触发器上）。

  可选参数：

  - `center`
  - `left-top`
  - `right-top`
  - `left-bottom`
  - `right-bottom`

  atX-atY-myX-myY，即：对齐目标的位置-对齐自己的位置

  - `left-top-right-bottom` 在目标位置的左上角显示。
  - `left-center-right-center` 在目标的左侧显示，垂直对齐。
  - …

  固定位置

  - `fixed-center`
  - `fixed-left-top`
  - `fixed-right-top`
  - `fixed-left-bottom`
  - `fixed-right-bottom`

- `offset` 默认 `{top: 0, left: 0}`，如果要来一定的偏移请设置这个。
- `trigger` 触发弹出的条件。可配置为 `click` 或者 `hover`。默认为 `click`。只有 `textOverflow: ellipsis`、没写 `popOver` 时默认 hover。
- `showIcon` 是否显示图标。默认会有个放大形状的图标出现在列里面。如果配置成 false，则触发事件出现在列上就会触发弹出。
- `title` 弹出框的标题。
- `body` 弹出框的内容。
- `textOverflow`：`ellipsis` 单行省略，超出才弹出；`noWrap` 不换行且不弹。
- `popOverEnableOn` 表达式，当前行是否启用。
- `popOverEnable` / `popOverEnabled` 为 false 时关掉。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 活示例打同一份 `/api/mock2/sample`（本仓 mock 1710 条 / 171 页，对齐 Amis `sample.db.js` 底表拼接 10 次）。CRUD 默认底栏已接 `statistics` + `Pagination`（cxd `maxButtons: 9`，`lastPage > 9` 才出「跳转至 / 前往」）；导出 / 新增需写进 `headerToolbar`。默认没有「每页」下拉（那是 `switch-per-page` / `showPerPage`）。
- 文档未单独演示 `textOverflow` 活示例（Amis 同名页也没有这一节），能力已接，写在属性表。


## 实现细节与双站差异（2026-12-23）

- **PopOver 浮层（Light 桌面全等）**：`PopOverHost` 按 schema `position` 定位，表格列目标为整格 `td`（`center` 居中 → 320×47/82 覆盖行中；`left-top` 左上对齐 → 320×82 锚在 td 左上）；表单 static 默认 `right` 锚放大镜；list/cards 字段锚字段 wrap。浮层 `min-width:320px; max-width:640px; border:1px solid var(--colors-neutral-line-9)`（浅色 `rgb(242,243,245)` 与 Amis `PopOver` 同）、圆角 4、`0 8px 16px rgba(0,0,0,.15)` 阴影、无标题体 padding 12。
- **标题**：`title` 非空时渲染 `.vamis-popover-layer__title`，对齐 Amis Panel heading：padding 8 12、`background: var(--colors-neutral-fill-10)`（浅 `rgb(247,248,250)`）、`color: var(--colors-neutral-text-3)`（浅 `rgb(48,53,64)`）、font-size 14、line-height 18px（Amis `--Panel-heading-lineHeight` 的 h3 行高）、border-bottom 1px；总高 35px。修前为 12/18 无底色的独立小字，已改。
- **CRUD 默认表头（本次修复）**：Amis Table th 行高 44（paddingY 11 + 行高 21 + 底边 1）、底色 fill-10（`rgb(247,248,250)`）、font 14/400/21、`text-align:left`、`white-space:nowrap`、水平 padding 10 且**首列 left 12 / 末列 right 12**、底边 1px `--table-thead-sep`（fill-11，浅色白）；单列时左右均 12。Vamis CRUD 现一致（此前 43 高、edge 16、无边）。移动 ≤767 用 `::before` 0.5px hairline、th border-bottom 0 与 `.vamis-table-wrap` 表头同一套；375 双站 th 高 43，底边 0 + hairline 同。宿主宽差 762 vs 764 会让百分比列宽按比例差 ~2.3px（如 `popOverEnableOn` 两列 203.5/558.5 vs 205.56/558.44，主要首列），非表头配方差。
- **popOverEnableOn**：桌面 / 移动双站均第 1 行 ID 列有放大镜、其余行无；engine 列每行 1 个；Vamis 逻辑在 `popOverEnabled` 对 `popOverEnableOn` 求值，SDK 测（按钮 1 vs 0、点击弹 `id 1`）。
- **列表 / 卡片 / 表单宿主皮肤**：文档「在其它组件里的示例」4 个 popover host 组（static、list 5 项、cards 5 项）按钮总数 11 两侧一致；list 首项 747×37.88（Vamis 745×37.88，宽 2 宿主差）padding 8 12、5 项；card 首项 179×76.88（Vamis 178.5×76，0.5/0.88 像素宿主宽/行舍入）；列表 / 卡片完整几何沿用既有 90%/80% 皮肤。表单 static 按钮相对 preview 在 x/y 差 ~1px/5.6px（form panel 既有间距，不属 PopOver）。
- **触发 / 关闭**：`trigger: hover`（含 `showIcon:false` 时挂 wrap）hover 显示、离开 500ms 关（Amis `closePopOverLater(500)`）；`click` 点击放大镜/整格触发，外点关闭；`textOverflow: ellipsis` 默认 hover 且仅内容溢出时弹；`noWrap` 不弹；`mode: dialog/drawer` 走共享浮层。SDK UI 测 5 条覆盖。
- **深色（全局 token 差）**：浮层 bg `rgb(24,34,48)` vs Amis `rgb(7,13,20)`，border `rgb(51,65,85)` vs `rgb(48,54,64)`，文字 `rgb(247,248,250)` vs `#fff`，标题底 `rgb(32,43,58)` vs `rgb(21,28,38)`；圆角 2、阴影、body padding 12、标题 35 高、320 宽一致。数字属全局 dark 色阶（`--card` / `--colors-neutral-fill-11` / `--border` / 文本 token），`themeCss` 走全局任务。
- **375 移动（全局移动字阶差）**：iframe 文档壳宽 333（Amis）vs 311（Vamis）导致表宽 / 列宽 22px 差；正文 16/24 vs 14/21，popOver 浮层 320×50（Amis）/ 320×47（Vamis），带标题 320×85 vs 320×82（标题高 35 同、字 16 vs 14）；图标 16×24 vs 14×21；列表项高 41.86 vs 37.88、卡片 59.86 vs 55（字阶）。布局 / 位置 / 触发 / 关闭、popOverEnableOn 均一致。等待：手机预览为单例 iframe 且 CRUD `waitSeconds=1`，需等目标 doc-play 挂载 `.doc-play__phone` 且 API 返回后再采样。
- **按钮计算 display**：Vamis `.vamis-popover-host` 为 inline-flex，放大镜 span 被 flex 块化为 `block`；Amis 为 `inline-block`（普通行内）。盒尺寸 12×18（本页当前字号）/14×21、margin-left 4、opacity .6、颜色 / 图标大小 / 相对位置一致，属布局机制差，无可见像素差。
- **className / style**：`schema.style` 仍按 SchemaRenderer 宿主节点规则（现有全局约定）；PopOver 若挂在带 style 的 tpl 字段，外层位置走宿主。文档未列本项为 PopOver 缺口；`themeCss` 全局任务。
- 文档示例逐字段对齐 Amis 6.13 同名页 4 例：基本配置 CRUD（`tpl: ${engine|truncate:6}` + `popOver: ${engine}`）、在其它组件里（form static / service list hbox / service cards）、更多配置（`trigger:hover`, `position:left-top`, `showIcon:false`, `title`, body tpl）、`popOverEnableOn`（`this.id == 1`）。活示例打本机 `/api/mock2/sample`（模型数据 1710 条 / 171 页）。
