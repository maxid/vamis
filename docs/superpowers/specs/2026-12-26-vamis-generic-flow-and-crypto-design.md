# 通用动作流编排与数据变换扩展设计规范（含密码算法积木）

- 日期：2026-12-26
- 状态：**已定稿并获批准实施（2026-12-26 用户评审通过，§11 八项按推荐方案拍板定稿）；§9.5 通用运行时原语、请求/响应拦截器、`@maxid-open/vamis-crypto`（SM2/SM3/SM4）与通用 `slider-verify`、`App` `pages[].bare` 已全部实现并验收落地**（可作为现有 API 使用）。§9.6 预置模板与 §9.4 文档站示例仍以后续执行进度为准；实际逐项勾选与证据以[执行计划](../plans/2026-12-26-vamis-pro-execution-plan.md) §9.5～§9.6、§9.4 为唯一真源。
- 范围：在 `vamis-core` 与通用渲染层补齐**与业务无关**的多步异步动作编排、跨步骤结果传递、通用请求/响应拦截与宿主函数注册调用能力；在独立可选纯函数模块中提供通用密码算法积木；用明确标注的「资料性消费示例」说明如何在不改内核的前提下组合出多 API 认证、首次改密、多分支交互与含国密的敏感数据加密。
- 基线与关联：[Pro 企业后台设计规范](2026-12-26-vamis-pro-design.md)、[AI 前端生成规范](2026-12-26-vamis-ai-frontend-authoring-design.md)、[API 类型设计](../../design/types/api.md)、[事件动作概念](../../design/concepts/event-action.md)、[组件契约单一真源](2026-12-25-vamis-component-contract-single-source.md)。
- 阅读约定：**§1～§9 为规范性通用契约（Normative）**，约束未来通用层实现；**§10 为资料性消费示例（Informative）**，其中的接口路径、字段名、分支条件只属于示例业务方，**不得**作为通用层契约或写入内核代码；**§11 为用户已拍板的定稿决策记录**。执行进度与后续 checklist 真源在[Vamis Pro 执行计划 §9.5～§9.6](../plans/2026-12-26-vamis-pro-execution-plan.md)（由用户批准的持久自动任务按依赖顺序推进并勾选）。

---

## 1. 目标、分层与反定制化红线

### 1.1 目标

企业系统（如统一身份门户、审批中台、订单系统、外部开放接口对接）常有两类共性需求：

1. **多次异步 API 串联与多分支交互**：先调接口 A 拿票据/公钥，再经外部验证拿凭证，再调接口 B 预检，按响应字段进入不同后续分支（例如短信确认、补充资料、确认冲突、修改初始状态），最后连续调用若干接口完成事务并跳转。中途任一步失败需要可预测的终止、重试与提示，不能出现「条件跳过被误判为失败中断」或「静默失败后继续执行后续 API」。
2. **敏感数据保护（含国密）**：对请求中的指定字段或整体报文做非对称加密（RSA / 国密 SM2）、摘要与完整性校验（SM3 / HMAC-SM3）、对称加密（AES / 国密 SM4），要求密钥不入 Schema、原文不被二次加密、日志与调试不泄露明文，且算法实现不强行膨胀所有用户的运行时包体积。

本规范为这两类需求提供**通用基础原语**，使任何业务场景都能通过 **Schema JSON 声明 + 宿主注册的命名函数/拦截器**组合完成，而内核不需要知道业务名称。

### 1.2 三层职责分离（谁负责什么、谁不负责什么）

| 层级 | 位置 | 负责 | 不负责（禁止越界） |
|---|---|---|---|
| **通用运行时原语层** | `packages/vamis-core`（动作引擎、请求管线、脱敏注册表）与 `packages/vamis`（通用表单项、按钮倒计时） | 顺序/并行/条件/循环执行动作；动作结果按变量名写入上下文；按条件分流与短路；请求/响应拦截函数按序调用；通用值表单项承载票据字符串；倒计时按数据求值；宿主命名处理函数查表调用 | 不知道什么叫「登录」「密码」「短信」「首登改密」「互踢」；不包含任何后端接口路径、`userType` 解析或业务分支；不包含任何固定国密报文封装格式 |
| **纯算法积木层** | 独立纯函数模块（建议独立包 `@maxid-open/vamis-crypto`，见 §8） | SM2 / SM3 / SM4 / RSA / AES 的纯计算（输入文本/字节与密钥参数，输出密文/摘要字符串）；编码转换（hex / base64 / utf8） | 不发 HTTP 请求、不读 Scope/DOM、不缓存公钥或密钥、不做 URL 匹配、不认识任何字段名 |
| **业务集成与消费模板层** | 宿主业务项目的 TS 集成代码与 Schema JSON；可选地由 `vamis-pro` 的**通用预置 Schema 模板**提供插槽骨架 | 决定接口 URL、字段映射、分支条件表达式、重试与确认策略、调用哪个算法函数、公钥/会话密钥生命周期管理、跳转白名单映射 | 不修改通用内核源码；不要求内核为特定后端新增 `if (protocol === ...)` 分支 |

### 1.3 反定制化硬红线

1. **通用内核与通用渲染器禁止出现案例专属词**：通用动作引擎与请求管线源码中不得出现 `passport`、`simpleLogin`、`ckey`、`firstFlag`、`existOtherToken`、`mfaToken` 等业务/案例专属标识。算法名称字符串（如 `'sm2'`）只允许出现在**纯算法积木模块或其可选适配器**中，且只作为算法查表键。
2. **禁止按后端或厂商硬编码分支**：在通用原语和 `vamis-pro` 模板/模式代码中，不得出现 `if (protocol === '...')`、`if (vendor === ...)`、`if (backend === ...)` 之类定制分流；所有分流必须来自 Schema 中的通用 `expression` / `switch` 条件表达式或数据映射。
3. **禁止把密钥/私钥写进 Schema**：Schema JSON 只携带公钥引用、非敏感的变量名或模板参数；私钥、固定对称密钥不得出现在 Schema、模板常量或前端 `localStorage` 默认存储方案中。
4. **禁止以「回调」名义引入字符串代码执行**：所有「API 响应后执行」的逻辑只能是声明式 `actions` 子数组或宿主通过函数注册表预先注入的函数引用；**不得**新增把字符串传给 `new Function` / `eval` 的回调配置项（既有的 `trusted` 脚本兼容行为保持原样、不扩大）。

### 1.4 向后兼容底线（保护现有全部测试与宿主行为）

1. `defaultFetcher`、`requestAdaptor` 的单接口兼容行为、`runActions` 顶层数组的默认遍历与 `event.stopped` 语义、`runAction` 对外 `Promise<boolean>` 返回签名**保持不变**。
2. 现有已实现 `outputVar` 的 5 类动作（`validate`、`ajax`、`dialog`、`drawer`、`validateFormItem`）的**默认变量名和写入值结构保持不变**（例如 `ajax` 仍默认写 `responseResult` 且含 `responseData`/`responseStatus`/`responseMsg`），仅把内部写入动作收口到同一个内部辅助函数并防重复写入（见 §2）。
3. 新的失败短路/不重复提示语义只在**新增的 `sequence` 动作或显式声明 `errorPolicy` 的节点**内生效；存量顶层 `actions` 在宿主未声明新选项时行为与当前版本逐字节一致。
4. 本设计不提前上调任何组件 Amis 对齐百分比；组件契约文档（`docs/design/`）中的「当前状态」仍按实施落地证据更新，不因本设计文档先行而改写。

