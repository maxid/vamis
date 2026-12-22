# SDK 对照报告

- 日期：2026-12-22
- 视口：移动 375×812（Amis <768 表单）
- 状态：自动生成。`pnpm compare` 用同一份 schema 跑 `amis.embed` / `vamis.embed`，判定是 **Vamis 是否对齐 Amis 实测**。移动端加 `--mobile`。
- 合计 **93** · 通过 **72** · 失败 **21**（P0 0）· Vamis 多出 extra **0**

## 问题分类

| 范围 | 条数 | 怎么改 |
|------|------|--------|
| 全局 | 25 | html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。 |
| 样式 helper | 0 | schema className 工具类，对标 Amis helper SCSS / 计算样式。 |
| 组件 | 85 | 某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。 |

### 全局（25）

html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

- `src-components-crud-0` fontSize: Amis `12px` / Vamis `14px`
- `src-components-crud-6` fontSize: Amis `16px` / Vamis `14px`
- `src-components-crud-7` fontSize: Amis `16px` / Vamis `14px`
- `src-components-crud-28` fontSize: Amis `16px` / Vamis `14px`
- `src-components-crud-34` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-37` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-38` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-39` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-40` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-41` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-42` fontSize: Amis `14px` / Vamis `12px`
- `src-components-crud-46` fontSize: Amis `16px` / Vamis `14px`
- …其余 13 条见 last-report.json

整改：
- html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

### 样式 helper（0）

schema className 工具类，对标 Amis helper SCSS / 计算样式。

- 无。

### 组件（85）

某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。

- `src-components-crud-0` page/body/0:crud/columns/6:operation/buttons/0:button.toast: Amis `true` / Vamis `false`
- `src-components-crud-0` lineHeight: Amis `24px` / Vamis `21px`
- `src-components-crud-6` lineHeight: Amis `30px` / Vamis `21px`
- `src-components-crud-8` page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-9` page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-10` page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-11` lineHeight: Amis `32px` / Vamis `21px`
- `src-components-crud-12` page/body/0:form/body/0:group/body/1:input-text.value: Amis `amis` / Vamis ``
- `src-components-crud-12` page/body/1:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-12` page/body/2:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-28` lineHeight: Amis `24px` / Vamis `21px`
- `src-components-crud-29` page/body/0:crud.named: Amis `false` / Vamis `true`
- …其余 73 条见 last-report.json

整改：
- 点一下后动作效果应对齐 Amis（dialog / toast / setValue）。
- 控件行高跟该 type 默认走，不要改 html 行高。对照 Amis 该 type 的计算样式。
- 有 name 的结点应能 getComponentByName。Vamis 要在该 type 注册 Scoped。
- 运行时值应对齐 Amis：schema.value / 表单域 / 控件当前值，不要只看能不能画出。
- schema 树该结点要能在 DOM 里定位（name / label）。
- Button 默认字重：Amis 400，Vamis shadcn font-medium=500。改 button cva，不要改全局。

## 文档结构（对标 Amis：文档 / 组件 / 样式）

| 面 | 合计 | 失败 |
|----|------|------|
| 文档 | 0 | 0 |
| 组件 | 93 | 21 |
| 样式 | 0 | 0 |

Vamis 可以比 Amis 多（尤其是样式）。多出来的页标 extra，不删。

## 分组

| 组 | 合计 | 失败 |
|----|------|------|
| 组件 / 数据展示 | 93 | 21 |

## P0 失败（驱动下一刀）

- 无失败。

## 文档 smoke 失败（最多 20 条）

- `src-components-crud-0` CRUD 增删改查 #1 — page/body/0:crud/columns/6:operation/buttons/0:button.toast: Amis `true` / Vamis `false`
- `src-components-crud-8` CRUD 增删改查 #9 — page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-9` CRUD 增删改查 #10 — page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-10` CRUD 增删改查 #11 — page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-12` CRUD 增删改查 #13 — page/body/0:form/body/0:group/body/1:input-text.value: Amis `amis` / Vamis ``；page/body/1:crud.named: Amis `false` / Vamis `true`；page/body/2:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-29` CRUD 增删改查 #30 — page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-34` CRUD 增删改查 #35 — page/body/0:crud/headerToolbar/0:search-box.rendered: Amis `true` / Vamis `false`
- `src-components-crud-35` CRUD 增删改查 #36 — page/body/0:crud.named: Amis `false` / Vamis `true`
- `src-components-crud-43` CRUD 增删改查 #44 — page/body/0:crud/itemActions/0:button.rendered: Amis `true` / Vamis `false`；page/body/0:crud/itemActions/1:button.rendered: Amis `true` / Vamis `false`
- `src-components-crud-44` CRUD 增删改查 #45 — page/body/0:crud/itemActions/0:button.rendered: Amis `true` / Vamis `false`；page/body/0:crud/itemActions/1:button.rendered: Amis `true` / Vamis `false`
- `src-components-crud-61` CRUD 增删改查 #62 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.named: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `未知类型：(missing type)运行时没有对应渲染器，已占位，页面继续执行。 未知类型：(missing type)运行时没有对应渲染器，已占位，页面继续执行。刷新(type)刷新(actionType)事件动作(onEvent) ID Rendering engine Browser Platform(s) Engine version CSS grade 暂无数据`
- `src-components-crud-62` CRUD 增删改查 #63 — page/body/0:crud.rendered: Amis `false` / Vamis `true`；page/body/0:crud.named: Amis `false` / Vamis `true`；page/body/0:crud.value: Amis `` / Vamis `未知类型：(missing type)运行时没有对应渲染器，已占位，页面继续执行。 未知类型：(missing type)运行时没有对应渲染器，已占位，页面继续执行。刷新(type)刷新(actionType)事件动作(onEvent) ID Rendering engine Browser Platform(s) Engine version CSS grade 暂无数据`
- `src-components-crud-82` CRUD 增删改查 #83 — page/body/0:crud.rendered: Amis `false` / Vamis `true`；page/body/0:crud.value: Amis `` / Vamis `批量操作 ID Rendering engine Browser Platform(s) Engine version CSS grade 暂无数据`
- `src-components-crud-83` CRUD 增删改查 #84 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `ID Rendering engine Browser Platform(s) Engine version CSS grade 操作 暂无数据`；page/body/1:crud/columns/6:operation/buttons/1:button.rendered: Amis `false` / Vamis `true`
- `src-components-crud-84` CRUD 增删改查 #85 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `未知类型：Date is ${date}运行时没有对应渲染器，已占位，页面继续执行。 ID Rendering engine Browser Platform(s) Engine version CSS grade 操作 暂无数据`；page/body/1:crud/columns/6:operation/buttons/1:button.rendered: Amis `false` / Vamis `true`
- `src-components-crud-85` CRUD 增删改查 #86 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `ID Rendering engine Browser Platform(s) Engine version CSS grade 操作 暂无数据`；page/body/1:crud/columns/6:operation/buttons/1:button.rendered: Amis `false` / Vamis `true`
- `src-components-crud-86` CRUD 增删改查 #87 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `ID Rendering engine Browser Platform(s) Engine version CSS grade 暂无数据`
- `src-components-crud-87` CRUD 增删改查 #88 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `记录总数： ID engine version 暂无数据`
- `src-components-crud-88` CRUD 增删改查 #89 — page/body/1:crud.rendered: Amis `false` / Vamis `true`；page/body/1:crud.value: Amis `` / Vamis `记录总数： ID engine version 暂无数据`
- `src-components-crud-89` CRUD 增删改查 #90 — page/body/2:crud.rendered: Amis `false` / Vamis `true`；page/body/2:crud.value: Amis `` / Vamis `记录总数： ID engine version 暂无数据`
- …其余 1 条见 `compare/last-report.json`

