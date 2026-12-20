# 4 个遗漏 Amis type / alias 注册 — 双站实测与验证

> 日期：2026-12-20 · 任务：`04｜补齐 4 个遗漏的 Amis type / alias 注册`
> 基准：Amis **6.13.0**（`../amis`，commit `43a33ee06`）；文档站复现：Vamis `http://127.0.0.1:5173`、Amis `http://127.0.0.1:8888`（`../amis-r`，同一 commit，仅用于起本地文档站）
> 结论：type 名称覆盖 **189 / 189（100.0%）**；四个遗漏全部以降级复用 / 别名注册落地，未复制渲染器实现。**这里 100% 只指 type 名称覆盖，不代表组件语义完成。**

## 1. 改动

| 文件 | 改动 |
|------|------|
| `packages/vamis/src/register.ts` | `nav` 加 `alias: ['navigation']`；`cascader-select` 作为独立变体 type 注册，复用 `NestedSelect`（`isFormItem: true`） |
| `packages/vamis/src/extras/rest.ts` | `cell` 的别名补 `card-item-field`、`cell-field` |
| `packages/vamis-core/src/SchemaRenderer.vue` | `SELF_CLICK_TYPES` 加 `navigation`：否则宿主会再派一次 click，导航 click 事件双发 |
| `packages/vamis-core/src/schema-type-catalog.ts` | `TYPE_ALIASES` 补 4 个名称；`FORM_ITEM_TYPES` 补 `cascader-select` |
| `packages/vamis-core/src/schema-type-docs.ts` | 补 4 个 type 的 schema 智能感知文档 |
| `packages/vamis-core/src/schema-path.ts` | `cascader-select` 进叶子清单，`navigation` 进 `insertKeyFor` 的 links 分支 |
| `packages/vamis-sdk/__tests__/type-alias-registration-ui.test.ts` | 新增 4 条回归：解析 + 关键 UI 行为 |
| `packages/vamis-core/__tests__/spec-layout.test.ts` | 本跨组件 spec 加入根目录白名单（按排序插入） |
| 文档 | `amis-sync-status` / `CONTEXT` / `README(.en)` / marketing 覆盖文案 / nestedselect、TODO、运行时语义设计同步到 **189/189**，并移掉“cascader-select 未注册 / 缺 cell 别名”说明 |

复算：

```bash
pnpm status -- --amis ../amis
# amis type 名 / 独有别名 / 合计 | 176 / 13 / 189
# Vamis 注册 type / 独有别名 / 合计 | 161 / 76 / 237
# 交集 / 覆盖率 | 189 / 100.0%
# 遗漏 / Vamis 扩展 | 0 / 48
```

Amis 6.13.0 出处：`packages/amis/src/renderers/Form/NestedSelect.tsx:1112-1119`（`cascader-select` 独立 `@OptionsControl`，类继承 `NestedSelectControl`）、`Card.tsx:858-861`（`card-item-field`）、`Table2/TableCell.tsx:1-20`（`cell-field`）、`minimal.ts:747-751`（`navigation` → `nav` 别名）。

## 2. 回归测试

- `packages/vamis-sdk/__tests__/type-alias-registration-ui.test.ts` **4 条**通过：
  1. `cascader-select` 解析为独立 type，component 与 `nested-select` 同一渲染器，`isFormItem: true`；
  2. 实际挂表单：打开级联菜单 → `华东` → `北京` 两列推进 → 写值 `${region}=bj`，触发器显示 `华北 / 北京`，菜单关闭；
  3. `cell-field` / `card-item-field` 解析为 `cell` 别名且同一 component；`table2` 三种列（`cell` / `cell-field` / `card-item-field`）单元格内容一致；
  4. `navigation` 复用 `nav` 组件，渲染/展开/跳转正常，`onEvent.click` 只派发一次。
- `pnpm typecheck` = **0**；`pnpm test` = **1916** 全绿（formula 185 + core 1135 + editor 8 + sdk 588）。
- 既有相关用例（NestedSelect overlay、nav、table2、schema completions、embed）均通过。

## 3. 浏览器双站对比（强制项）

**工具与方法**：Playwright Chromium；实际打开两站对应组件文档页，在同一页面注入同一份完整 `page` schema（这四个 type 在 Amis 文档里没有独立示例，所以不能靠现成活示例；通过 Vamis `SchemaPreview` 的编辑缓冲 / Amis `PlayGround.handleChange` 注入相同 schema 后再渲染）：

