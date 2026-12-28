# Vamis 通用扩展点与架构完善设计规范

- 版本：1.6
- 日期：2026-12-28
- 模块：vamis-core / vamis / vamis-pro / vamis-editor（通用扩展机制、Schema 模板、信封映射与辅助设计工具）
- 状态：**已完成**（M1–M7 设计项与 E1–E4 实施阶段全部实现并验收，含独立消费方沙箱端到端闭环样板。剩余仅为不属于本规格代码待办的发布前置项——预编译 ESM `.js` / `.d.ts` 产物化与 npm tarball 空目录消费验证（见 §7 与沙箱缺口清单 G1）以及外部宿主仓自身的集成/发布流程；另有记录在沙箱缺口清单 G2–G5 的非阻塞后续增强建议，均与 M1–M7 / E1–E4 完成状态分开管理。含 Amis 水标双轨验收与偏离豁免规则，已验收的扩展契约不得再按 Amis 一致性要求打回）
- 依据：[运行时与 IR](2026-10-20-vamis-vue3-runtime-design.md)、[运行时语义](2026-10-20-vamis-runtime-semantics-design.md)、[组件契约单一真源](2026-12-25-vamis-component-contract-single-source.md)、[AI 生成与协同编辑](2026-12-26-vamis-ai-frontend-authoring-design.md)、[Vamis Pro 规范](2026-12-26-vamis-pro-design.md)、[编辑器设计](../../design/extend/editor.md)、[样式规范](2026-11-15-vamis-style-standard.md)、[国际化](../../design/extend/i18n.md)。

## 0. 上位原则与定稿决策

### 0.1 不可违反的上位原则

1. **后端无关与产品无关**：Vamis 不强制绑定某套后端，本身必须通用；`@maxid-open/vamis-pro` 通过公开扩展点与业务系统打通，不做任何特定业务系统的定制化。**所有业务定制归宿主（消费方）代码，Vamis 仓库 `packages/**` 源码 0 行业务系统专属逻辑。**
2. **高码为主、模板复用、设计器为辅**：AI 高码直接生成**普通 Vamis Schema** 是主路径；验证稳定的产物可沉淀为**纯数据 Schema 模板**供低码参数化实例化复用；设计器是低频辅助工具，稳定后默认走模板参数表单。
3. **运行与生成解耦**：交付产物是纯 JSON / YAML（无函数、无模型依赖、无模板占位残留、无编辑器内部键），脱离模型服务、作者工具与设计器后，仍可由 Vue `VamisRoot` 与 JS SDK `vamis.embed` 完整运行。Vamis 运行时不依赖模型 SDK、MCP server、Agent Loop 或编辑器。
4. **扩展红线**：内置 Amis 兼容组件的 Schema 字段名与语义不改写；扩展只通过新增字段、公开 `env` / 扩展点 API 或新 `kind` 实现。
5. **验收分层**：凡与 Amis 水标发生偏离的自有扩展，必须落入本文 §8 的轨道 B 豁免清单并满足轨道 B 专属验收线；不得在执行中被 `compare` 或 Amis 兼容口径反复打回（见 §8）。

### 0.2 用户已拍板的 6 项决策

| 编号 | 决策点 | 定稿结论 |
|---|---|---|
| D1 | 自定义业务区块（Block）参数位置 | **统一放 `schema.props` 对象内**；属性面板回写路径写 `props.<field>`（复用现有 `setByPathCopy` 点路径写回，如 `props.title`）。提供 `resolveBlockProps(schema, data)` 公开 helper 补回平铺透传的便利。 |
| D2 | 自定义 `actionType` 分发 | **内置动作优先**：`getAction(type)` 命中内置则执行内置；未命中内置时先查实例级 `env.actionHandlers[type]`，再回退组件专有 `doAction`；`invoke` 动作保持显式指定 handler 的原语义。建议宿主自定义 `actionType` 带命名空间前缀（如 `biz.xxx`）。 |
| D3 | 模板信封与参数占位 | 独立信封 **`apiVersion: 'vamis.template/v1'`、`kind: 'UiTemplate'`**，与 `lcdp.ir/v1` 完全解耦。参数映射以 **`bindings`（参数路径 → 目标 JSON Pointer + transform 白名单）为主、`{{ $param.x }}` 显式标记为辅，禁用 `${}`** 作模板参数占位（`${}` 专属运行时数据域公式）。 |
| D4 | 模板重生成与手工微调关系 | **实例化后的普通 Schema 是页面真源**。宿主侧可另存实例元数据 `{ templateName, templateVersion, params, baseSchemaHash }`（不写入运行时 Schema）；Schema 自上次实例化后未被手工改过（`baseSchemaHash` 一致）时允许改参数直接重实例化；**已被手工改过则默认不覆盖**，只提供显式 Diff 预览与「从模板重置」确认。 |
| D5 | 外观作用域默认值 | `appearanceScope` 默认 **`'document'`**（兼容现有独立页行为）；嵌入已有宿主壳时由宿主显式传 **`'local'`**。 |
| D6 | 产品个性化作者态信封 | **采用「注册信封映射（Envelope Codec Registry）」支持各产品个性化**，不强制产品统一存某一种 IR：产品在宿主侧注册自己的 `EnvelopeCodec`，声明保真等级与转换/补丁映射规则，Vamis 只按契约驱动，内核不内置任何产品专属 IR。 |

---

## 1. 外部消费方前端摸底摘要（设计输入，非绑定对象）

以目标消费方 xdmp 现有前端为样本做只读摸底（仅作通用扩展点设计依据，Vamis 代码、默认配置与词包不引入任何该样本标识）：

1. **业务页三类形态**：
   - **A 类标准 CRUD / 表单 / 详情页**：例如其系统管理前端包约 30 个模块（用户、角色、字典、部门、租户、审计、任务等），适合普通 Schema 或布局模板实例化承载。
   - **B 类领域复合区块**：例如物模型规格编辑（单页千行级 `.vue`、多种规格子表单与导入导出）、权限矩阵树、分片上传、实时调试台等。这类区块**不应由 LLM 用几百个基础原子组件硬拼**，而应由宿主在消费方侧封装为 Vue 组件并注册为一个 Vamis `type`（自定义 Block），暴露 JSON 参数、事件与动作供 Schema 编排。
   - **C 类外层壳与专属大屏**：登录壳、多租户代入导航壳、自由缩放驾驶舱大屏归宿主 Vue 应用或专用页。嵌入宿主壳时 Vamis 只渲染页面内容，不另起一套后台壳与登录守卫。
2. **宿主布局与适配器经验**：消费方已有 `ListReport`（8 插槽）、`ObjectPage`、`FormPage` 等「强类型骨架 + 具名插槽 + 能力清单（capabilities）」契约，以及注入式 SDK 适配器（TokenProvider、Notifier、权限判定函数注入）。这验证了 M4「插槽骨架模板 + 能力声明」与 M2「Block 契约 + 所需 env 能力声明」的方向。
3. **协议信封差异验证「转换归宿主」**：消费方业务响应常见 `{ code: '<字符串业务码>', message, data }`、分页 `{ list, total, pageNum, pageSize }`；而 Vamis 默认 `normalizePayload`（`packages/vamis-core/src/utils/api.ts`）识别数字 `status`、`errorCode`、`errno`、`error` 及裸 `items/rows/list` 数组，不认字符串 `code` 业务码。**因此业务信封拆包、分页键映射、Token 与租户请求头、续签刷新必须在宿主侧 `env.fetcher` / `env.operations` / 拦截器适配器中完成**，Vamis `normalizePayload` 不为此加特定产品分支。
4. **宿主状态与长连接**：宿主常见 Vuex（非 Pinia）+ `vue-router` + 组件库全局 token，长连接用 STOMP/SockJS/MQTT 而非裸 WebSocket。Vamis 内部 Pinia hub 可与之共存（实例级 Pinia 不冲突，需集成测试锁定）；非原生 WS 经已有 `env.wsFetcher`（`WsObject` 带索引签名可透传自定义参数）由宿主桥接；权限码数组经 `VamisRoot :data` 注入并用 `visibleOn` 表达式消费（`props.data` 深度 watch 合并已具备）。

---

## 2. Amis 平铺 props 机制结论与 D1 取舍依据

对照 Amis 6.13 源码核实：

- `Schema` 即开放配置字典（`amis-core/src/types.ts`），`SchemaRenderer` 按以下顺序合并 props（后者覆盖前者）：`renderer.defaultProps` → `theme.getRendererConfig` → `...restSchema`（平铺字段）→ `chainEvents` → `...exprProps`（`getExprProperties` 计算的表达式属性），外加 `$schema`/`render`/`dispatchEvent` 等框架字段。`schema.component` 直挂第三方组件分支同样 `...restSchema` 透传；`renderer.autoVar` 遍历顶层字符串字段自动求值 `${}`，便于免封装接入第三方组件。
- **平铺的真实隔离机制是「配置与数据域分离」而非 `props` 包裹**：值走 `props.data` 与表单 store（`name` 绑定），源码特意解构 `value` 而不作为受控 `value` 传给组件。
- **平铺的冲突代价（Amis 源码实证）**：
  1. `SchemaRenderer` 解构剥走 `data` / `value` / `activeKey` / `key`，平铺自定义参数若取这些名字会被截胡；
  2. `getExprProperties` 扫描顶层 `On`/`Expr` 后缀，真实字段 `addOn` 会被误当 `add` 的表达式，源码只能以默认 `ignoreList: ['addOn', 'ref']` 打补丁；
  3. `$ref` 浅合并与 TS 扁平继承简单，复杂私有配置则仍需子对象命名空间。
- **D1 取舍**：内置 Amis 组件继续严格平铺（轨道 A 水标不动）；宿主自定义 Block 使用新增字段 `schema.props` 作命名空间边界（符合「扩展只加新字段」红线，不撞现有与未来 Amis 顶层字段，且让 `propsSchema` 校验、AI JSON Schema、属性面板生成共用同一子对象边界）。平铺「少嵌套、易透传」的便利由公开纯函数 `resolveBlockProps(schema, data)`（对 `schema.props` 做数据域插值并剔除 `undefined`）补齐，Block 组件内可一行 `v-bind="resolveBlockProps(schema, data)"` 透传给内层 Vue 组件。

---

## 3. 目标分层架构

![Vamis 通用扩展与高码、低码协同总体架构](../../../playground/public/diagrams/vamis-extension-architecture.svg)

> 站点使用说明：SVG 源文件放在 `playground/public/diagrams/`（`vamis-extension-architecture.svg`），构建时由 Vite 原样拷贝到站点静态根。后续在 `website/src` Markdown 或 Vue 页面中引用时使用随 `VITE_BASE` 计算的静态 URL（如 `${import.meta.env.BASE_URL}diagrams/vamis-extension-architecture.svg`），不要写死根 `/diagrams/...`，避免 GitHub Pages 子路径部署 404；SVG 为自包含矢量图（无 `foreignObject`、无外部资源），可直接用 `<img>` 引入，浅色画布底在深浅主题下均可读。下文保留文本版便于全文检索与 diff。

```text
┌───────────────────────────────────────────────────────────────────────┐
│ 宿主控制面与消费方应用（Vamis 不感知其具体实现）                          │
│ - AI 编排：模型调用、Prompt/RAG、Agent Loop、工具权限与审批、版本快照       │
│ - 低码模板中心 UI：模板库、参数表单、Diff 审阅、保存发布                   │
│ - 消费方适配层（全部归宿主代码）：                                       │
│   · env 桥（fetcher 信封/分页/Token 适配、operations 绑定、路由/notify 桥） │
│   · 宿主业务模型/自有 IR → Vamis Schema 的转换器（如宿主有自有 IR）        │
│   · 领域 Vue 组件封装为 Block、EnvelopeCodec 实现、实例元数据存储          │
│   · 权限数据注入（:data）、主题 token CSS 变量桥、extraRules 校验规则       │
└───────────────┬───────────────────────────────────────────────────────┘
                │ 只调用 Vamis 公开导出 API（纯函数子出口 / Vue props / env 扩展点）
                ▼
┌───────────────────────────────────────────────────────────────────────┐
│ Vamis 作者层纯函数 API（纯 TS，零 Vue SFC 依赖、无网络、无模型）            │
│ - 契约查询与 JSON Schema 投影（输入宿主可用类型/Block 契约/可用 operation） │
│ - 模板：validateTemplate / instantiateSchemaTemplate /                  │
│   createTemplateDraft / paramsToFormSchema（输出纯 JSON Schema 表单配置）  │
│ - 校验：validateSchema（类型/契约/operation/动作/表达式 AST 语法）          │
│ - 补丁：applySchemaPatch（JSON Patch 子集、基线比对、原子应用）             │
│ - 信封：createEnvelopeRegistry / resolveEnvelopeToSchema（纯函数解析）     │
└───────────────┬───────────────────────────────────────────────────────┘
                │ 产出纯净普通 Vamis Schema
                ▼
┌───────────────────────────────────────────────────────────────────────┐
│ Vamis 运行时层（后端无关）                                               │
│ - 基础入口：VamisRoot（Vue）/ vamis.embed（JS SDK），同内核               │
│ - 实例级扩展上下文（M1）：env.rendererResolver / :renderers / 公式表 /     │
│   自定义 actionType 查表 / appearanceScope                               │
│ - Block 公开桥接（M2，在 @maxid-open/vamis）：值绑定、事件、动作与契约      │
│ - 企业后台可选壳（vamis-pro）：pro-admin 等四类型 + 现有扩展点             │
│ - 辅助设计工具三档（M6，按需懒加载）：参数表单 → NodeInspector → VamisEditor│
└───────────────────────────────────────────────────────────────────────┘
```

---

## 4. 现有可复用机制（不重建）

以下能力在当前代码中已具备，本设计直接复用：

- `RendererEnv` 请求与扩展：`fetcher`（带 `signal`）、`operations`（`SchemaApi` 中 `OperationApi.operation` 与 `url` 类型互斥）、`apiRequestInterceptors`/`apiResponseInterceptors`（支持 `raw`/`normalized` 阶段）与带注销函数的 `addRequestInterceptor`/`addResponseInterceptor`、`createProtocolFetcher`（参数化 `successCode`、字段路径、`headers`、`refreshSession`）。
- 缓存与多实例隔离：`env.cacheScope`、`setEnvCacheIdentity`、`invalidateEnvCache`（身份切换清缓存与中止在途）、每根隔离的 `env.bus`。
- 宿主路由与离开保护：`env.location`、`watchRouteChange`、`updateLocation`、`isCurrentUrl`、`parseLocation`、`blockRouting`（脏表单离开确认）。
- 交互与诊断：`notify`/`alert`/`confirm`、`tracker`、`onDiagnostic`（默认脱敏）、`env.actionHandlers`（现供 `invoke` 查表，Record 或 Map）、`env.getModalContainer`、`env.trusted`。
- 长连接与动态值：`env.wsFetcher(ws, onMessage, onError)` 返回 `{ close? }`（`WsObject` 有 `[key: string]: any` 透传位）；`VamisRoot` 对 `props.data` 深度 watch 并合并入 `rootScope`；`VamisRoot` expose `scoped` 与跨组件 `target` 动作。
- Pro 扩展点：`registerProRenderers({ override, wrap, types, hooks, env, wrapFetcher })`、`provideProExtensions`、`provideProAdminHost`（注入 `session`/`guard`/`location`/`watchRouteChange`/`updateLocation`/`logout` 复用宿主会话与路由）、四类型插槽 Schema 与词包注册。
- 面板回写与翻译：编辑器 `SchemaControls.vue` 与 `manager.ts` 已使用 `setByPathCopy` 支持嵌套点路径写回；core `useValueHost`（`core/src/context.ts`）与 `@maxid-open/vamis` 的 `useFieldValue`（`vamis/src/formContext.ts`）已存在；core `registerLocalePack`/`makeTranslator`/`env.translate` 统一 i18n 通道。

**包边界事实（实施硬约束）**：`useFieldValue` 在 `@maxid-open/vamis` 而非 `vamis-core`。因此 Block 中需要操作表单值的 composables 必须放在 `@maxid-open/vamis`（或其后代包），**不得放进 `vamis-core` 造成反向依赖**；`vamis-core` 只放纯类型、不依赖表单渲染的底层机制与纯函数。

---

## 5. 核心机制设计（M1–M7）

### M1. 实例级扩展上下文（含对 Amis `env.rendererResolver` 的补齐）

#### M1.1 实例级渲染器解析（对齐 Amis `env.rendererResolver`，E1 已实现）

