# Action 行为按钮 · `action` 设计

> 状态：**已完成 100%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/action) · Amis：`/zh-CN/components/action`
> 盘点日期：2026-11-18。本文是**研发设计文档**；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

Action 不是普通按钮，是 Vamis 的**行为枢纽**：按钮/链接/菜单项只是外观，真正复杂的是 `actionType` 分支、事件拦截、确认/弹层/请求/复制/下载/倒计时/热键/容器模式。改 Action 的任何一处，都要同时考虑按钮、`button` 别名、Card/Dropdown 菜单项和 toolbar 里的同一份 Action.vue。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **点击时序**：`onClick`（trusted JS）→ `runOnEvent('click')` → 若 `event.prevented` 则不执行 action → `runAction({ actionType: kind })` → 成功后启动倒计时。顺序不能反。
2. **事件对象**：所有分支共用 `makeCtx` 的 `createVamisEvent` / `eventEvalData`；`click` / `mouseenter` / `mouseleave` 都要带 `event.data`，不要各拼一套。
3. **动作分支**：`actionType` 可来自 `kind`（`button` / `submit` / `reset` / `link` / `url` / `dialog` / `drawer` / `ajax` / `toast` / `copy` / `download` / `saveAs` / `email` / `confirm` 等）；具体执行在 core `runAction`，Action.vue 只做入口、禁用、loading、确认前状态。
4. **disabled / loading / countdown**：任一为真都不能执行 action；倒计时按 storage key 跨 mount 恢复，卸载清 timer；热键全局监听要清理。
5. **Tooltip 层级**：`tooltip` / `disabledTip` 走 `VamisOverlay`（`--z-tooltip` 1600），不能裁切；hover/click/focus 触发与 enterable 行为由 tooltip helper 统一。
6. **容器模式**：Action 可当容器（`body` / 子 schema）；容器自身不再触发点击 action，子节点由 `SchemaRenderer` 渲染。
7. **别名/宿主一致性**：`button` / `submit` / `reset` 是 Action 别名；Card action、Dropdown menu item、Table item action 复用同一渲染器，不能各写一套 action 语义。

### 1.2 边界用例

- `actionType` 缺失 / 未知；`kind` 与显式 `actionType` 冲突
- `event.preventDefault` 阻止点击 action；`onClick` JS 非 trusted / 抛错
- disabled + tooltip、loading + tooltip、倒计时中再次点击
- confirm 取消 / dialog 打开 / drawer 打开 / ajax 失败 / redirect / feedback
- copy 空内容 / 剪贴板拒绝；download/saveAs 无 url；email/link 空 href
- 热键重复绑定 / 卸载清理；倒计时跨 mount
- 容器 Action 内嵌 Action；Card/Dropdown/Table 行内复用
- 窄屏 icon-only、深色、菜单项样式

### 1.3 优先级

1. 点击/事件时序与 preventDefault
2. actionType 分支 + confirm/dialog/drawer/ajax
3. disabled/loading/countdown/hotkey
4. Tooltip/容器/宿主样式
5. 图标、菜单项、深色/窄屏

## 2. 复杂度

- 等级：**XL 特重**（Amis `Action.tsx` 781 行；Vamis 391 行 + core `actions/run.ts`）
- 依赖：`badge`、`icon`、`toast`、`tooltip-wrapper`、`tpl`
- 关键风险：行为分支多、确认/浮层/请求跨 core，回归面比 UI 大

## 3. Amis 契约

### 3.1 入口与源码

- 入口：`type: 'action'`，别名 `button` / `submit` / `reset`
- Amis 渲染器：`packages/amis/src/renderers/Action.tsx`
- 在线文档：[Vamis `/components/action`](/components/action) / Amis `/zh-CN/components/action`

### 3.2 外观/状态（摘要）

