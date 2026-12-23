# Action：按名字关闭祖先浮层、`nextCondition` 与 InputTable 增行 · 双站验证规格

> 日期：2026-12-23 · 任务：`13｜Action：补齐按名关祖先浮层、nextCondition 与 InputTable 增行`（`t-mxuknwk8-ty7vzj`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://localhost:8888/zh-CN/components/action`）
> Vamis：`http://127.0.0.1:5173/components/action`
> 临时证据（已 gitignore，不入库）：`.gstack/action-verify-2026-12-23/`（96 张截图、`report.json`、`compare.json`、`docs-live-report.json`、`pnpm-test.log`）

## 1. 契约核对（Amis 源码 + 文档）

- `../amis/packages/amis-core/src/actions/Action.ts`：`runAction` 用 `dataMapping(action.componentId/componentName, mergeData)` 解析目标；`args` 映射后按 `actionType` 分发给 `ActionTypeMap`；找不到内置动作走组件 `component` / `status`。
- `../amis/packages/amis-core/src/Scoped.tsx`：`getComponentByName` 同时匹配 `name`（经 `filter`）与 `id`；`close(target)` 按 `splitTarget` 逐个 `getComponentByName`，只处理 `props.show` 的组件；`closeDialog(component)` 先递归关闭其 `context` 里的 dialog / drawer 再 `onClose()`。`getComponentById` 全树查找，`getComponentByName` 只沿父链。
- `../amis/packages/amis/src/renderers/Dialog.tsx`：`handleAction` 的 `close` / `cancel`、`reload`、`ajax` 成功、`else if (onAction)` 兜底分支都会按 `action.close` 关层：`true` → `handleSelfClose()`（关当前层），字符串 → `closeTarget(action.close)` → `scoped.close(name)`。`dialog` / `drawer` / `next` / `prev` 分支不额外处理 `close`。`closeTarget(target) { this.context.close(target) }`。`Drawer.tsx` 同构。
- `../amis/packages/amis-core/src/actions/DialogAction.ts` / `DrawerAction.ts`：`closeDialog` / `closeDrawer` 有 `componentId` 时 `event.context.scoped.closeById(id)`，否则 `onAction({...action, actionType: 'close'})` 关当前层。
- `../amis/packages/amis-core/src/overlay.ts`（Vamis）：overlay 是栈（dialog / drawer 共享递增 key）。Vamis 用共享 `OverlayApi` + `ScopedContext` 复刻上述语义：
  - `ScopedContext.close(target)` 按 name / id 查已注册组件并调用其 `close()`；
  - `OverlayHost` 把 Dialog 与 Drawer 都注册到**发起动作所在 scope**（无则根 scope），`close` 回调走 `overlay.closeByKey(key)`；
  - `closeByKey(key)` 从该层起连同其上所有 dialog / drawer 一起关（对齐 Amis `closeDialog` 递归）；
  - `closeById(id)` 改为一并关掉混合栈中其上所有层；
  - `closeAfterAction` 字符串分支优先 `ctx.scoped.close(name)`，无注册项时回退 `overlay.closeById`（兼容无 scope 的单测 / 编程式调用）；
  - `runAction` 对通用 handler 动作（toast / copy / link / url / email / setValue / visibility …）成功后也调用 `closeAfterAction`，`reload` handler 同样处理；`ajax` / `download` 仍由 `finishAjax` 成功路径关层（失败不关）；自己管 close 的动作（submit / confirm / close / cancel / closeDialog / closeDrawer / dialog / drawer / reset / clear / next / prev / confirmDialog）不再重复关。