- **Amis 契约依据**：Amis 6.13 `RendererEnv` 已定义 `rendererResolver?: (path: string, schema: Schema, props?: unknown) => RendererConfig | null`（`amis-core/src/env.tsx:71`），运行时按 `props.env.rendererResolver || resolveRenderer` 选择解析函数，**提供 `env.rendererResolver` 时其返回值即权威结果，不暗地回退全局解析**（`SchemaRenderer.tsx:264`）。E1 已在 Vamis 补齐该 `env` 契约，保持完全一致的替换语义。
- **实现口径（`SchemaRenderer.vue` 与 `renderer-scope.ts`）**：
  - 解析优先级严格为：
    1. 当前 Vue `inject` 的局部渲染器覆盖链命中（由 `VamisRoot` `:renderers` 或 `provideRendererScope(overrides)` 提供，就近作用域优先、未命中向外层局部作用域回退）；
    2. 若 `env.rendererResolver` 已提供，调用 `env.rendererResolver(path, schema)` 并采用其返回值（Amis 替换语义：返回 `null`/`undefined` 即未解析到渲染器，显示未知类型占位，不暗地回退全局；宿主需要回退全局时可在回调内写 `local[schema.type] ?? resolveRenderer(schema.type, schema)`，`:renderers` 局部映射糖则自带回退）；
    3. 未配置局部命中也未提供 `env.rendererResolver` 时走全局 `resolveRenderer(type, schema)`（`factory.ts` 逻辑不变）。
  - `path` 参数取值：节点有 `__editorPath` 时传 `__editorPath`，否则传节点 `type`；未配置上述任何项时默认走第 3 步，与改动前行为完全一致，局部覆盖与 `env.rendererResolver` 均不写全局注册表。
  - `VamisRoot`（core `VamisRoot.vue` 与 `vamis` 包装壳 `VamisApp.vue`）及 `EmbedProps` 均支持 `renderers?: Record<string, LocalRendererEntry>`（`LocalRendererEntry = Component | RendererConfig`）；`vamis.embed` 的 `updateProps` / `updateSchema` 同步支持更新。`provideRendererScope` 与 `RendererScopeKey` 从 `core` 与 `vamis` 包导出。

#### M1.2 实例级公式函数与过滤器（E1 已实现）

- `RendererEnv` 增加可选 `formulaFunctions?: Record<string, (...args: any[]) => any>` 与 `formulaFilters?: Record<string, (input: any, ...args: any[]) => any>`。
- 求值时合入当前 `env` 对应表（按次调用 `options.functions` / `options.filters` 优先于 `env` 表，`env` 表优先于全局表），实例级表经 `EvaluatorOptions` 按次传入 `Evaluator`，不修改全局 `Evaluator` 默认表；求值上下文取 `options.env` 或 `data.__env`（`SchemaRenderer` 公开数据域自带 `__env`）。
- 函数键支持裸公式名（如 `LOCAL_DOUBLE`，自动映射求值器所需的 `fnLOCAL_DOUBLE`）与显式 `fn` 前缀键。
- **管道过滤器词法细节（重要）**：实例过滤器名必须在词法阶段交给 lexer 的 `isFilter`，否则 lexer 会把 `|` 当按位或运算符而非过滤器分隔符。`expr.ts` 在存在 `env.formulaFilters` 或按次 `options.filters` 时自动向 `parse` 注入合并了全局 `getFilters()` 与实例/按次过滤器名的 `isFilter` 回调；无实例过滤器时不传 `isFilter`，原全局识别路径不变。管道写法沿用全局过滤器惯例 **`expr|name`（`|` 两侧无空格）**，带空格的 `a | b` 是公式按位或语法。
- M5 校验器后续可使用实例函数名表辅助未知函数提示（E1 尚未实现 M5，本项仍为规划）。

#### M1.3 自定义 `actionType` 经 `env.actionHandlers` 非内置兜底（D2）

- 位置：`packages/vamis-core/src/actions/run.ts` 中 `const handler = getAction(type)` 的分支结构内。`if (handler)` 内置执行分支完全不变；在 `else` 分支里**先查 `env.actionHandlers`（支持 Record 或 Map）是否含 `type` 键**，命中则按命名 handler 执行并纳入现有 `outputVar`/`errorInfo`/`sequence` 结局管道与 `action.close` 处理；未命中再走原有 `runComponentAction` 与 `onDiagnostic('未处理的动作 …')`。
- 安全与兼容：
  - 内置 `actionType`（`ajax`/`submit`/`dialog`/`setValue` 等）由内置 handler 独占，宿主 `actionHandlers` **不能静默劫持内置动作**；显式 `invoke` 动作仍走 `invoke.ts` 原有「先 `env.actionHandlers` 后全局注册表」语义。
  - 同步把本地 handler 命中纳入 `debug` 日志判断条件（现 `debug` 只看 `!!handler || hasTarget`）。
  - 命名 handler 抛错或返回失败结局纳入 `run.ts` 现有异常收口（默认 `ignoreError` 可跳过、序列中默认短路、诊断上报脱敏）。
  - 与组件专有 `doAction` 同名冲突：因本地 handler 在组件 `doAction` 之前，建议自定义 `actionType` 使用命名空间前缀；M5 校验器对「自定义 `actionType` 同时是内置组件常见专有动作名且无 target」给 `warning` 提示。

#### M1.4 外观局部作用域 `appearanceScope`（D5，E1 已实现）

- `VamisRoot`（core 与 `VamisApp.vue` 包装壳）新增可选 prop `appearanceScope?: 'local' | 'document'`（`env.appearanceScope` 同名字段作默认值来源），**默认 `'document'`**。`appearanceScope` 切换时同步回写 `env.appearanceScope`。
- `'document'`：保持现状（`appAppearance` 仅在 `type: 'app' && viewport === true` 且带合法 `appearance` 时生效；`syncAppAppearance` / `syncDocumentChromeRadius` 写 `document.documentElement` 并引用计数恢复）。
- `'local'`：
  - `appearance` 来源直接读根 `props.schema.appearance`（用共享纯函数 `normalizeAppearanceFields` 校验 `theme`/`dark`/`density`/`chromeRadius`/`brandColor` 白名单，不要求根为 `type: 'app'`）；
  - `theme`（`data-theme`、`data-accent`）、`dark` class 与品牌色阶 `--colors-brand-1..10`（共享纯函数 `brandScaleVars`）写入当前 `VamisRoot` 的 `rootEl`；`data-density` 与 `data-vamis-radius` 沿用 `rootEl` 既有模板属性绑定；不调用全局 `document.documentElement` 写入函数（已正在持有的全局 owner 会主动释放），多实例 `local` 各自独立互不覆盖；
  - 局部浮层容器：若宿主未显式提供 `env.getModalContainer`（且 `schema.popOverContainerSelector` 未指定），子树 `env.getModalContainer()` 默认返回 `rootEl` 内一个 `display: contents` 的挂载锚点，因此所有经 `overlayContainerFrom` 解析容器的弹层（Select/Date/Action 下拉/Picker 等 14 处消费点）挂到 `rootEl` 内并继承局部 token 与 `.dark`；宿主显式传了 `env.getModalContainer` 时尊重宿主。
  - **边界（诚实口径）**：走全局模态栈 Teleport 的 Dialog / Drawer（不读 `getModalContainer`）在 E1 不改为局部容器挂载，若 `local` 外观要求这些模态也跟随局部 token，需后续在宿主侧将局部变量上提或另立项评估模态容器映射；E1 不改变全局模态栈行为以保护轨道 A。
  - 卸载或切回 `'document'` 时由 Vue watcher `onCleanup` 精确恢复 `rootEl` 原有属性/class/内联变量并释放可能持有的全局 owner。
- **Vue 实现教训（已验证）**：用 `watch(..., { immediate: true, flush: 'post' })` 写模板 ref DOM 时，首次回调在 setup 同步执行、`rootEl.value` 仍为 `null`；若静态 `appearanceScope` 不再变化，watcher 不会自动再触发。必须把 `rootEl` ref 放进 watch 源数组（`watch([rootEl, ...])`）才能在挂载后触发。验收测试必须同时断言「局部元素属性已生效」和「全局 `documentElement` 未变化」，不能只测后者造成假阳性通过。

### M2. 宿主业务区块标准桥（Block Contract，参数统一在 `schema.props`）

#### M2.1 参数与 props 解析约定

- 自定义 Block 的私有配置统一写在 `schema.props`（纯 JSON 对象）。`type`/`id`/`name`/`label`/`visible`/`visibleOn`/`hidden`/`disabled`/`className`/`style`/`onEvent` 等 Amis 标准通用字段仍写 `schema` 顶层，语义与内置组件一致。
- 公开纯函数 `resolveBlockProps(schema, data)`：返回对 `schema.props` 中字符串值与嵌套值做当前数据域表达式解析后的纯对象（复用 core 现有 `dataMapping`/`filterTpl` 规则，剔除结果为 `undefined` 的键，不改原 `schema`）。Block 内部透传给业务组件时用 `v-bind="resolveBlockProps(schema, data)"`，不直接 `v-bind="schema"`（防止框架字段泄漏进内层 DOM）。

#### M2.2 公开 Block 开发 API（`@maxid-open/vamis/blocks`，E2 已实现）

经 `packages/vamis/package.json` `exports["./blocks"]`（`src/blocks/index.ts`）公开导出；整个 `src/blocks` 闭包纯 `.ts`（零 `.vue`、不引 `vamis` 根入口、不引 `register.ts`/`lazy.ts` 全量渲染器，由 `vamis-sdk/__tests__/extension-blocks-entry.test.ts` 静态闭包测试锁定）：

- `useBlockValue(schema: MaybeRefOrGetter<SchemaObject>, options?: { disabled?: MaybeRefOrGetter<boolean | undefined> }): BlockValueApi`：
  - 底层直接复用 `vamis` 的 `useFieldValue(schema)`（继承 Form store / ValueHost / 数据域、`pipeIn`/`pipeOut` 与 flush 语义）；
  - 值绑定约定与内置 `Switch` 一致：有 `schema.name` 时读写表单/数据域同名变量（初值由 Form `data` 或宿主 `:data` 提供），无 `name` 时读写组件本地值（初值取 `schema.value`）；
  - 返回 `{ name, value, setValue(value, reason?), commit(value, reason?) => Promise<boolean>, flush, disabled, readonly, static, error, validate() }`：`setValue` 立即写值；`commit` 先经 `useBlockEvents` 派 `'change'`（payload 含 `value` 与 `[name]`），`event.prevented` 时不写值（与 `Switch.onToggle` 一致），`disabled`/`readonly`/`static` 时 `commit` 拒绝写入；`disabled` 支持 `schema.disabled/disabledOn` 或 `options.disabled` 覆盖，`readonly` 含 `readOnly/readOnlyOn` 与 `static`（复用 `formItemStatic`）。
  - 标签/FormItem 外壳约定：Block 作者可在自己的组件模板中按需要套 `FormItem` 外壳展示 label/错误样式，或在自定义 UI 内直接消费 `error`/`validate()`（`validate()` 走 `formApi.validateItem(name)`）。`vamis/blocks` 保持纯 `.ts` 不 import `FormItem.vue`。
- `useBlockEvents(): { emitEvent(event: string, payload?: unknown, native?): Promise<VamisEvent | undefined> }`：直接转发给当前 `SchemaRenderer` 注入的 `useRendererApi().dispatch`（完整走 `onEvent` 动作链、事件数据合并、`debounce`/`track` 与 `preventDefault`）；不在 `SchemaRenderer` 内时返回 `undefined` 安全兜底。
- `useBlockActions(schema: MaybeRefOrGetter<SchemaObject>, handlers: Record<string, BlockActionHandler>, options?: { valueApi?: BlockValueApi }): { doAction(action, data?) => Promise<boolean> }`：
  - 在 setup 中向当前 `useScoped()` 注册一个 `ScopedComponent`（`name`/`id` getter 指向当前 schema），`onBeforeUnmount` 自动 `unregister`（50 次挂载/卸载循环 `scoped.registry.length` 回零实测通过）；
  - `doAction` 命中 `handlers[type]` 时以 `dataMapping(action.args ?? {}, data)` 后的对象调用 handler 并返回 `true`；未命中自定义 handler 且为 `'setValue'` 且传了 `options.valueApi` 时写入 `valueApi`；否则返回 `false`；
  - 同时挂载 scoped `setData(values)`（支持 `{ value }` 或 `{ [name]: value }`）与 `getData()`，因此内置 `setValue` 动作（`applySetValue` 调 `component.setData`）不经自定义 actionType 兜底也能直接写 Block 值。
- `defineVamisBlock({ type, component, contract, renderer? }): { renderer: RendererConfig; contract: BlockContract }`：把 `Omit<BlockContract, 'type'>` 契约补全 `type` 与 `protocol: 1`，生成可直接传给 `:renderers` / `EmbedProps.renderers` 的 `RendererConfig`（`type` 固定以参数为准，`formItem` 默认取 `contract.formItem`）。

#### M2.3 `BlockContract`（纯数据契约，单一真源，E2 已实现）

`BlockContract` 定义在 `packages/vamis-core/src/block-types.ts`（纯 `.ts`），由 core 根出口、`@maxid-open/vamis-core/schema-ops` 与 `@maxid-open/vamis/blocks` 三处导出同一类型；`slots` / `events` / `actions` 子结构分别为 `BlockSlotContract`（含 `acceptTypes`/`minItems`/`maxItems`/`multiple`）、`BlockEventContract`（`label`/`description`/`dataSchema`）、`BlockActionContract`（`label`/`description`/`argsSchema`）。另导出纯函数 `blockContracts(...items)` 把多个契约或 BlockDefinition 汇总成 `{ [type]: BlockContract }` 映射供 `validateSchema` 使用。

- **一份契约三处消费**：`propsSchema` 同时用于 M5 `validateSchema` 校验 `schema.props`、AI 工具的 JSON Schema 约束输出、属性面板表单字段生成（每个参数 `field.name` 写成 `'props.' + key`）。
- 文案 i18n：`name`/`description`/`label` 支持词包 key，经 `env.translate` 渲染；Block 自带运行时内置提示词包由 Block 作者通过 `registerLocalePack` 注册，不写进 Vamis 默认语言包。
- 构建期白名单：Block 组件由宿主代码静态 import 后通过实例级 `renderers` 注册；Schema 只含字符串 `type`，不含模块路径、动态 `import()` URL 或函数。`requiredEnvCapabilities` 在 `validateSchema` 时与宿主传入的可用 env 能力清单比对，缺失报 `ENV_CAPABILITY_MISSING`（不渲染运行期空白冒充成功）。

### M3. 远程数据源与取数收口（不加特定后端概念）（E4b 已核查与补齐）

#### M3.1 `requestApi` 统一收口核查结论（已落地守卫与运行测试）

- **源码级核查证据**：`vamis-sdk/__tests__/extension-m3-source-guard.test.ts`（2 项）扫描 `packages/vamis/src` 全部生产 `.ts`/`.vue`，`env.fetcher(` 与 `useEnv().fetcher(` 直接调用均为 **0**；并断言远程选项核心文件（`optionsControl.ts`、`useTreeField.ts`、`useTreeState.ts`、`Picker.vue`、`ChainedSelect.vue`）均调用 `requestApi(`。`InputCity.vue` 只导入 `../../data/cityData` 本地静态库、无 `requestApi` 与远程 `source`。
- **逐入口映射表（核查属实）**：

| 场景 / Amis type | 实现链 | 远程入口字段 | `requestApi` 调用位置 | `source:{operation}` 与 `source:{url}` 一致性 |
|---|---|---|---|---|
| `select` | `Select.vue` → `useOptionsControl`（`optionsControl.ts`） | `source` / `autoComplete` / `searchApi` | `optionsControl.ts`（`loadSource`/`loadAutoComplete`/`loadSearch`，553/572/598 行） | 原样透传 `requestApi`，一致支持 |
| 级联选择 `cascader-select`（Amis 6.13 type，渲染器为 `NestedSelect.vue`） | `NestedSelect.vue` → `useOptionsControl` | `source` | 同 `optionsControl.ts` | 一致支持 |
| `tree-select` | `TreeSelect.vue` → `useTreeField`（`useTreeField.ts`） | `source` / `initApi` / `deferApi` | `useTreeField.ts`（346/379/436 行） | 一致支持 |
| `picker` | `Picker.vue`（非 `embed` 模式；`embed` 内嵌 CRUD 由 CRUD 自身经 `requestApi` 拉取，Picker 不重复拉） | `source` | `Picker.vue`（540 行） | 一致支持（响应读数组或 `options`/`items`/`records`） |
| 懒加载 `deferApi` | `useTreeState.ts`（树/级联懒加载展开；Nav 懒加载亦走 `requestApi`） | `deferApi` / 节点 `deferApi` | `useTreeState.ts`（180 行） | 一致支持 |
| `input-city` | `InputCity.vue` → `cityData` | 无远程 `source`（纯本地静态行政区划数据） | 不发网络请求（维持现状） | 不适用，如实声明为纯本地静态组件 |

