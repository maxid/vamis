# 事件动作设计

> 状态：**进行中 95%** · 控制流恢复与可视化面板余项未齐 · 对应站点：`/concepts/event-action` · 源码：[website/src/concepts/event-action.md](../../../website/src/concepts/event-action.md)

## 0. 设计结论

事件动作是 Vamis 的**命令式交互总线**：`onEvent` 绑定事件→动作，动作按顺序执行，支持请求、弹窗、跳转、组件状态、数据、广播、JS、控制流。设计核心是执行顺序/中断/异步/上下文。

## 1. 边界与优先级

1. **顺序**：actions 数组串行；前一个失败/中止，后续不执行。
2. **确认**：`confirm`/`confirmText` 在后续动作前；取消即停。
3. **阻止**：事件对象 `preventDefault` 阻止默认/后续。
4. **异步**：请求/弹窗/等待必须 await；不能 fire-and-forget。
5. **上下文**：事件 data + 当前域 + 响应；`__rendererData` 只补当前 name。
6. **控制流**：条件/循环/并行/排他要有明确终止。
7. **安全**：自定义 JS 只在受控事件动作（受 `env.trusted` 门控）；模板 raw 不在此列。AI/Pro 生成的不可信候选禁用 trusted 脚本模式、任意 JS 与原始 HTML（AI §6.1）。
8. **事件与专有动作能力真源（CC §3/§6.3、AI §3）**：已迁移组件的 `eventName`、标签键与 `dataSchema`（事件上下文结构）来自组件旁契约（如 `ACTION_CONTRACT.events`），专有动作契约（`ComponentActionContract`）只声明组件专有动作，全局通用动作继续由动作系统/动作注册表提供（组件专有动作空列表不能隐藏通用动作）。编辑器事件菜单、YAML/JSON 补全（`schema-completions.ts`）、校验器与 AI 工具查询应从**同一契约解析结果**派生，宿主显式 `[]` 表示不接管/不提供该类能力、不被通用回退重新填充（CC §7.1、AI §3）。现状只有 Button/Action 事件完成契约迁移；其他组件仍分散在 editor `event-actions.ts` 与 core `schema-type-catalogs.ts`（典型漂移：补全目录给 `crud` 写 `quickEditSuccess`，而 `CRUD.vue` 只派发 `quickSaveItemSucc`/`quickSaveSucc` 等，见 [CRUD 设计](../component/display/crud.md) §3.3）。
9. **事件名与键不翻译、`dataSchema` 语义（CC-D5、§8）**：`eventName`、`actionType`、`onEvent` 键、`dataSchema` 字段名不随语言改变；`eventLabel`/`description`/`dataSchema` 标题用翻译键在展示副本上本地化，旧宿主字符串配置保持兼容。契约声明了事件也不自动给组件面板添加事件页（面板显式放 `event-editor` 才显示）。
10. **权限与预览副作用边界（AI §1.2/§6.1、Pro §5）**：`preventDefault`、`confirmText`/`confirm`、按钮显隐/`disabledOn` 与宿主 `env` 检查都只是交互控制，**不等于授权**；`env.trusted` 或组件显隐单独也都不是完整隔离机制。真实写操作须由授权用户在受控环境确认并由服务端重新鉴权；未绑定操作不能生成可点击的假接口或假成功通知。AI 生成/预览在独立模拟环境挂载并回放场景时，宿主执行边界拦截未批准的 HTTP/WebSocket/外部导航/下载请求（直接拒绝、不回落真实网络），回放中**渲染占位、错误目标、重复写请求均判失败**，没有异常日志不代表流程正确。
11. **动作结果输出与单次执行结局（通用收口已落地）**：所有动作节点均可声明 `outputVar`，由 `runAction` 统一收口写入 `event.data[outputVar]`（动作自身已写则不重复覆盖；未自带输出写入的动作用 handler 返回结果，返回 `undefined` 时写 `true`）。既有动作默认键与结构保持不变：`ajax` 默认 `responseResult`（含 `responseData`/`responseStatus`/`responseMsg` 并平铺响应字段与 `responseData` 到 `event.data`）、`validate` 默认 `validateResult`、`submit` 默认 `submitResult`（`{error, payload[, errors]}`）、`validateFormItem` 默认 `validateFormItemResult`（`{error, value}`）、`dialog` 默认 `dialogResponse` 与 `drawer` 默认 `drawerResponse`（`{confirmed, value}`）。`runAction` 对外仍返回 `Promise<boolean>`；`runActionWithOutcome(action, ctx)` 返回 `{ ok, outcome: 'ok' | 'skipped' | 'failed', cancelled?, errorInfo? }`（`ok` 等价于 `outcome === 'ok'`），基于每次调用独立的局部执行帧（并发调用互不污染），把「`expression`/可见性跳过、确认取消（`cancelled: true`）」与「抛错/前置 `required` 校验失败/序列内 ajax 失败（`failed`）」区分开。
12. **串行序列 `sequence` 与失败收口（已落地）**：`actionType: 'sequence'` 支持 `children`（数组，缺省回退 `actions` 别名，同时存在时 `children` 优先）、`stopOnError`（默认 `true`）、`notifyOnError`（默认 `true`）、`onError`（动作数组）与通用 `expression`/`outputVar`。子动作 `skipped`/`ok` 继续，`cancelled` 或显式 `stop`/`break` 终止序列但不误报为业务失败；子动作 `failed`（含 `ajax` `silent` 失败与 `validate` 失败，子节点 `ignoreError` 除外）默认立即终止后续子动作，`stopOnError: false` 时写入最新 `errorInfo` 后继续后续子节点供其按 `expression`/`outputVar` 分支。序列失败只在失败 sequence 边界统一处理一次：声明 `onError` 则执行 `onError` 子链（替代默认提示，由 `onError` 自行决定是否 `stop`），否则 `notifyOnError !== false` 时仅 `env.notify('error', errorInfo.message)` 一次（`notifyOnError: false` 时完全静默），嵌套/跨 `switch` 失败不重复 toast、不打印 `console.error`；最外层 `sequence` 未由 `onError` 接管失败时置 `event.stopped` 终止外层 `runActions`。向 `event.data.errorInfo` 写入标准结构 `{ message, status?, httpStatus?, businessCode?, errorCategory?, data? }`（仅来自响应失败信封或异常属性，不附带请求原文；`businessCode` 缺省回退数值 `status`）。`switch` 包 `{ actionType: 'sequence', expression, children }` 只执行首个命中分支的多步链，未命中分支因 `expression` 跳过不误 `break`（`switch` 实现 0 修改）；`sequence` 内嵌 `parallel` 保持 `parallel` 原有并发语义并等待全部子任务完成后再继续后续串行步骤。**非 `sequence` 场景**下 `ajax` `silent` 失败、`ignoreError`、异常 `console.error` 与 `event.stopped` 历史行为完全不变。
13. **调用宿主命名处理函数 `invoke`（已落地，§5 / §11.5 / §11.6）**：Schema 写 `{ actionType: 'invoke', handler: '<名称>', input: { ... }, outputVar: '<变量名>' }`。宿主在 JS/TS 侧通过 `registerActionHandler(name, fn)` / `unregisterActionHandler(name)`（均从 `@maxid-open/vamis-core` 根入口导出）注册全局函数引用，或通过实例级 `env.actionHandlers`（`Record<string, ActionHandlerFn>` 或 `Map<string, ActionHandlerFn>`）注入实例私有函数；**实例级优先**于全局注册表。`handler` 经 `filterTpl`/`actionBaseData` 解析后必须是普通字符串且仅作查表键，绝不编译或执行字符串代码。`input` 默认 `{}`，经 `dataMapping(input, actionBaseData)` 映射后传给函数；第二参为 `{ env, data, signal? }`，其中 `data` 是 `publicScopeData(ctx.data)` 公开数据域副本。返回结构按 §11.6 写入声明的 `outputVar`（未声明 `outputVar` 不额外写事件变量）：普通返回值 → `{ ok: true, value: 返回值, msg: '' }`；带布尔 `ok` 的对象视为信封（`ok: true` → `value` 优先取 `envelope.value` 否则取 `envelope.data`、`msg` 取字符串 `msg` 或 `''`；`ok: false` → 失败信封 `{ ok: false, value: undefined, msg, errorInfo }`）；handler 抛异常、未注册 `handler`（含空名/非字符串）均记 `outcome: 'failed'` 并同样写失败 `outputVar` 信封与局部帧 `errorInfo`，未注册提示只含 `handler` 名（i18n 键 `Action.invokeNotFound`），绝不附带 `input` 原文。失败传播：`sequence` 内由序列按 `stopOnError`/`onError`/`notifyOnError` 统一收口（`invoke` 自身不弹 toast、不置 `event.stopped`）；`sequence` 外未声明 `ignoreError: true` 时置 `event.stopped` 终止外层 `runActions`（`invoke` 自身不直接弹 toast，由调用方通过 `outputVar`/`errorInfo` 或 `onError` 决定提示）。`ActionErrorInfo` 类型与 `apiResultErrorInfo`/`exceptionErrorInfo` 从 `actions/error-info.ts` 统一导出供动作层与 `Form` 共用。
14. **通用性验收证据（已落地）**：core `__tests__/generic-flow-blackbox.test.ts`（8 项）在同一份未修改内核源码（运行前后全量源文件 SHA-256 一致）上，以纯 JSON Schema + 宿主 `fetcher`/`actionHandlers` 分别跑通「外部多步核验协议 A（字符串成功码 `code:'OK'`、`proof` 票据、`needExtraCheck` 短信/两步换证双分支、`smsKey`/`sessionSeed` 跨步传递、`domainCode` 白名单跳转）」与「单据审批链协议 B（`status:0` 信封、`riskLevel` 高风险确认框+补充复核、`lockToken` 串联、`invoke` 业务金额签名）」，覆盖各中途失败后续 API **0 调用**、确认取消不误报失败、跨协议错配不假成功对照；`__tests__/generic-flow-guard.test.ts`（3 项）锁定动作引擎与 `utils/api.ts` 零案例词、`vamis-core` 无国密依赖、`invoke`/`sequence` 源码无字符串编译。