- `../amis/packages/amis-core/src/schema.ts` 1192 / 1208：`nextCondition?: AMISExpression` 只声明在 `AMISLegacyDialogActionButton` / `AMISLegacyDrawerActionButton`；**6.13.0 运行时没有任何消费点**（全仓检索 `nextCondition` 只命中 `schema.ts` 与文档 / 示例注释）。`docs/zh-CN/components/action.md` 属性表：`nextCondition | boolean | 可以用来设置下一条数据的条件，默认为 true`；`examples/components/CRUD/JumpNext.jsx` 的 `_nextCondition` 注释给出 `data.grade == "B"` 示例，按钮用 `visibleOn: 'data.hasNext'`。
- `../amis/packages/amis/src/renderers/CRUD.tsx`：`actionType === 'dialog'` 时 `store.openDialog(ctx, { hasNext: idx < length - 1, nextIndex: idx + 1, hasPrev: idx > 0, prevIndex: idx - 1, index: idx })`；`handleChildFinished` 对 `next` / `prev` 用 `ctx.nextIndex` / `ctx.prevIndex` 取 `store.data.items[...]` 并 `handleAction` 重开弹框。
- `../amis/packages/amis/src/renderers/Form/InputTable.tsx`：`doAction` 支持 `add`（`addApi` / `payload` / `addable === false` 拦截）与 `addItem` / `deleteItem` / `setValue` / `clear` / `reset` / `initDrag` / `cancelDrag`；`docs/zh-CN/components/form/input-table.md`「按钮触发新增行」用 `target: 'table'` + `actionType: 'add'`，`payload` 直接写入。
- `../amis/packages/amis-core/src/actions/CmptAction.ts`：`componentId` 走 `getComponentById`（全树），`componentName` / `target` 走 `getComponentByName`（父链）。Vamis `runComponentAction` 复用 `findTargetComponent`，InputTable 的 `doAction` 写自己的 `useFieldValue`。

### 1.1 本次实现要点

1. **按名字关闭祖先浮层**：`ScopedContext.close`（name / id / 逗号列表）；`ScopedComponent.close?`；`OverlayApi.closeByKey` / `getTopLayerMeta`；`OverlayHost` 注册 dialog + drawer（含 `type`、`schema`、`getData` / `setData` / `close`），`layer.scoped` 用 `markRaw` 存进 reactive state（否则代理后的 `components` 元素是 Proxy，`unregister` 引用比较失败会留下脏注册项——实测在关闭再重开后 `close: name` 找不到新层）。两个 watcher 共用注册表，按 `record.type` 只清自己类型的旧项（dialog 打开触发 drawer watcher 时不能清 dialog）。
2. **通用动作的 close**：`runAction` 在 handler 成功返回后统一按 `close` 关层；`reload` handler 同样处理；排除自己管 close 的 17 个动作，避免 `close: 'name'` 被关两次。
3. **`nextCondition` + 操作并下一个**：`ActionSchema.nextCondition`；`ActionContext.rowNav`（CRUD `CrudHost` 新增 `getItems` / `getRowIndex` / `getData`，Action.vue 与 CRUD `itemAction` 注入）；`withRowNav` 给 dialog / drawer 数据补 `index` / `hasNext` / `nextIndex` / `hasPrev` / `prevIndex`，`nextCondition` 按候选行求值（缺省 true），`nextIndex` 指向下一条满足条件的行；`navigateOverlay` 实现 `next` / `prev`：`type: submit` 先 `submitDialogFormResult(false)`，校验 / 提交失败不导航；`closeByKey` 后按目标行重开同一个弹框（保留 dialog / drawer、`nextCondition`、`action.data` 映射）；meta 挂在 overlay frame 上（`openDialog/openDrawer` 第 4 参 + `getTopLayerMeta`）。
4. **Action → InputTable 增行**：未新增旁路。`runAction → runComponentAction → InputTable.doAction('add' | 'addItem')`，`target` / `componentName` 沿 scope 链、`componentId` 全树；回归覆盖同层、Form footer、Dialog 浮层（含外层 Form）、Table 行作用域与嵌套 Form `componentId`。