- **运行级测试证据**：`vamis-sdk/__tests__/extension-data-source-ui.test.ts`（3 项）真实挂载 `select`、`tree-select`、`cascader-select`、`picker` 四个组件：`source: { operation }` 已注册时全部经 `env.operations` handler 取数（`fetcher` 0 次调用）且下拉渲染出远程选项 label；`vamis.embed` 下 `source: { operation }` 未注册时**零 `fetcher` 调用、零网络回落、不渲染任何远端选项、向 `env.notify` 上报 `Unregistered SDK operation` 错误且组件不崩溃**；HTTP `url` source 返回裸 `items` 数组信封时选项组件经 `normalizePayload` 后正常解析渲染。
- **`requestApi` 的 operation 严格边界（既有实现，E4b 以测试加固锁定）**：
  - 只要对象含 `'operation' in api` 即按 SDK 分流，**永不落入 HTTP `fetcher` 分支**；`validOperation` 要求无 `url` 键、`operation` 为非空白字符串、`method` 仅允许 `get`/`post`/`put`/`patch`/`delete`（可省略）、`data` 若给须为 plain object；违反抛 `Invalid SDK operation: ...` 且不调用 `fetcher`。
  - 拦截器（接口级 `requestAdaptor` 与全局/实例 `apiRequestInterceptors`）不得改写 `operation` 名或混入 `url`（URL 也必须为空串），否则抛 `An interceptor cannot change SDK operation or combine it with a url`。
  - **绑定校验先于缓存读取**：未注册 `operation` 抛 `Unregistered SDK operation: <name>`，即使此前已有该 operation 的数字缓存条目也**不返回旧缓存**、**不调用 `fetcher`**（「先缓存后删除 `env.operations[name]`」测试已锁定）。
  - **`operation` handler 返回契约（与 HTTP `fetcher` 不同，务必区分）**：handler 必须返回 plain object 信封 `{ status: number, data: unknown, msg?: string }`（`status` 为有限数字、必须显式含 `data` 键、`msg` 若给须为字符串），否则抛 `Invalid response for SDK operation: <name>`；内核只取 `{ status, msg, data }` 继续后续处理（刻意不让 `errno`/`errorCode` 覆盖显式 `status`，**不经 `normalizePayload` 的错误码映射**）。handler 签名为 `(data, { signal? }) => Promise<{ status, data, msg? }>`。

#### M3.2 `env.fetcher` 与 `normalizePayload` 返回契约及分页约定（已文档化到 `RendererEnv.fetcher` JSDoc）

调用链：`requestApi` → `fetchAndFinalize` 调 `ctx.env.fetcher(api, payload, { signal? })`（仅当 `env.fetcher.length >= 3` 时传第三参 `{ signal }`，兼容两参签名）→ `raw` 阶段实例/全局响应拦截器（在 `finalize`/`normalizePayload` 之前，适合整体解密还原信封）→ `api.adaptor`（字符串脚本受 `env.trusted` 管控，宿主优先在 `fetcher` 出口归一以避免脚本）→ `normalizePayload` → `api.responseData` 映射（若有）→ `normalized` 阶段响应拦截器。

`normalizePayload(raw)` 默认识别范围（以代码实测锁定）：

| 输入形态 | 归一结果 `Payload` | 说明 |
|---|---|---|
| 非对象（`null`/`undefined`/string/number/boolean） | `{ status: 0, ok: true, data: raw }` | 原始值直接作 `data` |
| 自有键 `errorCode`（最高优先） | `status = body.errorCode`、`msg = errorMessage \|\| errorMsg \|\| msg` | 后述 `status` 为数字时 `payload.ok = (status === 0)` |
| 自有键 `errno`（其次） | `status = body.errno`、`msg = errmsg \|\| errstr \|\| msg` | 同上 |
| `error` 为含 `code` 键的 plain object | `status = error.code`、`msg = error.message` | 同上 |
| 自有键 `error` 且非 object（数字标量） | `status = body.error`、`msg = errmsg \|\| msg` | 同上 |
| 以上均未产生数字 `status` 但 `body.status` 本身是数字 | `{ status, msg: body.msg \|\| body.message, defaultMsg, data: body.data, ok: status === 0, msgTimeout, errors }` | `requestApi` 最终返回的 **`ApiResult.ok`** 判定为 `status === 200 \|\| (payload.ok !== false && status === 0)`，因此 **`status: 200` 在 `requestApi` 结果里 `ok === true`**（注意 `payload.ok` 字段对 200 是 `false`，判断成功请读 `ApiResult.ok`） |
| 无数字 `status` 但顶层有 `items`/`rows`/`list` 数组 | `{ status: 0, ok: true, data: body }` | `data` 保留**整个响应对象**（含 `count`/`total` 等同级字段），不是只抽数组 |
| 其它普通对象 | `{ status: 0, ok: true, data: body }` | 整个对象作 `data` |
| 裸 JS 数组（直接作为 `fetcher` 返回值） | 现状展开成数字键对象 `{0:..., 1:...}`（如实记录并测试锁定，不改轨道 A 行为） | **宿主必须在 `fetcher` 出口包成 `{ status: 0, data: list }` 或 `{ items: list }`** |

分页与列表读取约定：

- 请求侧（CRUD）：分页参数键为 `page`、`perPage`、`orderBy`、`orderDir`（GET 按规则拼入 URL query，POST/PUT/PATCH/DELETE 作 body `data`）。
- CRUD 分页响应（`parseListPayload`，`crudHost.ts`）：`data` 为数组时 `{ items: data, total: data.length }`；`data` 为对象时数组取 `data.items || data.rows || data.list || []`（`[]` 在 JS 为真值，所以空的 `items` 会优先于非空 `rows`），总数取 `Number(data.total ?? data.count ?? items.length)`（`total` 优先于 `count`，再回退当前页条数）。
- 选项组件响应（`optionsFromPayload`）：`data` 为数组直接用；对象时依次看 `options` 数组 → `items` 数组 → 空数组（`picker` 额外兼容 `records` 与整个对象数组兜底）。

宿主在 `fetcher` 出口归一示例（替代 Schema 内 `responseAdaptor` 字符串脚本）：

```ts
const env = createDefaultEnv({
  async fetcher(api, data, opts) {
    const raw = await fetch(api.url!, { method: String(api.method || 'get').toUpperCase(), signal: opts?.signal }).then((r) => r.json())
    if (raw.code !== 0) return { status: raw.code || -1, msg: raw.message || '请求失败', data: null }
    const payload = raw.result
    if (payload && Array.isArray(payload.records)) return { status: 0, data: { items: payload.records, total: payload.totalCount } }
    if (Array.isArray(payload)) return { status: 0, data: payload }
    return { status: 0, data: payload ?? {} }
  },
})
```

#### M3.3 实例级精确缓存失效（E4b 新增并落地）

- **适用缓存层**：`requestApi` 的数字缓存（仅当 schema/api 的 `cache` 字段为 `> 0` 数字时启用；未开数字 `cache` 的请求本来就不写这层缓存，另有身份分区的 `invalidateEnvCache` 负责登出/切租户/撤权时的全分区失效与在途请求中止）。
- **公开出口**（`packages/vamis-core/src/utils/api.ts` 实现，经 `@maxid-open/vamis-core` 主出口导出）：
  - `invalidateApiCache(env: RendererEnv, matcher?: ApiCacheInvalidateMatcher): number`（返回实际删除的缓存条数）；
  - `normalizeCacheUrlPrefix(prefix: string): string`、`matchCacheUrlPrefix(cachedUrl: string, normalizedPrefix: string): boolean`（纯函数匹配工具）；
  - 类型 `ApiCacheInvalidateMatcher`（在 `types.ts`）：`{ operation?: string | readonly string[]; urlPrefix?: string | readonly string[] }`；
  - `createDefaultEnv` 在返回的 `env` 上默认绑定 `env.invalidateApiCache(matcher)`（若宿主通过 `overrides` 自带 `invalidateApiCache` 则尊重宿主实现不覆盖）。
- **匹配与安全规则（测试逐项锁定）**：
  1. **实例分区隔离**：只清理 `getCachePartitionKey(env)` 对应分区的条目（缓存条目显式记录写入时的 `partition` 元数据），同页其它 `VamisRoot`/`vamis.embed` 实例分区缓存不受影响；
  2. **`operation` 匹配**：按 operation 名精确匹配（支持字符串或数组），清掉该 operation 在该分区下所有参数 `data` 变体的缓存；
  3. **`urlPrefix` 规范化段边界匹配**：剥离 `http(s)://origin`、查询串与 hash、补前导 `/`、去掉尾部多余 `/`（根 `'/'` 保留）后，要求缓存 URL 路径与规范化前缀相等或以 `前缀 + '/'` 开头——因此 `/api/item` 匹配 `/api/item?a=1` 和 `/api/item/1`，**不匹配** `/api/item-log`；`'/'` 匹配所有 `/` 开头的 URL 且**只作用于 `url` 类缓存，不误清 `operation` 类缓存**；
  4. **组合与默认语义**：`operation` 与 `urlPrefix` 同时给出为 **OR** 关系；显式给出空条件（`{ operation: [] }` 或 `{ urlPrefix: '' }`）匹配 0 条返回 `0`（防误全清）；不传 `matcher` 或两者都未给出时，仅清空**当前分区**全部数字缓存；
  5. **边界说明**：只失效网络层 `cache` 缓存，不清组件已加载到内存的 `options` 数组；宿主在基础数据变更后应先调 `invalidateApiCache` / `env.invalidateApiCache`，再触发对应组件 `reload` 或 `source` 刷新（或改变查询参数）以拉取新数据。

### M4. 通用 Schema 模板（`vamis.template/v1`）

#### M4.1 模板格式（纯 JSON/YAML，独立信封）

```yaml
apiVersion: vamis.template/v1
kind: UiTemplate
metadata:
  name: list-drawer-detail
  version: 1.0.0
  title: 列表与抽屉详情模板        # 字面量或词包 key
  category: list
  tags: [list, drawer]
spec:
  params:                        # JSON Schema 2020-12 常用子集
    type: object
    required: [listOperation, columns]
    properties:
      title:
        type: string
        title: 页面标题
        default: 数据列表
      listOperation:
        type: string
        title: 列表 operation 名
      columns:
        type: array
        minItems: 1
        title: 展示列
        items:
          type: object
          required: [name, label]
          properties:
            name:  { type: string, title: 字段名 }
            label: { type: string, title: 列标题 }
      extraFilters:
        type: array
        title: 扩展筛选项
        default: []
  bindings:
    - { from: 'title', to: '/title', transform: 'literal' }
    - { from: 'listOperation', to: '/body/0/api', transform: 'operationApi' }
    - { from: 'columns', to: '/body/0/columns', transform: 'columns' }
  slots:
    - name: 'extraFilters'
      path: '/body/0/filter/body'
      mode: 'appendItems'        # 白名单：set | merge | appendItems | replaceItems
      acceptTypes: ['input-text', 'select', 'input-date-range']
      maxItems: 8
  schema:                        # 骨架：普通 Vamis Schema
    type: page
    title: '数据列表'
    body:
      - type: crud
        api: { operation: 'pending.list' }
        columns: []
  requirements:
    renderers: ['page', 'crud', 'form', 'drawer', 'dialog']
    operationsFromParams: ['listOperation']
```

- **`kind: UiTemplate` 不直接送运行时渲染**：`VamisRoot`/`vamis.embed` 只接普通 Schema；若误传 `kind: 'UiTemplate'` 文档对象给入口工具函数，入口工具应先调实例化器，运行时本身只消费普通 Schema（`UiTemplate` 信封不注册为运行时渲染器 type）。

#### M4.2 参数映射与占位规则

- **禁止 `${}` 作为模板参数占位**（避免与运行时公式数据域混淆、二次求值或未替换被求值为空串）。
- **`bindings` 为主**：每条 `{ from, to, transform }` 中：
  - `from` 为 `spec.params.properties` 中声明的参数名（支持点路径取嵌套参数子字段，但顶层参数必须在 `params` 声明）；
  - `to` 为模板骨架内的 **JSON Pointer**（如 `/body/0/api`）；
  - `transform` 仅允许规范内置枚举（`literal` 原值写入、`operationApi` 字符串包为 `{ operation: value }`、`urlApi` 包为 `{ url: value }`、`columns` 列参数数组映射、`text` 转字符串字面量等），**不支持任何 JS 函数字符串或脚本**。
- **`{{ $param.<name> }}` 显式标记为辅**：仅允许出现在骨架字符串值中作参数文本插值（取值做字面量转义替换为字符串），实例化完成后产物中**不得残留任何 `{{ $param.` 子串**（若某参数未提供且无默认值且非必填，残留标记视为实例化错误而不是替换为空串冒充成功）。
- **`slots` 白名单**：槽值来自 `params` 中与 `slot.name` 同名参数（或 `options.slotValues` 显式传入）；校验目标路径存在、`mode` 合法、追加/替换的子节点 `type` 在 `acceptTypes` 内（未声明 `acceptTypes` 时按 `params` 对应项约束）、数量不超过 `maxItems`。

#### M4.3 纯函数契约与防覆盖（D4）（E3 已落地，落点 `core/src/template.ts`）

通过纯函数子出口 **`@maxid-open/vamis-core/template`**（`src/template.ts`，`package.json` `exports["./template"]`）导出，同时 core 根 `index.ts` 也转出；`src/template.ts` 运行时只引 `./schema-patch`、`./locale`、`./utils/json-schema-subset` 三个纯 `.ts` 模块（不引 `./schema-validate`、不引 `./actions/run`、不引 `vue` 运行时、不引 core 根桶），闭包零 `.vue`（静态闭包测试 + core `node` 环境 vitest 无 Vue 插件直接 import 双重锁定）。

实际类型与签名：

```ts
validateTemplate(template: unknown, options?: { locale?: string }): {
  valid: boolean
  diagnostics: TemplateDiagnostic[] // { code, severity: 'error' | 'warning', jsonPointer, message }，按 (jsonPointer, code) 排序
}

instantiateSchemaTemplate(template: unknown, params?, options?: { slotValues?: Record<string, unknown>; locale?: string }):
  | {
      ok: true
      schema: SchemaObject            // 纯净普通 Schema，无模板键、无函数、无 undefined 键、无随机 ID
      sourceMap: Record<string, string> // 模板骨架 JSON Pointer → 产物 JSON Pointer（原位映射，见下）
      requirements: {
        renderers: string[]           // 声明的 requirements.renderers（原序拷贝）或从产物收集的去重排序 type 列表
        missingOperations: string[]   // operationsFromParams 中解析值非非空字符串的参数名（声明序去重）
      }
      pendingBindings: string[]       // 值为 undefined 而未写入的 binding.from 列表（排序去重，骨架默认值保留）
    }
  | { ok: false; code: string; jsonPointer: string; message: string; diagnostics: TemplateDiagnostic[] }

createTemplateDraft(
  schema: SchemaObject,
  optionsOrSelections: CreateTemplateDraftOptions | TemplateDraftSelection[],
):
  | { ok: true; template: UiTemplate }
  | { ok: false; code: string; jsonPointer: string; message: string; diagnostics: TemplateDiagnostic[] }

// CreateTemplateDraftOptions：{ name, selections, slots?, version?, title?, category?, tags? }（也支持直接传 TemplateDraftSelection[] 简写，name 从 schema.name/title 确定性 slug 推导）
// TemplateDraftSelection：{ path, name, title?, transform?, type?, required? }
// selections 项 path 必须在原 Schema 中存在；name 须匹配 /^[A-Za-z_][A-Za-z0-9_]*$/；transform 默认 literal；type 缺省按默认参数值推断。

paramsToFormSchema(
  paramsSchemaOrTemplate: Record<string, unknown> | UiTemplate, // 支持直接传 spec.params 或整个 UiTemplate
  options?: { title?: string; labelWidth?: string | number; showSubmit?: boolean; submitLabel?: string; locale?: string },
): SchemaObject

computeSchemaHash(schema: unknown): string // 16 位小写 hex

evaluateTemplateUpdate(
  currentSchema: SchemaObject,
  baseSchemaHash: string,
  nextSchema: SchemaObject,
  options?: { forceReset?: boolean },
): {
  modifiedByHuman: boolean
  canApply: boolean
  baseSchemaHash: string
  currentSchemaHash: string
  nextSchemaHash: string
  changedPaths: string[]
}
```

实例化与校验细则（与实现一致）：