## 2. 内容契约

- 首例必须是 click → toast；再给 confirm → ajax → reload 链。
- 必须给“取消/失败/中止”的后续动作不执行示例。
- 动作表按类别分组，标 P0/P1。
- 广播/监听器/去抖/埋点单独小节，不与基础动作混排。
- 与 Action 组件、API 类型页互链。

## 3. 实现

- [actions/run.ts](../../../packages/vamis-core/src/actions/run.ts)：动作执行/控制流。
- [actions/registry.ts](../../../packages/vamis-core/src/actions/registry.ts)：动作注册。
- [event.ts](../../../packages/vamis-core/src/actions/event.ts)：事件对象。

## 4. 缺口

- ~~动作日志/诊断与调试文档的可视化面板未接~~（已过时）：D8 诊断、`env.onDiagnostic`、动作开始/结束日志与右侧可视化 Debug 面板均已接（见 [调试设计](../extend/debug.md) 与 `debug-panel-ui.test.ts`）。
- 并行/排他/循环的失败恢复策略未统一。
- **事件/动作契约覆盖缺口（CC-06/CC-07，CC §13）**：除 Button/Action 事件外，其余组件事件仍是 editor 手写中文清单，`input-text`/`form`/`page`/`crud` 与补全目录（`TYPE_CATALOGS`）存在漂移（如 `crud` 的 `quickEditSuccess`）；组件专有 `actions` 尚未按 `ComponentActionContract` 迁入组件契约；事件 `dataSchema` 虽已可本地化，但事件配置 UI 尚未消费它做变量提示。
- **AI 动作/事件语义校验与隔离回放未实现（AI §6，AI-02/04 提案）**：`validateApplication`、作者态 JSON Pointer + 稳定错误码（`UNKNOWN_EVENT`、`MISSING_API` 等）诊断、`suggestions` 计算与隔离 Mock 回放（收集脱敏 `env.onDiagnostic`、请求记录与 UI 断言）均未实现；运行时事后 `env.onDiagnostic` 不等于生成前静态校验通过。

