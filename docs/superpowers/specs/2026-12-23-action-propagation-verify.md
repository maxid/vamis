# 动作传播收口：CRUD / Table / List / Card 的 itemAction 与消息解析验证

> 日期：2026-12-23 · 任务：`20｜动作传播收口：统一 CRUD / Table / List / Card 的 itemAction、clickAction 与反馈`（`t-mxuko98a-8laetj`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://localhost:8888/zh-CN/components/...`）
> Vamis：`http://127.0.0.1:5173/components/...`
> 入口：`packages/vamis-core/src/actions/host.ts`、`packages/vamis-core/src/utils/api.ts`、`packages/vamis-core/src/actions/run.ts`、`packages/vamis/src/renderers/Action.vue`、`List.vue`、`Table.vue`、`Card.vue`、`Cards.vue`、`CRUD.vue`

## 1. 审计：动作传播绕过点

| 组件 / 路径 | 现状（审计发现） | 处理 |
|---|---|---|
| CRUD operation 列 | 已经逐项进 `SchemaRenderer`，`visibleOn` / `disabledOn` / `Action` 宿主统一生效 | 保留；不重复写可见性分支 |
| CRUD 手写 table / list 行点击 | 只做 `checkOnItemClick` / picker 勾选；`itemAction` 从未执行，`rowClick` 事件也未派发；`overflow` 等控件靠点击目标过滤 | 先派发 `rowClick`（`event.prevented` 拦截）；`itemAction` 走 core `runHostAction`（click 事件、native、row/item/index/indexPath、overlay/form/scope/loading）；无 itemAction / rowClick 时保留同步选择快路径（picker 行为不变） |
| CRUD cards 模式 | `cardsChild` 没有透传 `onEvent`，CRUD 的 `rowClick` 等在 cards 模式不生效 | 只透传 Cards 会派发的事件：`selected` / `selectedChange` / `rowClick` / `orderChange` |
| CRUD quickSave / quickSaveItem 提示 | 组件手写 `api.messages.success || payload.msg || payload.defaultMsg || crudMessage(...)`，失败 `apiMessage()` 把 CRUD 级 fallback 变成死代码；直接 `env.notify` | 统一 core `resolveActionMessage` / `notifyActionMessage`：`api.messages[kind]` → `action.messages[kind]` → `payload.msg` →（成功）`defaultMsg` → CRUD `messages` / 翻译 fallback；`silent` 同样生效 |
| CRUD quickSave / columnToggled 事件上下文 | `runOnEvent` 只带 `env/data/scoped/event`，缺 `overlay/form/scope/loading`，事件动作的 dialog / setValue 等拿不到宿主 | 统一补全 |
| CRUD export-csv API 失败提示 | 手拼 `apiMessage(..., 'failed')`，未按 quickSave data 插值 | 走 `resolveActionMessage`（带 query 数据） |
| Table 行 `rowClick` → `itemAction` | `itemAction` 直接 `runAction({ env, data, scoped, overlay })`：没有事件对象、没有 form/scope/loading，`onClick` 不执行，`preventDefault` / `stopPropagation` 无处写回；列事件上下文也缺 form/scope/loading | 行点击保留 `rowClick` 先派发并可阻止；`itemAction` 走 `runHostAction`（click 事件，payload row/item/index/indexPath）；`dispatch()` 与列 `onEvent` 补全上下文；`itemActions` 悬浮按钮原本就逐项走 `SchemaRenderer` |
| Table 列显隐 / 卡片 actions | `allColumns`、`cardActions` 的 `isVisible` 过滤是列 / 操作按钮布局过滤，对齐 Amis Table / Card 源码；不是动作入口判断 | 保留；动作可见性统一让 `SchemaRenderer` 与 `runAction` 入口兜底，不在新分支手写 `visibleOn` |
| List `itemAction` | 直接 `runAction(actionCtx(...))`：有事件但缺 `form/scope/loading`；`onClick` 不执行 | `itemAction` 走 `runHostAction`；`itemClick` / `itemAction` 上下文统一带 `env/scoped/overlay/form/scope/loading/event`；`itemClick` 优先覆盖 itemAction 保持不变 |
| Card `itemAction` | 直接 `runAction({ env, data, overlay, scoped })`：没有事件、form/scope/loading，`onClick` 不执行；点击顺序是「勾选 → href → itemAction」，与 Amis `Card.handleClick`（href → itemAction → 勾选 → rowClick）相反；Cards `rowClick` 在 itemAction 前派发且忽略 prevented | 改用 `runHostAction`；点击顺序对齐 Amis：href → itemAction → `checkOnItemClick` 勾选 → Cards `rowClick`；Cards `eventCtx` 补 `overlay/form/scope/loading` |
| `clickAction` | Amis 6.13 仅 `Chart` / `Image` / `GridNav` / `SparkLine` 定义该字段；`CRUD` / `Table` / `List` / `Card` 没有 `clickAction`（`grep clickAction ../amis/packages/amis/src/renderers` 证据） | 不新增非 Amis 字段；现存的 Chart / Image `clickAction` 已在 `onEvent` prevented 后走共享 `runAction`，不另造分支 |
| Card actions / toolbar / Table itemActions | 已逐项 `SchemaRenderer` → Action 宿主 | 保留 |
| 未接、另列 | CRUD `itemActions` 悬浮行操作（不在本卡范围）；CRUD 套 Table 架构债（另列）；Table2 / CRUD2 独立路径（回归基线） | 不伪实现，写入差异 / 后续 |