---

## 2. 通用动作结果收口（统一 `outputVar` 机制）

### 2.1 现状问题（已核源码）

当前 `packages/vamis-core/src/actions/run.ts` 中，`outputVar` 被分散实现了 5 次：

- `validate`（`run.ts:551` 附近）：默认键 `${action.actionType || 'validate'}Result`；
- `ajax`（`run.ts:880-888`）：通过 `ctx.event.setData({ ...responseObject, responseData, [outputVar || 'responseResult']: { ...responseObject, responseData, responseStatus, responseMsg } })` 写入；
- `dialog` / `drawer`（`run.ts:1072`、`1092` 附近）：分别写 `dialogResponse` / `drawerResponse`；
- `validateFormItem`（`run.ts:1182` 附近）：默认键 `validateFormItemResult`。

结果是新写一个动作或复用动作时，下游无法用一个统一规则读取上一步输出。

### 2.2 规范约定

1. **统一内部写入函数**：在动作模块内提供单一内部函数 `writeActionOutput(ctx, action, value)`：若 `action.outputVar` 为非空字符串，则将结果对象写入 `ctx.event.data[outputVar]`（同时兼容 `ctx.event.setData({ [outputVar]: value })`，确保事件快照与后续动作 `actionBaseData` 均可见——`actionBaseData` 在 `run.ts:103-106` 会合并 `ctx.event.data`）。
2. **`runAction` 统一接管非既有动作的输出**：在 `runAction` 执行完 handler 后，若动作声明了 `outputVar` 且该动作未自行通过标记写过输出，则由 `runAction` 统一调用 `writeActionOutput` 写入该动作的规范返回结果。这样**任何新注册动作（含宿主自定义动作、`invoke` 等）天然支持 `outputVar`**。
3. **既有 5 类动作兼容**：这 5 类动作改由同一个 `writeActionOutput` helper 写入原默认键与原值结构，并打上「本次已写入」的局部标记，`runAction` 不再二次覆盖。
4. **后续动作参数读取**：下游动作继续通过 `dataMapping`（`actionBaseData` 合并了 `ctx.event.data`）或 `api.data` 中的 `${变量名.字段}` 读取结果；`api.data` 的映射目标字段名完全由业务方决定。

---

## 3. 通用执行控制流：`sequence`、多步分支与严格失败策略

### 3.1 为什么现有 `runAction` 布尔返回不足以直接判断失败（源码细节约束）

核对 `run.ts` 当前实现存在两个容易踩坑的事实：

- `expression` 条件不满足时 `runAction` 在 `run.ts:411` 提前 `return false`（这是「跳过」，不是失败）；
- `ajax` 在 `silent: true` 或 `options.silent === true` 且业务失败时（`run.ts:893-897`）不发通知、不 throw、直接 `return`（对应 `runAction` 末尾 `return true`），并且**不会设置 `event.stopped`**；非静默失败虽然会 catch 并置 `event.stopped`，但也会执行 `console.error(...)`。

因此，如果直接用 `if (!(await runAction(child, ctx))) break` 实现串行容器，会把「被条件跳过」误判成失败而中断整条链。规范必须显式区分三态。

### 3.2 内部执行结局模型（`ActionOutcome`）

在不改变 `runAction` 对外返回 `Promise<boolean>` 的前提下，为每次 `runAction` 调用维护**当次局部执行结局**：

- 类型：`'ok' | 'skipped' | 'failed'`。
- 实现约束：`sequence` 在执行每个子动作前在局部执行帧（非 Vue 响应式、非持久全局污染）中创建结局槽，调用 `runAction` 后读取该槽结局；`runAction` 内部在以下路径设置结局：
  - `expression` 为假或可见性闸门拦截（`isVisible` 为 false）返回 `false` → `'skipped'`；
  - handler 抛错进入 catch（无论 `ignoreError` 与否）→ `'failed'`；
  - handler 显式返回 `false` 表示执行未生效（如 `confirmDialog` 取消、`action.stopPropagation` 显式停止语义）→ 由实现统一映射（规范要求：`sequence` 默认把显式 `stop`/`break` 视为终止整个外层循环序列并向上传递终止信号，不误报为业务失败）。
- 对 `ajax` 静默失败的修正（向后兼容处理）：在 `sequence` 内部执行 `ajax` 时，若返回信封失败且当前节点未显式声明 `ignoreError: true`，即使配置了 `silent`，也记入 `'failed'`（可通过让 `sequence` 在调用 `ajax` 子动作时内部注入一个仅供序列判断的结果状态标记实现，**不改动非 `sequence` 场景下 `silent` 的历史表现**）。

### 3.3 新动作：`actionType: 'sequence'`（串行容器）

Schema 形态（纯 JSON）：

```json
{
  "actionType": "sequence",
  "children": [ /* 动作节点数组 */ ],
  "stopOnError": true,
  "outputVar": "seqResult"
}
```

规则：

1. `children`（或别名 `actions`，两者同时存在时 `children` 优先）必须是动作对象数组；为空数组时视为成功空操作（`ok`）。
2. 按顺序 `await` 执行子动作，每个子动作前检查终止条件：
   - 子动作结局为 `skipped`：继续下一个子动作；
   - 子动作结局为 `ok`：继续；若子动作显式携带 `break`/`stop` 终止信号，则终止当前 `sequence` 并正常向上返回；
   - 子动作结局为 `failed`：当 `stopOnError !== false`（默认）时**立即停止后续所有子动作**（绝不把失败节点之后的 API 继续发出），本 `sequence` 结局记为 `failed`；当 `stopOnError === false` 时记录失败并继续后续节点（由后续节点用 `expression` 读取失败节点的 `outputVar` 决定分支）。
3. `sequence` 自身作为通用动作，支持所有动作共有的 `expression`、`outputVar`、`if`/`condition` 之外的既有动作属性；因为它是一个标准动作，**现有 `switch` 无需修改实现即可直接组合**（见 §3.4）。
4. 错误反馈聚合（避免 N 层 toast）：在 `sequence` 内，当子动作因失败即将终止序列时，`sequence` 通过局部执行帧抑制子动作在 `ajax` 内发出的**即时重复通知与 `console.error`**，改为在序列终止时统一处理一次：
   - 若序列节点声明了 `onError`（动作对象数组）：把失败上下文写入事件数据（含 `errorInfo`，见 §3.5）后顺序执行 `onError` 子动作，由业务方决定提示、重试或回退；
   - 若未声明 `onError` 且 `notifyOnError !== false`（默认 `true`）：仅调用一次 `ctx.env.notify('error', 错误消息)`，不打印 `console.error` 噪音；
   - `notifyOnError: false` 时完全静默失败终止（仅保留 `outputVar`/`errorInfo` 供上层判断）。

