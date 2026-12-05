# SDK 对照报告

- 日期：2026-12-05
- 视口：移动 375×812（Amis <768 表单）
- 状态：自动生成。`pnpm compare` 用同一份 schema 跑 `amis.embed` / `vamis.embed`，判定是 **Vamis 是否对齐 Amis 实测**。移动端加 `--mobile`。
- 合计 **62** · 通过 **43** · 失败 **19**（P0 1）· Vamis 多出 extra **0**

## 问题分类

| 范围 | 条数 | 怎么改 |
|------|------|--------|
| 全局 | 2 | html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。 |
| 样式 helper | 0 | schema className 工具类，对标 Amis helper SCSS / 计算样式。 |
| 组件 | 37 | 某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。 |

### 全局（2）

html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

- `components-form-index-50` fontSize: Amis `12px` / Vamis `14px`
- `components-form-index-51` fontSize: Amis `12px` / Vamis `14px`

整改：
- html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

### 样式 helper（0）

schema className 工具类，对标 Amis helper SCSS / 计算样式。

- 无。

### 组件（37）

某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。

- `components-form-index-0` page/body/0:form/body/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-index-0` page/body/0:form/body/1:input-email.rendered: Amis `false` / Vamis `true`
- `form-default` page/body/0:form/body/0:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-index-21` page/body/0:form/body/0:select.value: Amis `` / Vamis `["a","c"]`
- `components-form-index-34` page/body/1:service.named: Amis `false` / Vamis `true`
- `components-form-index-36` page/body/1:form.named: Amis `false` / Vamis `true`
- `components-form-index-37` page/body/1:form.named: Amis `false` / Vamis `true`
- `components-form-index-40` page/body/1:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-index-40` page/body/1:input-text.value: Amis `responseData: {},responseStatus: 0,responseMsg: ` / Vamis `上下文-`
- `components-form-index-41` page/body/1:input-text.rendered: Amis `false` / Vamis `true`
- `components-form-index-41` page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-42` page/body/1:input-text.rendered: Amis `false` / Vamis `true`
- …其余 25 条见 last-report.json

整改：
- schema 树该结点要能在 DOM 里定位（name / label）。
- 运行时值应对齐 Amis：schema.value / 表单域 / 控件当前值，不要只看能不能画出。
- 有 name 的结点应能 getComponentByName。Vamis 要在该 type 注册 Scoped。
- 点一下后动作效果应对齐 Amis（dialog / toast / setValue）。
- 控件行高跟该 type 默认走，不要改 html 行高。对照 Amis 该 type 的计算样式。

## 文档结构（对标 Amis：文档 / 组件 / 样式）

| 面 | 合计 | 失败 |
|----|------|------|
| 文档 | 0 | 0 |
| 组件 | 62 | 19 |
| 样式 | 0 | 0 |

Vamis 可以比 Amis 多（尤其是样式）。多出来的页标 extra，不删。

## 分组

| 组 | 合计 | 失败 |
|----|------|------|
| 组件 / 数据输入 | 62 | 19 |

## P0 失败（驱动下一刀）

- `form-default` 默认 Form — page/body/0:form/body/0:input-text.rendered: Amis `false` / Vamis `true`

## 文档 smoke 失败（最多 20 条）

- `components-form-index-0` Form 表单 #1 — page/body/0:form/body/0:input-text.rendered: Amis `false` / Vamis `true`；page/body/0:form/body/1:input-email.rendered: Amis `false` / Vamis `true`
- `components-form-index-21` Form 表单 #22 — page/body/0:form/body/0:select.value: Amis `` / Vamis `["a","c"]`
- `components-form-index-34` Form 表单 #35 — page/body/1:service.named: Amis `false` / Vamis `true`
- `components-form-index-36` Form 表单 #37 — page/body/1:form.named: Amis `false` / Vamis `true`
- `components-form-index-37` Form 表单 #38 — page/body/1:form.named: Amis `false` / Vamis `true`
- `components-form-index-40` Form 表单 #41 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `responseData: {},responseStatus: 0,responseMsg: ` / Vamis `上下文-`
- `components-form-index-41` Form 表单 #42 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-42` Form 表单 #43 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-43` Form 表单 #44 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-44` Form 表单 #45 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-45` Form 表单 #46 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-46` Form 表单 #47 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-47` Form 表单 #48 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-48` Form 表单 #49 — page/body/0:form.toast: Amis `false` / Vamis `true`
- `components-form-index-49` Form 表单 #50 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `上下文-`
- `components-form-index-50` Form 表单 #51 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.named: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `校验结果：-`
- `components-form-index-51` Form 表单 #52 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.named: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `提交结果：-`
- `components-form-index-59` Form 表单 #60 — page/body/1:input-text.rendered: Amis `false` / Vamis `true`；page/body/1:input-text.named: Amis `false` / Vamis `true`；page/body/1:input-text.value: Amis `` / Vamis `校验结果：-`

## 重跑口径

- **全局**修完：必须 `pnpm compare` 重跑全部用例（token / 默认字体会影响每一页）。动到 `m:` / 窄屏表单再加 `pnpm compare --mobile`。
- **组件**修完：只重跑自身 `pnpm compare --page button`（或 `--id src-components-button-0`）。移动端再加 `--mobile`。
- **样式 helper** 修完：只重跑该页 `pnpm compare --page margin`。

- `pnpm compare --mobile` — 全局修完必须重跑全部移动端用例
- `pnpm compare --page "components-form-index-0" --mobile` — 只重跑「components-form-index-0」自身
- `pnpm compare --page "form-default" --mobile` — 只重跑「form-default」自身
- `pnpm compare --page "components-form-index-21" --mobile` — 只重跑「components-form-index-21」自身
- `pnpm compare --page "components-form-index-34" --mobile` — 只重跑「components-form-index-34」自身
- `pnpm compare --page "components-form-index-36" --mobile` — 只重跑「components-form-index-36」自身
- `pnpm compare --page "components-form-index-37" --mobile` — 只重跑「components-form-index-37」自身
- `pnpm compare --page "components-form-index-40" --mobile` — 只重跑「components-form-index-40」自身
- `pnpm compare --page "components-form-index-41" --mobile` — 只重跑「components-form-index-41」自身
- `pnpm compare --page "components-form-index-42" --mobile` — 只重跑「components-form-index-42」自身
- `pnpm compare --page "components-form-index-43" --mobile` — 只重跑「components-form-index-43」自身
- `pnpm compare --page "components-form-index-44" --mobile` — 只重跑「components-form-index-44」自身
- `pnpm compare --page "components-form-index-45" --mobile` — 只重跑「components-form-index-45」自身
- `pnpm compare --page "components-form-index-46" --mobile` — 只重跑「components-form-index-46」自身
- `pnpm compare --page "components-form-index-47" --mobile` — 只重跑「components-form-index-47」自身
- `pnpm compare --page "components-form-index-48" --mobile` — 只重跑「components-form-index-48」自身
- `pnpm compare --page "components-form-index-49" --mobile` — 只重跑「components-form-index-49」自身
- `pnpm compare --page "components-form-index-50" --mobile` — 只重跑「components-form-index-50」自身
- `pnpm compare --page "components-form-index-51" --mobile` — 只重跑「components-form-index-51」自身
- `pnpm compare --page "components-form-index-59" --mobile` — 只重跑「components-form-index-59」自身