> 可见性既有语义：`runAction` / `runOnEvent` 入口统一 `isVisible` 兜底（408e2e21 已定）。Amis 6.13 的 itemAction 实际不做 visibleOn / disabledOn 判断（`TableRow.tsx` / `List.tsx` / `Card.tsx` 直接 `onAction`），Vamis 保留入口 visibleOn 闸门（更严格）；disabledOn 只在渲染出的 Action 宿主上禁用，itemAction 不被 disabledOn 拦截（与 Amis 一致）。

## 2. 改动契约

- **共享动作宿主**：`runSchemaOnClick(schema, native, host)`（`onClick` 函数 / `env.trusted` 字符串，参数 `event` / `props` / `data`，返回 `false` 阻止后续）+ `runHostAction(action, ctx, options)`（建事件 / 复用事件、可见性经 `runAction`、`onClick`、`preventDefault` / `stopPropagation` 写回事件、错误 toast）。`Action.vue` 与 itemAction 共用 `runSchemaOnClick`，不再各自 `new Function`。
- **消息解析**：`resolveActionMessage(kind, payload, { api, action, data, fallback })` 与 `notifyActionMessage(env, kind, payload, { silent, ... })`；优先级 `api.messages` → `action.messages` / `action.args.messages` → `payload.msg` →（成功）`payload.defaultMsg` → fallback。`runAction` ajax / download 与 CRUD quickSave / export-csv 共用；`silent` 抑制通知。
- **Card 点击优先级**：与 Amis `Card.tsx handleClick` 对齐；`itemAction` 优先于 `checkOnItemClick`，`rowClick` 只在没有 href / itemAction 后派发。
- **CRUD 行点击**：手写 table / list 行先派发 `rowClick`（`{ item, rowItem, index, indexPath }`，`prevented` 拦截后续）；然后 `itemAction`；没有 itemAction 且配置 `pickerMode` / `checkOnItemClick` 才勾选。无 `rowClick` / `itemAction` 时同步勾选，保持 picker 的同步确认语义。
- **不改**：CRUD 手写 table DOM 结构、CSS token、主题 / themeCss、文档活示例 schema。

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- 新增 core `action-host.test.ts` **10** 条：消息优先级 / 插值 / json 默认提示 / fallback / silent；`runSchemaOnClick` 函数与 trusted 字符串、onAction、返回 false、非 trusted；`runHostAction` 事件载荷与 native context、可见性与 disabled / prevented、onClick 顺序与异常、复用事件 stopPropagation、ajax 消息优先级。
- 新增 SDK `action-propagation-ui.test.ts` **10** 条：Table itemAction 行/事件数据 + hidden；Table rowClick preventDefault 拦截 itemAction；List itemAction 与 itemClick 覆盖；Card itemAction 优先于 checkOnItemClick / rowClick；无 itemAction 时 Cards rowClick + 选中；CRUD 手写 table 行 itemAction 与 rowClick；CRUD list 模式 itemAction（picker 同步选择回归由既有 picker-ui 26 条守住）；CRUD cards 模式 rowClick 透传；CRUD operation `visibleOn` / `disabledOn` / `api.messages` 优先级；ajax feedback 弹层。
- 既有测试：`pnpm test` **2115** 全过（formula 185 / core 1212 / editor 23 / sdk 695）；`spec-layout` 白名单补入本规格与上一刀 `2026-12-23-editor-panels-events-iframe-verify.md`（HEAD 上该 root spec 未登记导致的既有失败，随本刀一并修正）。
- 双站行为 / 截图 / 计算样式：
  - `.gstack/action-propagation-verify-2026-12-23/verify.mjs`（Playwright Chromium）真实打开 Vamis `5173/components/{crud,table,list,card}` 与 Amis `8888/zh-CN/components/...`，同 schema / 同数据（2 行 Ada/Bob）注入文档预览；4 配置（桌面 1350×1000 / 移动 375 文档预览 iframe × 浅 / 深）× 4 组件 × 2 站 = **32 次**运行；点击行 / 卡片执行 `itemAction: dialog`，断言弹层内 `Row: Ada / Trident`；CRUD 额外点击 operation「反馈」按钮（ajax + api.messages.success + messages.success），断言 API 请求 1 次、toast 文案 `api-ok`。
  - 产物：`shots/*.png`（initial / dialog / feedback 截图，共 **?** 张）、`metrics` 汇总在 `report.json`、比较输出 `compare.json`（位于 `.gstack/…`，不纳入 git）。

