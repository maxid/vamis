# Table：reUseRow、export-excel 与浅/深色双站核对

> 日期：2026-12-20 · 任务：`03｜Table：补齐 reUseRow、export-excel 并完成深色双站核`
> 基准：Amis **6.13.0**（`../amis`，commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/table`）
> Vamis：`http://127.0.0.1:5173/components/table`

## 1. 契约（先对照 Amis 源码）

### 1.1 reUseRow

Amis 6.13.0 `packages/amis-core/src/store/table.ts` 的 `initRows / replaceRow` 与
`packages/amis/src/renderers/Table/index.tsx` 的 `syncRows`：

- `syncRows` 先用 `isEqual(prev, next)` 比较 `items`；一致且不是 `reUseRow: false` 时
  `updateRows = false`，不动行状态（同一个 API 返回同样的数据不重置 switch 等行内状态）。
- `reUseRow: false`：即使数据一致也强制 `initRows`，重新初始化全部行。
- 缺省 / `true`：`replaceRow` 按**位置**复用 `Row`（`replaceWith` + `replaceChildren`）。
- `'match'`：在已有 `flattenedRows` 里按 **Row.id** 找同一行并 `replaceWith`，找不到就新建；
  命中后子树仍按位置 `replaceChildren`。
- `Row.id = getEntryId ? getEntryId(item, index) : item.__id ?? guid()`；普通 Table 没有
  `getEntryId`（只有 InputTable 传），因此 `'match'` 在普通 Table/CRUD schema 只能匹配带
  `__id` 的顶层行，**不会按 `primaryField` / `id` 猜主键**。早期设计里的「primaryField 配对」是伪契约。
- `initRows` 每次都 `selectedRows.clear()`；`expandedRows` 不清，行 id 迁移后仍有效则保留。

### 1.2 export-excel

Amis 6.13.0 `packages/amis/src/renderers/Table/index.tsx` 的 `renderToolbar` 内部支持
`export-excel` / `export-excel-template`，实现位于 `Table/exportExcel.ts`；文档主路径在
**CRUD 页**（`docs/zh-CN/components/crud.md`「导出 Excel」），Table 的 `headerToolbar` /
`footerToolbar` 与 CRUD 共用这套类型（不是独立的 Table 字段）。

- 工具栏项渲染成 `button`，默认文案「导出 Excel」/「导出 Excel 模板」，`loading` 绑
  `store.exportExcelLoading`；点击动态 `import('exceljs')`。
- 配置：`columns`（列 name 数组，可变量）、`exportColumns`（自定义列 schema）、
  `rowSlice`（Amis `arraySlice`：`1,2` / `3:10` / `1,3:10` / `:-1`）、`api` 请求全量、
  `pageField` / `perPageField`、`filename`（模板，默认 `data`）。
- 导出内容：表头用 label；默认跳过 `operation` 列；mapping（含 source / 远程 / 数组归一 /
  labelField / valueField / `*`）、date、link、image、tpl、计算样式（className /
  classNameExpr 的字体色 / 粗体 / 背景）、`rowSpans` 合并、`prefixRow` / `affixRow`、
  整数 `numFmt:0`、首行冻结与 autoFilter；模板只写表头，mapping 列加 100 行下拉校验。
- `mode` 不是 table 的 CRUD 不渲染该按钮（与文档「导出 Excel 只在 mode 为 table 时能用」一致）。

## 2. 实现