## 5. 验收清单（文档核对：3 / 12）

- [x] 顺序/confirm/阻止/异步边界已盘点
- [x] actions 运行时与注册表已定位
- [ ] click→toast/confirm→ajax 链可运行
- [ ] 取消/失败中止示例可复现
- [ ] 动作表 P0/P1 对齐
- [ ] 广播/JS 边界示例可运行
- [ ] 与 Action/API 互链
- [ ] 深色/移动可读

### 契约事件与 AI 动作门禁验收（CC-06 / AI-01/02，区分现状与待实现）

- [x] Button/Action `click`/`mouseenter`/`mouseleave` 事件名与 `onEvent` 键来自组件契约且中英文切换不变，真实按钮交互触发一次并携带契约声明的 `context`（CC-02/03 切片证据见 CC §13、`plugin-events.test.ts` / SDK `button-events-contract-ui.test.ts`）
- [ ] 组件专有 `actions` 契约迁移（CC-07 范围）：专有动作与全局通用动作在面板分组与回写结构上保持分离，宿主 `events: []` 不影响专有/通用 `actions`；`dataSchema` 字段与真实事件 payload 键一致，并在事件参数配置中提供受上下文约束的变量提示（不只用于下拉文案）。
- [ ] AI 动作/事件静态与运行时验收（AI §6/§9.1）：
  - 结构/语义：声明 `actionType: 'ajax'` 但无已绑定接口时返回 `MISSING_API`；引用目标组件/动作不存在、动作参数类型或事件 payload 字段与 `dataSchema` 不符时给 `error` 级诊断（稳定 `code`、作者态 JSON Pointer `file`+`path`、`component`、`message`），工具只按 `code` 分支、不解析翻译后的 `message`；`suggestions` 仅作候选提示，不自动改写 `onEvent`。
  - 权限与确认：`visibleOn` 为真或按钮可见不代表有权限；无 `order.approve` 权限策略下生成器不提供审核入口或返回权限错误；有权限时取消确认发 0 次写请求，确认只发一次目标请求且动作串行顺序不被并发重复点击打乱。
  - 隔离回放：使用固定 Mock 回放成功、失败、空列表、慢响应夹具，断言 UI 结果与请求记录，而不只断言无异常日志；回放期间把写操作伪装成「成功」toast 但无后端响应、重复发写请求、渲染出占位页或将目标写错组件，均判场景失败。