| 属性 | 语义 | 注意 |
|---|---|---|
| `label` / `icon` / `rightIcon` / `iconOnly` | 文案与图标 | 空 label + icon 默认方形 32×32；`level: link` 除外 |
| `level` / `primary` / `size` / `block` | 主题、尺寸、铺满 | 走 Button token；不要用 Action 自算 px |
| `loading` / `loadingOn` | loading 态 | loading 时禁用 action |
| `active` / `activeLevel` | 激活态 | 只影响外观，不触发 action |
| `disabled` / `disabledTip` | 禁用与提示 | disabled 时仍可显示 tooltip |
| `tooltip` / `tooltipPlacement` | 提示 | `VamisOverlay`，`--z-tooltip` 1600 |
| `countDown` | 倒计时（支持数字或 `${...}` 模板插值） | `actionCountDown(schema, data)` 对字符串先 `filterTpl` 再转有限正数（`Math.floor` 向下取整，非有限正数回 0），纯数字/数字字符串行为不变；`Action.vue` 在 `startCountDown`/`restoreCountDown` 传入 `data.value`；storage 恢复、timer 清理，倒计时中禁用 |
| `hotKey` | 全局快捷键 | window keydown；卸载移除 |
| `body` / `children` | 容器模式 | 子节点递归，容器不执行自身 action |
| `className` / `style` | 作者覆盖 | 只落 `div.vamis-node`，不替代默认皮肤 |

### 3.3 行为类型（由 core `runAction` 执行）

- `button` / `submit` / `reset`：表单提交/重置（由 form API 承接）
- `link` / `url` / `email`：跳转（`blank`、`htmlTarget`）
- `dialog` / `drawer`：浮层打开；确认/关闭/回写由 overlay 壳
- `ajax`：`requestApi`；`redirect` / `feedback` / loading
- `toast`：轻提示；`copy` / `download` / `saveAs`：剪贴板/文件
- `confirm`：确认 Modal；取消不执行后续
- 控制流：`switch` / `loop` / `parallel` 已接（D4 P1 之外）
- 未接/风险：按名字关闭祖先浮层、`nextCondition`、input-table 增行

### 3.4 事件

| 事件 | 参数 | 说明 |
|---|---|---|
| `click` | item / native event / data | 可 `preventDefault` 阻止 action |
| `mouseenter` | item / native | hover 触发；disabled 不派发 |
| `mouseleave` | item / native | hover 离开 |

`onClick` 字符串 JS 只在 `env.trusted` 执行；非 trusted 直接跳过，不当作普通 action（AI/Pro 生成的不可信候选禁用 trusted 脚本，见 [事件动作](../../concepts/event-action.md)）。

**事件与能力契约来源（CC-02/CC-03/CC-04a/04b/05 切片）**：`click`/`mouseenter`/`mouseleave` 的稳定标识、`eventLabel`（键）、`description` 与 `dataSchema` 来自同置 [`Action.meta.ts`](../../../../packages/vamis/src/renderers/Action.meta.ts) 的 `ACTION_EVENTS`（`ACTION_CONTRACT.events`），运行时与编辑器 `button`/`action` 菜单经无副作用子路径 `@maxid-open/vamis/contracts` 共享，语言包在同置 [`Action.locale.ts`](../../../../packages/vamis/src/renderers/Action.locale.ts)（`Action.event.*`，zh-CN/en-US）。`eventName`、`onEvent` 键、`dataSchema` 字段名不翻译；`dataSchema` 描述真实 `context`/`nativeEvent` 上下文。`ACTION_CONTRACT.actions`（组件专有动作）尚未迁移填充，专有动作与全局通用动作分开（CC §6.3、§13）。**运行时错误兜底 i18n（CC-04c / G3，2026-12-26 工作区已落地实测、尚未提交回写规格）**：`Action.vue` 原两处写死 `'操作失败'` 的兜底分支已改为 `translateComponentRuntime(env, 'Action.runtime.failed')`（保留 `Error.message` 原文），词条在 `Action.locale.ts` 的 `Action.runtime.failed`（zh-CN `'操作失败'` / en-US `'Operation failed'`）；通用运行时语言包助手 [`component-runtime-locale.ts`](../../../../packages/vamis/src/component-runtime-locale.ts) 按资源包 `WeakMap` 身份 + 规范化 locale 去重并以 `extendLocale(locale, messages, false)` 注册，`translateComponentRuntime` 优先 `env.translate` 再以 `makeTranslator(env.locale)` 回退。本轮实测相关 SDK 定向测试 12/12 通过，并通过真实 `dist` SDK Chromium 与 `VamisEditor` 画布+面板同实例切语言测试；CC 规格 §13/CC-04c 与 `CONTEXT.md` 已回写（标准根 `pnpm test` 已复核 **3208/3208**），其余组件内置提示仍在硬编码清单中，不能宣称全部运行时文案已完整双语。