| 文件 | 改动 |
|------|------|
| `packages/vamis-core/src/utils/table.ts` | `tableReuseRowId` / `tableReuseRowPairs`（index / match 配对，`__id` 字符串化、重复 id 按顺序、子树按位置）、`tableExportSlice`（Amis arraySlice 移植） |
| `packages/vamis/src/renderers/Table.vue` | `propItems` watcher：深比较一致且非 `false` 时不动状态；按 `reUseRow` 规则 `carryId`（`rowVersion` 让 tree 重算）；`false` 强制清 local / drag / pristine / defer；刷新清选中、保留仍有效展开；`export-excel*` 工具栏按钮（loading / onClick）、`exportExcelColumns`、`runExportExcel`；分组表头 rowSpan=2 的列补 `colspan=1` 以命中 Amis `th[colspan]{text-align:center}` |
| `packages/vamis/src/renderers/CRUD.vue` | `toolbarNode` 接住 `export-excel` / `export-excel-template`（仅非 cards/list 模式），复用同一个 `exportTableExcel`；header / footer 工具栏都走它 |
| `packages/vamis/src/renderers/table/exportExcel.ts` | 新文件：Amis `exportExcel.ts` 移植（columns / exportColumns / rowSlice / api / filename / template / mapping / date / link / image / tpl / 合并 / 总结 / 计算样式），`exceljs` 动态 import，自写 anchor 下载（不引 file-saver） |
| `packages/vamis/src/vite-env.d.ts` | 只声明 `exceljs` 为 any，避免 ExcelJS 声明带入 `@types/node@14` 与 Vite 的 node 类型冲突（根 `pnpm.overrides` 把 `@types/node` 钉在 26.6.5） |
| `packages/vamis-ui/src/styles.css` | 375px（≤767px）底部线对齐 Amis `media-breakpoint-down(sm)` + `hairline-bottom`：border-bottom 改 0、`::before` 画 0.5px 线；thead 用 `--table-thead-sep`，bordered thead 保留 `--border` |
| `website/src/components/table.md` | 进度 88%→95%，`reUseRow` 属性说明，补 export-excel 接线与差异说明 |
| `docs/design/component/display/table.md` | 状态 / 未接项 / §6 设计 / §4.5 状态矩阵 / §8 缺口同步 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | TODO table 行 88%→95%，记录改动与剩余 |

## 3. 回归

- core：`packages/vamis-core/__tests__/table.test.ts` 42 条（新增 `tableReuseRowId` / `tableReuseRowPairs` /
  `tableExportSlice` 共 7 条；`table.test.ts` 的既有 35 条保留）。全量 core 1135。
- SDK：`packages/vamis-sdk/__tests__/table-reuse-export-ui.test.ts` 9 条：
  默认一致数据不重置 switch、`reUseRow: false` 强制重置、`match` 重排后展开跟原行走、刷新清空选中；
  导出按钮默认文案/点击下载 `data.xlsx`、自定义 label / filename / 模板按钮；
  `buildTableExcel` 表头 / mapping / date / link / tpl / 合并 / 总结 / operation 排除、
  columns / exportColumns / rowSlice / 无数据提示、模板下拉校验写到 mapping 列。
- `pnpm typecheck` = 0；`pnpm test` 全量 1912（formula 185 + core 1135 + editor 8 + sdk 584）通过。
- `pnpm sdk:build` 成功（`exceljs` 拆成独立动态 chunk 1.38MB / gzip 302KB，不进主包）；
  `pnpm compare --page table` = 65/65、fail 0、P0 0（桌面 1100×800）。

## 4. 双站核对（浏览器实测）

**方法**：Playwright Chromium；Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/table`
（`../amis-r`，与 `../amis` 同一 commit 43a33ee06、6.13.0），Vamis
`http://127.0.0.1:5173/components/table`。桌面 1440×900，另外用两站自带 375px 移动预览
（Vamis `preview-frame.html` / Amis `mobile.html`）。

- 主题：浅色 Amis `localStorage amis-theme=cxd`，深色 `dark`；Vamis `vamis-theme=light` / `dark`
  （`html.dark`，与 `registerTheme` 同一 token 路径）。切换后确认 `.dark` 生效再采集。
- 滚动整页（懒加载的 demo 出现后才采），按「最近标题 @ 第几个示例」对齐；累计
  **Amis 48 个活表格示例 / Vamis 57 个**（多出的 10 个见下，Amis 独有 1 个见下）。