1. **前置模板门禁**：`instantiateSchemaTemplate` 内部先跑 `validateTemplate`，模板本身非法直接返回 `ok: false`（`code`/`jsonPointer`/`diagnostics` 取首条诊断），不抛异常、不改入参。`validateTemplate` 校验：`apiVersion === 'vamis.template/v1'`、`kind === 'UiTemplate'`、`metadata.name/version` 非空、`spec.params` 为 `type: 'object'`（或省略 `type`）的 JSON Schema 对象且每个 `default` 自校验通过、骨架 `spec.schema` 为 plain object、`bindings` 的 `from` 顶层参数已声明/`to` 为合法 JSON Pointer（RFC 6901 `~0`/`~1` 转义校验 + 拒绝 `__proto__`/`constructor`/`prototype` 段）且不重复/`transform` 在白名单、`slots` 的 `name` 非空且不重复/`path` 非根合法 JSON Pointer/`mode` 在白名单/`acceptTypes` 为字符串数组/`minItems`/`maxItems` 为合法非负整数且 `min <= max`、`requirements` 结构及 `operationsFromParams` 参数已声明；骨架字符串中禁止 `${...$param...}` 或 `${param.*}`（`TEMPLATE_PARAM_IN_EXPR_FORBIDDEN`）、禁止非 `$param.<path>` 形式的 moustache（`TEMPLATE_PLACEHOLDER_SYNTAX_INVALID`）及引用未声明顶层参数的 `{{ $param.x }}`（`TEMPLATE_PLACEHOLDER_UNKNOWN_PARAM`）。
2. **参数解析与校验**：克隆传入 `params`（非 plain object 报 `TEMPLATE_PARAMS_INVALID`，`jsonPointer: '/params'`），缺失键填入 `properties[k].default` 的深拷贝，再按共享 JSON Schema 子集校验（`requiredAtChild: true`，`required` 缺失报在具体子键）：错误指针映射为 `/params` 或 `/params/<子路径>`（如 `/params/listOperation`、`/params/columns`、`/params/pageSize`），错误码 `TEMPLATE_PARAMS_INVALID`，`diagnostics` 列出全部参数错误。共享子集抽取在 `core/src/utils/json-schema-subset.ts`（支持 `type`/`enum`/`const`/`minimum`/`maximum`/`exclusiveMinimum`/`exclusiveMaximum`/`minLength`/`maxLength`/`pattern`/`minItems`/`maxItems`/`items`/`required`/`properties`/`additionalProperties: false`），E2 `schema-validate.ts` 已改为复用同一实现（默认 `requiredAtChild: false` 保持 E2 原指针语义与测试零回归）。
3. **执行顺序固定为 slots → bindings → `{{ $param.* }}` 文本占位 → 残留检查**：
   - **slots**：目标 `slot.path` 必须已存在于当前工作骨架（否则 `TEMPLATE_SLOT_INVALID`）。槽值优先取 `options.slotValues[slot.name]`（自有属性），否则取 `resolvedParams[slot.name]`；仍 `undefined` 则跳过该槽保留骨架默认。`slot.name` **不要求**在 `params.properties` 声明（纯槽参数）。`appendItems`/`replaceItems` 要求数组槽值，`minItems`/`maxItems` 约束插入数组本身的长度；声明 `acceptTypes` 时每个子项须为带合法 `type` 的对象且 `type` 命中 `acceptTypes`（大小写不敏感）；未声明 `acceptTypes` 且 `slot.name` 在参数表中时按参数 JSON Schema 复核。`set` 原位替换目标节点（有 `acceptTypes` 时校验单对象或数组子项 `type`）；`merge` 要求槽值与目标均为 plain object 并做**浅合并**（值深拷贝）。
   - **bindings**：`from` 支持点路径读取嵌套参数子字段（支持数组数字下标），值 `undefined` 时跳过写入并加入 `pendingBindings`（骨架对应位置默认值保留）。`transform` 执行：`literal` 深拷贝原值；`text` 字符串原样、对象/数组 `JSON.stringify`、其余 `String(v)`；`operationApi` 要求去空白后非空且不含空白/`{}` 字符并包为 `{ operation }`；`urlApi` 要求非空字符串且拒绝 `javascript:`/`data:` 协议并包为 `{ url }`；`columns` 要求数组（对象项深拷贝、字符串项映射为 `{ name: s, label: s }`）。transform 输入不满足约束报 `TEMPLATE_BINDING_INVALID`，`jsonPointer: '/params/<顶层参数>'`；写入目标指针父路径必须存在，已存在键/节点用 `replace`、不存在键用 `add`（经 `applySchemaPatch` 原子执行）。
   - **`{{ $param.<path> }}` 文本插值**：只处理字符串中的 `$param.<合法路径>`；值为 `undefined`/`null` 时保留原标记不替换，最后任何字符串仍含 `{{` 或 `}}` 即报 `TEMPLATE_PLACEHOLDER_UNRESOLVED`（`jsonPointer` 指向残留位置，绝不用空串冒充成功）；字符串参数按字面值原样插入（不额外加引号转义，避免破坏既有文案），数字/布尔转字符串，其余对象 `JSON.stringify`。运行时 `${...}` 公式不含 `$param` 时原样保留，实例化产物里正常由运行时数据域求值。
   - **`sourceMap`**：因实例化仅做原位节点写入与字符串替换、不搬移骨架节点，`sourceMap` 记录 `'' → ''` 加所有已应用 `slot.path → slot.path` 与所有声明的 `binding.to → binding.to`（键排序）。产物经纯 JSON 深拷贝规范化（对象键按码元排序、剔除 `undefined`/函数键、非有限数字抛错转失败），冻结入参下同参输出 `JSON.stringify` 逐字节一致、与输入零共享引用。
4. **参数表单 `paramsToFormSchema` 映射表**（输出普通 `type: 'form'` Schema，`data` 填参数 `default`，字段 `name` 为参数名、`label` 取 `title || key`、`required` 按 `params.required` 写入；`options.showSubmit` 为 `true` 时输出单个 `primary: true` 的 `submit` 按钮（默认文案取 `Template.submitLabel` 词包，可用 `submitLabel`/`locale` 覆盖），否则输出 `actions: []` 不自带底部按钮；所有映射目标均为已注册的 `isFormItem` 渲染器，不依赖 `vamis-editor`）：
   - `enum`（非空数组）→ `select`（`options` 由枚举值生成 `{ label, value }`）；
   - `type: 'boolean'` → `switch`；
   - `type: 'number' | 'integer'` → `input-number`（透传 `minimum`→`min`、`maximum`→`max`，`integer` 设 `precision: 0`）；
   - `type: 'string'` → `input-text`（`format: 'textarea'` → `textarea`）；
   - `type: 'array'`：`items.enum` → 多选 `select`（`multiple: true`）；`items.type === 'string'` → `input-tag`；其余 → `input-array`（`items` 为子字段 schema 数组；自由数组项给单 `items` 字段模板）；
   - `type: 'object'` 且声明 `properties` → `fieldset`（`title` 为字段标题，子字段 `name` 用 `父name.子key` 路径名、`required` 保留）；无 `properties` 的自由 `object` → `textarea`（`rows: 3`）。
5. **真源与防覆盖**：实例化产物为普通 Schema 真源；宿主侧元数据记录 `baseSchemaHash = computeSchemaHash(schema)`。`computeSchemaHash` 对规范化 JSON（对象键按 UTF-16 码元排序、剔除 `undefined`/函数/原型污染键、非有限数字报错）计算纯 JS 双 FNV-1a-32（种子 `0x811c9dc5` 与 `0x9e3779b9`）拼接的 **16 位小写 hex**，同步、无 `node:crypto` 依赖，浏览器与 Node 输出一致。改参数重实例化前用 `evaluateTemplateUpdate(currentSchema, baseSchemaHash, nextSchema)` 判定：哈希一致（未手改）时 `modifiedByHuman: false, canApply: true`；不一致时 `modifiedByHuman: true, canApply: false` 并给出 `changedPaths`（当前 Schema 与待写入 Schema 的差异 JSON Pointer 排序列表，供宿主展示确认）；仅当调用方传 `forceReset: true`（用户显式确认「从模板重置」）时 `canApply` 才为 `true`（`modifiedByHuman` 仍如实保持 `true`）。

### M5. 通用静态 `validateSchema` 与通用 Patch

#### M5.1 定位：作者态/保存前门禁 ≠ 运行时行为

- `validateSchema` 是生成期/保存前校验工具，**严格拦截未声明类型与未绑定接口**；Vamis 运行时（`VamisRoot`/`vamis.embed`）保持 Amis 式宽容渲染（未知类型显示占位并 `onDiagnostic` 上报，不在运行时抛错阻断整页）。两者互不替代，互不改变对方验收规则。

#### M5.2 接口与诊断（E2 已实现，落点 `core/src/schema-validate.ts`）

通过纯函数子出口 **`@maxid-open/vamis-core/schema-ops`**（`src/schema-ops.ts`，`package.json` `exports["./schema-ops"]`）导出（同时 core 根 `index.ts` 也转出）；`src/schema-ops.ts` 闭包零 `.vue`、不引 core 根桶（静态闭包测试 + core `node` 环境 vitest 直接 import 双重锁定）。

`SchemaValidationContext` 实际字段：

```ts
export interface SchemaValidationContext {
  availableTypes: Iterable<string>            // 必填：内置 + 宿主局部 renderers 允许的 type（大小写不敏感比对）
  contracts?: Record<string, BlockContract | Record<string, unknown>> // BlockContract（或含 events 的对象）
  availableOperations?: Iterable<string>      // 不传时若传了 env.operations 则从 env.operations 键派生；两者都无则不检查存在性
  customActionTypes?: Iterable<string>        // 允许的额外 actionType（另自动并入 env.actionHandlers 键）
  availableEnvCapabilities?: string[]         // 不传且传了 env 时自动按 env 上存在的 fetcher/operations/confirm/notify/wsFetcher 派生
  availableEvents?: Record<string, Iterable<string>> // 可选：按组件 type 提供可用事件名列表
  checkExpressions?: 'syntax' | 'strict'      // 默认 syntax：只 parse AST 语法
  strictFunctions?: boolean                   // true 时对 AST 中 func_call 未注册函数名给 warning（不阻断 valid）
  trusted?: boolean                           // 默认 false：非 true 时字符串 adaptor/script 报 UNSAFE_SCRIPT
  locale?: string                             // 诊断 message 语言（'zh-CN' / 'en-US' 等，走 registerLocalePack 非覆盖词包）
  env?: RendererEnv                           // 可选：自动派生 operations / actionHandlers / formulaFilters（lexer isFilter）/ env 能力
  extraRules?: SchemaValidationRule[]         // type 别名函数 `(schema, ctx) => ValidationDiagnostic[]`，每次 validate 每条规则只调用一次
}
```

- **已实现的 `error` 级诊断码**：
  - `UNKNOWN_RENDERER_TYPE`（未在 `availableTypes` 内；指针 `/.../type`；建议 `suggestions` 先按编辑距离相近排序，距离过大无近似时回退给前几个合法候选）；
  - `BLOCK_PROPS_INVALID`（Block `schema.props` 违反 `propsSchema`；支持 `type`/`required`/`properties`/`additionalProperties: false`/`items`/`enum`/`const`/`minimum`/`maximum`/`minLength`/`maxLength`/`minItems`/`maxItems`；`required`/`minItems` 报在容器指针，字段类型/未声明键报在字段指针；**`props` 内部业务对象的 `type` 字段不当渲染器遍历**）；
  - `SLOT_TYPE_NOT_ALLOWED`（Block 声明的 slot `acceptTypes` 外的子组件 `type`）与 `SLOT_CARDINALITY_INVALID`（slot `minItems`/`maxItems` 超限）；
  - `MIXED_API_BINDING`（同一 api 对象同时有非空 `url` 与 `operation`）与 `UNKNOWN_OPERATION`（在检查目录且未登记时，附相近建议）；
  - `UNKNOWN_COMPONENT_EVENT`（Block `events` 或非 Block 的 `contract.events` / `availableEvents` 提供事件名表时检查 `onEvent` 键；未提供事件表不检查，绝不误报）；
  - `UNKNOWN_ACTION_TYPE`（非 `getAction` 运行时注册内置动作、不在 `customActionTypes` 且不在 `env.actionHandlers` 内；内置动作名直接读 `actions/registry.ts` 实时注册表，经 `schema-validate.ts` `import './actions/run'` 保证内置动作已注册，纯 `.ts` 零 `.vue`，零手写漂移清单）；
  - `MISSING_COMPONENT_ID`（`componentId` 在文档所有节点的 `id`/`name` 中均找不到；支持前向引用，先走完后统一判定）；
  - `ENV_CAPABILITY_MISSING`（Block `requiredEnvCapabilities` 缺失）；
  - `UNSAFE_URL`（`javascript:`/`data:` 协议字符串）与 `UNSAFE_SCRIPT`（非 `trusted: true` 下字符串 `adaptor`/`requestAdaptor`/`responseAdaptor`/`onClick` 或 `custom` 动作 `args.script`）；
  - `EXPR_SYNTAX_ERROR`（`*On` 表达式字段（跳过 `addOn`）或任意字符串内 `${...}` 插值的 AST `parse` 失败；平衡引号/括号扫描器支持 `${IF(flag, "}", 1)}` 内嵌 `}`，未闭合 `${` 报同码；lexer `isFilter` 合并全局与 `env.formulaFilters` 过滤器名）；
  - `EXTRA_RULE_ERROR`（宿主 `extraRules` 规则抛异常时隔离上报为诊断而不击垮校验器）。
- **`warning` 级诊断码（不阻断 `valid`）**：`MISSING_ACTION_TARGET`（`target` 为纯标识符 `^[\w-]+$`、非 `'window'` 且在文档 `id`/`name` 中找不到；CSS 选择器/逗号多目标/动态 `${}` 一律不检查）、`UNKNOWN_FORMULA_FUNCTION`（仅 `strictFunctions: true` 时对 AST `func_call` 的 `identifier` 不在内置函数名集合（`Evaluator.defaultFunctions` + `Evaluator.prototype` 方法名）∪ `env.formulaFunctions` 内时给出）。
- **`extraRules` 原始 message 保留**：宿主规则返回的诊断直接使用其原始 `message` 并入排序，不被翻译模板覆盖。
- **通用性边界（E2 明确不做）**：不维护通用内置「叶节点黑名单」去猜非 Block 组件能否写 `body`（避免误伤布局包装器）；非 Block 组件的子结构约束后续由组件契约 `slots` 契约投影提供后再开。`checkExpressions` 的 `'strict'` 目前与 `'syntax'` 同样只做 AST 语法 + `strictFunctions` 提示，不做动态变量存在性强校验。
- 诊断结果按 `jsonPointer` 再 `code` 的码元顺序确定性排序（不用受环境语言影响的 `localeCompare`），同一 `(code|jsonPointer|severity)` 去重；`valid = diagnostics.every(d => d.severity !== 'error')`。

#### M5.3 通用 Schema Patch `applySchemaPatch`（E2 已实现，落点 `core/src/schema-patch.ts`）

- 签名 `applySchemaPatch(schema, { operations, baseRevision?, currentRevision? }): ApplySchemaPatchResult`（经 `./schema-ops` 与 core 根导出）：严格支持 **RFC 6902** 五种操作 `add` / `replace` / `remove` / `move` / `copy`（不另造 `insert`/`update` 同义键），完整 JSON Pointer 转义（`~1`→`/`、`~0`→`~`，校验非法 `~` 转义），数组 `add` 支持数字下标插入与 `'-'` 追加、`replace` 只替换已有下标、`move` 先删后插（`path` 在 `from` 移除后求值）、`copy` 深拷贝源值后插入。
- **整批原子性**：在深拷贝副本上顺序应用，任一操作失败整批放弃并返回 `{ ok: false, schema: 原输入引用, code, jsonPointer, message }`（原输入深度冻结亦可通过）；插入/替换值逐项深拷贝，产物与 `operations[i].value` 零引用共享。
- **防原型污染**：路径任意段出现 `__proto__` / `constructor` / `prototype` 一律拒绝（报 `PATCH_FORBIDDEN_KEY`）。
- 稳定错误码：`REVISION_CONFLICT`（`baseRevision` 与 `currentRevision` 同传且不同，带 `conflict: true` 且零操作执行）、`PATCH_INVALID_POINTER`、`PATCH_PATH_NOT_FOUND`、`PATCH_FORBIDDEN_KEY`、`PATCH_MOVE_INTO_SELF`（把值 move 进自身子路径）、`PATCH_INVALID_ROOT`（根 remove/非纯对象根替换）、`PATCH_INVALID_OP`（未知 op 名）、兜底 `PATCH_FAILED`。
- 不向业务 Schema 注入 `$$id`；数组下标定位对并发插入敏感，跨会话/并发修改场景必须传 `baseRevision` / `currentRevision` 做前置拦截，不能盲按旧下标写。