## 2. 改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/scoped.ts` | `ScopedComponent.close?`；`ScopedContext.close(target)`；`findBySimpleName` 同时匹配 `name` / `id`（对齐 Amis `getComponentByName`） |
| `packages/vamis-core/src/overlay.ts` | `OverlayLayerState.meta`；`openDialog/openDrawer` 第 4 参 meta；`closeByKey`（跨 dialog/drawer 递归关闭）；`closeById` 跨类型；`getTopLayerMeta`；`layerState.scoped` 用 `markRaw` |
| `packages/vamis-core/src/actions/run.ts` | `ActionRowNav` / `ActionContext.rowNav`；`closeAfterAction` 走 `scoped.close` + 回退；`CLOSE_MANAGED_ACTIONS`；handler 后统一 close；reload close；`withRowNav` / `navOpenData` / `findNavIndex` / `navigateOverlay`；`next` / `prev` 注册；dialog / drawer 打开带 nav meta |
| `packages/vamis-core/src/types.ts` | `ActionSchema.nextCondition` |
| `packages/vamis/src/OverlayHost.vue` | Dialog + Drawer 注册（`RegisteredLayer.type`、`close`、`markRaw` scope）；`syncLayerRegistry` 按类型清理；注册到发起 scope |
| `packages/vamis/src/renderers/Action.vue` | `useCrudHost()` → `rowNav` 注入 `makeCtx` |
| `packages/vamis/src/renderers/CRUD.vue` | `CrudHost` 补 `getItems` / `getRowIndex` / `getData`；`itemAction` ctx 注入 `rowNav` |
| `packages/vamis/src/renderers/data/crudHost.ts` | `CrudHostApi` 新可选方法 |
| `packages/vamis-core/src/schema-type-catalogs.ts` | Action `close` 说明更新、新增 `nextCondition` |
| `packages/vamis-core/__tests__/actions.test.ts` | +10：scoped close（name/id/逗号）、toast+close、dialog 不重复关、closeByKey 混合栈、closeById 跨类型、nextCondition 打开数据 / next 重开 / 无下一条 / submit 失败不导航 / prev |
| `packages/vamis-sdk/__tests__/action-overlay-close-ui.test.ts` | +7：toast+close、混合 dialog→drawer→dialog、逗号列表、不存在名字不关、表达式 name、closeDialog componentId 跨类型、关闭后重开再按名关闭 |
| `packages/vamis-sdk/__tests__/action-next-condition-ui.test.ts` | +6：nextCondition 跳过、缺省相邻、`false` 无 next、submit+next 提交后导航、校验失败留当前行、drawer 带导航数据 |
| `packages/vamis-sdk/__tests__/input-table-action-scope-ui.test.ts` | +6：form footer、Dialog → 外层表格、Dialog 内 form 自己的表格、嵌套 form `componentId`、Table 行作用域、Dialog 层 onEvent |
| `website/src/components/action.md` | 100% banner；`close` 属性表更新、`nextCondition` 行；新增「按名字关闭祖先浮层」「操作并下一个（nextCondition）」「Action 触发 input-table 增行」三段活示例；动作表；差异表（含 nextCondition Amis 源码依据、表达式写法、示例级对标） |
| `website/src/components/form/input-table.md` | 新增「跨层 Action 增行」活示例与说明；差异节补示例级对标 |
| `docs/design/component/functional/action.md` / `button.md` | 状态、当前状态与缺口、验收清单、后续同步 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | `action` 95%→100% 已完成；汇总 16 / 139、功能 2/12、≥80 74、已完成列表、最近核对行 |
| `CONTEXT.md` | 当前进度 16 / 139、最近交付、测试数 2173 |
| `docs/superpowers/specs/2026-12-23-action-overlay-next-condition-verify.md` | 本验证规格 |

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿 **2173**（formula 185 + core 1237 + editor 23 + sdk 728）；日志 `.gstack/action-verify-2026-12-23/pnpm-test.log`。
- 本任务新增回归 **core 10 / SDK 19**，全过；相关旧回归 `actions.test.ts` 55→65、`overlay.test.ts`、`input-table-actions-ui.test.ts`、`drawer-ui.test.ts` 全过。
- 浏览器双站脚本：`node .gstack/action-verify-2026-12-23/verify.mjs` → `FAILURES []`（8 会话、96 条记录、96 张截图、0 console error）；汇总 `node .gstack/action-verify-2026-12-23/compare.mjs` → `compare.json`。
- Vamis 文档活示例脚本：`node .gstack/action-verify-2026-12-23/docs-live.mjs` → `failures []`、`errors []`：
  - `按名字关闭祖先浮层`：打开外层弹框 → 打开内层抽屉 → 点「关闭外层弹框」→ dialog 0 / drawer 0；
  - `操作并下一个（nextCondition）`：首开 A → 下一个 B → 下一个仍为 B（跳过 A），「下一个」消失；
  - `Action 触发 input-table 增行`：1 行 → 2 行；
  - input-table 页 `跨层 Action 增行`：Dialog 里点「新增」→ 1 行 → 2 行。