### 3.5 Amis 6.13.0 源码核对（`../amis` commit `43a33ee06`）

- **别名注册**：`packages/amis/src/renderers/Action.tsx:604-607` 为 `@Renderer({ type: 'action', alias: ['button', 'submit', 'reset'] })`——Amis 中 `button`/`submit`/`reset` 确实与 `action` 共用同一渲染器类。编辑器侧按具体 `type` 配面板策略（Vamis CC §4.1 让 `button`/`action` 事件读契约、`submit` 类型回退、`reset` 通用回退是编辑器面板策略，与运行时别名不冲突）。
- **事件名、数据与 `preventDefault`**：`handleAction`/`handleClick` 确认通过后 `await dispatchEvent(...)` 并检查 `rendererEvent?.prevented` 决定是否继续执行动作（`Action.tsx:675-708`）；`handleMouseEnter`/`handleMouseLeave` 用 `createObject(data, { nativeEvent: e })` 作数据派发（`Action.tsx:725-743`）。底层 `dispatchEvent`（`packages/amis-core/src/utils/renderer-event.ts:270-320`）取 `eventName = typeof e === 'string' ? e : e.type`（`278` 行，原生 `mouseenter`/`mouseleave`/`click` 事件因此得到稳定字符串名），`createRendererEvent`（`80-108`）令 `event.data` 指向 `context.data`、原始事件放在 `context.nativeEvent`，`preventDefault()` 设 `prevented = true`。Vamis 契约 `dataSchema` 字段以 Vamis 运行时事件对象和 CC-02 已验契约（`Action.meta.ts`）为准，文档不拿 Amis 的嵌套 getter 去改写既有用户 `onEvent` 配置。
- **`level` 值域（核对契约属性扩展）**：Amis `packages/amis-ui/src/components/Button.tsx:22` 注释列出的标准 `level` 为 `'link' | 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'danger' | 'light' | 'dark' | 'default'`——**原生包含 `danger`**。Vamis `ACTION_PROPERTIES.level.options` 有 11 档（上述 10 档加 `enhance`）。A/B 测试里「给 B 的 `level` 增加 `danger`」只是夹具先在 A 中删去该项、再验证 B 增量的构造手段，**不代表 `danger` 是 Amis 没有的新 level**；当前主线 `Action.meta.ts` 已含 `danger`。
- **`ACTION_PROPERTIES` 规模口径**：实时清单以 `Action.meta.ts` 为准（P-ACT 工作区已扩至 48 项：31 `auto` + 17 `custom`，覆盖 39/40 `TYPE_CATALOGS` 种子属性与 9 个非种子运行时字段；`link` 与通用动作参数等由 `ACTION_NON_PROPERTY_FIELDS` 声明 owner）。`custom` 项无专用编辑器时渲染只读提示 + 源码入口，不等于专用可视化编辑器已建；完整字段差量见 CC 规格 §13 P-ACT 收口段。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`Action.vue`](../../../../packages/vamis/src/renderers/Action.vue) | 点击/热键/倒计时/tooltip/容器、label/icon/loading 外观（两处 ajax/异常兜底已改走 `translateComponentRuntime(env, 'Action.runtime.failed')`） |
| [`Action.meta.ts`](../../../../packages/vamis/src/renderers/Action.meta.ts) / [`Action.locale.ts`](../../../../packages/vamis/src/renderers/Action.locale.ts) | 同置能力契约（`ACTION_CONTRACT`：`events` + `ACTION_PROPERTIES` + `ACTION_STYLES` 的 `className`/`iconClassName` 两区域）与纯语言包/纯解析（导入无注册副作用） |
| [`contracts.ts`](../../../../packages/vamis/src/contracts.ts) | `@maxid-open/vamis/contracts` 纯查询出口（`getComponentContract` / `getComponentContractLocales`，`protocol: 1`） |
| [`actions/run.ts`](../../../../packages/vamis-core/src/actions/run.ts) | `runAction` / `runActions`：confirm、dialog、ajax、toast、copy、link、控制流 |
| [`actions/event.ts`](../../../../packages/vamis-core/src/actions/event.ts) | 事件对象、preventDefault、trusted 判定 |
| [`action.ts` 工具](https://github.com/baidu/amis) | core 的 `actionKind` / `actionShowLabel` / `actionTooltipConfig` 等纯函数 |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | Button/Action、Card action、Dropdown action、菜单项样式 |

### 4.2 点击链

```text
click / hotKey
  → disabled? loading? countdown? → return
  → onClick(trusted JS)  [false → return]
  → createVamisEvent + runOnEvent('click')
      → event.prevented? → return
  → runAction({ ...schema, actionType: kind })
      → confirm/dialog/drawer/ajax/toast/copy/link/...
  → success → startCountDown()
```

### 4.3 宿主差异

- 普通按钮：Button 外观 + 默认 action。
- `button` / `submit` / `reset`：别名，表单里 `submit` 是 native submit；嵌套 form 用 button + form.submit。
- Card action：`__cardAction` 标记，外观/语义仍走 Action.vue。
- Dropdown menu item：`isMenuItem` 影响布局/样式，不改变 action 分支。
- Table item action / toolbar action：数据域来自行/页面，action ctx 必须取当前 `useData`。

## 5. 样式与边界

- 默认皮肤类：`.vamis-card-action`、`.vamis-dropdown-action`（以及 Button 的 `.vamis-button` 系）。
- 渲染器无 `<style>`；按钮尺寸/主题走 Button token；不要给 Action 新增写死尺寸。
- `iconOnly` / 空 label / countdown 文案 / loading 文案切换要同时测 xs–lg。
- Tooltip 走 Overlay token，深色和 `--z-tooltip` 1600 用同一套；不要用 shadcn Tooltip 冒充。

## 6. 当前状态与缺口

- TODO：主路径 **100%**；`actionType`、level/size/icon、confirm、dialog/drawer、ajax、toast、copy、link/url/email/download/saveAs、countDown/hotKey、容器、tooltip/disabledTip、click/mouseenter/mouseleave、loading/active、clear/reset-and-submit 已对齐。
- 本刀补齐：`close: 'name1,name2'` 走共享 `ScopedContext.close` → `OverlayHost` 注册的 Dialog / Drawer（含其上嵌套层，混合类型也一起关）；通用 handler 动作（toast / copy / link / …）与 reload 结束后也按 `close` 关层（对齐 Amis `Dialog.handleAction`）；CRUD 行 `dialog` / `drawer` 数据补 `index` / `hasNext` / `nextIndex` / `hasPrev` / `prevIndex`，`nextCondition` 过滤下一行，`next` / `prev` 动作关当前层后按目标行重开弹框，`type: submit` 的 next 先提交表单；Action 触发 input-table `add` / `addItem` 走共享 `runAction → doAction`，同层、Form footer、Dialog 浮层、Table 行作用域与 `componentId` 跨层都已回归。
- 对照：真实浏览器双站对比见 [验证规格](../../../superpowers/specs/2026-12-23-action-overlay-next-condition-verify.md)；未重跑 `pnpm compare --page action`（验收强制项为双站实测，已完成）。
- 差异：`onClick` JS 只在 trusted 执行；Action 作为容器时子节点自己触发 action，不继承父点击；`nextCondition` 在 Amis 6.13.0 只有 schema / 文档、无运行时消费，Vamis 按文档语义补齐（见验证规格差异表）。

## 7. 验收计划与完成度

### 验收清单（文档核对：11 / 12）

- [x] Amis 入口源码 / 文档章节已定位
- [x] Vamis 渲染器 / core actions 文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无控制台 error
- [x] `pnpm test`（Action/actions 相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page action` 桌面 / 移动（本轮用双站浏览器实测替代，未跑批处理）
- [x] 深色 / 375px / 菜单项核对（验证规格）

### 验收重点

- preventDefault 是否真的阻止 action（不是只阻止 native）
- confirm/dialog/drawer/ajax 失败/取消都不残留 loading
- 倒计时/热键卸载清理
- Card/Dropdown/Table 三个宿主外观与数据域
- Tooltip 在 disabled/loading/countdown 下仍可见

### 组件契约与运行时 i18n 验收（CC 切片口径；不改变上文 100% 的 Amis 行为对齐含义）

> `action` 的 100% 指 [组件 TODO](../../../superpowers/specs/2026-10-20-vamis-component-todo.md) 的 Amis 行为语义对齐，**不等于** Action 的全部 Schema 属性、样式区域、专有动作与运行时内置文案都已迁入组件契约（CC §2.2：不因元数据迁移上调完成度，反之亦然）。

- [x] 事件单一真源：`ACTION_EVENTS` 与 `Action.vue` 派发、`button`/`action` 编辑器事件菜单共用同一契约，`event-actions.ts` 无独立 Button 事件清单；`button`/`action` 共享规范契约，`submit` 类型回退与 `reset` 通用回退不复制清单（CC-02/CC-04a）
- [x] 事件 i18n：契约翻译键 + `Action.locale.ts`（zh-CN/en-US）经 `extendLocale(..., false)` 注册，宿主预置与后续覆盖优先，同实例切语言不改 `onEvent`/`eventName`/业务 Schema 且不重建 Manager（CC-03）
- [x] 首批属性契约：`block`/`label`/`level`/`size` 四项首批 `edit: 'auto'` 属性接入 `resolveEditorProperties` / `composePropertyContractPanel`（当前 `ACTION_PROPERTIES` 已扩展至更多声明项，实时清单以 `Action.meta.ts` 为准，见 §3.5），默认提示不写 Schema、动态缺省与未知旧值保留、A/B 新增字段/枚举免改 editor 代码可见并真实生效（CC-04b，见 CC §13）；后续追加的 `confirmText`/`confirmTitle`/`tooltipPlacement` 等 `auto` 项及 `tooltip`/`disabledTip`/`badge` `custom` 项按 P-ACT 批次各自验收，不在本条一并预勾
- [x] 样式契约 pilot：`ACTION_STYLES` 仅含 `className` 区域，外观引用与 `themeBaseGroup` 无重复基础组，真实计算样式与撤销重做通过（CC-05 G2/pilot）
- [x] CC-04c `Action.runtime.failed` 运行时词包切片（2026-12-26 工作区实测通过，尚未提交）：`Action.vue` 两处兜底改用 `translateComponentRuntime(env, 'Action.runtime.failed')`（优先 `env.translate`、回退 `makeTranslator(env.locale)`，保留 `Error.message` 与 `confirmText` 原文），运行时语言包助手按 `WeakMap` 包身份 + 规范化 locale 去重并调 `extendLocale(..., false)`；独立 `VamisRoot` / SDK `embed`（同实例 `updateProps` zh→en、双实例不同 locale 隔离）/ lazy chunk 注册且不拉全量面板词包均经测试通过（12/12）
- [x] CC-04c / G3 规格与 CONTEXT 回写、`pnpm typecheck` 0 及编辑器画布内嵌实例 + 面板同实例切语言合并验证（Schema/undo/选中/rightTab/未提交输入不变）；标准根 `pnpm test` 已在 P-ACT 收口复核为 **3208/3208**
- [x] P-ACT 属性与样式区域迁移：`ACTION_PROPERTIES` 覆盖 39/40 种子属性与 9 个非种子运行时字段（`link` 与通用动作参数有明确 owner），`iconClassName` 入契约且面板手写属性控件清零（P-ACT `props`/`styles`/`cleanup` 已勾，见 CC 规格 §13 差量表）
- [x] P-ACT 最终验收：标准根 `pnpm test` **3208/3208** 通过，八项 Checklist、`gates`/`writeback` 与 `unit:action` 全部勾选，#16/#18 已完成
- [ ] 组件专有 `actions`（CC-07）迁入契约，专有动作与全局通用动作继续分离
- [x] 契约属性/事件/样式与运行时语言包通过 `validateComponentContractLocales`：zh-CN/en-US 非空、键集合和插值参数一致，完整 A/B 与漂移守卫通过

## 8. 后续

1. 已补齐 `nextCondition` / 按名字关闭祖先浮层 / input-table 增行；`nextCondition` 的 Amis 6.13.0 源码依据见验证规格。
2. 深色 / 菜单项 / 窄屏 icon-only 已随双站实测核过，后续组件改动不要回退共享 `runAction` / `ScopedContext` / `OverlayApi` 契约。
3. `pnpm compare --page action` 可在需要刷新批处理报告时再跑，不作为本卡前置。

---

返回 [组件设计索引](../README.md)