### M6. 辅助设计工具三档（设计器为辅）（E4a 已落地实现，落点见下）

#### M6.1 第 0 档（默认）：模板参数表单 + 实时预览（`@maxid-open/vamis/template-panel`）

- 公开子出口：`packages/vamis/package.json` `exports["./template-panel"]` → `packages/vamis/src/template-panel/index.ts`，导出 `TemplateParamsPanel` 组件、`TemplateParamsApplyPayload` 类型、`registerTemplatePanelLocales` / `TEMPLATE_PANEL_LOCALES`。
- **为什么放在 `packages/vamis` 而非 `vamis-editor`**：`package-boundary.test.ts` 静态禁止 `packages/vamis/src` 依赖 `vamis-editor`，再加 E4a 闭包守卫（AST 跳过纯类型导入分析静态闭包：不含任何 `vamis-editor` 目录文件、不含源文本 `@maxid-open/vamis-editor`、不拉 `register.ts`/`lazy.ts` 全量渲染器注册表）双重锁定。组件自身用 core 的 `<SchemaRenderer>` 渲染 `paramsToFormSchema` 字段（配合 `provideData` + `provideValueHost` 写回草稿参数），用 core `<VamisRoot>` 渲染预览；**宿主负责加载渲染器注册表**（如 `import '@maxid-open/vamis'` 或 `vamis/lazy`），面板不偷偷拉全量注册。
- Props：`template`（`UiTemplate`，必填）、`modelValue`（参数草稿对象，支持 `v-model`）、`slotValues`、`baseSchema`、`currentSchema`、`baseSchemaHash`、`previewData`、`vamisEnv`（支持 `locale`/`translate` 等）、`availableTypes`、`title`、`showPreview`（默认 `true`）。
- 交互与事件契约：
  - 修改表单字段即更新草稿参数（经 `setByPathCopy` 支持 `fieldset` 点路径名）并 emit `update:modelValue`；草稿实时预览用 `instantiateSchemaTemplate` 跟随草稿参数立即更新（不写宿主页面）。
  - 点击「应用参数」（`data-template-panel-apply`）才做最终确认：先跑 `validateTemplate` 与 `instantiateSchemaTemplate` 参数/槽位/transform 校验，失败时**不 emit `apply`**，展示 `data-template-panel-error` 并 emit `diagnostics`（如 `TEMPLATE_PARAMS_INVALID` 指向 `/params/<参数>`）；成功才 emit `apply`，载荷 `TemplateParamsApplyPayload` = `{ params, schema, hash, baseSchemaHash: hash, forceReset, pendingBindings, sourceMap }`（`hash = computeSchemaHash(schema)`，同步给出下一轮 `baseSchemaHash` 基准）。
  - **手改防覆盖**：同时提供 `currentSchema` 与 `baseSchemaHash` 时，用 `evaluateTemplateUpdate` 判定是否已被手工改过。手改状态下 `protectedByHuman` 为 `true`：预览区默认展示 `currentSchema`（保留人工版本），显示 `data-template-panel-modified` 提示条，普通「应用参数」被拦下不 emit `apply`；只有点击提示条上的「从模板重置」（`data-template-panel-reset`）才以 `forceReset: true` emit `apply` 并把预览切到新实例化产物。宿主在 `apply` 回调里持久化 `payload.schema` 与新的 `payload.baseSchemaHash` 即完成闭环。
- 样式与 i18n：文案走 `TemplatePanel.*` 词包（非覆盖 `registerLocalePack`），`vamisEnv.translate` 已知键优先、未命中回退 `TemplatePanel` 词包。遵守 `style-system.test.ts` 标尺（无 `<style>`、无 Tailwind `text-xs`/`text-sm` 字号类与语义色类，提示色用 `:style` 的 `var(--destructive)`/`var(--muted-foreground)` token 引用，不用 `:style` 字面量色）。

#### M6.2 第 1 档（偶尔局部微调）：独立属性检查器 `VamisNodeInspector`（`@maxid-open/vamis-editor/inspector`）

- 公开子出口：`packages/vamis-editor/package.json` `exports["./inspector"]` → `packages/vamis-editor/src/inspector/index.ts`，导出 `VamisNodeInspector`、`ProjectedEnvelopePanel`、`parseTargetPath` / `getNodeAtTargetPath` / `replaceNodeFieldAtPath` 纯函数与 `NodeInspectorPatch` / `ProjectedApplyPayload` / `HostPropertySource` 类型（根 `tsconfig.typecheck.json` 补了 `@maxid-open/vamis-editor/*` paths 映射）。
- **闭包边界（AST 静态闭包测试锁定）**：`./inspector` 静态传递闭包不含 `manager.ts`、`plugin.ts`、`builtins.ts`、`VamisEditor.vue`、`EditorFrame.vue`、`palette.ts`、`interactions.ts`、`selection-overlay.ts`、`SchemaTreeNav.vue`、`EditorSourcePanel.vue`，也不 import 编辑器根桶 `@maxid-open/vamis-editor`。
  - 为切断闭包内唯一一处运行时反向引用，将 `EditorManagerKey` 抽到纯键模块 `packages/vamis-editor/src/manager-key.ts`（仅含 `import type { EditorManager }`，运行时零依赖 `manager.ts`）；`manager.ts` 原位置改为 `export { EditorManagerKey } from './manager-key'`（同一 `Symbol` 实例、旧导入路径完全兼容），`ContractReadonlyPropertyControl.vue` 改为从 `./manager-key` 导入。
- 复用 `SchemaControls.vue`（内部 `provideData`/`provideValueHost`/`SchemaRenderer` 回写）、`panels.ts`/`property-contract.ts`/`style-contract.ts`/`editor-i18n.ts` 的契约属性/样式组装与本地化，不重写控件实现。
- Props：
  - `schema?: SchemaObject`、`value?: SchemaObject | string`、`modelValue?: SchemaObject | string`（优先 `value ?? modelValue ?? schema`）；
  - `targetPath?: string`（默认 `''` 根节点；以 `/` 开头按严格 RFC 6901 JSON Pointer 解析支持 `~0`/`~1`，否则按点路径如 `body.0` / `body[0]`；拒绝 `__proto__`/`constructor`/`prototype` 与非法 `~` 转义；目标非 plain object 或不存在时渲染 `data-inspector-empty` 空态不报错）；
  - `propsNamespace?: string`（E4c 补齐的可选命名空间映射，用于直接微调 Block `schema.props` 等子对象内的参数：如传 `'props'` 时，`SchemaControls` 的 `:value` 绑定到 `targetNode.props`（面板初值即子对象字段值），`properties` 契约里的 `name` 仍写参数名本身如 `'title'`（满足 `isTopLevelPropertyName` 顶层标识符约束，不写 `'props.title'`），回写时 `patch.operations` 的 JSON Pointer 指向嵌套路径如 `/body/0/props/title`、值为 `undefined` 时删除该子字段；空值删除已不存在字段时不发无效 remove；底层先 `cloneSchema` 快照再调 `applySchemaPatch`，避免 Vue 响应式 Proxy 触发 `structuredClone` `DataCloneError`）；
  - `properties?: readonly ComponentPropertyContract[]`（自定义 Block 契约属性覆盖：经 `resolveEditorProperties` + `composePropertyContractPanel` `autoCollect: true` 自动成组，含词包 label 本地化）、`exclude?: string[]`；
  - `vamisEnv` / `amisEnv`（公共文案走统一 `EditorTranslateKey` 翻译通道，`provide` 自定义 `translate` 覆盖或继承 `useEditorTranslate`，调 `provideEditorPanelEnv()` 提供 standalone 环境；本刀文件不新增 `makeTranslator` 调用、无硬编码中文、`editor-i18n-guard` 白名单不超限）；
  - `envelope?: unknown`、`envelopeRegistry?: EnvelopeRegistry`、`envelopeCodec?: EnvelopeCodec`（可选信封输入，支持 `v-model:envelope` 与普通 `v-model`）、`readonly?: boolean`。
- 普通 Schema 模式事件契约（不私藏修改、不改入参）：
  - `patch`：`{ field, value, targetPath, operations: SchemaPatchOperation[], schema }`（`operations` 为精确到目标字段 JSON Pointer 的 `add`/`replace`/`remove` 原子补丁；值为 `undefined` 时删除该字段键并发 `remove`）；
  - `change`：修改后的**完整根普通 Schema**（不含 `$$id` 等编辑器内部键）；
  - `update:modelValue`：`modelValue` 为字符串时发 `formatSchemaAs` 同格式（JSON/YAML）字符串，否则发完整根 Schema 对象（仅 `:value` 字符串输入时也按字符串输出）。父组件 `v-model` 更新后下一次编辑自然基于最新 props；`readonly` 时 `SchemaControls` 禁用与 Inspector `onPatch` 守卫双重拦截。
- 面板模型兜底顺序：有自定义 `properties` 走契约覆盖 autoCollect；否则有专用面板 builder 走 `buildPanelBody` 全量契约属性/样式管线；两者皆无（如 `page` 既不在 `PANEL_BUILDERS` 也无 `ComponentContract`）先尝试契约 autoCollect，仍为空再退到编辑器 `fieldsForType` 字段表，最后退到目标节点顶层标量（`string`/`number`/`boolean`）字段兜底（生成对应原生 `input-text`/`input-number`/`switch`）。
- 信封 `lossless`/`subtree` 模式：当输入（`envelope` 或 `value`/`modelValue`）命中非 `vamis.native` 的 `lossless`/`subtree` codec 时，先把信封输入经 `cloneSchema`（JSON 快照）转成非响应式普通对象（避免 Vue 响应式 Proxy 导致宿主 codec 内 `structuredClone` 抛 `DataCloneError`），以 `codec.toSchema` 结果为根 Schema、`targetPath` 相对该根定位子节点；修改后调 `applyEnvelopeSchema` 写回克隆信封（指针外 `metadata`/未知键保留），`change` 发新的画布根普通 Schema，`update:envelope` 发新信封，`update:modelValue` 按原输入形态发完整信封对象或字符串。

#### M6.3 `projected` 受控编辑面板（`ProjectedEnvelopePanel`，E4a 已落地）

`VamisNodeInspector` 检测到当前 codec `roundTrip === 'projected'` 时自动渲染 `ProjectedEnvelopePanel`（也可单独从 `./inspector` 导入）；组件根带 `data-projected-panel`，分两块受控入口：

1. **补丁映射 `mapPatch`（属性修改 → 预演 → 差异展示与确认/导出/放弃）**：
   - 顶部投影根属性区复用 `buildInspectorPanelModel` + `SchemaControls` 展示 `codec.toSchema` 根属性；用户每次修改**不直接写回信封**，而是累积进本地 Schema 补丁草稿 `draftOps` 并调用 `applyEnvelopeCodecPatch(codec, draftOps, envelope)` 预演。
   - 预演结果中的 `unsupported` 数组**逐条**渲染在 `data-unsupported-path` 列表项中展示；同时提供三个动作：
     - 「仅应用可映射修改」（`data-projected-confirm-apply`）：仅当预演 `ok: true` 时可点（`ENVELOPE_MAP_PATCH_MISSING` 或补丁原子失败时禁用，只能放弃或导出提案）。确认后才把映射后信封 emit 出去（`update:envelope` / `change` / `projected-apply`），其中 `projected-apply` 载荷 `{ envelope, unsupported, schemaOps, schema }` 原样携带本次未映射的 `unsupported` 路径与原始 `schemaOps`（先捕获局部变量再清空草稿，绝不丢数据）；
     - 「放弃本次修改」（`data-projected-cancel`）：清空草稿与预演，信封保持原值不动；
     - 「查看候选提案」（`data-projected-export`）：展开只读 `<textarea data-projected-proposal>`，内容含 `{ schemaOps, unsupported }` 格式化 JSON，供宿主/用户复制导出为候选提案（对应「保留原值或导出候选提案」）。
   - 未确认前宿主 `modelValue`/`envelope` 完全不变；`projected` 全程不会调用 `fromSchema`。
2. **参数直改 `editableBindings`（`data-projected-bindings`）**：
   - 用 `paramsToFormSchema` 把每条声明的 `{ pointer, field }` 映射为原生表单控件（内部字段名 `binding_<i>`），复用 `SchemaControls` 编辑本地绑定草稿（初值从信封对应 JSON Pointer 读取）。
   - 点击「应用参数修改」（`data-projected-bindings-apply`）按声明顺序依次调用 `applyEnvelopeBinding`（白名单 + `field` JSON Schema 双校验）累积写入克隆信封；任一字段不合法立即中止并显示 `data-projected-bindings-error`，**整组原子生效，不会部分写入**；全部通过才 emit `update:envelope` / `change`（新 `toSchema` 预览 Schema）与 `projected-apply`（`unsupported: []`）。
   - 未声明 `editableBindings` 时显示 `Editor.projected.noBindings` 词包提示并禁用按钮；两者都没有的 `projected` 信封在此面板中即为只读保护 + 不可提交状态。

#### M6.4 第 2 档（低频结构重排）：完整 `VamisEditor` 懒加载（`@maxid-open/vamis-editor/lazy`，E4a 已落地）

- 公开子出口：`packages/vamis-editor/package.json` `exports["./lazy"]` → `packages/vamis-editor/src/lazy/index.ts`，导出 `VamisLazyEditor`。
- 内部用显式动态 `import('../VamisEditor.vue')` 异步加载真实完整编辑器（加载中渲染 `Editor.lazyEditor.loading` 词包占位 `data-vamis-lazy-editor-loading`；加载完成后直接挂载真实 `VamisEditor` 实例）。AST 守卫测试锁定 `VamisEditor.vue` 只出现在动态 import 边而不进 `lazy` 静态闭包，且静态闭包不含 `manager.ts`（编辑器尚未被宿主加载时不进首屏同步模块图）。
- Props 与事件透传：`value`/`modelValue`/`preview`/`autoFocus`/`isMobile`/`className`/`vamisEnv`/`amisEnv`/`mini`/`readonly`/`envelopeRegistry`/`envelopeCodec` 透传给内部 `VamisEditor`，转发 `change` / `update:modelValue` / `save` 事件；`envelopeRegistry` 支持 prop 传入或祖先 `provideEnvelopeRegistry` 注入（prop 优先，内部 `useEnvelopeRegistry()` 兜底注入），内部 `VamisEditor` 的 `envelopeRegistry`/`envelopeCodec` 能力随之完整可用（E3 已验收 lossless/subtree/projected 行为）。
- `defineExpose` 暴露 `innerRef`（内部编辑器实例 ref）与 `manager`（`computed` 包装内部 `manager`，加载完成后可读，供宿主调用 `undo`/`redo`/`updateField` 等）。
- 内部编辑器 `change`/`modelValue` 继续走 `manager.value`（`JSONPipeOut` 剥离 `$$id` 等内部键）与 M7 `serialize` 信封写回规则；不传 codec 时保持现有 `UiPage` 行为不变。

#### M6.5 编辑器路线图口径（轨道 B 豁免不变）

现有编辑器 80% 进度与已完成的 75 项对标验收记录保留作历史与兼容事实；在高码为主路线下，完整 `animations`、DSBuilder、校验规则构建器等重型子系统**不作为本设计落地或双模平台验收的前置条件**（详见 §8 轨道 B 豁免）。本刀 `VamisEditor` 导出走 `manager.value`（`JSONPipeOut`）剥离 `$$id`；保存前接 M5 `validateSchema` 由宿主在自身流程中按需调用。

### M7. 信封映射注册表（`EnvelopeCodec Registry`，D6）

#### M7.1 定位与实例级注册

- 让各产品支持个性化作者态信封而不污染 Vamis 内核：Vamis 运行时与模板只处理普通 Schema，产品信封经注册的 codec 转换与受控写回。
- 实例级注册表（E3 已落地于 `core/src/envelope.ts`，子出口 `@maxid-open/vamis-core/envelope`，同步从 core 根 `index.ts` 转出）：`createEnvelopeRegistry(options?: { includeBuiltins?: boolean; locale?: string })` 创建独立注册表实例（`includeBuiltins` 默认 `true` 预置两个内置 codec，传 `false` 得空表）；方法含 `register(codec, { override? }): () => void`（返回仅移除本次注册 token 的 disposer）、`unregister(id): boolean`、`getById(id)`、`list()`、`resolve(input)`、`resolveToSchema(input, ctx?)`、`validate(input): EnvelopeDiagnostic[]`。通过参数传给工具函数或 Vue `provideEnvelopeRegistry(registry)` / `useEnvelopeRegistry()`（`EnvelopeRegistryKey`）给 `VamisEditor` / 后续 `VamisNodeInspector`。
- 内置仅预置两个**通用、无产品属性**的 codec（导出常量 `builtinNativeEnvelopeCodec` / `builtinUiPageEnvelopeCodec` 与数组 `builtinEnvelopeCodecs`）：
  - `vamis.native`：谓词匹配带字符串 `type` 的 plain object（普通 Vamis Schema），`roundTrip: 'lossless'`，`schemaPointer: ''`（根），`toSchema`/`fromSchema` 均深拷贝；
  - `vamis.ui-page`：精确匹配 `apiVersion: 'lcdp.ir/v1'` + `kind: 'UiPage'`，`roundTrip: 'lossless'`，`schemaPointer: '/spec'`（保留 `metadata` 等其余字段）。