## 重跑口径

- **全局**修完：必须 `pnpm compare` 重跑全部用例（token / 默认字体会影响每一页）。动到 `m:` / 窄屏表单再加 `pnpm compare --mobile`。
- **组件**修完：只重跑自身 `pnpm compare --page button`（或 `--id src-components-button-0`）。移动端再加 `--mobile`。
- **样式 helper** 修完：只重跑该页 `pnpm compare --page margin`。

- `pnpm compare --mobile` — 全局修完必须重跑全部移动端用例
- `pnpm compare --page "src-components-crud-0" --mobile` — 只重跑「src-components-crud-0」自身
- `pnpm compare --page "src-components-crud-8" --mobile` — 只重跑「src-components-crud-8」自身
- `pnpm compare --page "src-components-crud-9" --mobile` — 只重跑「src-components-crud-9」自身
- `pnpm compare --page "src-components-crud-10" --mobile` — 只重跑「src-components-crud-10」自身
- `pnpm compare --page "src-components-crud-12" --mobile` — 只重跑「src-components-crud-12」自身
- `pnpm compare --page "src-components-crud-29" --mobile` — 只重跑「src-components-crud-29」自身
- `pnpm compare --page "src-components-crud-34" --mobile` — 只重跑「src-components-crud-34」自身
- `pnpm compare --page "src-components-crud-35" --mobile` — 只重跑「src-components-crud-35」自身
- `pnpm compare --page "src-components-crud-43" --mobile` — 只重跑「src-components-crud-43」自身
- `pnpm compare --page "src-components-crud-44" --mobile` — 只重跑「src-components-crud-44」自身
- `pnpm compare --page "src-components-crud-61" --mobile` — 只重跑「src-components-crud-61」自身
- `pnpm compare --page "src-components-crud-62" --mobile` — 只重跑「src-components-crud-62」自身
- `pnpm compare --page "src-components-crud-82" --mobile` — 只重跑「src-components-crud-82」自身
- `pnpm compare --page "src-components-crud-83" --mobile` — 只重跑「src-components-crud-83」自身
- `pnpm compare --page "src-components-crud-84" --mobile` — 只重跑「src-components-crud-84」自身
- `pnpm compare --page "src-components-crud-85" --mobile` — 只重跑「src-components-crud-85」自身
- `pnpm compare --page "src-components-crud-86" --mobile` — 只重跑「src-components-crud-86」自身
- `pnpm compare --page "src-components-crud-87" --mobile` — 只重跑「src-components-crud-87」自身
- `pnpm compare --page "src-components-crud-88" --mobile` — 只重跑「src-components-crud-88」自身
- `pnpm compare --page "src-components-crud-89" --mobile` — 只重跑「src-components-crud-89」自身
- `pnpm compare --page "src-components-crud-92" --mobile` — 只重跑「src-components-crud-92」自身