### 3.4 与现有 `switch` 和 `parallel` 的无缝组合（`switch` 本体 0 修改）

核对 `run.ts:1392-1397` 现有 `switch` 实现：

```ts
for (const branch of action.children || []) {
  if (branch.expression == null) continue
  if (await runAction(branch, ctx)) break
}
```

由于 `switch` 的分支项本身传入 `runAction(branch, ctx)` 执行，而 §3.3 的 `sequence` 就是一个标准动作且通用支持 `expression` 属性，因此**多步条件分支直接写成 `switch` 包 `sequence` 即可，不需要改动 `switch` 的现有代码与测试**：

```json
{
  "actionType": "switch",
  "children": [
    {
      "actionType": "sequence",
      "expression": "pre.enable === true",
      "children": [ /* 分支一的多步动作 */ ]
    },
    {
      "actionType": "sequence",
      "expression": "pre.enable !== true",
      "children": [ /* 分支二的多步动作 */ ]
    }
  ]
}
```

规范实施时须为「`switch` → `sequence` 分支只命中执行一个分支」补回归测试，确保 `sequence` 返回给 `switch` 的布尔值语义使已执行的分支令 `switch` 停止后续分支（未被 `expression` 选中的分支由 `switch` 外层跳过，不误触发 `break` 逻辑）。`parallel`（`run.ts:1398`，`Promise.all` 并发执行 `children`）保持现有语义；在 `sequence` 内嵌套 `parallel` 即可表达「串行主链中的并行子任务组」。

### 3.5 统一 `errorInfo` 结构（供失败分支表达式读取）

当 `sequence` 捕获到子动作失败时，向事件上下文写入标准 `errorInfo` 对象（不含未脱敏 HTML、不含凭据）：

```ts
interface ActionErrorInfo {
  message: string            // 可展示错误消息
  status?: number            // 业务信封状态码（若有）
  httpStatus?: number        // HTTP 状态（若 fetcher 提供）
  businessCode?: string | number
  errorCategory?: string     // 如 network / timeout / business_error / forbidden
  data?: unknown             // 业务失败信封中的 data 对象副本（如后端返回的剩余次数/锁定标记）
}
```

后续动作可用 `expression`（如 `errorInfo.businessCode === 409` 或 `errorInfo.data.code === 'LOCKED'`）做精确分支。`errorInfo.data` 来源于 `requestApi` 的失败 `ApiResult`；为拿到失败信封，`ajax` 在抛出错误前把本次 `result.payload`/`result.data` 挂到内部错误上下文字段（非把密码等请求原文附上去），供 `sequence` 提取。

---

## 4. 表单事件数据契约增量（`Form`）

`Form` 现有成功事件 `submitSucc` 已通过 `emitFormEvent('submitSucc', { result: result.data })` 把业务 `data` 传给事件上下文（`Form.vue:887`）。失败事件当前在 `Form.vue:907` 只传 `{ error }`（`Error` 实例），丢失了业务失败码和 `data`。

规范做**非破坏增量**：

1. `submitFail` 事件的 `extra` 增量补充以下可序列化字段（保留原 `error` 字段不变）：
   - `result` / `responseData`：业务失败响应中的 `data` 字段副本（若响应未返回 data 则为 `{}`）；
   - `responseStatus`：归一化协议状态码（非成功状态）；
   - `responseMsg`：响应消息字符串；
   - `errorInfo`：与 §3.5 同构的 `ActionErrorInfo`。
2. 这样失败分支同样能写在 `Form.onEvent.submitFail.actions` 里（例如后端返回「账号已锁定，剩余 0 次」或「需二次校验」业务码时用 `expression` 分支处理），不必强迫所有失败都依赖 `ajax` 按钮触发。
3. 不改动 `Form.submit` 的返回值 `Promise<boolean>`、`redirect` 语义和成功/失败 `closeDialog` 规则。

---

## 5. 通用宿主命名处理函数调用动作（`invoke`）

### 5.1 设计意图

多步流程中常需要在两次 API 之间做一步**宿主提供的纯计算**（例如用算法函数加密、解码 token 片段、转换数据格式、生成幂等键）。这一步不应写进内核，也不允许在 Schema 中写 JS 字符串。

Vamis 已有成熟先例 `registerValuePipe(name, fn)`（`packages/vamis-core/src/utils/value-pipe.ts`）：宿主在 JS 中注册命名函数，Schema 里写名字字符串，查表执行，不需要 `env.trusted`，不编译字符串。本规范沿用同一思想扩展为**通用动作调用**。

### 5.2 注册接口与 Schema 形态

- 实例级注册（推荐，避免多宿主冲突）：`env.actionHandlers?: Record<string, ActionHandlerFn>`（或 `Map<string, ActionHandlerFn>`）。
- 全局注册表（供插件/跨实例共享复用）：导出 `registerActionHandler(name: string, fn: ActionHandlerFn): void`、`unregisterActionHandler(name: string): void`。
- `ActionHandlerFn` 签名：

```ts
type ActionHandlerFn = (
  input: PlainObject,                 // 已按 action.input 经 dataMapping 映射解析后的纯对象
  ctx: { env: RendererEnv; data: PlainObject; signal?: AbortSignal }
) => unknown | Promise<unknown>       // 返回值由 runAction 统一写入 outputVar（或包装为结果对象）
```

- Schema 形态：

```json
{
  "actionType": "invoke",
  "handler": "myHostComputeName",
  "input": { "text": "${rawValue}", "publicKey": "${pk.publicKey}" },
  "outputVar": "computed"
}
```

### 5.3 执行规则

1. 查找顺序：先查 `ctx.env.actionHandlers`（实例级优先），再查全局 `registerActionHandler` 注册表；查不到时不执行字符串编译，按失败结局记入 `'failed'`，错误消息指出未注册的 `handler` 名（可定位但不含敏感 `input` 原文）。
2. `handler` 名称本身经 `filterTpl`/`actionBaseData` 解析后必须是普通字符串，且**只允许作为查表键**，绝不传入 `eval`/`new Function`。
3. `input` 默认 `{}`，经 `dataMapping(action.input, actionBaseData(action, ctx))` 映射；`ctx.data` 参数传给 handler 的是公开数据域副本（`publicScopeData` 脱敏 `__` 内部键）。
4. 返回值规范：若 handler 返回带标准信封形状 `{ ok: boolean, data?, msg? }` 的对象，按该信封解释成败；其余普通返回值视为成功数据原样写入 `outputVar`。`outputVar` 中的值统一暴露为 `computed.value`（或统一结果包装），返回结果统一按 **§11.6 定稿结构**写入 `outputVar`（成功 `{ ok: true, value: <handler 返回值>, msg: '' }`；失败 `{ ok: false, value: undefined, msg, errorInfo }`），并冻结写入类型文档与测试；既有 5 类动作保持其原有 `outputVar` 结构不动。