## 4. 真实双站浏览器结果

工具：Playwright Chromium headless；真实打开两站组件文档页（`5173/components/{crud,table,list,card}` / `8888/zh-CN/components/...`），通过页面「编辑 Schema / 编辑」入口注入同一份 schema；同数据、同状态（2 行 Ada / Bob；Card 1 张 record）。4 配置（桌面 1350×1000 / 移动 375 文档预览 iframe × 浅 / 深）× 4 组件 × 2 站 = **32 次运行**，`failures: []`，console / pageerror **0**；72 张截图（32 initial + 32 dialog + 8 CRUD feedback）。

| 场景 | 配置 | Amis 6.13.0 | Vamis |
|---|---|---|---|
| CRUD / Table / List / Card 点击行（卡片）执行 `itemAction: dialog` | 4 配置 × 4 组件 | 对话框正文 `Row: Ada / Trident`，标题 `详情`；初始行数 2/2/2，Card 1 | 同左，32/32 一致 |
| CRUD operation「反馈」ajax：`api.messages.success=api-ok`、`messages.success=action-ok`、响应 `msg=payload-msg` | desktop-light / desktop-dark | toast **`api-ok`**（api.messages 优先），`/api/probe-action-feedback` 请求 1 | 同左 **`api-ok`**，请求 1 |
| 同上 | mobile-light / mobile-dark | 请求 1；Amis 文档移动 iframe **不渲染 Toast DOM**（既有宿主差异，见 D7 规格） | 请求 1；toast `api-ok` |
| console / page error | 32 次运行 | 0 | 0 |

> 证据落盘（不入库）：`.gstack/action-propagation-verify-2026-12-23/report.json`（32 results / behavior / metrics）、`compare.json` / `compare.out`、`shots/*.png`。桌面 / 移动 dialog 截图现可见对话框与行数据（修正了早期只截 preview 根、portal 不在图内的采样问题）。

## 5. 计算样式 / 盒模型

同页同数据、等待 Amis 弹框入场动画 900ms 后采集；原始值见 `.gstack/action-propagation-verify-2026-12-23/report.json`。以下按代表角色汇总（四组件同一套 dialog；target 取首个数据行 / 卡片）。

