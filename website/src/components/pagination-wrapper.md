---
title: PaginationWrapper 分页容器
outline: deep
---

# PaginationWrapper 分页容器

::: info 实现进度 80% · 进行中
逐章节双站核过：`inputName` / `outputName` 客户端切片、`perPage`、`position`（top / bottom / none）、内嵌 `pagination`、`currentPage` / `lastPage` 下发、`page` 不随数据缩短自动夹取（对齐 Amis `PaginationStore.switchTo`）、`perPage` 更新不重置 page。内嵌分页 375 / 浅深与双站截图/盒模型见 [批 1 验证规格](../../../docs/superpowers/specs/component/layout/2026-12-23-longtail-batch2-verify.md)。余：`themeCss` 走全局任务；Amis 6.13.0 `PaginationWrapper.tsx` 未把 schema 的 `showPageInput` / `maxButtons` 透传给内嵌 pagination，Vamis 按文档属性表透传（差异见下）；CRUD `loadDataOnce` 已由 CRUD 实现（非本组件缺口）。
:::

分页容器，对已有列表做客户端切片。默认读作用域里的 `items`，切完写回 `outputName`（默认也是 `items`）。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽。

## 基本用法

输入 / 输出字段名都是 `rows`，每页 2 条。子表 `source: ${rows}` 拿到的是当前页（与 Amis 文档同结构；接口数据由各站 mock 提供）。

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/crud/table",
  "body": [
    {
      "type": "pagination-wrapper",
      "inputName": "rows",
      "outputName": "rows",
      "perPage": 2,
      "body": [
        {
          "type": "table",
          "title": "分页表格",
          "source": "${rows}",
          "columns": [
            {
              "name": "engine",
              "label": "Engine"
            },
            {
              "name": "version",
              "label": "Version"
            }
          ]
        }
      ]
    }
  ]
}
```

## 静态数据

外层不配 `service`，直接把 `rows` 放在 `page.data`。点「编辑 Schema」可切 JSON（Vamis 活示例；Amis 文档无静态数据版本）。

```schema
type: page
data:
  rows:
    - engine: Trident
      version: "7"
    - engine: Gecko
      version: "1.8"
    - engine: Webkit
      version: "522"
    - engine: Presto
      version: "2.1"
body:
  type: pagination-wrapper
  inputName: rows
  outputName: rows
  perPage: 2
  body:
    type: table
    title: 分页表格
    source: ${rows}
    columns:
      - name: engine
        label: Engine
      - name: version
        label: Version
```

## 分页位置

`position` 默认 `top`。`bottom` 把页码放到内容下面；`none` 不渲染内嵌分页，需要自己在 `body` 里放 `pagination`。

```schema
type: page
data:
  items:
    - label: 条目1
    - label: 条目2
    - label: 条目3
    - label: 条目4
body:
  type: pagination-wrapper
  perPage: 2
  position: bottom
  showPageInput: true
  body:
    type: each
    name: items
    items:
      type: tpl
      tpl: "<p>${label}</p>"
```

没有 `body` 时显示「请配置内容」。子内容还能读 `${currentPage}` / `${lastPage}`。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `"pagination-wrapper"` | 指定为 Pagination-Wrapper 渲染器 |
| showPageInput | `boolean` | `false` | 内嵌 pagination 是否显示快速跳转（Amis 文档列出，源码 6.13.0 未透传；Vamis 透传） |
| maxButtons | `number` | `5` | 内嵌 pagination 最多几个页码按钮（Amis 文档列出，源码 6.13.0 未透传；Vamis 透传） |
| inputName | `string` | `"items"` | 输入字段名 |
| outputName | `string` | `"items"` | 切片后下发的字段名 |
| perPage | `number` | `10` | 每页条数 |
| position | `'top'` \| `'bottom'` \| `'none'` | `"top"` | 分页位置 |
| body | SchemaNode | | 内容区域 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不搬 `.cxd-PaginationWrapper` 前缀；用 `data-vamis-pagination-wrapper` 转写右对齐页码与 `gap-sm` 间距；宿主 `className` 与 Amis 一样不强制到组件内部根。
- 页面不自动夹取：Amis `PaginationStore.switchTo` 只写 `page`/`perPage`，数据变短后 `lastPage` 变小但 page 保持（切片可空）；Vamis 已去掉旧 clamp 行为，并加 SDK 回归。
- `perPage` 变化不重置 page（Amis `switchTo(page, perPage)` 同）；`position: none` 不渲染内嵌 pagination。
- `showPageInput` / `maxButtons`：Amis 6.13.0 的 `PaginationWrapper.tsx` 在 render pager 时只传 `activePage/lastPage/mode/ellipsisPageGap/onPageChange/perPage`，未透传这两个字段；Vamis 按文档属性表透传（增强），记录此处差异。
- `themeCss` 未接，走全局任务。
- 文档与示例：Amis 文档主路径示例为 `service(api: /api/mock2/crud/table) → pagination-wrapper(perPage:2) → table`，Vamis 第 1 个示例逐字段一致；Vamis 另补「静态数据」与「分页位置」活示例（Amis 文档无对应示例）。两站 mock 的 `/api/mock2/crud/table` 数据量不同（Amis 57 条 / Vamis 1710 条，Vamis mock 另有 items 字段），因此页面显示的末页页码不同；组件结构、分页器与表格盒模型以同数据注入/静态示例核对。
- CRUD `loadDataOnce`（D10）：已在 Vamis `CRUD.vue` 实现（一次拉全量 `allItems`、前端过滤/排序/分页、`loadDataOnceFetchOnFilter` / `exportAsCSV` 读全量、`syncProps` on schema 变更），非 PaginationWrapper 的客户端切片缺口；本卡仅确认现状并记录，不改 CRUD。