- 每个示例记 rows / cols、表头与首格 bounding box、font-size / weight / line-height / color /
  background / padding / border / border-radius / shadow / text-align，以及单元格样式变体；
  原始数据见 `.gstack/table-verify-2026-12-20/docs-metrics.json`、汇总
  `compare-summary.txt`、移动首例 `mobile-first-metrics.json`；双站截图在 `shots/`
  （浅 / 深 × 桌面 / 移动 × 基本用法 / 列类型 / 嵌套 / 固定列；Vamis 另有表头排序、快速编辑）。

**结果（配对 47 个）**

- 行数 / 列数全部一致；桌面表头高 44px、数据行高 41px 一致（`列类型` 一例例外，见差异表）。
- 浅色：字体 14 / 400 / 21px、表头 fill-10 + 白色分隔线、单元格 padding 11 10（首末 12 / 16）、
  行底、hover 等一致；剩余差异逐项列在 §5。
- 深色：盒子 / 字体 / 边框宽度 / hover 行为一致；`--colors-neutral-fill-10/11`、
  `--colors-neutral-line-8` 的 Vamis 深色色阶与 Amis cxd dark 不同（见 §5 全局 token）。
- 375px：补 hairline 后表头 / 数据格 `border-bottom-width: 0` 且 `::before` 画 0.5px 线；移动
  preview 里表头 14px / 400 / padding 11 10 与 Amis 一致；两站手机壳宽度差 22px（311 vs 333）
  来自宿主 Page padding（既有）。
- 修复后抽查：`固定列` 分组表头首格 `colspan=1` 命中 Amis `th[colspan]{text-align:center}`，
  Vamis 计算值 `center`（此前 left）。
- 新接的 CRUD/Table `export-excel` 按钮同页核对（`/components/crud` 的「导出 Excel」示例，浅 / 深）：
  默认按钮 91.84×32、字号 14、圆角 4（深色 2）、边框 1px；浅色颜色与 Amis 一致，深色仍走
  Vamis 深色 token 色阶（同 §5 全局 token）；按钮 `padding` 计算值 0 12 / 4 12（盒高相同，文字居中）。
  截图 `shots/amis-crud-export-*`、`shots/vamis-crud-export-*`。

**示例层面对标**

- Amis 独有 1 个：`表头样式` 第 2 个示例（「popOver offset」）在 Vamis 被移到
  `弹出框（popOver）` 章节，作为该章第 2 个示例（页面结构差异，已写在 table.md 差异节）。
- Vamis 独有 10 个：`基本用法` 第 2 个（`bordered: true`，Vamis 优化）、`弹出框（popOver）` 第 2 个
  （原 Amis 表头样式的 offset 例）、`懒加载子行`、`表格内容高度自适应`、`固定表头与底栏`、
  `选择模式`、`表头排序、搜索与过滤`、`拖拽排序`、`快速编辑`、`toggleExpanded & setExpanded`
  （Vamis 补的章节，不冒充 Amis 示例）。
- 其它已记录差异：Amis 的列宽 / 可复制 / 表头样式 / 弹出框例子用 crud，Vamis 用 service+table；
  popOver 例数据 2 行→10 行（service+table 重写）。

## 5. 与 Amis 的差异表（实测）