## 4. 浏览器双站对比（强制证据）

**工具**：Playwright Chromium headless。

**站点**：Amis 文档站 `http://localhost:8888/zh-CN/components/action` vs Vamis 文档站 `http://127.0.0.1:5173/components/action`。

**配置（2×2×2 = 8 会话）**：
- 桌面 `desktop`：1350×1000；移动 `mobile`：375×812（两站都固定桌面渲染：Amis `amis-viewMode=pc` / Vamis `vamis-doc-viewport=desktop`，只缩视口量响应式；Vamis 375 下文档宿主把左栏固定 16rem 导致正文 85px，为量组件本身，脚本隐藏 `aside` 并让正文占满——只改宿主 chrome，不改组件样式）。
- 浅色：Amis `amis-theme=cxd` / Vamis `vamis-theme=light`；深色：Amis `amis-theme=dark` / Vamis `vamis-theme=dark`。

**同示例 / 同数据 / 同状态（两站注入同一 schema；首例用两站文档原生「基本用法」）**：
1. `nativeInitial` / `nativeDialog`：文档首例「弹框」（`label: 弹框` + `actionType: dialog`，body「这是个简单的弹框。」）。
2. `closeByName`：page → 外层 dialog（`name: outer_dialog`）→ 内层 drawer（`name: inner_drawer`）→「关闭外层弹框」（`close: outer_dialog`）；另有「提示并关闭」（`actionType: toast` + `close: outer_dialog`）验证通用 handler 的 close。
3. `nextCondition`：`type: crud` + `data.items` 4 行（A/B/A/B）+ `source: '$items'` + 操作列「编辑」`actionType: dialog` + `nextCondition: "this.grade == 'B'"` + 弹框 form `grade` + 动作「上一个 / 下一个 / 关闭」（`visibleOn: 'this.hasNext'` / `'this.hasPrev'`）。
4. `inputTableAdd`：`type: form` + `data.table` 1 行 + `input-table` + 「Table新增一行」（`target: table` + `actionType: add`）。

**采集**：每个状态采集 `dialog` / `dialogHeader` / `dialogTitle` / `dialogBody` / `dialogFooter` / `dialogClose` / `drawer` / `drawerHeader` / `drawerTitle` / `drawerBody` / `drawerFooter` / `drawerClose` / `table` / `previewButton` 的 bounding box（x/y/w/h）与 24 项计算样式；行为记录 overlay 数量、表格行数、next 步骤输入值、console error。截图 96 张：`shots/<config>-<site>-<scenario>.png`。

### 4.1 行为结果（4 配置一致）

| 场景 | Amis 6.13.0 | Vamis |
|---|---|---|
| 按名字关混合嵌套（dialog → drawer，`close: outer_dialog`） | dialog 0 / drawer 0 | dialog 0 / drawer 0 |
| toast 动作 + `close: outer_dialog` | dialog 0 / drawer 0 | dialog 0 / drawer 0 |
| input-table `add` 行数 | 1 → 2 | 1 → 2 |
| `nextCondition: "this.grade == 'B'"` + next | A → B → **A**（忽略 `nextCondition`） | A → B → **B**（跳过不满足条件的 A，hasNext 隐藏） |
| 控制台 error | 0 | 0 |

`nextCondition` 行为差异是 Amis 6.13.0 未实现该字段的直接结果（见 §5 #1），不是 Vamis 偏差。

### 4.2 盒模型 / 计算样式结果