| 场景 | Vamis 页面 | Amis 页面 | 注入 schema 摘要 |
|------|------------|-----------|------------------|
| `cascader-select` | `/components/form/nestedselect` | `/zh-CN/components/form/nestedselect` | page → form → `cascader-select`（label 地区、3 层 options；placeholder 请选择地区） |
| `navigation` | `/components/nav` | `/zh-CN/components/nav` | page → `navigation` stacked，links 含 active 首页 + unfolded 文档(子项组件/样式) + 关于 |
| `cell-field` | `/components/table2` | `/zh-CN/components/table2` | page → container → `cell-field`（tpl `field=Ada`） |
| `card-item-field` | `/components/table2` | `/zh-CN/components/table2` | page → container → `card-item-field`（tpl `card=Ada`） |

**状态矩阵**：每个场景 × 桌面 / 375px 移动预览 × 浅色 / 深色 = 4 × 2 × 2 = **32 次浏览器运行**。
- 桌面：viewport **1350×1000**，两站预览容器同为 **788px** 宽（与 2026-12-20 CustomStyle spec §3 相同口径）。
- 375px：使用两站自带手机预览（Vamis `preview-frame.html` **375×812**；Amis `mobile.html` **375×500**）。
- 主题：`localStorage` 分别置 `vamis-theme=dark` / `amis-theme=dark`；实测 Vamis `html.dark`、Amis `body.dark`（Amis dark 主题 class 前缀为 `dark-`，light 为 `cxd-`）。
- 状态：初始渲染 + `cascader-select` 点击打开菜单；数据为 schema 内联/静态，无异步 initApi，无“数据初始化前后”差异。

**结果**：32 次运行 **0 assertion error**；48 张截图（32 张 closed + 8 张 cascader 桌面 open 整页 + 8 张 cascader 移动 open）；逐运行 `metrics.json` 含每个代表元素的 bounding box（x/y/w/h）与 34 个计算样式属性（fontSize/fontWeight/lineHeight/color/backgroundColor/padding/margin/border/radius/boxShadow/width/height/gap/…）。
- 证据目录（不入 git）：`.gstack/alias-verify-2026-12-20/`
  - `shots/<scenario>-<desktop|mobile>-<light|dark>-<vamis|amis>-closed.png`
  - `shots/cascader-select-<desktop|mobile>-<light|dark>-<site>-open*.png`
  - `metrics.json`（32 records）、`assertions.json`（`[]`）
  - `equiv.json`：Vamis 侧 canonical type 与 alias 的 DOM `innerHTML` 完全相等 **4/4**（`nav`↔`navigation`、`nested-select`↔`cascader-select`、`cell`↔`cell-field`、`cell`↔`card-item-field`）
- **同页面同 schema 结果**：`navigation` / `cell-field` / `card-item-field` 三个场景两站可见文本一致（`首页 文档 组件 样式 关于` / `field=Ada` / `card=Ada`）；`cascader-select` 文本差一项是 Vamis 触发器自带 `级联` 提示（Amis 无此文案，见差异表）。打开级联菜单后桌面两站首层均为 2 个 option（华东/华北）。
- **浏览器内 alias 等价**：Vamis 的五组 `innerHTML` 完全一致，证明类型/别名注册没有改变原渲染器行为或 DOM。

## 4. 与 Amis 的差异（实测）

> 下面均为**既有组件 / 文档站宿主差异**，不是本次注册引入：Vamis 侧 canonical 与 alias 的 DOM 逐字符一致（`equiv.json`），注册本身零 UI 变化。四个组件在其 TODO 中的进度保持不变（`nested-select` 48%、`nav` 65%、`cell` 40%），本次**没有**把它们标成 80%+/100%；100% 只指 type 名称覆盖。Amis 源码依据列给出既有差异的出处。

