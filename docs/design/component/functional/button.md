# Button 按钮 · `button` 设计

> 状态：**进行中 96%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/button) · Amis：`/zh-CN/components/button`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

Button **不是独立渲染器**：`register.ts` 把 `button` 作为 `action` 的别名，行为/事件/动作全在 Action.vue。Button 关注外观（level/size/block/iconOnly），Action 关注 actionType/confirm/浮层/API；改按钮先看 Action。

## 1. 边界与优先级（先读）

1. **别名**：button → Action；不存在 Button.vue；不要复制 action 分支。
2. **外观**：level/primary/size/block/icon；空 label + icon 方形 32；level link 无下划线。
3. **点击**：Action 的 onClick/runOnEvent/runAction 链；button 在表单里 submit/reset 类型由 Action 处理。
4. **禁用/loading**：不能点击；tooltip 仍可显示。
5. **包边界**：无 `<style>`、无 fetch；Button token。

### 边界用例

- 正常/空 label+icon/level/size/block
- submit/reset/普通/容器
- disabled/loading/tooltip
- 窄屏/深色/表单内

### 优先级

1. 别名/外观；2. 表单类型/点击；3. disabled/loading；4. 样式。

## 2. 复杂度

- 等级：**XL 特重**（Amis 1005 行；Vamis 复用 Action 391 行）；依赖 action/icon。
- 风险：把 Button 当独立实现，行为分叉。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| level/size/block/icon | 外观 | 继承 Action |
| actionType/confirm/dialog/ajax | 行为 | 继承 Action |
| click/mouse 事件 | 事件 | 继承 Action |
| disabled/loading | 状态 | 继承 Action |
| 能力契约（属性/样式/事件） | 与规范 `action` 共享契约 | `ACTION_CONTRACT` 提供 `block`/`label`/`level`/`size` 属性、`className` 样式区域 pilot 与 `click`/`mouseenter`/`mouseleave` 事件；`button`/`action` 共享同一规范契约但不复制面板布局，编辑器面板事件解析中 `submit` 保留类型回退、`reset` 保留通用回退，不改 Schema `type`（CC §4.1） |

## 4. 架构

- [`register.ts`](../../../../packages/vamis/src/register.ts) alias → [`Action.vue`](../../../../packages/vamis/src/renderers/Action.vue)；`RENDERER_DEFS` 静态别名供契约索引解析，`getComponentContract('button')` 同时返回请求 type `button` 与规范契约 `action`。
- 组件能力真源：[`Action.meta.ts`](../../../../packages/vamis/src/renderers/Action.meta.ts)（`ACTION_CONTRACT`）与 [`Action.locale.ts`](../../../../packages/vamis/src/renderers/Action.locale.ts)，经 [`@maxid-open/vamis/contracts`](../../../../packages/vamis/src/contracts.ts) 纯子路径查询；`button` 与 `action` 不得在编辑器另复制事件/属性清单（布局差异与场景策略留在编辑器 `panel-metadata.ts` / `builtins.ts`）。
- 编辑器消费（`dev` 工作区已落地切片）：属性经 `property-contract.ts`（`label`/`level`/`size` 用 `contract-property` 原位引用，`block` 自动进「其他属性」且全面板一次，`activeLevel` 复用 `level` 契约选项；`level`/`size` 动态缺省不写静态 `defaultValue`）；外观 `className` 组改用 `contract-style` 引用（`iconSize` 经 `ref.extra` 保留），`iconClassName` 与 Button 其余样式未迁（P-ACT）。详见 [Action 设计](action.md) 与 [编辑器设计](../../extend/editor.md)。
- [`action`](action.md)：全部运行时行为。

## 5. 样式

- Button token（22/30/32/38 尺寸、主题）；无 `<style>`；深色/窄屏单独核。

## 6. 缺口

随 Action 已补齐 `nextCondition` / 关闭祖先浮层 / input-table 增行（见 Action 验证规格）；button 页自身未逐章节复核，维持 96%，深色 / 375px / 菜单项沿用 Action 双站实测。组件契约迁移本身不上调此百分比（CC §2.2），当前契约剩余项（CC §10/§13）：

