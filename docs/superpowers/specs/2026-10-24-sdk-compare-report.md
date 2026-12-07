# SDK 对照报告

- 日期：2026-12-07
- 视口：桌面 1100×800
- 状态：自动生成。`pnpm compare` 用同一份 schema 跑 `amis.embed` / `vamis.embed`，判定是 **Vamis 是否对齐 Amis 实测**。移动端加 `--mobile`。
- 合计 **48** · 通过 **8** · 失败 **40**（P0 0）· Vamis 多出 extra **0**

## 问题分类

| 范围 | 条数 | 怎么改 |
|------|------|--------|
| 全局 | 0 | html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。 |
| 样式 helper | 0 | schema className 工具类，对标 Amis helper SCSS / 计算样式。 |
| 组件 | 52 | 某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。 |

### 全局（0）

html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

- 无。

### 样式 helper（0）

schema className 工具类，对标 Amis helper SCSS / 计算样式。

- 无。

### 组件（52）

某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。

- `components-form-input-table-0` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1","c":{"c1":"123","c2":"222"}}]`
- `components-form-input-table-0` page/body/0:form/body/0:input-table/columns/2:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-input-table-0` page/body/0:form/body/0:input-table/columns/2:combo/items/0:input-text.value: Amis `` / Vamis `123`
- `components-form-input-table-0` page/body/0:form/body/0:input-table/columns/2:combo/items/1:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-input-table-0` page/body/0:form/body/0:input-table/columns/2:combo/items/1:input-text.value: Amis `` / Vamis `222`
- `components-form-input-table-1` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-5` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-6` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-7` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-8` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-9` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"},{"a":"a4","b":"b4"},{"a":"a5","b":"b5"},{"a":"a6","b":"b6"}]`
- `components-form-input-table-12` page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- …其余 40 条见 last-report.json

整改：
- 运行时值应对齐 Amis：schema.value / 表单域 / 控件当前值，不要只看能不能画出。
- schema 树该结点要能在 DOM 里定位（name / label）。

## 文档结构（对标 Amis：文档 / 组件 / 样式）

| 面 | 合计 | 失败 |
|----|------|------|
| 文档 | 0 | 0 |
| 组件 | 48 | 40 |
| 样式 | 0 | 0 |

Vamis 可以比 Amis 多（尤其是样式）。多出来的页标 extra，不删。

## 分组

| 组 | 合计 | 失败 |
|----|------|------|
| 组件 / 数据输入 | 48 | 40 |

## P0 失败（驱动下一刀）

- 无失败。

## 文档 smoke 失败（最多 20 条）

- `components-form-input-table-0` InputTable 表格 #1 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1","c":{"c1":"123","c2":"222"}}]`；page/body/0:form/body/0:input-table/columns/2:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/0:input-table/columns/2:combo/items/0:input-text.value: Amis `` / Vamis `123`；page/body/0:form/body/0:input-table/columns/2:combo/items/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/0:input-table/columns/2:combo/items/1:input-text.value: Amis `` / Vamis `222`
- `components-form-input-table-1` InputTable 表格 #2 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-5` InputTable 表格 #6 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-6` InputTable 表格 #7 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-7` InputTable 表格 #8 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-8` InputTable 表格 #9 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-9` InputTable 表格 #10 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"},{"a":"a4","b":"b4"},{"a":"a5","b":"b5"},{"a":"a6","b":"b6"}]`
- `components-form-input-table-12` InputTable 表格 #13 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-13` InputTable 表格 #14 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-14` InputTable 表格 #15 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-15` InputTable 表格 #16 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-16` InputTable 表格 #17 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-17` InputTable 表格 #18 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"},{"a":"a2","b":"b2"},{"a":"a3","b":"b3"}]`
- `components-form-input-table-21` InputTable 表格 #22 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"input":111,"select":"s1","text":"text"},{}]`
- `components-form-input-table-22` InputTable 表格 #23 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"1212","begin":"06:00","end":"07:00"}]`
- `components-form-input-table-23` InputTable 表格 #24 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"}]`
- `components-form-input-table-24` InputTable 表格 #25 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"}]`
- `components-form-input-table-25` InputTable 表格 #26 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"}]`
- `components-form-input-table-26` InputTable 表格 #27 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"}]`
- `components-form-input-table-27` InputTable 表格 #28 — page/body/0:form/body/0:input-table.value: Amis `` / Vamis `[{"a":"a1","b":"b1"}]`
- …其余 20 条见 `compare/last-report.json`

## 重跑口径