---

## 6. 通用请求/响应管线拦截器（实例级优先 + Amis 同名兼容入口）

### 6.1 为什么需要它

字段加密、签名、CSRF 头、鉴权头等「对一批接口统一做的报文/请求头处理」如果要求每个业务 Schema 每个字段手动写映射，既啰嗦又容易漏；如果做成内核写死的「URL 匹配加密规则引擎」，又会变成定制化。正解是提供**请求管线上的通用函数式拦截器**，让宿主/集成方用自己的函数自由处理。

### 6.2 接口与层级

1. **实例级（推荐主路径）**：
   - `RendererEnv` 增量支持可选属性 `apiRequestInterceptors?: ApiRequestInterceptor[]`、`apiResponseInterceptors?: ApiResponseInterceptor[]`，以及便捷方法 `addRequestInterceptor(fn): () => void`（返回注销函数，数组顺序即执行顺序）。
   - 实例级数组随各自 `env` 独立，同一页面挂载两个不同后端/不同身份的实例互不串扰。
2. **全局级（补齐 Amis 同名兼容 API）**：
   - 导出 `addApiRequestAdaptor(fn)` / `removeApiRequestAdaptor(fn)` / `addApiResponseAdaptor(fn)` / `removeApiResponseAdaptor(fn)`，供对齐 Amis 插件/全局适配写法。
   - 请求拦截器签名为 `(api: ApiObject, context: PlainObject) => ApiObject | Promise<ApiObject>`（与 Amis `apiRequestAdaptor` 语义一致，实施前以 Amis 6.13 源码签名最终核对一次；响应拦截器为 `(payload, response, api?, context?) => any` 或按其 6.13 定义核对）。**若全局函数型拦截器返回新对象，管线使用其返回的新 `api`**；未返回时沿用原对象引用（但管线仍以防御性拷贝处理）。
   - 执行顺序：先执行**实例级** `apiRequestInterceptors`（数组顺序），再执行**全局** `addApiRequestAdaptor` 列表；响应方向先执行全局（或按 Amis 顺序，实施前核对一致）再执行实例级，并在文档中写死顺序。

### 6.3 在 `requestApi` 中的精确位置与 GET URL 处理（源码级约束）

核对 `packages/vamis-core/src/utils/api.ts` 当前顺序：`normalizeApi` → `dataMapping(built.data)` → **GET 分支把 `built.data` 合并进 `built.query` 并 `appendQuery` 拼到 `built.url` 后 `delete built.data`（`api.ts:514-535`）** → `runRequestAdaptor`（`:538`）→ `reportDiagnostic`（`:540`）→ `env.fetcher`。

规范规定：

1. 请求拦截器执行位置放在**现有单接口 `requestAdaptor` 之后、`reportDiagnostic` 之前**（`built.context = ctx.data` 之前或之后均可，但传入拦截器的 `context` 第二参为业务上下文 `ctx.data` 的公开拷贝，不把内部引用写进 `api` 对象供序列化）。
2. **GET URL 防重拼接规则**：因为拦截器之前 GET 已经把 `built.data` 拼进了 `built.url` 字符串，若拦截器直接修改 `built.query` 而忘了 `built.url`，`env.fetcher` 实际发出的 URL 不会变；反之若简单再 `appendQuery` 一次又会重复追加同名参数。规范要求：
   - 管线在调用拦截器**前**，把 `built.url` 中由管线自动拼接的查询参数部分剥离出干净的 `baseUrl` 暂存（拦截器收到的 `api.url` 保持 Amis 兼容包含完整 URL，但拦截器返回后由管线统一规范化）；
   - 拦截器全部执行完后，管线从拦截器最终返回的 `built.url` 解析出路径与查询参数，与 `built.query`（若拦截器显式修改过 `query` 则以 `query` 合并结果为准）统一做**键级去重合并后重建 URL**，保证同名参数只出现一次、被加密替换的值生效到最终 URL。
3. **拷贝与不污染原文**：调用拦截器前对 `built.data` 和 `built.query` 做浅/深纯数据拷贝后传入；拦截器的产出写回 `built` 的新属性，**绝不写回 `ctx.data` 或 Form 的 `store.data`**。这样 Form 重试时 `store.data` 中仍是用户最新输入的原始值，每次重试都会重新执行拦截器得到新密文。
4. **二次加密防护**：管线在请求对象上维护一个非枚举 `Symbol` 标记记录已应用的拦截器标识集合（同一请求对象被内部重试/重放管线再次进入时不重复应用同一个非幂等拦截器；但**新的用户点击重试是一次全新的 `requestApi` 调用，不复用该标记，正常重新加密**）。此外，拦截器若收到已经是 `undefined`/`null` 或显式空字符串的白名单字段，默认跳过变换（避免把空值加密成非空密文绕过前端必填校验后端的「空」判断，除非宿主显式声明加密空串）。

### 6.4 响应拦截器位置

响应拦截器放在 `fetchAndFinalize` 取得原始 `raw` 响应后、`finalize`/`normalizePayload` 前（用于报文整体解密还原为后端原始 JSON 信封）或 `finalize` 后（用于业务 `data` 字段级解密）——规范提供两个明确挂点或参数化 `stage: 'raw' | 'normalized'`（提供 `stage: 'raw' | 'normalized'` 可选参数，默认 `'normalized'`：原始报文拦截放在 `finalize` 前用于整体解密还原信封，`normalized` 放在 `finalize`/`responseData` 后用于业务字段解密，均已定稿）。

---

## 7. 通用辅助契约（倒计时插值、动态脱敏键、通用行为验证值表单项）

### 7.1 按钮 `countDown` 支持数据插值

- 现状：`actionCountDown(schema)` 为 `Number(schema.countDown)`（`utils/action.ts:205`），`Action.vue` 在动作成功后启动倒计时并读秒展示 `countDownTpl`（默认 `'${timeLeft} 秒'`）。
- 规范：`actionCountDown(schema, data = {})` 第二参可选数据域；若 `schema.countDown` 为字符串则先经 `filterTpl` 求值再转 `Number`，非有限正数回 0；纯数字/数字字符串行为完全不变。`Action.vue` 调用处传入 `data.value`。
- 用途完全通用：冷却时间、重试等待秒数、锁定倒计时都由后端返回值经数据映射写入上下文后驱动。

### 7.2 诊断脱敏可动态注册 + 诊断出口默认脱敏

