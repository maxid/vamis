# SDK 对照报告

- 日期：2026-12-22
- 视口：移动 375×812（Amis <768 表单）
- 状态：自动生成。`pnpm compare` 用同一份 schema 跑 `amis.embed` / `vamis.embed`，判定是 **Vamis 是否对齐 Amis 实测**。移动端加 `--mobile`。
- 合计 **13** · 通过 **6** · 失败 **7**（P0 0）· Vamis 多出 extra **0**

## 问题分类

| 范围 | 条数 | 怎么改 |
|------|------|--------|
| 全局 | 2 | html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。 |
| 样式 helper | 0 | schema className 工具类，对标 Amis helper SCSS / 计算样式。 |
| 组件 | 16 | 某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。 |

### 全局（2）

html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

- `src-components-cards-0` fontSize: Amis `16px` / Vamis `14px`
- `src-components-cards-6` fontSize: Amis `16px` / Vamis `12px`

整改：
- html/body、SDK 根、主题 token。修一处会大面积变化，不要逐组件打补丁。

### 样式 helper（0）

schema className 工具类，对标 Amis helper SCSS / 计算样式。

- 无。

### 组件（16）

某个 type 的默认外观。只改该渲染器 / cva，不要改全局 token。

- `src-components-cards-0` lineHeight: Amis `24px` / Vamis `21px`
- `src-components-cards-3` page/body/0:cards.rendered: Amis `false` / Vamis `true`
- `src-components-cards-3` page/body/0:cards.value: Amis `` / Vamis `TridentBrowserInternet Explorer 4.0GradeAGeckoBrowserFirefoxGradeBWebKitBrowserSafariGradeC`
- `src-components-cards-6` lineHeight: Amis `24px` / Vamis `18px`
- `src-components-cards-7` page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`
- `src-components-cards-7` page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-8` page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`
- `src-components-cards-8` page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-9` page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`
- `src-components-cards-9` page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-10` page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`
- `src-components-cards-10` page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- …其余 4 条见 last-report.json

整改：
- 控件行高跟该 type 默认走，不要改 html 行高。对照 Amis 该 type 的计算样式。
- schema 树该结点要能在 DOM 里定位（name / label）。
- 运行时值应对齐 Amis：schema.value / 表单域 / 控件当前值，不要只看能不能画出。

## 文档结构（对标 Amis：文档 / 组件 / 样式）

| 面 | 合计 | 失败 |
|----|------|------|
| 文档 | 0 | 0 |
| 组件 | 13 | 7 |
| 样式 | 0 | 0 |

Vamis 可以比 Amis 多（尤其是样式）。多出来的页标 extra，不删。

## 分组

| 组 | 合计 | 失败 |
|----|------|------|
| 组件 / 数据展示 | 13 | 7 |

## P0 失败（驱动下一刀）

- 无失败。

## 文档 smoke 失败（最多 20 条）

- `src-components-cards-3` Cards 卡片组 #4 — page/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/0:cards.value: Amis `` / Vamis `TridentBrowserInternet Explorer 4.0GradeAGeckoBrowserFirefoxGradeBWebKitBrowserSafariGradeC`
- `src-components-cards-7` Cards 卡片组 #8 — page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-8` Cards 卡片组 #9 — page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-9` Cards 卡片组 #10 — page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-10` Cards 卡片组 #11 — page/body/1:service/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/1:service/body/0:cards.value: Amis `` / Vamis `暂无数据`
- `src-components-cards-11` Cards 卡片组 #12 — page/body/2:service/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/2:service/body/0:cards.value: Amis `` / Vamis `引擎列表暂无数据`
- `src-components-cards-12` Cards 卡片组 #13 — page/body/4:service/body/0:cards.rendered: Amis `false` / Vamis `true`；page/body/4:service/body/0:cards.value: Amis `` / Vamis `引擎列表暂无数据`

## 重跑口径

- **全局**修完：必须 `pnpm compare` 重跑全部用例（token / 默认字体会影响每一页）。动到 `m:` / 窄屏表单再加 `pnpm compare --mobile`。
- **组件**修完：只重跑自身 `pnpm compare --page button`（或 `--id src-components-button-0`）。移动端再加 `--mobile`。
- **样式 helper** 修完：只重跑该页 `pnpm compare --page margin`。

- `pnpm compare --page "src-components-cards-3" --mobile` — 只重跑「src-components-cards-3」自身
- `pnpm compare --page "src-components-cards-7" --mobile` — 只重跑「src-components-cards-7」自身
- `pnpm compare --page "src-components-cards-8" --mobile` — 只重跑「src-components-cards-8」自身
- `pnpm compare --page "src-components-cards-9" --mobile` — 只重跑「src-components-cards-9」自身
- `pnpm compare --page "src-components-cards-10" --mobile` — 只重跑「src-components-cards-10」自身
- `pnpm compare --page "src-components-cards-11" --mobile` — 只重跑「src-components-cards-11」自身
- `pnpm compare --page "src-components-cards-12" --mobile` — 只重跑「src-components-cards-12」自身