#### M7.2 `EnvelopeCodec` 契约

```ts
export type JsonPatchOperation =
  | { op: 'add' | 'replace'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'move' | 'copy'; from: string; path: string }

export interface EnvelopeDiagnostic {
  code: string
  severity: 'error' | 'warning'
  jsonPointer: string
  message: string
}

export interface EnvelopeCodec<TEnvelope = unknown> {
  id: string
  match: { apiVersion?: string; kind?: string } | ((input: unknown) => boolean)
  roundTrip: 'lossless' | 'subtree' | 'projected'
  schemaPointer?: string        // lossless / subtree 必填（根为 ''，UiPage 为 '/spec'）
  toSchema(envelope: TEnvelope, ctx?: EnvelopeCodecContext): SchemaObject
  fromSchema?(schema: SchemaObject, prevEnvelope: TEnvelope, ctx?: EnvelopeCodecContext): TEnvelope
  mapPatch?(
    ops: JsonPatchOperation[],
    prevEnvelope: TEnvelope,
    ctx?: EnvelopeCodecContext,
  ): { ops?: JsonPatchOperation[]; unsupported?: string[] }
  editableBindings?: Array<{ pointer: string; field: SchemaObject }>
  validate?(envelope: TEnvelope): EnvelopeDiagnostic[]
}
```

- 类型补充：`JsonPatchOperation` 在实现中即 E2 `SchemaPatchOperation` 的类型别名（RFC 6902 `add`/`replace`/`remove`/`move`/`copy`，直接复用 `applySchemaPatch`）；`EnvelopeCodecContext` 为 `{ [key: string]: unknown }` 可扩展上下文。
- 注册冲突与匹配顺序（E3 实测锁定）：`id` 重复或完整 `{ apiVersion, kind }` 精确键重复默认抛 `EnvelopeCodecError`（`.code === 'ENVELOPE_CODEC_CONFLICT'`），显式 `{ override: true }` 才原位替换（保持槽位顺序、不增加列表长度）。`resolve` 查找顺序：先按 `{ apiVersion, kind }` 精确键命中（优先于任何谓词），再按注册顺序匹配谓词 `match`（抛异常视为不匹配）或部分键 `match` 对象；谓词永不覆盖精确键结果。`resolveToSchema` 无匹配抛 `EnvelopeCodecError`（`.code === 'ENVELOPE_CODEC_NOT_FOUND'`），`toSchema` 抛错包装为 `ENVELOPE_TO_SCHEMA_FAILED`、`toSchema` 返回非 plain object 抛 `ENVELOPE_INVALID_SCHEMA`；所有成功路径返回值经 `cloneJsonValue` 深拷贝，与输入零共享引用。

#### M7.3 三级往返保真与编辑器行为

| 等级 | 规则 | 禁止事项 |
|---|---|---|
| `lossless` | `fromSchema` 替换 `schemaPointer` 指向节点（`''` 为整个文档），其余字段（含未知扩展字段）深拷贝原样保留；Inspector / 完整编辑器均可用 | 不得丢 `metadata` 或信封外层未知键 |
| `subtree` | 只允许修改 `schemaPointer` 子树内部；`fromSchema` 仅替换该子树，指针外内容与原输入深度相等 | 不得改子树外字段 |
| `projected` | `toSchema` 仅供预览/运行；**禁止编辑器对 `projected` codec 调 `fromSchema` 整体回写**（`fromSchema` 也不应为 `projected` 提供） | 不得以有损反推覆盖原 IR |

`projected` 只允许两种受控编辑方式（由 codec 提供哪个就开放哪个，都没有则该信封在编辑器内只读预览）：
1. **补丁映射 `mapPatch`**：编辑器产生的修改先转为 Schema 补丁 → `codec.mapPatch` 转成原信封补丁并应用到克隆信封；返回的 `unsupported` 路径列表必须**逐条返回给调用方**展示（供用户选择保留原值或导出候选提案），**静默丢弃数必须为 0**。
2. **参数直改 `editableBindings`**：按声明的 `{ pointer, field }` 用 Vamis 表单渲染参数项，直接修改克隆信封的对应 JSON Pointer 字段，再重新 `toSchema` 预览（与模板参数面板同一交互范式）。

#### M7.3.1 不依赖编辑器的纯函数保真执行器（E3 已落地）

上述规则由 `core/src/envelope.ts` 的三个纯函数统一执行（编辑器与 `VamisNodeInspector` 共用同一内核，不各写一套逻辑），三者均返回统一的 discriminated union：

```ts
type EnvelopeMutationResult<TEnvelope = unknown> =
  | { ok: true; envelope: TEnvelope; unsupported: string[] }
  | { ok: false; code: string; jsonPointer: string; message: string; envelope: TEnvelope; unsupported: string[] }

applyEnvelopeSchema(codec, schema, prevEnvelope, ctx?): EnvelopeMutationResult
applyEnvelopeCodecPatch(codec, schemaOps, prevEnvelope, ctx?): EnvelopeMutationResult
applyEnvelopeBinding(codec, pointer, value, prevEnvelope, ctx?): EnvelopeMutationResult
```

执行保证（测试逐项锁定）：

- **`applyEnvelopeSchema`**：`projected` 立即返回 `ok: false`、`code: 'ENVELOPE_PROJECTED_WRITE_FORBIDDEN'`、原 `prevEnvelope` 引用，**即使误给 codec 传了 `fromSchema` 也绝不调用**（spy 断言 0 次调用）。`lossless`/`subtree` 未提供 `fromSchema` 时直接在 `prevEnvelope` 克隆体上对 `schemaPointer` 做原位替换/新增（根 `''` 整体替换为 Schema 克隆体）；提供 `fromSchema` 时调用其生成候选信封（输入参数与返回值均克隆隔离），随后**从候选信封读取 `schemaPointer` 子树并强制写回原 `prevEnvelope` 克隆体**——从内核机制上保证指针外字段与 `prevEnvelope` 深度恒等（`subtree` 指针外不可改、`lossless` 不丢 `metadata`/未知扩展键，自定义 `fromSchema` 即便篡改外围字段也会被还原），`pointer === ''` 时整棵替换。
- **`applyEnvelopeCodecPatch`**：`lossless`/`subtree` 自动给每个 `op.path`（及 `move`/`copy` 的 `op.from`）拼上 `schemaPointer` 前缀后直接调 `applySchemaPatch` 作用于 `prevEnvelope` 克隆体（外围字段天然保留，`unsupported: []`）。`projected` 走 `codec.mapPatch`：返回的全部 `unsupported` 去重后**原样透传**（codec 契约要求把无法映射的 Schema 路径显式列入 `unsupported`，Vamis 不吞掉不篡改）；未提供 `mapPatch` 返回 `ENVELOPE_MAP_PATCH_MISSING` 且 `unsupported` 包含**全部输入 Schema 路径**；`mapPatch` 抛异常或返回非对象报 `ENVELOPE_MAP_PATCH_FAILED` 且同样把全部输入路径放进 `unsupported`；映射后的 `ops` 经 `applySchemaPatch` 原子执行，任一失败整批回滚返回 `ok: false`（`code`/`jsonPointer`/`message` 来自补丁错误，附已算出的 `unsupported`）且 `envelope` 为原 `prevEnvelope` 引用。空 `schemaOps` 直接返回成功克隆体不做任何函数调用。
- **`applyEnvelopeBinding`**：仅允许写 `codec.editableBindings` 中声明过的 `pointer`（否则 `ENVELOPE_BINDING_NOT_DECLARED`），值须通过该声明 `field` JSON Schema 子集校验（`requiredAtChild: true`，否则 `ENVELOPE_BINDING_INVALID`），通过后深拷贝写入克隆信封对应 JSON Pointer，再可由宿主重新 `toSchema` 预览。
- 上述纯函数内部克隆统一用 `cloneJsonValue`（递归 JSON 纯克隆，可处理 Vue 响应式 Proxy 普通属性遍历、不依赖 `structuredClone`），而 `VamisEditor.vue` 侧与 codec 交互前先用 `cloneSchema`（`JSON.parse(JSON.stringify(...))`）把 props 里的响应式 Proxy 输入快照成普通非响应式 JSON，避免宿主 codec 内使用 `structuredClone` 时抛 `DataCloneError`。

#### M7.3.2 `VamisEditor` 可选 `envelopeRegistry` / `envelopeCodec` 接入（E3 已落地）

`EditorProps` 新增可选 `envelopeRegistry?: EnvelopeRegistry` 与 `envelopeCodec?: EnvelopeCodec`（`envelopeCodec` 显式传入时优先使用，否则 `envelopeRegistry.resolve(raw)`）：

- 未传这两个 prop、输入未命中任何 codec、或命中 `vamis.native`（普通 `type` Schema）时，走原有 `parseToIr`/`jsonToIr`/`compileIrToWidget` 与 `serialize` 路径**一行逻辑不变**（既有 editor 测试套件守住）。
- 命中非 `vamis.native` codec 时：`parseInput` 以 `codec.toSchema` 结果作为画布根 Schema；`serialize` 对 `lossless`/`subtree` 调 `applyEnvelopeSchema` 把编辑后画布写回信封克隆体，对 `projected` **原样输出原信封文本（编辑器画布阶段只读预览保护，绝不有损覆盖，也不输出空壳）**。
- 事件契约：`change` 事件仍发画布普通 Schema 供宿主观察；`update:modelValue` 在 `modelValue` 为字符串时发格式化后的完整信封字符串（保持原 YAML/JSON 格式选择），`modelValue` 为对象时发**完整信封对象**（不丢外层字段、附回声引用守卫避免父组件 v-model 回写触发 `manager.setSchema` 清空撤销栈）；仅 `:value` 未绑 `modelValue` 时沿用原不主动 emit `update:modelValue` 的条件。
- `projected` 边界如实声明：`VamisEditor.vue` 三栏编辑器自身的画布拖拽/属性修改对 `projected` 信封仍由 `serialize` 层硬保护保证输出原信封不被有损覆盖；`projected` 的可视化受控编辑（`mapPatch` 差异确认与 `editableBindings` 参数直改）已在 **E4a 的 `ProjectedEnvelopePanel` / `VamisNodeInspector`** 中落地（经 `./inspector` 子出口使用）。

#### M7.4 边界说明

- `VamisRoot` / `vamis.embed` 保持只接普通 Schema，不内置按信封猜测路由；远端下发信封由宿主在 `env.fetcher`/响应拦截器或 `hooks.transformSchema` 里调 `registry.resolveToSchema` 得到普通 Schema（`pro-admin` 已有 `hooks.transformSchema` 可直接挂接）。
- JSON 对象接口**不承诺保留原 YAML 注释与排版**；需要保留注释的产品由宿主在 codec 外层用 YAML CST 局部替换实现，Vamis core 不为此引入重型 YAML AST 依赖。

---

## 6. 从 AI 产物到模板到低码微调的闭环流程

![Schema 模板与高码、低码、微调闭环流转](../../../playground/public/diagrams/vamis-template-and-envelope-flow.svg)

> 站点引用对应静态 URL：`<BASE_URL>/diagrams/vamis-template-and-envelope-flow.svg`（源文件 `playground/public/diagrams/vamis-template-and-envelope-flow.svg`，下含 `EnvelopeCodec` 三级往返卡片）。

1. **AI 高码生成**（宿主控制面驱动 LLM，Vamis 只提供纯函数工具）：
   - LLM 经宿主工具查询 `BlockContract` 与内置组件契约、`availableOperations`（宿主能力目录），产出普通 Schema（或先实例化已有模板得到 Schema）；
   - 调 Vamis `validateSchema` → 宿主沙箱预览（宿主 Mock/隔离 `env` 挂载 `VamisRoot`/`vamis.embed`）→ 产出 Diff 与验证证据 → 宿主审批后保存为页面资产（存原生 Schema，或经产品 `EnvelopeCodec` 包成产品信封）。
2. **沉淀模板**：对稳定 Schema 调 `createTemplateDraft`（人工或后续由 LLM 圈选参数与槽位）→ `validateTemplate` 校验模板合法 → 宿主存为模板资产（版本化）。
3. **低码复用（默认不进拖拽设计器）**：选模板 → 第 0 档参数表单（`paramsToFormSchema`）填参数 → `instantiateSchemaTemplate` → 实时预览与 `validateSchema` → 保存实例化 Schema（宿主侧记 `baseSchemaHash` 元数据）。
4. **低频微调**：
   - 只改模板参数且未被手工改过 → 改参数重新实例化；
   - 已被手工改过或需改组件细节 → 第 1 档 `VamisNodeInspector` 局部改属性；
   - 需改布局结构 → 第 2 档懒加载完整 `VamisEditor`；
   - 保存前统一经 `validateSchema` 检查；若宿主产品资产用自定义信封存储，经对应 `EnvelopeCodec` 按 `roundTrip` 等级写回。

---

## 7. 包归属、公开出口与依赖边界

| 包 / 子出口 | 放置内容 | 依赖与边界要求 |
|---|---|---|
| `@maxid-open/vamis-core`（主入口） | `RendererEnv` 增补（`rendererResolver`/`formulaFunctions`/`formulaFilters`/`appearanceScope`）、`VamisRoot` `renderers`/`appearanceScope` props、局部渲染器 `provide`/`inject` 链、M1 动作查表与外观局部作用域 | 不依赖 `vamis` / `vamis-editor`；默认配置行为不变 |
| `@maxid-open/vamis-core/template`（E3 已落地） | `UiTemplate` 等纯类型、`TEMPLATE_API_VERSION`/`TEMPLATE_KIND`/`TEMPLATE_TRANSFORMS`/`TEMPLATE_SLOT_MODES` 常量、`validateTemplate`、`instantiateSchemaTemplate`、`createTemplateDraft`、`paramsToFormSchema`、`computeSchemaHash`、`evaluateTemplateUpdate` | **纯 `.ts` 模块，不 import 任何 `.vue` 文件、不引 `vue` 运行时与 core 根桶**（仅引 `./schema-patch`、`./locale`、`./utils/json-schema-subset`），Node 无 Vue 插件环境可直接运行（测试锁定） |
| `@maxid-open/vamis-core/schema-ops`（E2 已落地） | `validateSchema`、`applySchemaPatch`、`resolveBlockProps`、`blockContracts` 与相关纯类型（`BlockContract` 等） | 纯 `.ts`、闭包零 `.vue` 且不引 core 根桶（测试锁定）；内置 `actionType` 直接经 `./actions/run` 注册后查 `actions/registry` 实时表（纯 `.ts` 副作用，与运行时同源） |
| `@maxid-open/vamis-core/envelope`（E3 已落地） | `EnvelopeCodec`/`EnvelopeRegistry`/`EnvelopeDiagnostic`/`EnvelopeCodecContext` 等类型、`JsonPatchOperation` 别名、`EnvelopeCodecError`、`EnvelopeRegistryKey`、`createEnvelopeRegistry`、`builtinNativeEnvelopeCodec`/`builtinUiPageEnvelopeCodec`/`builtinEnvelopeCodecs`、`applyEnvelopeSchema`/`applyEnvelopeCodecPatch`/`applyEnvelopeBinding`、`provideEnvelopeRegistry`/`useEnvelopeRegistry` | 纯 `.ts`（运行时 `import` 仅 `vue` 的 `inject`/`provide` 与纯 `.ts` 本地模块），闭包零 `.vue`、不引 core 根桶；不含任何产品专属 IR 映射（含通用性源码守卫） |
| `@maxid-open/vamis/blocks`（E2 已落地） | `useBlockValue`、`useBlockEvents`、`useBlockActions`、`resolveBlockProps`（core 转出）、`blockContracts`、`defineVamisBlock` 与 `BlockContract` 类型再导出 | 放 `@maxid-open/vamis`（`src/blocks/index.ts`）因表单值桥 `useFieldValue` 在 `vamis/src/formContext.ts`；闭包零 `.vue`、不引 `vamis` 根桶与 `register.ts`（测试锁定）；`vamis-sdk/vite.config.ts` 别名与根 `tsconfig.typecheck.json` paths 已同步加显式映射 |
| `@maxid-open/vamis`（`./contracts` 等） | 内置组件契约投影给 `validateSchema` 的适配（纯数据） | 保持既有 `./contracts` 纯入口约束（现有 `contracts-pure-entry.test.ts` 守护） |
| `@maxid-open/vamis-pro` | 保持后端无关四类型与现有扩展 API；如需实例级 `override` 对接 M1 局部渲染器链；可选把通用布局骨架导出为纯 JSON `UiTemplate` 资产（不绑协议） | 不加特定后端接口路径、字段语义或业务词包硬编码 |
| `@maxid-open/vamis-editor` 主包 | `VamisEditor` 支持可选 `envelopeRegistry`/`envelopeCodec`（E3 已落地） | 默认未传 codec 行为零变化；`VamisEditor.vue` 未新增 `makeTranslator` 或硬编码中文 |
| `@maxid-open/vamis-editor/inspector`（E4a 落地、E4c 增 `propsNamespace`） | `VamisNodeInspector`（支持 `targetPath` 与可选 `propsNamespace` 编辑 Block `schema.props` 参数）、`ProjectedEnvelopePanel`、路径工具函数与 `NodeInspectorPatch`/`ProjectedApplyPayload` 类型 | 静态闭包零 `manager.ts`/拖拽/画布外壳（测试锁定）；`EditorManagerKey` 抽至 `manager-key.ts` 共享同一 Symbol；文案走 `Editor.*` 词包与 `EditorTranslateKey`/`provideEditorPanelEnv`，不新增 `makeTranslator` 与硬编码中文 |
| `@maxid-open/vamis-editor/lazy`（E4a 已落地） | `VamisLazyEditor` | `VamisEditor.vue` 仅经动态 `import()` 加载（测试锁定不进静态闭包）；支持 prop 与 `provideEnvelopeRegistry` 注入；loading 文案走 `Editor.lazyEditor.loading` |
| `@maxid-open/vamis/template-panel`（E4a 已落地） | `TemplateParamsPanel`、`TemplateParamsApplyPayload`、`registerTemplatePanelLocales` | 位于 `vamis` 包内，包边界测试 + AST 闭包测试双锁零 `vamis-editor` 依赖、不拉全量渲染器 `register.ts`；文案走 `TemplatePanel.*` 词包，样式过 `style-system` 标尺 |