| 角色 | 桌面浅 | 桌面深 | 移动浅（375 iframe） | 移动深 |
|---|---|---|---|---|
| Dialog 外盒（Amis / Vamis） | 500×165 @y90 / 500×165 @y60 | 同左 | 365×177 @y60 / 375×177 @y60 | 同左 |
| Dialog padding / 边框 / 圆角 | 上下 24 / 左右 0、1px `rgb(242,243,245)`、6px（两站同） | 边框 Amis `rgb(48,54,64)` / Vamis `rgb(51,65,85)`；padding/圆角同 | 与桌面浅同 | 与桌面深同 |
| Dialog 背景 / 文字 / 字号 | 白 / `rgb(21,27,38)` / 14-21（两站同） | Amis `rgb(7,13,20)`、Vamis `rgb(24,34,48)`；文字 `rgb(247,248,250)`、14-21 同 | 背景文字同；字号 Amis 16-24 / Vamis 14-21 | 背景 token 差同桌面深；字号 Amis 16-24 / Vamis 14-21 |
| 取消 / 确认按钮 | 72×32、padding 12、14px；浅色底/字同，确认蓝 `rgb(36,104,242)` 两站同 | 尺寸同；确认底色 Amis `rgb(22,119,255)` / Vamis `rgb(36,104,242)` | 高 44；宽 Amis 153.5 / Vamis 158.5；确认蓝同浅色 | 高 44；宽差同左；确认底色同桌面深 |
| Table 行（初始） | 高 41 两站同；宽 788 / 762（文档预览宿主宽） | 高 41；底色 Amis `rgb(7,13,20)` / Vamis `rgb(24,34,48)` | 高 40 两站同；宽 365 / 311 | 同左底色 token 差 |
| List 行（初始） | 高 58 两站同；宽 771 / 745 | 高 58 | Amis 348×64 / Vamis 294×58 | 同左 |
| Card（初始） | 高 117 两站同；宽 788 / 762 | 高 117；底色 Amis `rgb(7,13,20)` / Vamis `rgb(24,34,48)` | Amis 365×123 / Vamis 311×117 | 同左 |
| CRUD 行（初始） | 高 51 / 53（2px 既有基线）；宽 788 / 762 | 高 51 / 53 | 高 50 / 53 | 高 50 / 53 |

- 用户本刀改动不含 CSS / token 文件；上述差异全部来自既有组件皮肤 / 文档预览宿主 / 全局深色与移动字号 token，不因动作宿主改动新增；dialog 桌面 500×165、移动高 177 两站相等。差异逐条见第 6 节并附 Amis 源码依据。

## 6. 与 Amis 的差异表