- 现状：`debug-sanitize.ts` 的 `isSensitiveDebugKey` 用固定正则匹配密码/token/secret 等词根，不包含一般手机号/证件号等 PII 词根；调试面板缓冲日志已脱敏，但 `reportDiagnostic` 传给 `env.onDiagnostic` 的是原始对象，`console.debug` 打印的也是原始 `detail`（`debug-sanitize.ts` 头注释明确不改变 `onDiagnostic` 原始契约）。
- 规范：
  1. `debug-sanitize.ts` 新增 `registerSensitiveDebugKeys(keys: readonly string[]): () => void`：将业务自定义敏感字段名（如手机号字段名、证件号字段名）加入模块级 `Set`（存规范化后的下划线小写键名），`isSensitiveDebugKey` 先查精确集合再查现有正则；返回注销函数供实例卸载清理。内置通用 PII 键（`mobile`、`phone`、`phoneNumber`、`idCard`、`idNumber`、`bankCard` 及其驼峰变体）一并纳入默认保护。
  2. **`env.onDiagnostic` 与 `console.debug` 的默认负载改为 `sanitizeDebugValue` 脱敏副本**（不改变原对象结构与非敏感键值，只把敏感键值替换为 `[已脱敏]`，把 URL query 中敏感值替换为 `***`）；`reportDiagnostic` 的 `message`（含 URL 字符串）同样走 `sanitizeDebugText`。
  3. 此项改变 `onDiagnostic` 回调收到未脱敏原文的历史行为，**已按 §11.4 拍板定稿：默认输出 `sanitizeDebugValue` 脱敏副本，保留显式 `env.rawDiagnosticDetail === true` 逃生开关供受控内网审计场景开启**；实施时同步更新 `docs/design/extend/debug.md` 与站点 `extend/debug` 契约说明及测试。

### 7.3 通用行为/滑块验证表单项（只产出 `value`，不绑登录语义）

需要新增一个通用表单项渲染器（建议 `type: 'slider-verify'`，中文标题「滑块行为验证」），定位与 `input-text` 完全同构：它是一个**存储验证票据值的普通表单项**。

- **注册与通用性**：`isFormItem: true`、`scope` 遵循表单项通用规则；渲染器内不直接裸调 `fetch`，所有 HTTP 请求一律走 `requestApi(env)`；默认皮肤进 `vamis-ui/styles.css`（使用 token，无 `<style>` 块、无硬编码 hex/字号）。
- **通用 Schema 属性（全部与业务无关）**：
  - `name`、`label` 等通用表单项属性；
  - `challengeApi`：`SchemaApi`（拉取验证挑战素材，如背景图 URL、滑块图 URL、初始坐标 y、挑战 ID）；
  - `verifyApi`：`SchemaApi`（提交用户滑动偏移量等验证参数，校验是否通过）；
  - `valueField`：字符串点路径（例如 `'ticket'` 或 `'verifyToken'`），指定从 `verifyApi` 成功响应的业务 `data` 中提取哪个字段作为表单项 `value`；未声明时：若 `data` 为字符串则取整个字符串，否则不猜测字段并给出配置诊断（不写死 `ckey` 或 `token`）；
  - `challengeParamMapping`（可选对象）：把挑战响应字段映射为 `verifyApi` 提交参数的模板（复用 `dataMapping` 机制，例如 `{ challengeId: '${challengeId}', x: '${offsetX}' }`）；
  - `resetOnFail`（默认 `true`）：验证不通过时自动重新拉取新挑战并重置偏移量。
- **对外值与生命周期**：
  - 验证通过后调用 `fieldApi.setValue(name, extractedValue)` 写入 Form 存储域，Form 的 `required`、提交时 `api.data` 映射都能像普通表单项一样使用它；
  - 实现 scoped 组件 API 的 `reload`（重置当前值并重新拉取挑战）：失败后可在通用 `sequence`/`onError` 动作链中写 `{ actionType: 'reload', target: '<组件id>' }` 让它刷新，**内核与动作引擎无需认识滑块类型**；
  - 禁用态 `disabled` 与表单校验态对齐；支持键盘可达（聚焦滑块手柄后用左右方向键移动、`Enter` 提交验证或自动提交阈值规则明确）以及非颜色单一表达的成功/失败状态提示。
- **第三方厂商验证（如外部 TAC/极验 SDK）**：不内置厂商脚本到 Vamis 包中；宿主在自己项目中把厂商 SDK 封装为一个同样遵守 `value` + `change` 契约的小型 Vue 组件，通过 `registerRenderer({ type: '...', component: ..., isFormItem: true })` 注册即可替换接入。厂商 SDK 成功回调中的凭证由该宿主组件写入 `value`，后端字段名叫什么由业务 Form 的 `api.data` 决定。

---

## 8. 纯密码算法积木（独立可选模块）

### 8.1 包形态与依赖隔离

- **推荐形态**：新建独立私有工作区包 `packages/vamis-crypto`（`@maxid-open/vamis-crypto`，`private: true` 暂随主仓策略，不单独发布）。根 `pnpm-workspace.yaml` 已包含 `packages/*`，无需改 workspace 配置。
- 选择独立新包而非放进 `vamis-core` 子路径的理由：
  - `vamis-core/package.json` 的 `dependencies` **完全不需要新增密码库**；所有未使用国密/加密的 Vamis 页面天然不会打进椭圆曲线大数代码；
  - 包边界最清晰：该包不依赖 Vue、不依赖 `vamis-core`，可以独立运行测试与复用到任意宿主脚本（包括非浏览器 Node 脚本测试后端互验）；
  - 实施时需要同步在 `package-boundary.test.ts` 为 `@maxid-open/vamis-crypto` 声明允许依赖白名单（只允许纯算法 npm 库，禁止依赖 core/Vue），并在 §9 的静态守护测试中保证边界成立。

### 8.2 纯函数 API 契约（参数里不得出现任何业务词）

所有函数只接收密码学参数，返回字符串或字节（统一约定：对外返回字符串编码，明确 hex / base64），**不发网络请求、不读写 storage、不缓存密钥**：

| 导出函数 | 签名概要 | 参数与选项（仅密码学参数） |
|---|---|---|
| `sm2Encrypt` | `(plainText: string, publicKey: string, options?: Sm2Options) => string` | `cipherMode?: 'C1C3C2' 或 'C1C2C3'`（默认 `'C1C3C2'`）；`publicKeyFormat?: 'auto' 或 'uncompressed-hex'`（自动处理或校验 `04` 前缀）；`c1Prefix?: boolean`（密文 C1 是否保留 `04` 前缀，默认 true）；`encoding?: 'hex' 或 'base64'`（默认 `'hex'`） |
| `sm2Decrypt` | `(cipherText: string, privateKey: string, options?: Sm2Options) => string` | 与 `sm2Encrypt` 对称的密文模式/前缀/编码参数，用于往返测试与宿主侧对拍验证 |
| `sm3Digest` | `(input: string, options?: { encoding?: 'hex' 或 'base64'; inputEncoding?: 'utf8' 或 'hex' }) => string` | 输出默认小写 hex；字符按 UTF-8 编码摘要 |
| `sm3Hmac` | `(key: string, input: string, options?: { keyEncoding?: 'utf8' 或 'hex'; encoding?: 'hex' 或 'base64' }) => string` | HMAC-SM3 认证码计算 |
| `sm4Encrypt` | `(plainText: string, key: string, options?: Sm4Options) => string` | `mode?: 'cbc' 或 'ecb'`（默认 `'cbc'` 或按库标准显式默认并文档写明）；`iv?: string`（`cbc` 模式必传或校验报错，不默认全零 IV 静默放过生产配置）；`keyEncoding?: 'utf8' 或 'hex'`；`ivEncoding?: 'utf8' 或 'hex'`；`padding?: 'pkcs7'`（默认 `'pkcs7'`）；`outputEncoding?: 'hex' 或 'base64'` |
| `sm4Decrypt` | `(cipherText: string, key: string, options?: Sm4Options) => string` | 对称解密，参数同上 |
| `generateRandomHex` / `generateSm4Key` | `() => string` / `(byteLength?: number) => string` | 基于 `crypto.getRandomValues` 生成密码学安全随机数/随机密钥（浏览器/Node WebCrypto 均提供 `getRandomValues`） |
| `sha256Digest` / `aesGcmEncrypt` / `rsaOaepEncrypt`（可选原生 WebCrypto 适配） | 异步返回 `Promise<string>` | 使用浏览器/Node 原生 `crypto.subtle`；`rsaOaepEncrypt` 支持 `hash: 'SHA-256' 或 'SHA-1'`，公钥支持 PEM SPKI 或 ArrayBuffer |