- **外框对齐**：Dialog 外框 4 配置全部状态 `x/y/width/height` 与 Amis 相等（桌面 `425,60,500,165` / `425,60,500,176`；375 `0,60,375,177` / `0,60,375,204`）；Drawer 外框相等（桌面 `870,0,480,1000`、375 `0,0,375,812`）；header / title / footer / 关闭钮 rect 相等；按钮（取消 / 确认 / 下一个 / 关闭）rect 全等；InputTable 行数、按钮行为一致。
- **差异汇总**（`compare.json`：4 配置 × 状态 × 角色 × 24 样式属性，共 448 条差异，0 presence 缺失；rect 差异 20 条，其余为计算样式等价 / 既有主题差异）：
  - `dialogBody` 高 6px（21→27、32→38、375 下 48→54）：Vamis 在 dialog body 保留 3px 内侧 focus glow（`styles.css` 注释明确：`margin 13/21 + padding 3px` 使视觉起点与 Amis 16/24 一致）；外层 Dialog 总高与 Amis 相等。属既有 Dialog 设计决定。
  - `dialog.rect.height` 在「弹框 + 抽屉同时打开」时差 1px（175→176 / 187→188）：Amis dialog header 被 drawer 遮罩时 `height 21`，Vamis 22；既有 Dialog / Drawer 壳差异。
  - `table.rect.width`：桌面 788 vs 762（-26）、375 203.75 vs 174.95（-28.8）：两侧表格都 `width: 100%`，差值是文档宿主正文列宽（Vamis 文档 article `px-8` 与 Amis 文档容器宽度不同），不是 InputTable 组件样式。
  - `shell-positioning-equivalent` 72 条：Amis `.cxd-Modal-content` 是 `position: relative; margin-top: 60px; margin-bottom: 16px; z-index: 2`（在 fixed `.cxd-Modal` 内），Vamis 用 `position: fixed; top: 60px; left: 50%; translate(-50%)`；`drawer` 的 `position absolute` vs `fixed`。外框 rect 相同。
  - `dialog-shell-structure` 82 条：Amis header `display:block` + 背景 / 圆角 / 边框在 header；Vamis header `display:flex` + 背景 / 圆角在 dialog content（`dialog-close` 是 `<button>`，Amis 是 `<a>`）。等价分解。
  - `zero-width-border-computed` 112 条：`border-width: 0` 的 `border-*-color` 取 currentColor vs token（不可见）。
  - `theme-token` 26 条：深色背景 / 边框 / 关闭钮色（Amis `#070d14` / `rgb(48,54,64)` vs Vamis `#182230` / `rgb(51,65,85)`），全局深色 token 既有差异。
  - `mobile-global-font-token` 40 条：375 下 Amis 16/24 vs Vamis 14/21（全局移动字号既有差异）。
  - `other` 8 条：`drawerClose display block vs flex`（4）+ 上述 1px dialog 高（4）。
  - `doc-host-width-or-primitive-skin` 40 条：预览按钮 / table 的宿主宽度与既有 Button / Table 皮肤。
- 截图证据：
  - 桌面浅：`shots/desktop-light-{amis,vamis}-{native-initial,native-dialog,close-outer,close-nested,next-crud,next-dialog,next-after,table-before,table-after}.png`
  - 桌面深：`shots/desktop-dark-*`
  - 375 浅 / 深：`shots/mobile-{light,dark}-*`
  - 文档活示例：`shots/live-action-close.png`、`live-action-next-crud.png`、`live-action-input-table.png`、`live-input-table-scope.png`

## 5. 与 Amis 的差异表（实测 + 源码依据）

