# SDK 对照报告

- 日期：2026-12-07
- 视口：移动 375×812（Amis <768 表单）
- 状态：自动生成。`pnpm compare` 用同一份 schema 跑 `amis.embed` / `vamis.embed`，判定是 **Vamis 是否对齐 Amis 实测**。移动端加 `--mobile`。
- 合计 **19** · 通过 **17** · 失败 **2**（P0 0）· Vamis 多出 extra **0**

## 问题分类

| 范围 | 条数 | 怎么改 |
|------|------|--------|
| 全局 | 2 | html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。 |
| 样式 helper | 0 | schema className 工具类，对标 Amis helper SCSS / 计算样式。 |
| 组件 | 23 | 某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。 |

### 全局（2）

html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

- `src-components-nav-6` fontSize: Amis `16px` / Vamis `14px`
- `src-components-nav-14` fontSize: Amis `16px` / Vamis `14px`

整改：
- html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

### 样式 helper（0）

schema className 工具类，对标 Amis helper SCSS / 计算样式。

- 无。

### 组件（23）

某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。

- `src-components-nav-0` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-1` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-2` lineHeight: Amis `50px` / Vamis `21px`
- `src-components-nav-3` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-4` lineHeight: Amis `50px` / Vamis `21px`
- `src-components-nav-5` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-6` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-6` fontWeight: Amis `600` / Vamis `400`
- `src-components-nav-7` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-8` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-9` lineHeight: Amis `40px` / Vamis `21px`
- `src-components-nav-10` lineHeight: Amis `40px` / Vamis `21px`
- …其余 11 条见 last-report.json

整改：
- 控件行高跟该 type 默认走，不要改 html 行高。对照 Amis 该 type 的计算样式。
- Button 默认字重：Amis 400，Vamis shadcn font-medium=500。改 button cva，不要改全局。
- schema 树该结点要能在 DOM 里定位（name / label）。
- 点一下后动作效果应对齐 Amis（dialog / toast / setValue）。
- 运行时值应对齐 Amis：schema.value / 表单域 / 控件当前值，不要只看能不能画出。

## 文档结构（对标 Amis：文档 / 组件 / 样式）

| 面 | 合计 | 失败 |
|----|------|------|
| 文档 | 0 | 0 |
| 组件 | 19 | 2 |
| 样式 | 0 | 0 |

Vamis 可以比 Amis 多（尤其是样式）。多出来的页标 extra，不删。

## 分组

| 组 | 合计 | 失败 |
|----|------|------|
| 组件 / 功能 | 19 | 2 |

## P0 失败（驱动下一刀）

- 无失败。

## 文档 smoke 失败（最多 20 条）

- `src-components-nav-13` Nav 导航 #14 — page/body/1:nav.rendered: Amis `false` / Vamis `true`；page/body/1:nav.toast: Amis `false` / Vamis `true`
- `src-components-nav-18` Nav 导航 #19 — page/body/0:container/body/2:container/body/0:nav.rendered: Amis `false` / Vamis `true`；page/body/0:container/body/2:container/body/0:nav.value: Amis `` / Vamis `Nav 1Nav 2Nav 2-1Nav 2-2Nav 3`

## 重跑口径

- **全局**修完：必须 `pnpm compare` 重跑全部用例（token / 默认字体会影响每一页）。动到 `m:` / 窄屏表单再加 `pnpm compare --mobile`。
- **组件**修完：只重跑自身 `pnpm compare --page button`（或 `--id src-components-button-0`）。移动端再加 `--mobile`。
- **样式 helper** 修完：只重跑该页 `pnpm compare --page margin`。

- `pnpm compare --page "src-components-nav-13" --mobile` — 只重跑「src-components-nav-13」自身
- `pnpm compare --page "src-components-nav-18" --mobile` — 只重跑「src-components-nav-18」自身