- 属性：契约声明与解析支持以 `Action.meta.ts` 的 `ACTION_PROPERTIES` 实时为准。本次核对时契约已声明 10 项（7 个 `edit: 'auto'`：`block`/`label`/`level`/`size`/`confirmText`/`confirmTitle`/`tooltipPlacement`；3 个 `edit: 'custom'`：`tooltip`/`disabledTip`（`valueType: 'schema'`）与 `badge`（`object`））。`edit: 'custom'` 表示契约已声明能力但需专用/自定义编辑器或未接入自动面板形态，**不能等同于复杂面板已全部收口**；剩余自定义面板核对与收口归 P-ACT，长期文档不写死静态已迁项数。另注：`level` 的 11 档中 `danger` 本身就是 Amis 原生 level（Amis `Button.tsx:22`），A/B 夹具加 `danger` 只是构造版本增量的测试手段。
- 样式：通用样式框架与 `className` pilot 已交付，但 `iconClassName` 样式区域、图标选择器及 Button 其余全量 `styles` 未迁（P-ACT）；`themeCss`/`wrapperCustomStyle` 数据形状不变。
- 运行时内置文案 i18n：`Action.vue` 两处 `'操作失败'` 兜底已改为 `translateComponentRuntime(env, 'Action.runtime.failed')`，配合 `component-runtime-locale.ts` 在工作区落地并通过独立 Vue / SDK `embed` 动态切语言、双实例隔离与 lazy chunk 注册定向测试（本轮实测 12/12 通过；仍属未提交工作区，规格 §13 与 CONTEXT 已回写、editor 全量 476/476 与 SDK 全量 1037/1037 已通过，根全量 `pnpm test` 按当轮分工留主代理）。Button 其他内置提示与其他组件文案未全量抽取；事件 UI 尚未消费契约 `dataSchema` 做变量提示。

## 7. 验收

- 确认走 Action；外观/表单类型/禁用/loading；不复制实现。
- 契约面板增量验收（证据口径见 [CC 规格 §11–§13](../../../superpowers/specs/2026-12-25-vamis-component-contract-single-source.md)）：
  - [x] `button` 与 `action` 共享同一 `ACTION_CONTRACT`（无独立 Button 事件/属性清单复制），`button` 面板解析走契约、`submit` 类型回退与 `reset` 通用回退保留且不改 Schema `type`（CC-04a/04b）
  - [x] `block` 自动进「其他属性」只出现一次；`label`/`level`/`size` 原位引用且 `label` 缺省/`title` 回退/空串/`false`/模板原文语义不变，`level` 默认 `primary` 与纯图标 `size` 动态缺省不被首项覆盖；面板改值 → Schema 写回 → 画布按钮行为/外观变化 → 撤销重做恢复（CC-04b）
  - [x] A/B 同构建升级：editor 生产源码与布局不变，夹具 B 契约相对夹具 A 新增字段（如 `block`）或选项（夹具先裁剪 A 的 `level` 选项、B 恢复 `danger` 等——`danger` 本身是 Amis 原生 level，此处仅作模拟版本增量的测试手段）即自动在面板出现并可写回/撤销/双语；B→A→B 降级编辑只改目标路径，其余字段/事件/未知枚举/`themeCss` 深度相等（CC §12.1 第 1–3 项）
  - [x] `className` 样式契约组映射真实计算样式（`getComputedStyle` 背景变化、undo/redo 恢复目标 class 与 `<style>` 规则、切英文 Schema 与计算样式不变，CC-05 pilot 实测）
  - [ ] `iconClassName` 与其余 Button 样式区域、tooltip/badge/二次确认复杂属性迁入契约且无重复清单（P-ACT / CC-04b 收尾）
  - [x] CC-04c 错误兜底子项（工作区已落地、本轮定向测试实测通过，尚未提交）：无 editor 的 SDK `embed` / 独立 `VamisRoot` / lazy 路径下 `Action` 失败兜底随实例 `locale` 切换 `'操作失败'`/`'Operation failed'`，`Error.message`/`confirmText` 与业务字段值不变、双实例互不干扰、lazy 不拉 editor（`action-runtime-i18n`/`action-embed-runtime-i18n`/`action-lazy-runtime-i18n`/`component-runtime-locale` 共 12/12 通过）；编辑器画布+面板同实例切语言合并验收已在 G3 通过（新通知跟随语言，Schema/undo/选中/rightTab/未提交源码草稿不变）；Button 其余运行时内置提示核对仍属 P-ACT
  - [ ] 本文档契约说明同步到站点按钮说明（`website/src` 按钮页/文档差异说明，若涉及契约口径表述）时保持与在线 API 手册真源一致

### 验收清单（文档核对：3 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [ ] schema 属性 / 默认值逐项核对
- [ ] 事件 / 动作逐项核对
- [ ] 边界用例逐项核对
- [ ] 组件页活示例运行、无 console error
- [ ] `pnpm test`（组件相关）
- [ ] `pnpm typecheck` 0
- [ ] `pnpm compare --page <type>` 桌面
- [ ] `pnpm compare --page <type> --mobile`
- [ ] 深色 / 375px 窄屏核对

## 8. 后续

随 Action 统一补；不新增 Button.vue。

---

返回 [组件设计索引](../README.md)