| # | 项 | Amis 6.13.0 | Vamis | 源码依据 / 处理 |
|---|---|---|---|---|
| 1 | `nextCondition` 运行时 | 只在 `packages/amis-core/src/schema.ts` 声明、在 action 文档说明；运行时无消费（全仓检索只命中 schema 与示例注释） | 按文档语义实现：CRUD 行弹框补 `index` / `hasNext` / `nextIndex` / `hasPrev` / `prevIndex`；`nextCondition` 过滤 `next` 可到达的下一行（缺省 true）；`next` / `prev` 关当前层后按目标行重开弹框，`type: submit` 先提交校验；`prevIndex` 仍取相邻上一行 | Amis `schema.ts` 1192/1208、`docs/zh-CN/components/action.md` 579、`examples/components/CRUD/JumpNext.jsx`；Vamis `run.ts` `withRowNav` / `navigateOverlay`。差异已记入 action 页「和 Amis 文档的差异」 |
| 2 | `data.x` 表达式写法 | `evalExpression` 用 `with(data)`，`data.hasNext` 与 `this.hasNext` 都可用 | 公式层支持 `this.x` / `x`，不支持 `data.` 前缀；活示例统一写 `this.hasNext` / `this.grade == 'B'`（Amis 同样可用） | Amis `utils/tpl.ts evalExpression`；Vamis `expr.ts formulaData` |
| 3 | 示例级 schema | `基本用法` 同；`弹框` / `抽屉` 的 body 是带 `api` 的 form；`input-table` 的 `按钮触发新增行` 示例（3 行 + operation 删除 + api） | `基本用法` 逐字段一致；`弹框` / `抽屉` 用静态文案（既有简化，字段名 / 结构一致）；input-table 两段逐字段镜像；新增 `按名字关闭祖先浮层` / `操作并下一个` / `Action 触发 input-table 增行` / `跨层 Action 增行` 为 Vamis 活示例（Amis 文档无对应活示例） | 写入 action / input-table 页「和 Amis 文档的差异」 |
| 4 | Dialog body 高度 / 起点 | body 高 21（文本）/ 32（输入框），`padding:0`、margin 16/24 | body 高 +6px，`padding: 3px 24px`、margin 13/21（3px 焦点环内衬），Dialog 总高相等 | Vamis `styles.css` `[data-vamis-overlay-body='dialog']` 注释；既有 Dialog 设计决定，非本任务引入 |
| 5 | Dialog 壳分解 | `.cxd-Modal-content` relative + margin-top 60 / z-index 2；header block + 背景圆角；close 为 `<a>` | fixed top 60 + translate(-50%) + z-index 1400；header flex、背景在 content；close 为 `<button>` | Vamis `OverlayHost.vue` / `styles.css`；外框 rect 全等 |
| 6 | 深色 / 375 全局 token | 深色 `#070d14` / `rgb(48,54,64)`；375 字号 16/24 | 深色 `#182230` / `rgb(51,65,85)`；375 字号 14/21 | 既有全局主题 / 移动字号差异（见 drawer / 其它验证规格），不在本任务修 |
| 7 | 文档宿主宽度 | Amis 文档正文列宽使表格 788 / 203.75 | Vamis 文档正文列宽使表格 762 / 174.95（均 `width:100%`） | 宿主布局差异；375 下 Vamis 文档左栏固定 16rem 使预览列宽 0，验证脚本隐藏文档 `aside` 后测量 |
| 8 | toast 关闭 | Amis `Dialog.handleAction` 兜底分支：`onAction(...close:false)` 后按 `action.close` 关层 | 同一语义：`runAction` 在通用 handler 成功后 `closeAfterAction`（`scoped.close` → `overlay.closeByKey`），`toast` 仍正常提示 | Amis `Dialog.tsx` 1126-1140；Vamis `run.ts` `CLOSE_MANAGED_ACTIONS` / `closeAfterAction`；双站行为一致 |

## 6. 边界与风险

- 关闭动作在 `actionType` 属于自己管 close 的集合时不重复关；`closeDialog` / `closeDrawer` 仍只认 `componentId`（对齐 Amis `CloseDialogAction` / `CloseDrawerAction`），不把 `componentName` 当目标。
- `close: 'name1,name2'` 的 `name` 同时匹配 `name` / `id`（对齐 Amis `getComponentByName`）；逗号在 `${}` 内不切分（`splitTarget`）。
- `nextCondition` 只对 CRUD 行上下文（`rowNav`）生效；普通按钮打开的 dialog 不写 `hasNext` 等字段（对齐 Amis CRUD 之外不注入）。
- `prevIndex` 取相邻上一行（不套 `nextCondition`，与 Amis `prevIndex: idx - 1` 一致）。
- `next` / `prev` 重开时保留原 `dialog` / `drawer` schema、`nextCondition` 与 `action.data` 映射；`type: submit` 校验 / 提交失败留在当前行。
- 未重跑 `pnpm compare --page action`（验收强制项为双站浏览器实测，已完成；避免污染共享 compare 报告）。
- 工作区并行任务 WIP 已在本轮前合入 / 清理；本任务只提交上表文件（见 git log）。