**国密底层实现库选型建议**：优先使用成熟社区库（如 `sm-crypto`）封装在私有子模块内，不自行重写椭圆曲线大数运算；若库内部分选项命名与上表不同，由适配层做确定性的参数转换与单测锁定。

### 8.3 标准测试向量与跨实现对拍要求

1. **国密标准向量**（GM/T 公开标准附录）：
   - SM3：对空串与标准字符串 `"abc"` 的摘要向量断言完全相等（如标准向量 `"abc"` → `66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0`）；
   - SM4：标准密钥 `0123456789abcdeffedcba9876543210`、标准明文 `0123456789abcdeffedcba9876543210` 的 ECB 首块加密结果与标准向量 `681edf34d206965e86b3e94f536e4246` 相等；CBC 多分组加解密往返一致；
   - SM2：固定密钥对与指定/测试随机源下用同一公钥加密、私钥在 `C1C3C2` 与 `C1C2C3` 两种模式下分别解密往返相等；跨编码（hex/base64）往返一致。
2. **兼容性用例**：用 Node 端独立实现（或预生成固定密文样本）模拟「Java Hutool SM2 默认参数」与「老 BouncyCastle C1C2C3」两种对端参数，验证错误模式配置会解密失败、正确模式配置能解密成功——用测试证明 `cipherMode` 选项确实有效区分。
3. **非对称随机性与编码测试**：同一段明文连续加密两次密文不同（非确定性加密），但用私钥均能解出同一原文（防止误用 ECB 固定结果或确定性假加密）。

### 8.4 安全边界规范（必须写进所有面向使用者的说明）

1. **前端加密不替代 HTTPS**：浏览器端加密只能降低传输链路与代理/网关日志暴露明文的概率，**无法防御用户浏览器自身被注入恶意脚本（XSS）在加密前读取输入框值**。生产环境必须开启 HTTPS（HSTS）。
2. **传输层国密（TLCP）边界**：若合规要求国密 SSL/TLCP 双证书传输通道，属于网关/反向代理（如铜锁 Tongsuo）职责，不能由浏览器 Schema 或 JS 加密字段替代。
3. **防重放必须参与计算**：非对称密文虽每次随机，但攻击者仍可原样截获重发。安全集成必须让**一次性票据（服务端下发、单次有效、用后作废）或 `nonce + timestamp`** 参与加密原文或摘要计算；本规范的纯算法积木提供 `sm3Hmac`/随机数生成能力支撑这一点，但「票据何时作废」由服务端强制。
4. **对称密钥生命周期**：SM4/AES 对称密钥不得硬编码进前端代码或 Schema；若采用对称加密保护报文，应由会话建立阶段通过非对称密钥协商/加密分发临时密钥，或由每次请求随机生成密钥并用接收方公钥加密后随信封传输（数字信封模式）。这是**集成模式建议**，不由内核强制固定报文字段名。

---

## 9. 通用性硬验收判据（Normative）

为防止实施过程中滑向「按案例定制」，验收必须同时满足以下两条机器可执行的硬判据：

### 9.1 双异构业务黑盒替换测试（通用内核 0 修改判据）

准备**两组完全不同领域、不同协议结构的集成测试场景**，共用同一套已构建/未改动的通用内核源码运行：

- **场景 A（多步骤外部身份核验流）**：模拟后端 A 的协议特征——成功码字段为 `code` 字符串 `'OK'`、验证码票据字段为 `proof`、第一步预检返回 `needExtraCheck` 布尔值、分支 A 要求输入短信码（发码接口返回新 `smsKey` 与 `waitSeconds`），分支 B 直接执行两步换证接口（第二步请求头或 body 需引用第一步返回的 `sessionSeed`），随后按返回的 `domainCode` 映射到白名单目标地址跳转；中途任意一个接口模拟失败时必须断言后续接口**未被调用**。
- **场景 B（多步骤业务单据审批提交链，非登录领域）**：模拟后端 B 的完全不同结构——成功码为 `{status: 0}`、第一步校验单据返回 `riskLevel: 'high' | 'low'`，高风险时要求调用另一个「补充审批意见/风控复核」接口并弹确认框，随后串行调用「锁单 API → 提交审批 API」；其中第二步「锁单 API」返回的 `lockToken` 必须传给第三步 API，同时在「提交前对指定字段做签名变换」用 `invoke` 调一个**纯业务计算 handler**（例如价格分汇总哈希）而不是任何登录函数。
- **通过标准**：运行场景 A 和场景 B 时，`vamis-core/src/actions/` 与 `packages/vamis-core/src/utils/api.ts` 源码**零修改、零新增 `if` 分支**；场景切换只改变传入的 Schema JSON 与宿主注册的 handler/interceptor 函数。任何需要改内核才能跑通某一方的失败都视为本设计未达标。

### 9.2 源码静态与依赖守护测试

在 `vamis-core/__tests__/` 增加通用边界守护测试（实施阶段落地）：

1. 扫描 `packages/vamis-core/src/actions/`、`packages/vamis-core/src/utils/api.ts` 通用管线文件，断言不包含 `passport`、`simpleLogin`、`ckey`、`firstFlag`、`existOtherToken`、`orderNo`、`mfaToken` 等案例/业务专属字符串。
2. 断言 `packages/vamis-core/package.json` 的 `dependencies` 中**不包含** `sm-crypto` 或任何专用国密 npm 包；通用动作引擎源码中不出现 `sm2Encrypt`/`sm4Encrypt` 的静态 import。
3. 断言新增的 `invoke` 动作与 `sequence` 动作源码中不存在 `new Function` / `eval(`。

---

## 10. 资料性消费示例（Informative —— 非通用契约）

> **重要声明**：本节内容仅向评审者与未来集成者演示「如何用 §1～§8 的通用原语拼出真实业务」。本节出现的所有接口路径、字段名（`enable`、`firstFlag`、`ckey` 等）**只属于示例业务后端**，不属于通用 API；通用内核与 `vamis-pro` 通用模板中不得出现这些字面量逻辑。