- **全局**修完：必须 `pnpm compare` 重跑全部用例（token / 默认字体会影响每一页）。动到 `m:` / 窄屏表单再加 `pnpm compare --mobile`。
- **组件**修完：只重跑自身 `pnpm compare --page button`（或 `--id src-components-button-0`）。移动端再加 `--mobile`。
- **样式 helper** 修完：只重跑该页 `pnpm compare --page margin`。

- `pnpm compare --page "components-form-input-table-0"` — 只重跑「components-form-input-table-0」自身
- `pnpm compare --page "components-form-input-table-1"` — 只重跑「components-form-input-table-1」自身
- `pnpm compare --page "components-form-input-table-5"` — 只重跑「components-form-input-table-5」自身
- `pnpm compare --page "components-form-input-table-6"` — 只重跑「components-form-input-table-6」自身
- `pnpm compare --page "components-form-input-table-7"` — 只重跑「components-form-input-table-7」自身
- `pnpm compare --page "components-form-input-table-8"` — 只重跑「components-form-input-table-8」自身
- `pnpm compare --page "components-form-input-table-9"` — 只重跑「components-form-input-table-9」自身
- `pnpm compare --page "components-form-input-table-12"` — 只重跑「components-form-input-table-12」自身
- `pnpm compare --page "components-form-input-table-13"` — 只重跑「components-form-input-table-13」自身
- `pnpm compare --page "components-form-input-table-14"` — 只重跑「components-form-input-table-14」自身
- `pnpm compare --page "components-form-input-table-15"` — 只重跑「components-form-input-table-15」自身
- `pnpm compare --page "components-form-input-table-16"` — 只重跑「components-form-input-table-16」自身
- `pnpm compare --page "components-form-input-table-17"` — 只重跑「components-form-input-table-17」自身
- `pnpm compare --page "components-form-input-table-21"` — 只重跑「components-form-input-table-21」自身
- `pnpm compare --page "components-form-input-table-22"` — 只重跑「components-form-input-table-22」自身
- `pnpm compare --page "components-form-input-table-23"` — 只重跑「components-form-input-table-23」自身
- `pnpm compare --page "components-form-input-table-24"` — 只重跑「components-form-input-table-24」自身
- `pnpm compare --page "components-form-input-table-25"` — 只重跑「components-form-input-table-25」自身
- `pnpm compare --page "components-form-input-table-26"` — 只重跑「components-form-input-table-26」自身
- `pnpm compare --page "components-form-input-table-27"` — 只重跑「components-form-input-table-27」自身
- `pnpm compare --page "components-form-input-table-28"` — 只重跑「components-form-input-table-28」自身
- `pnpm compare --page "components-form-input-table-29"` — 只重跑「components-form-input-table-29」自身
- `pnpm compare --page "components-form-input-table-30"` — 只重跑「components-form-input-table-30」自身
- `pnpm compare --page "components-form-input-table-31"` — 只重跑「components-form-input-table-31」自身
- `pnpm compare --page "components-form-input-table-32"` — 只重跑「components-form-input-table-32」自身
- `pnpm compare --page "components-form-input-table-33"` — 只重跑「components-form-input-table-33」自身
- `pnpm compare --page "components-form-input-table-34"` — 只重跑「components-form-input-table-34」自身
- `pnpm compare --page "components-form-input-table-35"` — 只重跑「components-form-input-table-35」自身
- `pnpm compare --page "components-form-input-table-36"` — 只重跑「components-form-input-table-36」自身
- `pnpm compare --page "components-form-input-table-37"` — 只重跑「components-form-input-table-37」自身
- `pnpm compare --page "components-form-input-table-38"` — 只重跑「components-form-input-table-38」自身
- `pnpm compare --page "components-form-input-table-39"` — 只重跑「components-form-input-table-39」自身
- `pnpm compare --page "components-form-input-table-40"` — 只重跑「components-form-input-table-40」自身
- `pnpm compare --page "components-form-input-table-41"` — 只重跑「components-form-input-table-41」自身
- `pnpm compare --page "components-form-input-table-42"` — 只重跑「components-form-input-table-42」自身
- `pnpm compare --page "components-form-input-table-43"` — 只重跑「components-form-input-table-43」自身
- `pnpm compare --page "components-form-input-table-44"` — 只重跑「components-form-input-table-44」自身
- `pnpm compare --page "components-form-input-table-45"` — 只重跑「components-form-input-table-45」自身
- `pnpm compare --page "components-form-input-table-46"` — 只重跑「components-form-input-table-46」自身
- `pnpm compare --page "components-form-input-table-47"` — 只重跑「components-form-input-table-47」自身