**产物构建要求**：为上述纯函数子出口与运行时提供预编译 ESM + `.d.ts` 与 CSS 产物，避免外部 Node 服务端工具或 Vite 5 宿主直接消费 `./src/*.ts` 源码时出现 TS 路径解析与双 Vue 实例问题；纯函数子出口不得因桶文件副作用引入 Vue 组件或样式副作用（用契约测试断言）。

---

## 8. 验收规则：Amis 水标双轨制与偏离豁免

### 8.1 为什么必须调整验收规则

现行项目规则（`AGENTS.md`、组件 P0 TODO、`lessons.mdc`、`compare` 规则、编辑器对标路线）以 Amis 6.13 对齐为全局水标。以下已定稿机制**明确超出或不同于 Amis**，若不显式豁免并配独立验收线，后续 `compare`、契约守卫或执行者会按 Amis 一致性把它们打回返工：

| 扩展点 | 与 Amis 的差异 | 潜在误伤来源 |
|---|---|---|
| Block 参数放 `schema.props` | Amis 自定义组件通常平铺 schema 顶层（`data`/`value` 等还被框架解构截走） | 平铺字段契约核对、`On` 后缀表达式扫描习惯 |
| 非内置 `actionType` 查 `env.actionHandlers` | Amis 非内置 `actionType` 走组件 `doAction` 后告警，不按实例 `actionHandlers` 以 actionType 查表 | 动作行为一致性测试、`run.ts` 注释比对 |
| `formulaFunctions` / `:renderers` 局部覆盖 / `appearanceScope: 'local'` | 超出全局注册表与全局 `documentElement` 主题方式（注：`env.rendererResolver` 本身是 Amis 原生 env 契约） | 全局注册表或全局主题属性断言 |
| `vamis.template/v1` 模板、`instantiateSchemaTemplate`、`EnvelopeCodec` 注册表 | Amis 无对应物 | 运行时对照、`schema` 活示例被当未知 kind/type 渲染失败 |
| `validateSchema` 静态拦截未知 `type`/`operation` | Amis 运行时宽容渲染，无保存前静态拒绝门禁 | 「Amis 遇未知 type 宽容」被误用来要求 `validateSchema` 放行 |
| 设计器不再追动画/DSBuilder/规则构建器 | 偏离旧「全量复刻 amis-editor」优先级 | 旧编辑器对标清单被当作本路线阻塞门 |

### 8.2 轨道 A：Amis 兼容水位轨（存量严格守）

- **适用**：内置 Amis 兼容 `type` 的默认字段语义、事件/动作、公式默认函数表、`themeCss`、样式与盒模型 token、默认 `VamisRoot` / `vamis.embed` 行为，以及 **Amis 原生已有的 `env.rendererResolver` 契约本身**。
- **通过线**：
  1. 默认零干扰：未传局部 `renderers`、未设 `env.rendererResolver`、未命中 `env.actionHandlers` 自定义 `actionType`、未设 `appearanceScope: 'local'` 时，运行时与编辑器默认行为与改动前完全一致；
  2. `env.rendererResolver` 按 Amis 签名与回退语义验收（返回渲染器则用之，返回空/未提供回退全局 `resolveRenderer`），不配置时渲染解析路径与现状一致；
  3. `pnpm typecheck` 必须为 **0**、根 `pnpm test` 全过、改动内置组件按批次档跑 `pnpm compare --page <type>`、`contract:plan:check` / `gen-renderer-defs --check` / `package-boundary` 等现有守卫照常通过。
- 扩展层**不上调也不下调**任何 Amis 组件对齐百分比、type 覆盖率或侧栏 TODO 状态；组件契约迁移（CC 批次）主线不受影响继续推进。

### 8.3 轨道 B：Vamis 自有扩展契约轨（独立验收，显式豁免 Amis 对照）

- **适用白名单**：`schema.props` Block 参数与 Block 契约（M2）、`:renderers` 便捷 prop 之外的局部包装组合糖与非 `rendererResolver` 的实例级公式表（M1 非 Amis 原生部分）、非内置 `actionType` 经 `env.actionHandlers` 查表（M1.3）、`appearanceScope: 'local'`（M1.4）、`vamis.template/v1` 模板机制（M4）、`validateSchema` 与 `applySchemaPatch`（M5）、三档辅助工具含 `VamisNodeInspector`（M6）、`EnvelopeCodec` 注册表（M7）。

**四条核心豁免（写入本节即作为后续验收约束）**：
1. 上述扩展**不跑 `pnpm compare`（Amis vs Vamis）对照**，不计入组件 P0 TODO 百分比或 type 覆盖率统计；
2. **禁止以「Amis 没有 / Amis 不这么实现」为由要求修改上述扩展契约**；确需修改须先修订本节豁免条款并经用户确认；
3. **`validateSchema` 门禁与运行时宽容分离**：不得以 Amis 运行时宽容为由要求 `validateSchema` 放行未声明组件/接口，也不得以 `validateSchema` 严格为由收紧 `VamisRoot`/`vamis.embed` 的 Amis 兼容运行时行为；
4. 辅助设计工具验收以参数表单回写、契约驱动 Inspector 编辑、撤销重做与无内部键导出为准，**不以补齐 Amis Editor 的 `animations`、DSBuilder、校验规则构建器作为本路线验收前置**（既有 80% 状态与历史对标记录如实保留，不虚报 100%）。

**轨道 B 的 7 条通过线（替代 Amis 对照）**：
1. **轨道 A 零回归**：根 `pnpm test` 与 `pnpm typecheck`（0）全过，内置组件默认行为无新增差异；
2. **纯函数确定性**：`instantiateSchemaTemplate`、`validateTemplate`、`createTemplateDraft`、`paramsToFormSchema`、`computeSchemaHash`、`applySchemaPatch`、`validateSchema` 在冻结入参下同参输出逐字节一致；输出与输入之间深拷贝零共享引用；产物 JSON 无函数、无 `undefined` 键、无随机 ID/时间戳；
3. **实例隔离与无泄漏**：同页多个 `VamisRoot` 分别挂不同局部 `renderers`、`formulaFunctions`、`appearanceScope: 'local'`，渲染、公式与主题互不串扰；连续 **50 次挂载/卸载**后，`document.documentElement` 属性/class、事件总线订阅、`actionHandlers` 外部对象内容、游离浮层 DOM 与 Pinia hub store 数回到挂载前基线；
4. **双入口一致且运行零作者依赖**：实例化或信封解析得到的 Schema 分别经 Vue `VamisRoot` 与 JS `vamis.embed` 挂载，核心渲染、事件与动作断言一致；纯函数子出口在 Node 直接 import 不加载任何 `.vue` 组件（用构建图或模块注册表断言），运行产物不依赖编辑器/模板工具；
5. **信封保真零静默丢失**：`lossless` 往返与原信封深度恒等（未改 Schema 时）；`subtree` 指针外字段深度相等；`projected` 调用 `fromSchema` 被拒，经 `mapPatch` 无法映射的每一项 100% 出现在 `unsupported` 中（静默丢弃数 = 0）；
6. **通用性源码守卫**：vitest 静态守卫断言 `packages/*/src` 中不出现任何消费方专属标识（如 `xdmp`、`linkwithiot`、`@xdmp-open`）及测试专用客户协议词；扩展测试只用公开导出子路径 import 与中性虚构后端/区块夹具（虚构后端协议 A/B 各自不同信封字段）；
7. **不豁免的通用仓库纪律**：i18n 统一机制与 i18n guard（新增 Inspector/编辑器公共文案走 `Editor.*` 词包，组件/Block 内置文案走各自词包与 `env.translate`）、Mock 品牌守卫、样式 token 与无 `<style>` 规则、包边界测试、`git diff --check` 全部照常通过。

### 8.4 文档、示例与 `compare` 收割隔离规则