### 10.1 示例 A：参照 `frontend-passport` 分析的多 API 认证流组合方式

真实 `frontend-passport` 在线流程（本次评审输入背景，已只读源码核实）为：拉验证码参数（`pkey` 公钥）→ TAC 行为验证拿 `ckey` → `POST /simpleLogin`（密码 RSA 加密，`key=ckey`）→ 按 `enable` 决定弹短信身份校验（`GET /sendSms?key=` 返回新 `key` 与 `resend_second`）或直接进换证 → `POST /login` 拿 `token` 与新 `key` → 把新 `key` 带入 `POST /login/form` 建会话 → 按 token 中平台标识跳对应子系统。此外还有未在线接线的 `firstFlag` 首次改密雏形与 `existOtherToken`/`kickout` 互踢预留。

用通用原语组合成纯 Schema（示意骨架，非完整逐字 Schema）：

1. **外层共享流程状态（内存 Scope，不写 localStorage、不进 URL）**：
   外层容器设 `id: "flowRoot"`，用 `data` 初始化一个 `flow` 对象字段：`{ stage: 'input', publicKey: '', ckey: '', smsKey: '', resendSecond: 60, phoneMask: '', tempKey: '', sessionToken: '' }`。`flow` 只作为业务自定义字段名存在于外层容器 `data` 中（容器是普通 `page`/`container`）。
2. **取公钥/挑战接口**（页面 `initApi` 或初始化 `ajax` 动作）：返回公钥后通过 `setData`（指定 `target: 'flowRoot'`，`value` 映射 `{ 'flow.publicKey': '${...}' }`）写入内存数据域；写数据时只存内存副本，公钥不落盘。
3. **滑块/行为验证组件（通用 `slider-verify` 值表单项）**：通过自身 `challengeApi`/`verifyApi` 完成滑动验证，把验证成功票据按 `valueField: 'ckey'`（仅示例配置）作为表单项 value 写入字段 `captchaProof`。
4. **「登录」按钮 / 第一步表单提交触发 `sequence` 链**：
   - 子步 1：`invoke` 调宿主注册的 `'example-rsa-encrypt'` handler（内部用纯函数库或宿主加密工具加密 `${password}` 与 `${flow.publicKey}`），`outputVar: 'encPwd'`；
   - 子步 2：`ajax` 调预检接口，`api.data` 写 `{ username: '${account}', password: '${encPwd.value}', key: '${captchaProof}' }`（字段名 `key` 是示例后端要求的名字，靠 `api.data` 映射得到，控件本身叫 `captchaProof`），`outputVar: 'pre'`；
   - 子步 3：`switch` 分支（分支内嵌 `sequence`）：
     - 分支 `expression: "pre.responseData.enable === true"` → `setData` 把 `stage` 改为 `'sms'`、`smsKey`/`phoneMask`/`resendSecond` 写入外层 `flow`（随后弹窗/面板 `visibleOn: "flow.stage === 'sms'"` 显示短信面板）；
     - 分支 `expression: "pre.responseData.enable !== true"` → 内嵌继续执行「换 token → 用 `${tokenStep.responseData.key}` 覆盖 `key` 再调建会话接口 → 按白名单映射跳转」的后续 `ajax` 序列。
5. **短信面板内「发码」按钮**：`ajax` 调 `url: '/sendSms?key=${flow.smsKey}'`，成功后 `setData` 更新 `flow.smsKey` 与 `flow.resendSecond`（取自响应 `resend_second`）；重发按钮的 `countDown` 写 `'${flow.resendSecond}'`（利用 §7.1 插值能力），动作成功后倒计时禁用。
6. **「首次改密」分支（补全示例原工程中未接线的业务需求）**：
   - 登录成功拉用户/状态接口若返回 `firstFlag === 1`：`setData` 把 `flow.stage` 置为 `'changePwd'`，外层渲染 `visibleOn: "flow.stage === 'changePwd'"` 的改密表单模板；
   - 改密表单含新密码复杂度正则 `validations`、两次输入一致性校验（宿主校验规则或通用字段相等校验），`api` 指向改密接口（密码字段加密同样由 `invoke` 前置动作或请求拦截器完成）；
   - 改密成功后 `submitSucc` 动作序列：先提示成功，再执行 `ajax` 调登出接口清理服务端会话并清本地令牌（失败容错不阻塞清理），最后 `url` 动作跳回登录入口并把 `flow.stage` 重置为 `'input'`——用密码新值重新登录。
7. **互踢分支**：当响应携带 `existOtherToken` 为真时，`switch` 分支进入「弹确认对话框」动作（`actionType: 'confirmDialog'` 或 `confirm`）；确认后顺序执行调踢出接口 → 重新建会话/跳转，取消则 `stopPropagation` 终止链（利用 `confirmDialog` 取消自动置 `stopped` 的现成行为）。

**纯技术握手链的替代简化**：上述「换 token → 建会话」中间完全不需要用户输入的两步，若项目后端允许或宿主愿意，也可以由后端聚合成一个接口，或由宿主在请求拦截器/fetcher 内部封装——**两种通用方式都支持，选哪种是业务方的自由，不强制**。

### 10.2 示例 B：换一个完全不同协议时不改内核如何表达

另一个虚拟企业 B 的后端要求：字段叫 `mobile` 与 `credential`、成功码 `status: 0`、一步预检返回 `{ otpRequired: true, challengeTicket: '...' }`、密码用 SM2（`C1C3C2` + base64）加密：
- 只需把示例 A 的业务 Schema JSON 中：接口 URL 换成 B 的地址、`api.data` 字段名改为 `credential: '${enc}'`、分支 `expression` 改为 `pre.responseData.otpRequired === true`、`invoke` 的 `handler` 名换成宿主注册的 `'example-sm2-encrypt'`（该 handler 内部调用 `@maxid-open/vamis-crypto` 的 `sm2Encrypt` 并传入 `cipherMode: 'C1C3C2', encoding: 'base64'`）即可。
- `sequence`、`invoke`、`switch`、`outputVar`、`setData` 与通用请求管线**没有任何一行代码差异**。

### 10.3 敏感信息加密的两种通用组合方式对比与防冲突原则

| 方式 | 机制落点 | 适用场景 | 注意点 |
|---|---|---|---|
| **A. 动作链内 `invoke` 显式计算加密值** | 动作链中间节点调用宿主注册的算法 handler，`outputVar` 存密文，下一节点 `api.data` 显式引用密文变量 | 需要先用上一步响应里的动态公钥/盐加密后再发给下一步接口的**强串行依赖** | 输出变量只在当前动作链上下文内传递，若中间有用户交互断点需用 `setData` 落到外层数据域（或干脆在真正发请求的下一步再加密）；`Form` 场景注意不要让密文覆盖输入框值（写到另一个非输入框绑定变量里） |
| **B. 请求拦截器统一加密（推荐用于固定敏感字段保护）** | 宿主通过实例级 `env.addRequestInterceptor(fn)` 注册一个函数，内部按宿主自己的判断（如根据 url/字段是否存在）调用纯算法积木加密请求体拷贝 | 固定接口/固定字段每次提交都需保护（如所有登录/改密接口的密码字段），对所有 Form 提交和 ajax 调用统一生效且 Schema 无需写加密映射 | 拦截器作用于请求数据拷贝（§6.3），不改 `store.data`，因此重试时总是用最新输入重新加密；拦截器运行在 `reportDiagnostic` 前，诊断与网络发出均为密文 |