| 项 | Amis 6.13.0 实测 | Vamis 实测 | Amis 源码依据 / 归属 |
|----|------------------|------------|----------------------|
| 文档站预览宽度 | 桌面预览容器 788；组件根宽：form-item 738、nav 764 | 桌面预览容器 788；form-item 736、nav 762（2px 之差） | 两站文档页 Page body padding 差（既有，CustomStyle spec §4.3 同项） |
| 375px 基础字号 | 16px / line-height 24px | 14px / 21px | Amis `packages/amis-ui/scss/_properties.scss:890-894` `@media (max-width:767px){--fontSizeBase:var(--fontSizeLg)}`；Vamis `.vamis-root` 固定 14px（既有全局 token，CustomStyle spec §4.2） |
| 375px Page padding | 16px → 组件可用 333px | 32px → 可用 311px | 同 `_properties.scss` 的 `--Page-body-padding: var(--gap-md)` / 两站宿主；既有 |
| `cascader-select` 触发器文案 | 无提示；placeholder `请选择地区` | 触发器右侧多 `级联` hint | Vamis `packages/vamis/src/renderers/form/NestedSelect.vue:92`（既有设计，不改本刀行为） |
| `cascader-select` 触发器中盒 | `display:flex; padding:4px 10px; text-align:start; justify-content:flex-start; width:738px` | `display:inline-flex; padding:0 12px; text-align:center; justify-content:space-between; width:736px` | Amis `Form/NestedSelect.tsx` ResultBox / `amis-ui` cxd；Vamis NestedSelect 原皮肤；`nested-select` 既有缺口（TODO 48%） |
| `cascader-select` 菜单 | 桌面 246×74，padding 4/0；mobile 走全屏 PopUp（取消/确认 + Cascader） | 桌面 130×68，padding 0；mobile 走锚点 Overlay 两列菜单 | Amis `Form/NestedSelect.tsx:1049-1060` mobile PopUp 分支；Vamis NestedSelect 既有实现；`nested-select` 48% 缺口 |
| `navigation` 链接 / 根 | 根 `line-height:40px; background:#fff;` 首链接 block，padding 0，active/dark 为 `rgb(22,119,255)`；展开箭头向上 | 根 `line-height:21px; background:transparent`，链接 flex、padding 0 16px、有 hover/active 底；展开箭头向下（树形 caret）；dark active `rgb(36,104,242)` | Amis `Nav.tsx` rc-menu / `_nav.scss` 对 cxd 的样式；Vamis `Nav.vue` 既有实现；`nav` 65% 缺口 |
| `cell-field` / `card-item-field` 的容器 | 独立 cell 值包在 inline wrapper：`width:auto; height:16px; line-height:16px` 左右 | Vamis `cell` 别名落 `TableCell.vue` 的 block `.vamis-node`：宽 762、左 padding 15、line-height 21px；暗色文字 `#f7f8fa` vs Amis `#fff` | Amis `Table2/TableCell.tsx` extends `Table.TableCell`（`wrapperComponent:'div'` / 默认 td 的 `contentsOnly` 语义）；Vamis `rest/TableCell.vue` 既有实现；`cell` 40% 缺口 |
| 暗色基础文字 | `rgb(255,255,255)` | `#f7f8fa` / 标签 `#d4dae3` | 既有 dark token 差异（与 CustomStyle spec §4.2 一致）；本次不改 |

说明：对 `cell-field` / `card-item-field` 的浏览器对比使用独立渲染器形态（同一 `page → container` 包两者）；Vamis 侧另有 `table2` 列级的回归（unit test §2）覆盖 `cell-field` / `card-item-field` 列渲染与 `cell` 一致。Amis 的 Table2 内部会强制用 `cell-field` 包裹列（`Table2/index.tsx` 的 `renderCellSchema`），因此把 `type:'cell-field'` 写进 Amis 的 Table2 `columns[].type` 会递归报 `innerStyle` 错误，未在双站 schema 里使用该写法。本任务未修改组件皮肤/布局，以上差异如实登记，不做 80%+/100% 的语义背书。

## 5. 验收对照

- [x] `cascader-select` 复用 NestedSelect 能力并可按 type 解析（`resolveRenderer` / SDK test / 浏览器同 schema）
- [x] `card-item-field` / `cell-field` 注册为 `cell` 别名且不破坏现有 cell 行为（浏览器 canonical ≡ alias；SDK 4 条）
- [x] `navigation` 注册为 `nav` 别名（含宿主 click 去重 + 浏览器 canonical ≡ alias）
- [x] 新增回归测试覆盖 4 个遗漏项的解析与关键行为
- [x] `amis-sync-status` / `CONTEXT` 覆盖数字更新；`pnpm status -- --amis ../amis` **189 / 189**
- [x] `pnpm typecheck` 0、相关测试通过；`pnpm test` **1916**
- [x] 验收基准与双站浏览器对比：32 次运行 / 48 张截图 / 计算样式 JSON / canonical≡alias 4/4；差异已按 Amis 源码依据写入上表
- [x] 示例级 schema：本任务没有新增/改写示例 schema；只改 nestedselect 文档的遗漏状态文案，原 Amis 6.13.0 示例对标结论不变
- [x] 初始化后 / 主题对标：4 场景 × 桌面+375px × 浅+深色全覆；静态 schema 无异步 initApi，dark class 实测生效
- [x] 本地 commit（不 push），哈希记入执行报告与任务评论