1. 扩展机制的使用文档放在**独立扩展指南/机制规范章节**，不挂入 Amis 侧栏组件对照分组，不进入 `pnpm compare` 的文档收割桶。
2. 依赖宿主自定义 Block / 自定义 `operation` / 自定义 `actionType` 才能运行的示例 Schema，**默认使用 ` ```json ` 或 ` ```yaml ` 静态代码围栏**，不使用会被文档收割与活预览挂载当作普通组件对照的 ` ```schema ` 围栏。
3. 确需活预览时放在**专用扩展沙箱页**：由页面宿主代码显式通过实例级 `:renderers` 或 `env` 提供中性演示 Block、`operations` 与 `actionHandlers`（演示 Block 组件放在宿主示例目录，不进 Vamis 内置渲染器清单），页面显式标注非 Amis 对照用例。
4. 扩展测试文件采用 `extension-*.test.ts` 命名或 `describe('[vamis-extension] …')` 标记，便于审查与 CI 归类。

---

## 9. 分阶段实施与验收顺序建议（待用户授权后执行）

> 本节记录 E1–E4 各阶段实施与验收真源。全部阶段已于 2026-12-28 按 TDD 与双轨验收完成；本地提交链依次为 E1 `56b94923` → E2 `7ec89063` → E3 `18f55797` → E4a `096e5034` → E4b `d56334e9` → E4c 本阶段收口提交（均由用户授权后本地提交、未 push）。全程未与并行契约迁移争抢同一批文件（`CONTEXT.md` 在并行占用期间采用 HEAD 派生 blob 精确暂存本刀行，提交后工作区并行行完整保留）。

- **阶段 E1（运行时隔离与基础纯函数地基）——已完成（2026-12-28 实现验收）**：M1.1–M1.4（`env.rendererResolver` 按 Amis 替换语义补齐 + 局部 `:renderers`/`provideRendererScope` 链 + `env.formulaFunctions`/`formulaFilters` 实例级公式表 + 非内置 `actionType` 经 `env.actionHandlers` 兜底分发 + `appearanceScope: 'local'` 局部外观与局部浮层容器）。先写失败测试再实现（core 初跑 9 失败、SDK 初跑 11 失败后转绿）：新增 `packages/vamis-core/__tests__/extension-instance-context.test.ts`（11 项）与 `packages/vamis-sdk/__tests__/extension-instance-context-ui.test.ts`（13 项，覆盖 `VamisRoot` core/包装壳与 `vamis.embed` 双入口、50 次 local 挂载/卸载全局基线、多实例隔离、sequence 短路、内置动作防劫持）。门禁：五包测试合计 **4473/4473**（formula 185 + core 1531 + pro 182 + editor 1099 + SDK 1476）、`pnpm typecheck` **0**、`version:check` 与 `gen-renderer-defs --check` 通过、`git diff --check` 通过。未改组件 Amis 百分比，未跑 `compare`（默认 `document` 路径与无 `env.rendererResolver` 路径零行为变化，符合轨道 B 豁免）。未触碰并行契约迁移文件；`CONTEXT.md` 已在并行提交完成后回写本刀记录，`lessons.mdc` 因存在并行未提交改动未写入（两条可复用根因已完整记录在本文 M1.2 lexer `isFilter` 与 M1.4 ref watcher 节内，可在后续合入窗口补入 `lessons.mdc`）。
- **阶段 E2（Block 桥与静态校验）——已完成（2026-12-28 实现验收，已提交 `7ec89063`；E1 已先提交 `56b94923`）**：M2 `@maxid-open/vamis/blocks` 公开 API 与 `BlockContract` + M5 `validateSchema` / `applySchemaPatch`（落点纯函数子出口 `@maxid-open/vamis-core/schema-ops`，并同步 core 根导出）+ 辅助纯函数 `blockContracts`。先写失败测试（桩模块下 core 跑出 20 失败 2 过、UI 跑出 5 失败 1 过自然 RED；入口闭包结构守卫 3 项建桩后即过并在真实现后持续通过）再实现：新增 `core/__tests__/extension-schema-ops.test.ts`（22 项）、`vamis-sdk/__tests__/extension-blocks-entry.test.ts`（3 项纯出口闭包守卫）与 `extension-blocks-ui.test.ts`（7 项，覆盖真实 Form 值绑定/`commit` change 与 `preventDefault`/`target` 与 `componentId` 专有动作/`setValue` 经 `setData` 落值/无 `name` 本地值/disabled/readOnly/static/根 `data` 响应式 `resolveBlockProps`/`embed` 双入口/50 次挂载卸载 `scoped.registry.length` 回零）。门禁：四包全量测试 **3417/3417**（formula 185 + core 1553 + pro 182 + SDK 1497；`vamis-editor` 源码本刀零改动，E1 全量 1099/1099 保持通过基线）、`version:check`、`gen-renderer-defs --check`、`git diff --check` 通过；`typecheck` 本刀文件 **0 错误**（全仓 `pnpm typecheck` 当时仅剩并行未提交文件 `packages/vamis-sdk/__tests__/b-dispmedia-runtime-i18n.test.ts` 的 2 个 TS 错误，临时 tsconfig 仅排除该单文件跑 `vue-tsc` 全仓 **exit 0**；未改动并行文件）。纯子出口源码当前为 `./src/*.ts` 导出（预编译 ESM `.js` 产物化为 §7 独立发布前置项，不把源码子路径当作已完成产物构建）。
- **阶段 E3（信封映射与模板引擎）——已完成（2026-12-28 实现验收，已提交 `18f55797`）**：M7 `EnvelopeCodec` 注册表（`core/src/envelope.ts` + `@maxid-open/vamis-core/envelope`）与两个内置通用 codec、三级保真纯函数执行器（`applyEnvelopeSchema`/`applyEnvelopeCodecPatch`/`applyEnvelopeBinding`）与 `provideEnvelopeRegistry`/`useEnvelopeRegistry`、`VamisEditor` 可选 `envelopeRegistry`/`envelopeCodec` 接入 → M4 `vamis.template/v1` 模板引擎（`core/src/template.ts` + `@maxid-open/vamis-core/template`：`validateTemplate`/`instantiateSchemaTemplate`/`createTemplateDraft`/`paramsToFormSchema`/`computeSchemaHash`/`evaluateTemplateUpdate`），并把 E2 的 JSON Schema 子集校验抽为 `core/src/utils/json-schema-subset.ts` 共享纯模块（`schema-validate.ts` 复用且 E2 22 项测试原样通过）。全程未引入任何后端专属词或消费方字段（含扫描 `packages/*/src` 全部生产 `.ts`/`.vue` 的通用性源码守卫测试），测试只用中性虚构协议（`acme.ir/v1` / `demo.ir/v1` 等）。TDD 自然 RED 记录：core 桩下 14 失败 1 过（闭包守卫建桩即过并在实现后持续通过）、SDK UI 3 失败（纯子出口导出与消费方词守卫建桩即过）、editor 3 失败 2 过（默认路径基线即过），实现后全绿（实现过程中修掉的均为测试自身类型收窄/未命中 match 输入/handler 首参结构问题与编辑器 Vue Proxy 快照传递边界，非契约妥协）。本刀新增测试：`core/__tests__/extension-envelope-template.test.ts`（15 项）、`vamis-sdk/__tests__/extension-envelope-template-entry.test.ts`（2 项）、`extension-envelope-template-ui.test.ts`（4 项，覆盖双入口一致渲染与动作/槽位输入框、信封 `resolveToSchema` 与 `projected` `mapPatch` 预览、第 0 档 `paramsToFormSchema` 真实输入+提交 fetcher 捕获载荷直接驱动 `instantiateSchemaTemplate`、provide/inject 注入）、`vamis-editor/src/extension-envelope-editor.test.ts`（6 项，覆盖 lossless 字符串/对象 `v-model` 保留外围键、`vamis.ui-page` 字符串往返、`projected` 禁覆盖 spy 验证、单 `envelopeCodec` prop、无注册表默认与 `vamis.native` 原生路径一致）。门禁：五包全量测试合计 **4567/4567**——core **1568/1568**（169 文件）、formula **185/185**、pro **182/182**、editor **1129/1129**（418 文件，exit 0；含 E3 新增 6 项与工作区并行新增用例）、SDK **1503/1503**（235 文件，含并行 B-DispMedia 运行时测试亦全过）；`editor-i18n-guard`（9/9）、`contracts-pure-entry`（3/3）、`package-boundary`（13/13）、`spec-layout`（2/2）均通过；`version:check`、`gen-renderer-defs --check`、`git diff --check` 通过；本刀文件 `typecheck` **0 错误**（全仓 `pnpm typecheck` 仅剩并行未跟踪 WIP `packages/vamis-sdk/__tests__/b-dispmedia-runtime-i18n.test.ts` 123/132 行 2 个 TS 错误，临时 tsconfig 仅排除该单文件复跑 `vue-tsc` 全仓 **exit 0**；未改动并行文件）。纯子出口源码继续为 `./src/*.ts` 导出（预编译 ESM `.js` + `.d.ts` 产物化为 §7 独立发布前置项）；`lessons.mdc` 因并行未提交改动持续占用未写入。
- **阶段 E4a（M6 三档辅助工具拆分与 projected 受控编辑面板）——已完成（2026-12-28 实现验收，已提交 `096e5034`）**：第 0 档 `@maxid-open/vamis/template-panel`（`TemplateParamsPanel`，位于 `vamis` 包内，`package-boundary` + AST 闭包守卫双锁零 `vamis-editor` 文件/bare import、不拉 `register.ts`/`lazy.ts` 全量注册表；草稿实时预览与确认 `apply` 分离、参数校验失败拦截并上报 `TEMPLATE_PARAMS_INVALID`、`baseSchemaHash` 手改防覆盖默认保留人工 Schema 且普通应用被拦、仅「从模板重置」forceReset 生效；样式过 `style-system` 标尺 32/32）→ 第 1 档 `@maxid-open/vamis-editor/inspector`（`VamisNodeInspector` + `ProjectedEnvelopePanel` + 纯路径工具；复用 `SchemaControls` 与契约组装/本地化，把 `EditorManagerKey` 抽到 `manager-key.ts` 共享同一 Symbol 并保留 `manager.ts` 原导出兼容，AST 闭包守卫锁定零 `manager.ts`/拖拽/画布外壳；支持 JSON Pointer 与点路径 `targetPath`、自定义 Block `properties` autoCollect、`page` 等多级兜底、`readonly` 拦截、`vamisEnv.translate` 统一翻译通道；`lossless`/`subtree` 信封先 `cloneSchema` 快照再写回完整信封保留外围键；`projected` 的 `mapPatch` 草稿预演 + `unsupported` 逐条展示 + 确认应用/放弃/候选提案导出与 `editableBindings` 白名单参数直改整组原子写回均有真实交互测试）→ 第 2 档 `@maxid-open/vamis-editor/lazy`（`VamisLazyEditor` 显式动态 import 真实 `VamisEditor`，AST 守卫锁定只进动态边、静态闭包不含 `VamisEditor.vue` 与 `manager.ts`；透传 props/事件、支持 `provideEnvelopeRegistry` 注入、暴露 `manager` computed）。TDD 先写桩跑出自然 RED（SDK 第 0 档 4 失败 4 结构守卫过、editor 9/9 失败）后实现转绿。本刀新增测试：`vamis-sdk/__tests__/extension-m6-entries.test.ts`（4 项 AST 闭包/exports/paths 守卫）、`extension-params-panel.test.ts`（4 项）、`vamis-editor/src/extension-node-inspector.test.ts`（7 项）、`extension-lazy-editor.test.ts`（2 项，`vi.waitFor` 墙钟等待消除冷转换误超时），合计 **17 项全过**。门禁：五包全量测试合计 **4584/4584**（formula **185/185**、core **1568/1568**、pro **182/182**、editor **1138/1138**（420 文件，exit 0）、SDK **1511/1511**（237 文件），另本刀最后仅类型写法的测试文件与 `editor-i18n-guard`/`extension-m6` 定向复跑 18+10 项全过）；`pnpm typecheck` **全仓 exit 0**（本刀 0 错误，且并行方已自行修掉先前 `b-dispmedia-runtime-i18n.test.ts` 的 2 个 TS 错误）；`editor-i18n-guard`（9/9）、`contracts-pure-entry`（3/3）、`package-boundary`（13/13）、`style-system`（32/32）、`spec-layout`（2/2）、`version:check`、`gen-renderer-defs --check`、`git diff --check` 全过；未跑 `compare`（轨道 B 豁免），未改 Amis 百分比/TODO，未写入 `lessons.mdc`（仍被并行改动占用），预编译 ESM + `.d.ts` 产物化仍为 §7 独立发布前置项。
- **阶段 E4b（M3 数据源收口核查与精确缓存失效）——已完成（2026-12-28 实现验收，已提交 `d56334e9`）**：M3.1 源码守卫（`packages/vamis/src` 零 `env.fetcher(` 直调、5 个远程选项核心文件均经 `requestApi`）+ 逐入口核查表（Select/`cascader-select`/TreeSelect/Picker/`deferApi` 全走 `requestApi`；`InputCity` 如实确认纯本地 `cityData` 静态库）+ 运行测试（4 组件 `source:{operation}` 已注册零 fetcher、embed 未注册零 fetcher 零渲染并上报错误、裸 `items` 数组信封经 `normalizePayload` 正常出选项）+ operation 严格边界加固测试（空值/混 url/非法 method 拒绝、先缓存后删绑定也不读旧缓存）；M3.2 `normalizePayload` 识别优先级与 `status=200` 下 `ApiResult.ok` 判定、裸 `items`/`rows`/`list` 保留整个 body、裸 JS 数组展开现状如实记录并指导宿主在 `fetcher` 出口包 `{status:0,data}`、CRUD 分页（`page`/`perPage`/`orderBy`/`orderDir` 与 `items`/`rows`/`list`/`total`/`count`）与选项解析约定全部写入 `RendererEnv.fetcher` JSDoc 与 M3.2 表格及归一代码示例，`operation` handler 独立 `{status,data,msg?}` 严格信封（不经 `normalizePayload` 错误码映射）明确区分；M3.3 补齐并公开 `invalidateApiCache(env, matcher)` 与 `normalizeCacheUrlPrefix`/`matchCacheUrlPrefix`（`@maxid-open/vamis-core` 导出）及 `createDefaultEnv` 的 `env.invalidateApiCache` 方法（尊重宿主 override）：按 `operation`（跨参数变体、支持数组）与规范化 URL 段边界前缀（忽略 query/hash、去尾斜杠、不误伤相邻段）OR 匹配，严格限制在当前实例缓存分区（多实例隔离实测），空数组/空串条件安全返回 0。TDD 桩下缓存失效 5 项自然 RED 后转绿。新增测试 `core/__tests__/extension-data-source-m3.test.ts`（12 项）、`vamis-sdk/__tests__/extension-m3-source-guard.test.ts`（2 项）、`extension-data-source-ui.test.ts`（3 项），共 **17 项全过**。门禁：core 全量 **1580/1580**（170 文件）、SDK 全量 **1516/1516**（239 文件）、pro **182/182**、formula **185/185**（editor 源码本刀零改动，沿用 E4a 全量 **1138/1138** 通过基线）、`pnpm typecheck` **全仓 exit 0**、`spec-layout`/`version:check`/`gen-renderer-defs --check`/`git diff --check` 全过；未改 `packages/vamis/src` 生产代码、未跑 `compare`（轨道 B 豁免）、未改 Amis 百分比，未写入 `lessons.mdc`。
- **阶段 E4c（独立消费方沙箱样板、Block props 微调补齐与规格收尾）——已完成（2026-12-28 实现验收，本阶段收口本地提交，未 push）**：
  - **独立沙箱工程**：落点 `examples/extension-consumer-sandbox/`（不在 `packages/*/src` 内、非任何现网仓），使用虚构「绿源温室」业务与虚构信封协议（`gh.page/v1`、`gh.wall/v1`、字符串业务码 `code: '0'`）。自带独立 `vitest.config.mts`（从各包 `package.json` `exports` 生成公开出口 alias，`vue`/`pinia` 锁定工作区唯一 ESM 实例），根目录一条命令可跑：`pnpm exec vitest run --config examples/extension-consumer-sandbox/vitest.config.mts`。根 `tsconfig.typecheck.json` `include` 纳入沙箱目录并补 `@maxid-open/vamis-sdk`/`vue`/`pinia` 公开路径 `paths` 映射，沙箱源码与测试全部纳入全仓 `vue-tsc`。
  - **A/B/C 三类承载实测覆盖**：A 类走通「高码普通 Schema `sourceAiHighCodeSchema` → `validateSchema` 门禁 → `createTemplateDraft` 提取草稿（默认实例化与原 Schema 深度相等）→ 第 0 档 `TemplateParamsPanel` 填参并确认 `apply` → 实例化产物再过 `validateSchema` → 分别经 Vue `VamisRoot` 与 JS `vamis.embed`（公开包根名 `@maxid-open/vamis-sdk`）渲染」：两边都渲染出 operation 列表行、Block 标题与运行时 `${zone}` 求值分区，点击 Block「应用标准预设」按钮经 `emitEvent('presetApplied')` → `onEvent` → 宿主 `env.actionHandlers.ghBlockReceipt` 双入口回执一致。B 类演示 `gh-env-matrix` 自定义 Block（`defineVamisBlock` + `schema.props` + `BlockContract`）的 `BLOCK_PROPS_INVALID` 与 `ENV_CAPABILITY_MISSING` 静态拦截，并验证了 Inspector `propsNamespace` 局部微调。C 类演示宿主 `HostShell.vue` 保留自有顶栏/侧边导航/原生 Vue 台账页切换，内嵌 `VamisRoot appearance-scope="local"` 只渲染页面内容并按宿主注入的 `role` 数据渲染/隐藏权限按钮。
  - **信封、三档工具与防覆盖闭环**：宿主 `lossless` `gh.page/v1` 信封经 `registry.resolveToSchema` 读取后交给 `VamisNodeInspector` 编辑根节点 `title`，输出信封保留 `meta`/`acl`/`customExt` 而子树更新；随后模板换参重实例化经 `computeSchemaHash`/`evaluateTemplateUpdate` 识别出已被人工微调（`modifiedByHuman: true`、`canApply: false`、`changedPaths` 含 `/title`，显式 `forceReset: true` 才允许覆盖）。宿主 `projected` `gh.wall/v1` 信封在 `VamisNodeInspector` 中自动切 `ProjectedEnvelopePanel`，实测不支持映射的 `/subTitle` 先逐条展示在 `data-unsupported-path`、可导出含原 `schemaOps` 的候选提案 JSON、确认后只应用可映射部分且不覆盖原副标题与外围 `modelSource`，以及 `editableBindings` 直改 `/wall/pollIntervalSec` 参数生效。第 2 档 `VamisLazyEditor` 先显示 loading 占位再异步挂载真实 `VamisEditor`，处理 lossless 信封字符串 `v-model` 并保留 `meta`/`acl`。另实测 `env.invalidateApiCache` 按 URL 前缀只失效对应条目（M3 联动）。
  - **本阶段顺手补齐的通用缺口（Inspector `propsNamespace`）**：为打通 B 类 Block 参数在第 1 档局部微调中的命名空间（M2 参数放 `schema.props`，而 `property-contract` 要求契约 `name` 为无点号顶层标识符），给 `VamisNodeInspector` 增加可选 prop `propsNamespace`（如 `'props'`）：`SchemaControls` 的值域绑定到该子对象，契约 `properties` 写顶层参数名即可，回写指针自动指向 `<节点路径>/<propsNamespace>/<field>`（嵌套 `remove`/`replace`/`add` 原子操作且不污染节点顶层；先 `cloneSchema` 快照再调 `applySchemaPatch` 避免响应式 Proxy `structuredClone` 报错）。新增 1 项 editor 单测与 1 项沙箱 E2E（编辑 Block `props.title` 后仍过 `validateSchema` 并实时更新宿主预览）。
  - **硬守卫（`sandbox-guards.test.ts` 3 项）**：断言沙箱路径不在 `packages` 内且全部代码文件无真实客户标识（正则防自匹配拼接）；提取沙箱所有 `.ts`/ `.vue` / `.mts` 的 import specifier，只允许「公开包 `package.json` `exports` 子路径、不跳出沙箱目录的相对路径、白名单第三方包（`vue`/`pinia`/`vitest`/`vite`/`node:*`）」，杜绝任何 `../../packages/...` 深路径私货 import；核对所引公开子出口均在对应包 `exports` 声明且目标文件存在。
  - **交付文档**：`examples/extension-consumer-sandbox/README.md`（沙箱定位/运行命令/A/B/C 映射/闭环步骤/目录导览）与 `ADAPTER_AND_GAPS.md`（宿主正式接入各层适配原型：`fetcher` 归一、`operations` 严格信封、缓存失效、`wsFetcher` 长连接桥接、宿主 Vuex/权限/壳、Block 封装、信封注册、资产状态机；本阶段已补齐项；剩余非阻塞开放缺口 G1–G5 与模拟边界说明）。其中 G1（预编译 ESM `.js` + `.d.ts` 与 npm tarball 空目录消费验证）明确归为 §7 独立发布前置项，不混同为已完成；G2（完整三栏编辑器对 `projected` 的提示/预览态优化）、G3（`SchemaControls` 顶层 `panel-special-controls` 插件化减负——实测 `inspector` 静态闭包 43 个文件中 17 个 `.vue`、其中 14 个来自 special-controls 链路）、G4（对象数组参数 `input-array` 取首项渲染的行内多字段限制）、G5（槽位内容可视编排归布局层/第 2 档，第 0 档不内置）如实记录并给规避/建议。
  - **门禁实测结果**：沙箱独立 vitest **10/10**（2 文件：守卫 3 + E2E 7）；五包全量测试合计 **4602/4602**（formula **185/185**、core **1580/1580**（170 文件）、pro **182/182**、editor **1139/1139**（420 文件，exit 0）、SDK **1516/1516**（239 文件，exit 0））；`pnpm typecheck` **全仓 exit 0**（包含沙箱目录）；`version:check`、`gen-renderer-defs --check`、`spec-layout`（2/2，含 v1.6 元数据头）、`package-boundary`、`style-system`、`editor-i18n-guard`（9/9）、`contracts-pure-entry`、通用性源码守卫、`git diff --check` 全过。未 push、未跑 `compare`（轨道 B 豁免）、未改任何 Amis 组件百分比/TODO 状态，`lessons.mdc` 因并行未提交改动占用未写入（本阶段经验已记录在沙箱缺口清单与 M6/M7 正文）。

**与外部宿主仓联动的门禁提醒**：若落地宿主为 xdmp，正式迁入 xdmp 现网仓前仍需满足 xdmp 自身的流程约束（其 P0 基线升级验收放行、Vamis 消费方式按其 ADR-0013 / 集成规格拍板并刷新基线、前端 `packages → apps → 现网` 顺序与人工 `xdmp-boot-server` 验证后提交纪律）；这些约束在 xdmp 侧文档维护，不要求 Vamis 代码做任何适配妥协。