**防双重加密归属原则**：**同一目标字段在同一条业务链路上只允许指定一种方式负责加密（要么统一交给 B 请求拦截器兜底，要么显式在动作链 A 中处理并让 B 拦截器跳过该接口）**。推荐默认用 **B（请求拦截器）** 承担密码/手机号等固定字段的自动保护，因为它覆盖所有组件请求且天然重试安全；A（`invoke`）用于链条中间非发送阶段的通用计算或后端要求特殊分步换密钥的场景。由于 B 完全由宿主函数控制判断条件，平台无需发明 `encrypted: true` 之类的额外标记协议。

---

## 11. 用户已拍板的定稿决策记录（2026-12-26 评审通过）

用户于 2026-12-26 评审通过本文，§11 原八项开放问题全部**按推荐方案拍板定稿**，并授权以持久自动任务持续执行推进计划。定稿如下（后续实施不得偏离，若需变更须经用户再次确认）：

1. **§11.1 `vamis-pro` 收敛口径**：保留通用 `layouts/` 与 `compileResourcePage`（含已交付的 `Order.approve` 资源绑定能力）作为通用模式编译器；把具体订单业务预设（`order-center.ts`、`orders.ts`）与 `src/mock/order-center.ts` 迁出 `src`（Mock 到文档站 `playground/src/mock/pro` 与测试夹具，示例到文档站/示例目录）；`src/index.ts` 不再导出 Mock；分步迁移且现有测试覆盖与断言强度不削弱。
2. **§11.2 密码算法积木位置**：新建独立纯函数包 **`@maxid-open/vamis-crypto`**（`packages/vamis-crypto`），零 Vue、零 `vamis-core` 依赖，不进入 `vamis-core` `dependencies` 与根入口；同步在 `package-boundary.test.ts` 登记其允许依赖白名单。
3. **§11.3 国密底层库**：封装成熟库 **`sm-crypto`**（仅在 `@maxid-open/vamis-crypto` 内使用），并以 GM/T 公开标准测试向量、C1C3C2/C1C2C3 跨模式对拍与随机密文往返测试锁定参数正确性。
4. **§11.4 诊断默认脱敏**：`env.onDiagnostic` 与 debug 模式 `console.debug` 默认输出 `sanitizeDebugValue` 脱敏副本与 `sanitizeDebugText` 处理后的消息文本；保留 `env.rawDiagnosticDetail === true` 显式开关供受控内网审计开启原文；新增 `registerSensitiveDebugKeys` 并纳入手机号/证件号/银行卡等通用 PII 默认键；同步更新 `debug.md` 设计与站点文档及测试。
5. **§11.5 新动作命名**：串行容器 `actionType: 'sequence'`（`children` 数组、`stopOnError` 默认 `true`）；宿主命名函数调用 `actionType: 'invoke'`（参数 `handler` 字符串与 `input` 对象，实例级 `env.actionHandlers` 优先于全局注册表，严禁字符串代码编译）。
6. **§11.6 `invoke` 的 `outputVar` 结构**：统一固定为 `{ ok: true, value: <handler 返回值>, msg: '' }`（失败 `{ ok: false, value: undefined, msg, errorInfo }`）；既有 5 类动作保持其原默认键与结构兼容不动。
7. **§11.7 滑块首期范围**：Vamis 包内交付自研通用 **`slider-verify`** 值表单项（`isFormItem: true`、`challengeApi`/`verifyApi`/`valueField` 点路径可配、键盘可达、scoped `reload`、全 token 皮肤）；TAC/极验等第三方厂商 SDK 只由宿主封装自定义 `type` 组件接入，Vamis 包不内置厂商脚本。
8. **§11.8 预置认证模板首期清单**：首批交付①多套统一外观登录骨架（居中卡片/左右分栏/背景式，共享认证面板插槽参数）、②参数化账号密码+短信双面板、③通用多步骤状态面板骨架（状态键名参数化，可承载 2FA/首登改密/补充确认）、④社交/SSO 跳转按钮片段；⑤ Profile/修改密码页模板紧随一批交付。

> 实施状态注记（不改变上方定稿条文）：§11.1 外移、§9.5 通用原语与 `App` `bare` 均已落地；§11.8 预置函数与 plan §9.6 **全部完成（12/12）**——含 §9.6.2 全模板纯函数/脱离 Pro 双入口总契约、§9.6.3 双异构协议多步骤集成与 RSA/SM2 密码保护集成验收，以及 `PRO_CAPABILITY_MANIFEST`「已支持/规划中」能力清单单一真源定稿（Pro 规范 §5.3.1 同步表与 `capability-manifest.test.ts` 双向同步锁）。第 3 组 §9.4 文档站 `/pro` 宣传页与 `/pro/demo` 全站示例已满足硬前置放行（尚未实施完成），宣传标签须直接消费该常量并在测试与 Chromium 验收核对一致。
> §11.4 补齐注记（不改变定稿条文）：§9.6.3 第 2 项密码保护集成验收中发现 `run.ts` 动作执行器直接打印的两处内联调试 `console.debug`（`[type] action args, data` 与 `[type] action end event`）此前绕过了 `sanitizeDebugValue`，已补齐为先经 `sanitizeDebugValue` 输出默认脱敏副本（消除明文泄露与循环引用序列化异常），同样受 `env.rawDiagnosticDetail === true` 显式开关控制；`pushDebugLog` 面板缓冲原本已内置脱敏保持不变。证据：core `action-debug-sanitize.test.ts` 与 `actions-control.test.ts`。

**补充定稿（登录页无壳与授权推进顺序）**：
- **登录页无壳承载**：首期在通用 `App` 补齐 `pages[].bare`（默认 `false` 保持原 App DOM/布局；命中 `bare` 路由时 App 只渲染该页 Schema、不渲染后台侧栏/顶栏壳，但仍由 App 单一持有路由位置与守卫），作为 §9.5 通用辅助项实现，供登录/回调等无壳页使用；路由级权限守卫与 `App.initApi` 按 `app.md` 后续单独任务评估，不在本轮扩张。
- **自动推进顺序与硬边界**：顺序为 **§9.5（通用原语与算法积木、通用 `App` `bare`）→ §9.6（订单与 Mock 外移 + 预置模板）→ §9.4（文档站 PRO 宣传页与全站示例，Mock 在文档站）**。**§9.1～§9.3（Pro-02/03/04）与公网 npm 发布、`git push` 不在本轮授权范围**，完成后即自停。