| 项 | Amis 6.13.0 计算值 / 行为 | Vamis | 依据 / 归属 | 处理 |
|----|--------------------------|--------|-------------|------|
| 深色全局色阶 | dark: fill-10 `#151c26`、fill-11 `#070d14`、line-8 `#5c6066`；表头底 / 行底 / 边线随之 | Vamis dark token：fill-10 `#202b3a`、fill-11 `#182230`、line-8 `#46536a`；表头 / 行 / 边线用 token 值 | Amis `themes/_dark-variables.scss`；Vamis `themes.css` 深色档。既有全局主题差异（2026-12-20 CustomStyle spec §4.2 已记「深色继承文字色」同类） | 不改（全局主题决定，组件只走 token） |
| 高亮行 helper | `bg-success` `#28a745`，文字 `rgb(180,231,192)` | `--success` `#30bf13`，文字 `--text-color` | Amis helper `bg-success`；Vamis helper 走 `--success` token（InputTable 已记同一差异） | 记录，不把全局 helper 改 cxd 色 |
| 列类型示例行高 | 首格 td 高 340px | 277px（同一示例 3 行 9 列） | 两站文档预览容器宽不同（Amis 788 / Vamis 852），`List` 列文本换行行数不同；宿主布局差异 | 记录，不改组件 |
| 空状态占位格 padding | `td` 11 / 10，行高 200 | `td` 0，行高 200（`.vamis-table__empty`） | 视觉都是 200 高居中空白块；Vamis 规则见 styles.css | 记录；无可见差异 |
| `text-align: left` vs `start` | `left` | `start`（等价逻辑值） | 浏览器计算值差异，视觉相同 | 不改 |
| td 背景 | td 透明、行底 `--Table-bg` | td `background-color: inherit`（为 sticky 固定列不透明），颜色 = 行底 | 视觉相同；Vamis sticky 需要 | 不改 |
| 顶部 border 颜色（width=0） | 透明 | 0px + 颜色 token | 宽度 0 不绘制 | 不改 |
| 375px 底部线 | ≤767px `border-bottom: none` + `::before` hairline | 已补同款 hairline（border-bottom 0、0.5px line） | Amis `_table.scss` `media-breakpoint-down(sm)` + `hairline-bottom` | 已修（styles.css） |
| 375px 盒子宽 | Amis mobile.html 365 外框 → 表 333 | Vamis preview-frame 375 外框 → 表 311 | 两站宿主 Page body padding 差 16px（既有） | 记录，不改组件 |
| 分组表头 rowSpan=2 首格对齐 | `th[colspan]` 命中 `text-align:center` | 之前缺 `colspan=1` → left；已补 attr | Amis `renderHeadCell` 给分组 rowSpan=2 也传 `colSpan:1`；SCSS `th[colspan]{text-align:center}` | 已修（Table.vue） |
| 模板导出 mapping 下拉列 | `numberToLetters(index)` 从 1 起算 → 写到 mapping 的下一列（off-by-one） | 写到 mapping 列自己（`index - 1`） | Amis `exportExcel.ts` `exportExcelWithoutData` 源码依据；Vamis 修正 | 已修，记入 table.md 差异 |
| `input-city` 列导出 | 读 `amis-ui` CityDB 映射城市名 | Vamis 没有 input-city，不映射 | 依赖缺失 | 记录，不声称覆盖 |

## 6. 剩余缺口

- `quickSaveApi` 自动保存仍未接（快速编辑只走事件 + `submitQuickEdit`）。
- `persistKey` 只恢复隐藏列，不恢复列顺序。
- 虚拟窗口 + 固定列 + Footable + 展开的组合边界没有专项浏览器验收。
- export-excel 的 `input-city` 映射未覆盖；深色色阶与 helper 色是全局主题差异（上表）。

下一步：上述 1–3 属于独立小刀，不与本任务合并；若继续 Table 91→100，先做 `quickSaveApi` 与 `persistKey` 列顺序，再补组合边界专项。

## 7. 证据路径（未提交，遵守「验图文件不进 git」）

`.gstack/table-verify-2026-12-20/`：

- `docs-metrics.json`：8 个状态 × 每示例的 box / computed style 原始值
- `compare-summary.txt`：逐示例 diff 明细
- `mobile-first-metrics.json`、`check-fixed.mjs` 的运行输出
- `shots/`：双站浅 / 深 × 桌面 / 375 的截图（`amis-desktop-*`、`vamis-desktop-*`、`amis-mobile-*`、`vamis-mobile-*`）

复跑：`PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" node .gstack/table-verify-2026-12-20/collect.mjs`
（先起 Amis 8888 与 Vamis 5173），再 `node .gstack/table-verify-2026-12-20/compare.mjs`。
