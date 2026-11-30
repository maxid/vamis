# SDK 对照报告

- 日期：2026-11-30
- 视口：移动 375×812（Amis <768 表单）
- 状态：自动生成。`pnpm compare` 用同一份 schema 跑 `amis.embed` / `vamis.embed`，判定是 **Vamis 是否对齐 Amis 实测**。移动端加 `--mobile`。
- 合计 **30** · 通过 **14** · 失败 **16**（P0 0）· Vamis 多出 extra **0**

## 问题分类

| 范围 | 条数 | 怎么改 |
|------|------|--------|
| 全局 | 1 | html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。 |
| 样式 helper | 0 | schema className 工具类，对标 Amis helper SCSS / 计算样式。 |
| 组件 | 24 | 某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。 |

### 全局（1）

html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

- `components-form-combo-24` fontSize: Amis `12px` / Vamis `16px`

整改：
- html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

### 样式 helper（0）

schema className 工具类，对标 Amis helper SCSS / 计算样式。

- 无。

### 组件（24）

某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。

- `components-form-combo-0` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-3` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-3` page/body/0:form/body/1:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-4` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-6` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-6` page/body/0:form/body/2:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-7` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-15` page/body/0:form/body/0:combo/items/1:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-19` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-20` page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-22` page/body/0:form/body/0:combo.rendered: Amis `false` / Vamis `true`
- `components-form-combo-23` page/body/0:form/body/0:combo.rendered: Amis `false` / Vamis `true`
- …其余 12 条见 last-report.json

整改：
- schema 树该结点要能在 DOM 里定位（name / label）。
- 点一下后动作效果应对齐 Amis（dialog / toast / setValue）。
- 运行时值应对齐 Amis：schema.value / 表单域 / 控件当前值，不要只看能不能画出。

## 文档结构（对标 Amis：文档 / 组件 / 样式）

| 面 | 合计 | 失败 |
|----|------|------|
| 文档 | 0 | 0 |
| 组件 | 30 | 16 |
| 样式 | 0 | 0 |

Vamis 可以比 Amis 多（尤其是样式）。多出来的页标 extra，不删。

## 分组

| 组 | 合计 | 失败 |
|----|------|------|
| 组件 / 数据输入 | 30 | 16 |

## P0 失败（驱动下一刀）

- 无失败。

## 文档 smoke 失败（最多 20 条）

- `components-form-combo-0` Combo 组合 #1 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-3` Combo 组合 #4 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/1:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-4` Combo 组合 #5 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-6` Combo 组合 #7 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/2:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-7` Combo 组合 #8 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-15` Combo 组合 #16 — page/body/0:form/body/0:combo/items/1:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-19` Combo 组合 #20 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-20` Combo 组合 #21 — page/body/0:form/body/0:combo/items/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-combo-22` Combo 组合 #23 — page/body/0:form/body/0:combo.rendered: Amis `false` / Vamis `true`
- `components-form-combo-23` Combo 组合 #24 — page/body/0:form/body/0:combo.rendered: Amis `false` / Vamis `true`
- `components-form-combo-24` Combo 组合 #25 — page/body/0:form/body/0:combo.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/0:combo/items/1:button.toast: Amis `true` / Vamis `false`
- `components-form-combo-25` Combo 组合 #26 — page/body/0:form/body/1:combo.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/1:combo.value: Amis `` / Vamis `[{"select_1":"A","select_2":"c"},{"select_1":"A","select_2":"d"},{"select_1":"B","select_2":"d"}]`
- `components-form-combo-26` Combo 组合 #27 — page/body/0:form/body/3:combo.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/3:combo.value: Amis `` / Vamis `[{"select_1":"A","select_2":"c"},{"select_1":"A","select_2":"d"},{"select_1":"B","select_2":"d"},{"select_1":"C","select_2":"d"},{"select_1":"D","select_2":"d"}]`
- `components-form-combo-27` Combo 组合 #28 — page/body/0:form/body/0:combo.value: Amis `` / Vamis `[{"select_1":"A","select_2":"c"},{"select_1":"A","select_2":"d"}]`
- `components-form-combo-28` Combo 组合 #29 — page/body/0:form/body/0:combo.value: Amis `` / Vamis `[{"select_1":"A","select_2":"c"},{"select_1":"A","select_2":"d"}]`；page/body/0:form/body/0:combo/items/1:select.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/0:combo/items/1:select.value: Amis `` / Vamis `C`
- `components-form-combo-29` Combo 组合 #30 — page/body/0:form/body/0:combo.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/0:combo.value: Amis `` / Vamis `[{"table":[{"name":"amis","age":"18"}]},{"table":[{"name":"boss","age":"10"}]}]`

## 重跑口径

- **全局**修完：必须 `pnpm compare` 重跑全部用例（token / 默认字体会影响每一页）。动到 `m:` / 窄屏表单再加 `pnpm compare --mobile`。
- **组件**修完：只重跑自身 `pnpm compare --page button`（或 `--id src-components-button-0`）。移动端再加 `--mobile`。
- **样式 helper** 修完：只重跑该页 `pnpm compare --page margin`。

- `pnpm compare --mobile` — 全局修完必须重跑全部移动端用例
- `pnpm compare --page "components-form-combo-0" --mobile` — 只重跑「components-form-combo-0」自身
- `pnpm compare --page "components-form-combo-3" --mobile` — 只重跑「components-form-combo-3」自身
- `pnpm compare --page "components-form-combo-4" --mobile` — 只重跑「components-form-combo-4」自身
- `pnpm compare --page "components-form-combo-6" --mobile` — 只重跑「components-form-combo-6」自身
- `pnpm compare --page "components-form-combo-7" --mobile` — 只重跑「components-form-combo-7」自身
- `pnpm compare --page "components-form-combo-15" --mobile` — 只重跑「components-form-combo-15」自身
- `pnpm compare --page "components-form-combo-19" --mobile` — 只重跑「components-form-combo-19」自身
- `pnpm compare --page "components-form-combo-20" --mobile` — 只重跑「components-form-combo-20」自身
- `pnpm compare --page "components-form-combo-22" --mobile` — 只重跑「components-form-combo-22」自身
- `pnpm compare --page "components-form-combo-23" --mobile` — 只重跑「components-form-combo-23」自身
- `pnpm compare --page "components-form-combo-24" --mobile` — 只重跑「components-form-combo-24」自身
- `pnpm compare --page "components-form-combo-25" --mobile` — 只重跑「components-form-combo-25」自身
- `pnpm compare --page "components-form-combo-26" --mobile` — 只重跑「components-form-combo-26」自身
- `pnpm compare --page "components-form-combo-27" --mobile` — 只重跑「components-form-combo-27」自身
- `pnpm compare --page "components-form-combo-28" --mobile` — 只重跑「components-form-combo-28」自身
- `pnpm compare --page "components-form-combo-29" --mobile` — 只重跑「components-form-combo-29」自身