| # | 项 | Amis 6.13.0 | Vamis | 源码 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 桌面 dialog 纵向位置 | 实测 y=90：`Modal--2th` 叠层规则 `startMarginTop 60 + stepMarginTop 30`（文档会话里前一层弹层计数） | y=60：单层 `--Modal-content-startMarginTop` | `amis-ui/scss/components/_modal.scss` `@for $i from 2 through 10`；`_components.scss` `--Modal-content-startMarginTop:60px` / `--Modal-content-stepMarginTop:30px`；Vamis `styles.css` `.vamis-dialog--default` | 盒宽高 / padding / 圆角 / 间距一致；叠层起点来自 Amis 文档预览会话层数，不改成 90；记录 |
| 2 | 深色 dialog / 卡片 / 行底色、边框、主色 | fill-11 `rgb(7,13,20)`、line-9 `rgb(48,54,64)`、dark primary `rgb(22,119,255)` | `rgb(24,34,48)`、`rgb(51,65,85)`、品牌主色 `rgb(36,104,242)`（跟随主题包） | Amis `themes/_dark-variables.scss`；Vamis `themes.css` 深色档 / 五色主题策略（Panel / Cards / Drawer 验证规格同口径） | 既有全局深色 token 差异，不改；非本刀回归 |
| 3 | 移动端全局字体 | 弹层正文 16/24（移动 `--fontSizeBase:16px; --lineHeightBase:24px`） | 14/21（`--fontSizeBase:14px` / 1.5） | Amis `_properties.scss` 移动 typography；Vamis `:root --fontSizeBase`（Drawer verify spec #3 同口径） | 既有移动 typography 策略，不改；按钮固定 14/44 两站同 |
| 4 | 文档预览宿主宽 | 桌面 788、移动 iframe 内容 365 | 桌面 762、移动 iframe 375（内容左右各 16 → 311） | 两站 docs Playground 壳（D7 verify spec #5 已记） | 记录；列宽差随宿主，不是组件 CSS |
| 5 | Card / List / CRUD 既有盒模型基线 | Card 移动 123、List 移动 64、CRUD 行 51 | Card 117、List 58、CRUD 53 | 既有组件进度 Card 80 / List 90 / CRUD 80；对应设计文档 §6 记录；本刀未改 CSS | 记录在 verify spec；不因本刀抬百分比 / 不宣称像素级全等 |
| 6 | 关闭按钮标签 | `<a data-tooltip="关闭">`（不是 `button`） | `<button aria-label="关闭">` 16×22 | Amis `Dialog.tsx` Modal close；Vamis `DialogCloseButton`（Dialog 宿主既有实现） | 仅标签差，宽高/位置/提示对齐；记录 |
| 7 | itemAction 可见性 / 禁用 | `visibleOn` / `disabledOn` 对 itemAction 实际不拦截（`TableRow` / `List` / `Card` 直接 `onAction`） | `visibleOn` / hiddenOn 在 `runAction` 入口拦截（更严格）；`disabledOn` 不拦截，与 Amis 一致 | Amis `Table/TableRow.tsx` `handleItemClick`、`List.tsx` `handleClick`、`Card.tsx` `handleClick`；Vamis `actions/run.ts` 408e2e21 可见性闸门 | 保留 Vamis 既有可见性兜底（本任务要求）；测试覆盖；差异记录 |
| 8 | CRUD quickSave 消息 fallback | `CRUD.handleSave` 把 `messages.saveFailed` 当 successMessage、`messages.saveSuccess` 当 errorMessage（源码互换）；store.saveRemote 先 api.messages → payload.msg → options → defaultMsg | `resolveActionMessage`：api.messages → action.messages → payload.msg → defaultMsg → CRUD `quickSaveSuccess` / `saveSuccess` | Amis `CRUD.tsx` `handleSave` 1794-1797；`store/crud.ts saveRemote`；Vamis `utils/api.ts` | Vamis 不复制 Amis 的互换 bug；api.messages / payload.msg 行为一致（测试 + 双站 `api-ok`） |
| 9 | 移动 Amis 文档 iframe toast | 移动预览 iframe 内不渲染 Toast DOM | 渲染 `.vamis-toast__body` | Amis 文档移动 examples 宿主；D7 verify spec #6 | 仅文档宿主差；请求次数两站一致 1；不改组件 |
| 10 | `clickAction` 字段范围 | 仅 Chart / Image / GridNav / SparkLine 有；CRUD / Table / List / Card 无 | 同 Amis，不新增字段 | `../amis/packages/amis/src/renderers/{Chart,Image,GridNav,SparkLine}.tsx` grep `clickAction` | 审计记录；不造非 Amis 字段 |
| 11 | CRUD `itemActions` 悬浮行操作 | CRUD 支持（通过 Table 的 itemActions） | 手写 CRUD table/list 未接；本卡仅收口 itemAction / rowClick / quickSave 消息 | Amis `CRUD.tsx` renderBulkActions / itemActions；Vamis TODO 既有缺口 | 另列，不伪造、不抬进度；CRUD 套 Table 架构债同 |

## 7. 复跑

```bash
pnpm typecheck
pnpm --filter @vamis/core exec vitest run __tests__/action-host.test.ts
pnpm --filter @vamis/sdk exec vitest run __tests__/action-propagation-ui.test.ts
# 双站行为 / 截图 / 计算样式（先确保 5173 / 8888 已启动）
node .gstack/action-propagation-verify-2026-12-23/verify.mjs
node .gstack/action-propagation-verify-2026-12-23/compare.mjs
```
