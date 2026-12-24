# Vamis 运行时语义设计（amis 文档对齐）

- 日期：2026-10-20
- 状态：部分落地（D1–D5 P0 已接；D6 路径值 / `clearValueOnHidden` / `validateApi` / 提交 `errors` / `autoFill` / Combo 行域 scaffold、嵌套校验与子项 api / 异步自定义规则 / InputTable 行内校验与行级 API / `pipeIn` / `pipeOut` 值适配已接；D7 RendererApi 注入（dispatch / reload / setData / doAction / component）与 editor / diff-editor / Collapse 组件动作已接；D10 `CopyableHost` / `QuickEditHost` 已覆盖 Static / Table / CRUD；D9 通用 `Scope.track` 去抖 / 销毁清理与监听器 debounce / track 生命周期已接；D8 见 [CONTEXT.md](../../../CONTEXT.md)）
- 范围：数据域、表达式/模板、API、事件动作、表单、CRUD、渲染器契约、扩展、主题/i18n、诊断、IR
- 参考：`../amis/docs/zh-CN`（amis 6.13.0 / master `43a33ee06`）
- 关联：
  - 运行时与 IR 基础设计：`docs/superpowers/specs/2026-10-20-vamis-vue3-runtime-design.md`
  - 当前实现状态：`docs/superpowers/specs/2026-10-20-amis-sync-status.md`
  - 组件 P0 TODO（amis 文档侧栏分类）：`docs/superpowers/specs/2026-10-20-vamis-component-todo.md`
  - 主题映射（Amis 样式 → shadcn token）：`docs/superpowers/specs/2026-10-21-vamis-theme-shadcn.md`、`docs/superpowers/specs/2026-10-21-vamis-style-system.md`
  - JS SDK（任意 HTML 嵌入）：`docs/superpowers/specs/2026-10-21-vamis-js-sdk.md`
  - Amis HOC → Vamis Host / composable：`docs/superpowers/specs/2026-12-03-vamis-amis-hoc-mapping.md`

## 0. 摘要

amis 文档真正定义的不是“组件清单”，而是一套**运行时语义**：数据域与数据链、表达式、API 管线、事件动作、表单值模型、组件契约。Vamis 现在 type 名称覆盖已达 100%（189/189），但这些语义大多是简化版。本设计把差距归纳为 12 条决策：

| # | 决策 | 优先级 |
|---|------|--------|
| D1 | 用显式 `Scope` 对象替代“每个节点复制父数据”，只让声明过的容器新建数据域，补 `__super` / URL 参数 / 动态取值 | P0 |
| D2 | 表达式、模板、过滤器统一到一个 `expr` 层；模板默认转义，`\|raw` 才输出 HTML | P0 已落地 |
| D3 | API 统一为可组合管线：normalize → adaptor → sendOn → cache → fetch → payload → responseData → merge/replace | P0 已落地 |
| D4 | 事件统一为 `dispatch(event, payload)` + 事件对象；动作走注册表与控制流，不再写死在 switch 里 | P0 |
| D5 | 组件间联动用组件注册表 + 动态 target，支持多目标、数据合并、reload/setValue/setState/doAction | P0 已落地 |
| D6 | 表单值支持路径（`a.b[0].c`），提交返回数据合并进表单域，校验走可注册规则 | P0 |
| D7 | 渲染器契约固定为 `schema/data/env/api`，注册信息包含 `scope/test/weight`，`isolateScope` 真正生效 | P0 已落地 |
| D8 | 调试能力内建：`enableVamisDebug` / `vamisDebug=1`、动作日志、未知 type 与动作带 schema path / actionType 报告 | P0 |
| D9 | 接口联动与 `trackExpression` 用依赖收集实现自动刷新 | P1（通用 `Scope.track` 已落地；既有接口仍以 `isApiOutdated` 判定） |
| D10 | CRUD 语义补齐：filter 独立作用域、`loadDataOnce`、`syncLocation`、`quickEdit`、`matchFunc` | P1 |
| D11 | 插件化：renderer/action/filter/validator/locale/theme 都可注册；**JS SDK `embed` 是必须的产品入口** | P0（SDK 外壳）/ P1（注册表补齐） |
| D12 | YAML 保持纯数据：函数只以字符串/注册表进入，不引入 YAML tag，不默认执行任意 JS | 全局约束 |

## 1. amis 文档地图

| 文档 | 定义的语义 | 对 Vamis 的约束 |
|------|-----------|-----------------|
| `concepts/schema.md`、`types/schemanode.md` | `type` + 属性 + 树；`visible/hidden/visibleOn/hiddenOn` 对所有节点生效 | Schema 归一化必须是所有渲染器的公共前置 |
| `concepts/datascope-and-datachain.md` | 数据域、数据链、`__super`、URL 参数、`__prev/__changeReason`、`trackExpression` | 数据作用域不能是“每节点复制” |
| `concepts/template.md`、`concepts/expression.md` | `${}` 模板、表达式、公式、箭头函数、两种表达式语法 | 表达式与模板要同一套求值器 |
| `types/api.md` | 接口格式、`sendOn`、`cache`、`requestAdaptor`/`adaptor`、`responseData`、`replaceData`、`messages` | 所有数据请求必须走同一管线 |
| `concepts/event-action.md` | `onEvent`、事件上下文、动作分类、条件/循环/并行/广播、组件动作 | 动作系统需要上下文与注册表，不是 switch |
| `concepts/linkage.md` | 组件联动、动态 `target`、多目标、数据合并、接口自动刷新 | 组件注册表要支持动态名称与跨层查找 |
| `components/form/*`、`components/crud.md` | 表单值/校验/提交合并；CRUD filter/分页/loadDataOnce/syncLocation | 表单与数据容器是两套独立 store 契约 |
| `extend/i18n.md`、`style/*`、`types/classname.md` | locale、`replaceText`、语言覆盖、CSS 变量、`className` 表达式、`m:`/`pc:` | 主题与语言属于 env 能力，不是渲染器各自实现 |

## 2. 现状基线

| 模块 | 现在有什么 | 关键缺口 |
|------|-----------|----------|
| Scope | 显式 `Scope`：根吃 URL query；`page`/`form`/`service`/`crud` 建子域；inherit 节点（含 container `data`）不建域；`__super` / `__prev` / `__changeReason` 已有；接口与表单数据域 `trackExpression` 已接；通用 `Scope.track` 默认 100ms 去抖 / 结构化值比较 / 幂等 disposer / `dispose()` 清理已接 | 其余 Amis 列表容器尚未全部 `scope: self`；既有接口刷新仍主要走组件 watcher + `isApiOutdated`，尚未全量迁到 `Scope.track` |
| Expression | `evalFormula` + `evalExpression` + `filterTpl` + `evalTemplate` + `resolveValue`，引擎是仓内 `@vamis/formula` | D2 P0：Tpl 对齐 Amis，始终 HTML 插入，插值默认 `|html` 转义，`\|raw` 才不转义；过滤器 `raw/html/json/date/datetime/number/percent/default/truncate/first`。Amis 扩展过滤器（`map`/`bytes` 等）已接 |
| API | 字符串/对象、method/url/data/headers、GET 拼 query、`normalizePayload` | `requestApi` 已接 sendOn/cache/adaptor/`responseData`/`replaceData`/`messages`/`responseType`/`dataType`/GET `api.data`；page/form/service/select 已接 url 自动刷新。`qsOptions` 常用数组格式已接；全局 adaptor、blob 附件头仍 P1 |
| Actions | `registerAction` + `VamisEvent`；P0 动作、控制流、广播、受信任自定义 JS、浏览器 / 打印、`outputVar`、静默 AJAX、validate、显示 / 启用状态、GETRENDERERDATA / GETRENDERERPROP 已接 | 动作 / API / 表达式 / 渲染器诊断已接；监听器 debounce / track 与组件 setState 已接，卸载 / 换 schema / 配置变更取消待执行队列；可视化 Debug 面板与数据链检查器已接（脱敏 + 开发开关） |
| Linkage | `resolveTargets`：动态名 / 逗号多目标 / `name?a=${a}`；点号 `form.select`；Form `target`；`reload`/`setValue` 已接；SDK `getComponentByName` / `getComponentById` / `doAction` 可调用；通用去抖追踪原语见 `Scope.track` | 接口自动刷新仍由组件 watcher + `isApiOutdated` 判定；`clearValueOnHidden` 已接；Combo 行域 scaffold / 嵌套校验 / 子项 api 已接 |
| Form | 表单 store、路径值、`initApi`、`validate/submit/reset`、提交合并、`target`；`validateOnChange` / `requiredOn` / `clearValueOnHidden` / `validateApi` / `autoFill` 已接；校验可用 `addRule` 扩展；FormItem `validate` / Form `onValidate` 走 `validateAsync` | Combo 行域 scaffold / 嵌套校验 / 子项 api 已接；InputTable 行内校验 / 行级 add/update/delete API 已接 |
| CRUD | api/分页/filter/sort/selection/bulkActions/headerToolbar/弹窗编辑；`loadDataOnce` / `syncLocation` / `quickEdit` / 表达式与 `env.trusted` 下 JS 函数 `matchFunc` / `quickSaveApi` / `quickSaveItemApi` / 工具栏关键字已接；filter 是内嵌独立表单域 | `autoGenerateFilter`、列头 searchable/filterable 弹层、列拖拽排序（`drag-toggler`）仍缺 |
| Renderer | `registerRenderer({type, alias, component, isFormItem, scope, test, weight, isolateScope})`；`isolateScope` 不再向上查 | 无注入 `dispatch` / `reload`；渲染错误边界已接（D8）；未知 type 仍占位 |
| Extension | core 已接 `registerRenderer` / `registerAction` / `registerFilter` / `addRule` / `registerTheme` / `registerLocale`；SDK 暴露 `registerRenderer` / `addRule` / `registerTheme` / `registerLocale` | SDK 尚未暴露 action/filter 注册与插件生命周期 |
| Theme/i18n | Tailwind + shadcn token + `registerTheme`；locale 注册、`replaceText` 与 schema 语言覆盖已接 | `className` 对象/模板/`m-t-xs`/`m:`/`pc:` 已解析；`cssVars` + IR `metadata.style` 已接；内置英文覆盖主路径，其余组件文案待抽取 |
| Diagnostics | `env.onDiagnostic` + 渲染错误边界 | 动作 / API / 表达式 / 未知 type 与动作已接；右侧可视化 Debug 面板、数据链检查器与脱敏已接 |
| IR/作者态 | `UiPage`/`FormDef`/`TableDef` 编译；未知 kind 占位 | `PageDef` 仅透传；YAML 与 JSON 都是一等输入 |

## 3. 设计原则

1. **Schema 兼容优先**：amis 字段名与语义不改写；Vamis 扩展只能以新字段/新 kind 形式出现。
2. **数据可序列化**：YAML/JSON 是唯一作者态。函数只能以“表达式字符串 / 函数体字符串 / 已注册名字”进入，禁止隐式 `eval`。
3. **安全默认**：模板默认转义；`|raw` 显式开启 HTML；`new Function` 只在受信任模式（`env.trusted`）可用。
4. **Vue 惯用法**：用 `provide/inject`、`computed`、`shallowReactive` 实现作用域；不模拟 MST，也不引入第二套响应式。
5. **契约先行**：先把 Scope/API/Action/Form 四个契约稳定下来，再补组件数量；组件只消费契约。
6. **可诊断**：每个失败都能回答“哪个 schema 路径、哪个动作、哪个接口”。

## 4. 目标架构

```mermaid
flowchart TB
  schema["schema / IR<br/>YAML, JSON"] -->|normalize| kernel

  subgraph kernel["kernel"]
    direction TB
    subgraph k1[" "]
      direction LR
      scope["scope<br/>数据域 / 数据链"]
      expr["expr<br/>表达式 / 模板 / 过滤器"]
    end
    subgraph k2[" "]
      direction LR
      api["api<br/>请求管线 / 缓存 / 联动"]
      actions["actions<br/>事件 / 动作 / 目标注册表"]
    end
    subgraph k3[" "]
      direction LR
      form["form<br/>值 / 校验 / 提交"]
      data["data<br/>CRUD / 表格容器 store"]
    end
    subgraph k4[" "]
      direction LR
      renderer["renderer<br/>契约 / 注册 / 错误边界"]
      plugins["plugins<br/>扩展点"]
    end
  end

  kernel -->|provide / inject| renderers["renderers<br/>Vue + shadcn-vue"]
  renderers --- playground["editor / playground"]
  renderers --> env["env<br/>fetcher / notify / confirm<br/>locale / theme / debug"]
```

依赖规则：

- 渲染器不得直接 `fetch`、不得自己解析表达式、不得自己维护分页状态。
- kernel 不依赖具体渲染器；渲染器通过 `registerRenderer` 注入。
- `env` 是宿主边界：请求、提示、跳转、确认、i18n、主题、调试都从这里过。

建议在 `packages/vamis-core/src` 内新增目录：`scope/`、`expr/`、`api/`、`actions/`、`form/`、`data/`、`renderer/`、`plugins/`。

## 5. 数据域与数据链（D1）

amis 语义：

- 只有声明过的容器创建数据域（Page/Service/CRUD/Table/Form/Wizard/Combo/InputArray/Dialog/Drawer/List/Cards/Chart/PaginationWrapper/App）。
- 取值沿数据链向上查找；顶层再查 URL 参数。
- `data` 属性与 `initApi` 返回合并；表单提交/接口返回也会更新数据域。
- `trackExpression` 控制上层数据变化是否触发本层刷新。

设计：

```ts
export interface Scope {
  readonly parent?: Scope
  readonly data: PlainObject                    // 本层自有数据（响应式）
  get(path: string): unknown                    // 沿链查找
  set(path: string, value: unknown, reason?: ChangeReason): void
  merge(values: PlainObject, mode?: 'merge' | 'override'): void
  superData(): PlainObject                      // __super 的实体
  track<T = any>(
    expression: string | readonly string[],     // `${...}` / 模板 / 数据链路径；"none" 不订阅
    fn: (value: T, previousValue: T | undefined) => void,
    options?: ScopeTrackOptions,
  ): () => void                                // 幂等 disposer
  dispose(): void                               // 取消本域全部 track 与待执行回调
}

export interface ScopeTrackOptions {
  wait?: number                                 // 默认 100ms
  maxWait?: number                              // 默认 10000ms；0 关闭
  leading?: boolean                             // 默认 false
  trailing?: boolean                            // 默认 true
}

export type ChangeReason = 'init' | 'input' | 'api' | 'formula' | 'hide' | 'action'
```

- `Scope` 用 `shallowReactive` 存本层数据，`get` 先查本层再查 `parent`；不做对象拷贝。`set(path, ...)` 写回时重建本层顶层 key，保证浅响应式能触发刷新。
- `__super` 是派生值（`parent.data`），`__prev` 与 `__changeReason` 由 `set()` 维护，不参与序列化。
- 根 Scope 在 `VamisRoot` 创建：`props.data` + `location.search` + 路由参数；`env.initialData` 可覆盖。
- `SchemaRenderer` 不再默认新建作用域：读取 `rendererDefinition.scope`：
  - `inherit`（默认）：直接用父 Scope；
  - `self`：创建子 Scope 并在卸载时销毁；
  - `isolate`：子 Scope 不向上查找（`isolateScope: true` 的真正语义）。
- `data` 属性统一走 `scope.merge(schema.data)`。
- `trackExpression`：`"none"` 不追踪；接口与表单已按模板结果比较决定是否刷新，表单只同步声明过的同名字段。本字段语义不变，不在这里重复实现。
- `Scope.track`（D9 通用机制）：表达式沿用 `trackExpression` 语法，支持 `${...}` / 混合模板 / 表达式数组，裸字符串按数据链路径读取；`"none"` / 空表达式返回空 disposer。结果做类型感知 + 稳定键序的结构比较（数组顺序敏感，支持循环引用），只有结果真正变化才调度；单表达式回调收到原值，数组回调收到结果数组。默认 `wait=100` trailing、`maxWait=10000`，支持 `leading` / `trailing`；`wait: 0` 立即触发、`leading` 与 `trailing` 同关则不订阅。订阅使用独立 effect scope，返回幂等 disposer；`Scope.dispose()` 会取消 Vue watcher、定时器与待执行回调，之后 `track` 返回空 disposer。`SchemaRenderer` 在子域切换 / 卸载与 `VamisRoot` 卸载时调用 `dispose()`。
- 对标依据：Amis 6.13.0 没有公开的 `Scope.track` API（其对上层数据的追踪由 `WithStore.tsx:241/271` 的 `tokenize` 比较和 `utils/api.ts:854` 的 `isApiOutdated` 实现）；`Scope.track` 是 Vamis D9 设计里的通用内核接口，不新增 schema 字段。监听器 `debounce` / `track` 对齐 Amis `utils/renderer-event.ts:350-390`：`track` 每次事件以 `{ eventType, eventData: { trackId, trackName } }` 上报 `env.tracker`，动作按 lodash debounce 同款选项去抖；Vamis `runOnEvent` 在配置变化时重建去抖器，`cancelEventDebounce` 在卸载 / schema 替换 / 监听器变更时清掉待执行队列。

验收：`page > service > tpl` 的变量遮蔽、`__super` 读取、URL `?word=myquery`、`data` + `initApi` 合并、`trackExpression: none` 均与 amis 文档示例一致；`Scope.track` 的默认去抖、高频连续更新、表达式链 / 父子域、`dispose()` 清理与监听器高频 / 取消回归见 `packages/vamis-core/__tests__/scope-track.test.ts`、`event-debounce.test.ts`、`listener-debounce.test.ts` 与 SDK `embed.test.ts`。

<a id="d1-scope-table"></a>

### 具备数据域的组件（实现现状）

站点概念页只给使用者列名单。做对应 type 时看这张表：独立 Scope = 写 `data` / `initApi` 会建本层；行 / 浮层 = 组件自己的 `data` 不建域，子节点能读写行记录或 overlay。

**回写（强制）**：名单里的 type 一旦接上独立 Scope 或行 / 浮层数据链，当轮必须改本表的 ✓ / × 和注意，不要只改组件 TODO。概念页 `/concepts/datascope-and-datachain` 的实现进度按本表缺口重算（`trackExpression` 仍属 D9，单独记）。独立 Scope 现 **6 / 18**（含 Card），行 / 浮层现 **11**。

| 组件 | 独立 Scope | 行 / 浮层 | 注意 |
|------|:----------:|:---------:|------|
| App | × | × | 沿用父域 |
| Page | ✓ | — | `registerRenderer` `scope: self`；脱离表单的表单项写进本层，子域写值不反冒泡 |
| Cards | × | ✓ | 集合不建域。每张卡走 `card` 的独立 Scope，行 ValueHost 通过 `forwardFromChildScope` 写回该项 |
| Chart | × | × | option 读父域，接口结果不进本层 Scope |
| CRUD | ✓ | — | `scope: self`。`filter` 默认渲成 form，是第二层 |
| CRUD2 | ✓ | — | `scope: self` |
| Dialog | × | ✓ | 打开后 overlay 压栈并保留发起动作的 `ScopedContext`，关掉恢复上一层；`validateSucc` / dialog actions 继续按来源行解析 `componentName` |
| Drawer | × | ✓ | 同 Dialog |
| List | × | ✓ | 集合不建域。每行 extraData + RowValueHost |
| Form | ✓ | — | `scope: self`。store 只收本域，查找才沿 `__super` |
| PaginationWrapper | × | ✓ | 切片结果和页码 extraData 下发 |
| Service | ✓ | — | `scope: self`；私有字段写入本层，不进 Page；行宿主需显式 `forwardFromChildScope` 才允许子域回写 |
| Wizard | × | ✓ | 自身只下发 `currentStep`；步骤内容包 form |
| Combo | × | ✓ | 行 NestedFormScope 写回数组项；每行独立 ScopedContext / FormContext；通用 scaffold；`validate` 递归收集行内错误；`deleteApi` / 行内 `autoFill.api` / `validateApi` 不污染父表单 fetching。Combo 本身不是 isolateScope |
| InputArray | × | ✓ | 同行 NestedFormScope |
| InputTable | × | ✓ | 每行 NestedFormScope 同时提供行数据 / Form / Scoped；列按 quickEdit + cellMode 推断；operation 合并增删改；`needConfirm` 草稿确认才 persist；行级 add/update/delete API 失败不写表单；scoped `setData(index)` 可被 dialog 回写 |
| Table | × | ✓ | 集合不建域。单元格 extraData 是行记录 |
| Table2 | × | ✓ | 同 Table |
| Card | ✓ | — | Amis 名单没有 Card。Vamis `scope: self`，Cards 里每张卡是这一层 |

CRUD filter 已随内嵌 form 拆开。D10 的 `matchFunc` JS 函数字符串（`env.trusted` 边界）已接；余项是 `autoGenerateFilter`、列头 searchable/filterable 与列拖拽排序，不是「filter 没有独立域」。`trackExpression` 仍属 D9。

## 6. 表达式、模板与过滤器（D2）

amis 语义：

- `${...}` 是唯一推荐语法；纯 JS 表达式是历史遗留。
- 模板 `${name}` 默认按文本输出，`${name|raw}` 才输出 HTML；`|json`、`|date`、`|default:...` 等过滤器常用。
- 支持公式函数与单表达式箭头函数（`ARRAYMAP(arr, x => x.name)`）。

设计：

```ts
export interface ExprApi {
  eval(expression: string, data: PlainObject): unknown       // 纯表达式
  evalValue(value: unknown, data: PlainObject): unknown      // 整串 ${...} 返回原类型
  evalTemplate(tpl: string, data: PlainObject): TemplateResult
  evalCondition(expression: unknown, data: PlainObject): boolean
}

export interface TemplateResult {
  text: string
  html?: string        // 仅当包含 |raw 或 html 字段
  usedFilters: string[]
}
```

- 过滤器注册表：`raw`、`json`、`date`、`datetime`、`number`、`percent`、`default`、`truncate`、`html`（转义辅助）。
- 解析顺序：`${expr|filter:arg|filter2}` → 先求值 expr，再依次应用过滤器；不再把 `|` 交给公式解析器。
- 插值默认转义（对齐 Amis tokenize `| html`）。`Tpl`/`html` 始终 `v-html`，所以模板里的静态标签会生效；`${name|raw}` 才把变量当 HTML 插入。`text` 字段整段当纯文本。URL / `jumpTo` 仍走 `filterTpl` 原文。
- 显式决策：**不实现 lodash template**（`<% %>`）。原因：需要 JS 执行、XSS 面大，且与“YAML 纯数据”冲突；需要逻辑时用公式与动作。
- 纯 JS 表达式（`data.xxx === 1`）保留兼容入口，但文档与示例统一用 `${}`；`this.xxx` 形式不作为长期契约。
- 错误策略（2026-12-22 实现）：统一入口 `packages/vamis-core/src/expr.ts`（`ExprApi`：`eval` / `evalValue` / `evalTemplate` / `evalCondition` + `tryEval*` 结构化结果）；`formula.ts` 只保留 `@vamis/formula` 兼容再导出与 `GETRENDERERDATA` / `GETRENDERERPROP` 注册。异常分 `parse`（语法）与 `runtime`（求值）两阶段写 `env.onDiagnostic`（`type: 'expression'`，`detail: { expression, phase, reason }`，`error` 原始异常，`path` 可选），生产返回 `undefined` / `false` / 原模板文本，不把异常抛到渲染层；debug 开关时 `reportDiagnostic` 分组输出控制台。Formula 对齐 Amis：`initSet` 失败保留初始值，`autoSet` / `doAction` 失败清空为空串；Amis 无可见错误块，Vamis 不新增可见 UI，只把结构化诊断交宿主。

验收：文档里的 `${xxx == 1 ? 'One' : 'Others'}`、`ARRAYMAP`、`${name|raw}`、`${xxx|json}`、特殊字符变量 `${ xxx\.yyy }` 都能按 amis 语义工作。

## 7. API 管线（D3）

amis 语义要点：

- 返回格式 `{status, msg, data}`；兼容 `errorCode/errno/error` 等变体与裸数据。
- 配置项：`method/url/data/headers/dataType/responseType/sendOn/cache`，`requestAdaptor/adaptor`（字符串函数体），`responseData`（含 `&`/`$$` 展开），`replaceData`，`messages`，`mockResponse`。
- 初始化接口按 `${var}` 依赖自动刷新。

设计：

```ts
export interface ApiConfig {
  method?: 'get' | 'post' | 'put' | 'patch' | 'delete'
  url: string
  data?: PlainObject
  headers?: Record<string, string>
  dataType?: 'json' | 'form' | 'form-data'
  responseType?: 'json' | 'blob' | 'text'
  sendOn?: string
  cache?: number
  requestAdaptor?: string | RequestAdaptor
  adaptor?: string | ResponseAdaptor
  responseData?: PlainObject
  replaceData?: boolean
  messages?: { success?: string; failed?: string }
  mockResponse?: unknown
}

export interface ApiContext {
  scope: Scope
  env: RendererEnv
  reason: 'init' | 'submit' | 'reload' | 'action'
}

export async function requestApi(api: SchemaApi, ctx: ApiContext): Promise<Payload>
```

管线顺序：

1. `normalizeApi`：字符串 `[method:]url`、模板求值、`api.data` 合并、GET 进 query。
2. `sendOn` 不满足 -> 返回 skipped，不发请求。
3. `requestAdaptor`（仅 `env.trusted` 支持字符串函数体）。
4. 缓存键 = method + url + 序列化 body；命中且未过期直接返回。
5. `env.fetcher`。
6. `normalizePayload` 兼容 amis 返回格式；错误消息进 `msg`。
7. `adaptor`（响应适配）。
8. `responseData` 数据映射，支持 `{"&": "$$"}` 展开、`$rows` 数组提取。
9. 返回 `{payload, data, replaceData}`，由调用方合并到 Scope 或 FormStore。
10. `messages` + `notify` 统一提示；`responseType: blob` 交给下载动作。

联动（P1）：

- 从 `api.url`、`api.data`、`sendOn` 中提取 `${...}` 依赖变量。
- 通用 `Scope.track(expression, callback, options?)` 已提供（默认 100ms 去抖，`trackExpression` 可覆盖默认依赖）；既有接口调用面仍使用各自的 watcher + `isApiOutdated` 比较，后续迁移不需再实现去抖原语。
- `sendOn` 表达式本身也应可触发重新求值。

显式决策：`requestAdaptor` / `adaptor` 的字符串函数体默认关闭，开启需 `env.trusted: true`；更推荐 `env.fetcher` 或注册函数。

## 8. 事件与动作（D4/D5）

amis 语义：

- `onEvent: { click: { actions: [...] } }`；动作上下文可读 `${event.data}`、`${__rendererData}`。
- 动作字段：`actionType/args/data/dataMergeMode/expression/preventDefault/stopPropagation/ignoreError/outputVar/componentId/target`。
- 动作分类：通用（ajax/dialog/drawer/confirm/alert/toast/url/link/copy/print/email/setData/wait）、浏览器（back/forward/refresh）、组件（setValue/reload/setState/doAction）、广播、自定义。
- 控制流：条件、循环（break/continue）、switch、parallel。

设计：

```ts
export interface VamisEvent {
  type: string
  data: PlainObject
  prevented: boolean
  stopped: boolean
  setData(patch: PlainObject): void
  preventDefault(): void
  stopPropagation(): void
}

export interface ActionContext {
  event: VamisEvent
  scope: Scope
  renderer: RendererApi
  env: RendererEnv
  args: PlainObject
}

export type ActionHandler = (action: ActionSchema, ctx: ActionContext) => Promise<void>
```

- `RendererApi.dispatch(type, payload)` 由渲染器调用；`SchemaRenderer` 负责把 `onEvent` 与 `dispatch` 接起来，渲染器不再各自判断 `onEvent.click`。
- 事件对象统一构造：`data = {...scope.data, ...payload}`，`__rendererData = scope.data`。
- 动作注册表：`registerAction(type, handler)`；内置动作按表拆文件，控制流动作（if/loop/switch/parallel）也走注册表。
- 目标解析：`target` 支持 name/id、逗号分隔多目标、`${...}` 动态名、`a?x=${x}` 数据携带；解析失败给诊断而不是静默。
- 组件动作通过 `ScopedComponent` 接口扩展：`reload/setData/setValue/setState/doAction`。
- 广播：`env.bus.emit(eventName, data)`；`onEvent` 可监听广播事件，权重排序。
- 自定义 JS（`actionType: custom`）：`env.trusted` 才允许字符串 `script`，并统一用 `compileFn` 缓存。
- 调试：每次动作打印 `actionType/args/event`，由 `env.debug` 控制。

P0 内置动作：ajax、toast、alert、confirm、dialog、drawer、close、setValue、setData、reload、submit、reset、link/url、copy、wait。
控制流、broadcast、动态 target、outputVar、组件 setState、监听器 debounce / track 均已接；待执行去抖在工作台卸载 / schema 替换 / 配置变化时取消。
P2：email、移动端专用 UI、富文本等非核心余项；`env.tracker` 已随监听器 `track` 与 link 埋点接入。

## 9. 表单（D6）

amis 语义：

- 表单项 `name` 可写路径；表单有独立数据域，与父域通过数据链相连。
- `initApi` 初始化并随依赖自动刷新；提交后返回 `data` 合并进表单域。
- 校验：`required/requiredOn/validations/validationErrors/validateOnChange`，支持服务端校验。
- 隐藏字段默认保留值，`clearValueOnHidden: true` 才删除。
- 事件：`inited/change/submitSucc/submitFail/formItemValidateSucc/formItemValidateError`。

设计：

```ts
export interface FormStore {
  readonly data: PlainObject
  readonly errors: Record<string, string>
  get(path: string): unknown
  set(path: string, value: unknown, reason?: ChangeReason): void
  merge(values: PlainObject): void
  validate(paths?: string[]): Promise<boolean>
  submit(): Promise<void>
  reset(): void
}
```

- 值路径用统一 `getByPath/setByPath`（支持 `a.b`、`a[0].b`），`name` 不再是平铺 key。
- `initApi`：挂载时请求，`initApi` 依赖变化时刷新（P1）；返回数据 merge 进 form data。
- 提交：校验 -> `api` -> 成功把 `payload.data` merge 进表单域 -> 触发 `submitSucc`；失败触发 `submitFail`，保留错误信息。
- 校验规则：`registerValidator(name, fn)`；内置 required/minLength/maxLength/minimum/maximum/matchRegexp/isEmail/isUrl/isNumeric/isInt/isAlphanumeric；异步规则返回 Promise（P1）。
- `validateOnChange`、`requiredOn`、`clearValueOnHidden` 作为 FormItem 通用属性（P1）。
- 校验函数签名为 `(value, values, schema) => boolean | string | {error: true, msg} | Promise<...>`，支持跨字段校验；`registerValidator` 注册后可在 `validations` 里按名引用。
- `pipeIn` / `pipeOut` 作为表单值适配器（同名字段多类型、日期字符串互转等）**已接**：`useFieldValue(schema)` 读侧 `getValue` 走 `pipeIn(value, form?.store, data)`、写侧 `setValue` 先用转换前 `oldValue` 走 `pipeOut(value, oldValue, data)`；函数直接用，字符串先查 `registerValuePipe` 注册名（不受 `env.trusted` 限制），未命中时仅在 `env.trusted === true` 按 Amis `str2function` 函数体（参数 `value, store, data` / `value, oldValue, data`）编译，解析失败原样返回。Combo / `input-kv` / `input-kvs` 的私有 pipe 已删，统一走这条管线。
- Amis `wrapControl` 的 tmp / 250ms trailing / 提交 flush 落在 `useFieldValue`，不要进单个输入控件；对照表见 [HOC 映射](./2026-12-03-vamis-amis-hoc-mapping.md)。
- 嵌套：Combo 行 NestedFormScope + `comboValidateRows` 已递归收集；InputArray 复用同行；InputTable `inputTableValidateRows` + pending（先 `Table.editing`）已接。
- P2：`persistData`、离开页面提示、`resetAfterSubmit`、`redirect`/`reload` 提交后行为、服务端校验、`wrapperComponent` 换表单标签。

## 10. 数据容器：CRUD / Table（D10）

amis 语义：CRUD 是带独立数据域的列表容器；`filter` 是一个嵌套表单；`api` 拉数据，分页/排序/查询参数由容器维护；`loadDataOnce` 关闭服务端分页；`syncLocation` 与地址栏同步；`quickEdit` 行内编辑；`matchFunc` 自定义过滤。

设计：

```ts
export interface DataContainerState {
  query: PlainObject
  page: number
  perPage: number
  total: number
  items: PlainObject[]
  selected: PlainObject[]
  inited: boolean
  fetching: boolean
}
```

- 统一 `useDataContainer(schema)` 组合式函数：请求、分页、排序、选择、刷新；CRUD/Table2/List/Cards 复用。
- `filter` 渲染为独立 FormStore（父 Scope 为 CRUD），提交时把 values 合并进 `query` 并重置页码。
- `loadDataOnce`：一次拉全量，前端过滤/排序/分页；`matchFunc`/`filter` 参与前端匹配。
- `syncLocation`：抽 `RouterAdapter`（`readQuery/writeQuery`），不绑定 vue-router；默认关闭由宿主开启。
- `quickEdit`：行内编辑复用 FormStore，提交走行级 api（P1）。
- 工具栏/批量操作沿用现有 `headerToolbar/bulkActions`，补 `footerToolbar` 与 `columnsToggler`。
- 验收：amis CRUD 文档的“查询表单 + 分页 + 排序 + 批量操作 + loadDataOnce”示例可跑。

## 11. 渲染器契约与注册（D7）

```ts
export interface RendererProps {
  schema: SchemaObject
  data: PlainObject
  env: RendererEnv
}

export interface RendererApi {
  /** 合并当前数据 + payload 构造 VamisEvent，执行 schema.onEvent[event]；返回事件供 prevented 判断 */
  dispatch(event: string, payload?: unknown, native?: NativeEventLike): Promise<VamisEvent>
  reload(extra?: PlainObject): Promise<void>
  setData(values: PlainObject): void
  doAction(action: ActionSchema): Promise<void>
  component(name: string): ScopedComponent | undefined
}

export interface RendererDefinition {
  type: string
  alias?: string[]
  test?: RegExp
  weight?: number
  scope?: 'inherit' | 'self' | 'isolate'
  isFormItem?: boolean
  component: Component
}
```

- `SchemaRenderer` 负责：归一化、显隐、scope、事件绑定、错误边界、未知 type 诊断。
- 渲染器只拿到 `schema/data/env`，需要动作时从注入的 `RendererApi` 调 `dispatch`。
- 落地：`packages/vamis-core/src/renderer-api.ts` 导出 `RendererApi` / `createRendererApi` / `provideRendererApi` / `useRendererApi`；`SchemaRenderer` 为每个节点 provide，宿主 DOM 事件也走同一 `dispatch`。`reload` 按 schema `id` / `name` 找已注册 scoped 组件调 `reload(extra)`；`setData` 写当前渲染器数据域；`doAction` 经统一 `runAction`；`component(name)` 按 name / id 查 scoped 组件。
- 组件动作仍走统一入口：`clear` / `reset` / `focus` 内置动作调用 `runComponentAction → ScopedComponent.doAction`，`setValue` 内置动作调用 `ScopedComponent.setData`。`packages/vamis/src/renderers/form/formItemActions.ts` 的 `useFormItemComponentApi` 共享注册表单项的 `clear` / `reset` / `focus` / `setData`（id 与 name 别名）；`editor` / `diff-editor` 复用，Collapse 的 `expand` / `collapse` 由 `runComponentAction` 调用其 scoped `doAction`，不另建 action 管线。
- `test` 用于兜底渲染（如 `static-*`），`weight` 决定匹配顺序。
- `isolateScope` 从“声明但没用”变为真实语义：子作用域不向上查找。
- 错误边界：渲染异常显示带 schema path 的错误块，不让整页白屏。

## 12. 扩展机制（D11）

```ts
export interface VamisPlugin {
  name: string
  setup(ctx: {
    registerRenderer(def: RendererDefinition): void
    registerAction(type: string, handler: ActionHandler): void
    registerFilter(name: string, fn: FilterFn): void
    registerValidator(name: string, fn: ValidatorFn): void
    registerLocale(locale: string, messages: Record<string, string>): void
    registerTheme(name: string, tokens: Record<string, string>): void
  }): void
}

export function usePlugin(plugin: VamisPlugin): void
```

- 内置能力也用插件注册，保证第三方扩展与内置同权。
- 自定义组件 = `registerRenderer` + Vue 组件。任意 HTML 宿主走 **JS SDK**（`vamis.embed`），内部仍是 `VamisRoot`，不是第二套渲染器。契约见 [JS SDK](./2026-10-21-vamis-js-sdk.md)。
- schema 仍然不能带 JS 函数（D12）；SDK 的 `env.fetcher` 等是宿主回调，允许。
- 函数注册表（filter/validator/formatter）是“可序列化 schema”的推荐扩展方式。
- 编辑器插件（P2）：渲染器定义同时供 runtime 与 editor 使用，编辑态插件通过 `onActive/onInsert/onUpdate/onMove/onDelete/onBuildPanels/onBuildContextMenus/onDndAccept` 扩展，不把编辑器逻辑写进渲染器。
- 版本化：`schema.version` 预留给未来不兼容字段迁移；当前不引入。

## 13. 主题、响应式与多语言（D12 相关）

- **默认自适应**：page / form / crud / 未写 `size` 的表单控件吃满布局槽，作者不必先写 `w-full` / `size: full`。`size` 与 `className` 只是收窄或覆盖。见 [样式系统](./2026-10-21-vamis-style-system.md) §0。
- `className` 解析：字符串 / 对象（`{ 'text-danger': "${status == 1}" }`）/ 模板字符串；统一 `resolveClassName(schema.className)`，由 `SchemaRenderer` 挂到节点根。gap 辅助类 `m-t-xs`、宽度 `w-*`、高度 `h-full` / `h-1/2` 与 `m:`/`pc:` 已接；其余渲染器 `xxxClassName` 消费点已补（2026-12-23；未适用字段见 [验证规格](./2026-12-23-style-palette-classname-verify.md)）。
- 主题：沿用 Tailwind/shadcn token；不搬 `cxd-` 前缀，cxd 能力尽量像素级转写。`page.cssVars` 与 IR `metadata.style.cssVars` 映射到根节点 CSS 变量；`registerTheme` 已接，IR 页面覆盖优先。视觉基线见 [样式系统](./2026-10-21-vamis-style-system.md)。
- 响应式：`m:` / `pc:` 前缀走 CSS 媒体查询（&lt;768 / ≥768），作用在间距和宽度 helper；表单 `size` 档位断点是 576px（对齐 Amis form SCSS）。不引入 Tailwind 五档作为作者态。
- i18n：
  - `props.locale` + `registerLocale` 负责内置文案，SDK `updateProps({ locale })` 可动态切换；
  - schema 级语言覆盖（`en-US: { label: 'Name' }`）在进入 IR 前递归合并，`schemaApi` 返回的 schema 同口径；
  - `env.replaceText` 在语言覆盖后做全局文本替换，默认跳过 `type/name/mode/target/reload/persistData`；
  - 默认 `zh-CN`，内置 `en-US` 主路径语言包；缺失 key 依次回退默认语言、中文、原 key。

## 14. 诊断与可观测性（D8）

- `env.debug`：动作执行日志（type/args/event）、接口请求日志（method/url/耗时/status）、表达式错误。
- 未知 type：`Placeholder` 显示 type 与 schema path，`env.onDiagnostic` 回调。
- 校验/请求/动作错误统一 `env.notify('error', ...)`，同时保留结构化错误。
- 预留 `env.tracker`：页面/组件曝光与动作埋点（P2，对齐 amis tracker）。

## 15. IR 与作者态

作者态同时支持 YAML 与 JSON，不强制 YAML。`parseSchemaText` 以 `{` / `[` 开头走 JSON，否则走 YAML；对象与 IR 信封直接进运行时。

- 保持 `UiPage` 信封；`spec` 原样承载 amis widget 树，不因语义增强改信封。
- `PageDef`：有 `spec.schema` 时透传；固定壳（LIST/TREE_LIST）继续占位，等 LCDP IR 侧 kind 稳定。
- 函数写法：
  - 公式：`"${ARRAYMAP(items, item => item.name)}"`；
  - 函数体：块标量 `dataFilter: |`；
  - 不引入 YAML `!js` tag（JSON 无法表达，破坏双态）。
- 模板/表达式含 `: `、`#` 或对象字面量时必须加引号；`stringifyYaml` 已自动处理。含换行的字符串写成 `|` / `|-` 块标量，不再打成 `"...\n..."`。
- 保证 JSON ↔ YAML ↔ IR 往返不丢字段、不执行代码。

## 16. 差距矩阵

| 能力 | amis | Vamis 现状 | 决策 | 阶段 |
|------|------|-----------|------|------|
| 数据域/链 | 显式作用域 + `__super` + URL | 显式 Scope + URL 种子已接；接口与表单 `trackExpression` 已接；通用 `Scope.track` 去抖、结构化比较与 `dispose()` 已接 | D1/D9 | P0 骨架完成 |
| 显隐/禁用联动 | `visibleOn` 等全节点 | 已有（core） | 保持 | 完成 |
| 模板过滤器 | `\|raw`/`\|json` 等 | P0 与 Amis 扩展过滤器均已接 | D2 | 完成 |
| HTML 安全 | 默认转义 + raw | Tpl 始终 HTML 插入；插值默认转义，`\|raw` 不转义 | D2 | P0 完成 |
| API 基础 | method/url/data/headers | method/url/data/headers 与 GET data 已接 | D3 | P0 完成 |
| API 高级 | sendOn/cache/adaptor/responseData | `requestApi` P0 与 `qsOptions` 常用数组格式已接；全局 adaptor / blob 下载动作 P1 | D3 | P0 完成 |
| 接口自动刷新 | 依赖跟踪 | page/form `initApi`、service、select `source`、crud/chart/markdown 已按 Amis `isApiOutdated`（无 `$` 只初始化拉一次）；通用 `Scope.track` 去抖原语已接，既有接口尚未整体迁移 | D9 | P0 部分 |
| 事件上下文 | `event.data`/`__rendererData` | `VamisEvent` + `__rendererData` 已接 | D4 | P0 完成 |
| 动作控制流 | 条件/循环/并行/错误策略 | 条件、循环（break/continue）、switch、parallel、ignoreError 已接 | D4 | 主路径完成 |
| 组件联动 | 动态 target/多目标/数据合并 | `resolveTargets` + 点号 `form.select` + Form `target` 已接；SDK `getComponentByName`/`doAction` 可用 | D5 | P0 完成 |
| 广播/自定义动作 | 有 | 当前根广播总线 + 权重监听已接；自定义字符串脚本仅 trusted | D4 | 主路径完成 |
| 表单值路径 | `a.b[0]` | `getPathValue` / `setPathValue` | D6 | P0 完成 |
| 表单值适配 | `pipeIn` / `pipeOut` | `useFieldValue(schema)` 统一读写；`registerValuePipe` 命名适配器 + trusted 函数体；Combo / input-kv / input-kvs 已迁 | D6 | P0 完成 |
| 提交合并 | payload.data 入表单域 | `mergeApiData` 已写入表单域 | D3/D6 | P0 完成 |
| 表单校验 | 规则注册/异步/服务端 | 内置规则 + `addRule` + `validateApi` + 提交 `errors`；Combo 行内校验 / 行 `validateApi` 已接；FormItem `validate` / Form `onValidate` 走 `validateAsync`；InputTable 行内校验 / 行级 API 已接 | D6 | P0 完成 |
| 隐藏清值 | clearValueOnHidden | Form 已接 | D6 | P0 完成 |
| CRUD 高级 | loadDataOnce/syncLocation/quickEdit | 三项、`matchFunc`（表达式 + trusted JS 函数 + matchSorter 子集）、`quickSaveApi` / `quickSaveItemApi` 与工具栏关键字已接；`autoGenerateFilter`、列头 searchable/filterable、列拖拽排序仍缺 | D10 | P1 部分完成 |
| 渲染器 API | dispatch/reload/doAction | `test`/`weight`/`isolateScope` 已接；RendererApi（dispatch / reload / setData / doAction / component）注入已接；editor / diff-editor / Collapse 组件动作走统一入口 | D7 | P0 完成 |
| 扩展注册 | action/filter/validator/locale | core 有 action/filter/validator/locale 注册；SDK 暴露 renderer/validator/locale/theme | D11 | P1 部分完成 |
| JS SDK | `amis.embed` / `sdk.js` | P0 `vamis.embed` 与 `getComponentByName` / `doAction` 已落地；`updateProps` 支持 locale | D11 | P0 完成 |
| className/主题 | 对象 + 表达式 + CSS 变量 | `resolveClassName` + `cssVars` + IR `metadata.style` + `registerTheme` 已接；色盘表与其余 `xxxClassName` 消费点已补 | D12 | 主路径完成 |
| i18n | locale/replaceText/覆盖 | 四条主路径已落地；内置英文覆盖表单/校验/选择/日期/分页主路径，其余组件与 RTL 待补 | D12 | 主路径完成 |
| 诊断 | debug/日志/tracker | 动作 / API / 表达式 / 渲染器诊断与 `env.onDiagnostic` 已接；可视化 Debug 面板与数据链检查器已接（脱敏、默认关闭） | D8 | 运行时完成 |

## 17. 路线图

### P0（语义骨架 + 嵌入入口）

0. **JS SDK**（P0 已落地）：`packages/vamis-sdk` 打出 `sdk.js` + `sdk.css`；`vamis.embed` 支持 JSON / YAML / IR；`updateSchema` / `updateProps` / `unmount`；默认 fetch；`getComponentByName` / `doAction` 已接。见 [JS SDK](./2026-10-21-vamis-js-sdk.md)。
1. `scope/`：Scope、`__super`、URL 种子、scope 配置、`__prev/__changeReason` 基础。
2. `expr/`：过滤器链、模板转义、`evalValue/evalTemplate/evalCondition` 统一入口。
3. `api/`：`requestApi` 管线、`sendOn`、`responseData`、`replaceData`、`messages`、返回格式兼容。
4. `actions/`：事件对象、动作注册表、P0 动作、`expression/preventDefault/stopPropagation/ignoreError`、target 注册表。
5. `form/`：路径值、校验注册表、提交合并、P0 事件。
6. `renderer/`：`RendererApi`、scope 配置、错误边界、未知 type 诊断。
7. `env.debug` 与动作/接口日志。

验收：10 个来自 amis 文档的 schema 全部渲染且行为正确（数据链、联动、提交、弹窗、动作、CRUD 查询、表单校验、模板过滤器、动态 target、隐藏清值）。

### P1（深度对齐）

- 通用 `Scope.track` 依赖收集与去抖已接（默认 100ms、结构化比较、幂等 disposer / `dispose()`）；接口 / 表单 `trackExpression` 已接，既有接口刷新尚未全量迁到 `Scope.track`。
- 动作主路径与监听器高级配置已接；后续主要是诊断与可观测性。
- 表单：异步自定义校验与 InputTable 行内校验 / 行级 API 已接。
- CRUD：`autoGenerateFilter`、列头 searchable/filterable 弹层、列拖拽排序；`matchFunc`（`env.trusted`）/ quickSave API 已有，见 2026-12-22 CRUD verify spec。
- 扩展：插件 API；SDK 暴露 action/filter 注册；locale/theme 注册已接。
- 主题/i18n：剩余组件内置文案抽取与 RTL；作者 helper 与组件默认样式的层叠优先级（见 2026-12-23 验证规格 §3.2）。
- 错误边界与诊断面板。

### P2（非核心）

- tracker、移动端专用 UI、富文本 TinyMCE、office/pdf 真实预览、编辑器插件体系。自定义 JS 动作已在 trusted 模式接入。

## 18. 文档歧义与取舍

| 文档点 | 歧义 / 冲突 | 取舍 |
|--------|-------------|------|
| 表达式两种语法 | 旧版纯 JS 与 `${}` 并存 | 以 `${}` 为唯一契约；纯 JS 仅兼容，不写入新示例 |
| JS 模板引擎 | `<% %>` 可执行任意 JS | 不实现；逻辑交给公式与动作 |
| `className` 对象/模板 | 值可为对象、布尔、模板字符串 | 统一 `resolveClassName`；对象 key 的布尔值走表达式 |
| 字符串函数 | adaptor/script 是“函数体字符串” | 默认禁用；`env.trusted` 开启；编译结果缓存 |
| `trackExpression` | 对象/数组会被字符串化成 `[object Object]` | 依赖值做 canonical JSON 比较；文档建议 `\|json` |
| 空值发送 | amis 历史行为是 `undefined` 也发空串 | 默认省略 `undefined`；提供 `sendUndefined: true` 兼容 |
| `clearValueOnHidden` | 默认保留隐藏字段值 | 保持 amis 默认（保留），显式配置才清理 |
| office/pdf 预览 | 依赖重型渲染库 | 继续占位，不做真实渲染 |

## 19. 兼容迁移

不能为了语义重构一次性改掉 159 个已注册 type，按下面顺序灰度：

1. **Scope 先行**：先以 `inherit` 语义接入，旧渲染器行为等价；`self/isolate` 只对 form/service/crud 生效。
2. **API 双轨**：保留旧 `defaultFetcher` 一个版本；新 `requestApi` 先接 form/crud，再推及其他容器。
3. **表单**：路径值与提交合并先覆盖 Form，Combo/InputTable 跟随；旧扁平 name 继续可用。
4. **动作**：先统一事件对象与注册表，再逐个把渲染器从“自己判断 onEvent”切到 `RendererApi.dispatch`。
5. **回归**：每个阶段用 amis 文档示例做黄金用例，type 覆盖与行为覆盖分开统计。

## 20. 非目标

- 输出 `.cxd-*` 前缀或编译 Amis 主题 SCSS；复制 amis 的 React/MST 实现。cxd 能力应尽量像素级转写到 shadcn-vue / Tailwind，这是目标不是非目标。
- 支持 lodash template（`<% %>`）或默认执行任意 JS。
- 与 amis 内部组件 API 一一对应（只保证 schema 语义与常用属性）。
- office/pdf 真实渲染、TinyMCE 全家桶、完整编辑器生态。
- 在 P0/P1 阶段做移动端原生组件与埋点平台。

## 21. 风险与对策

| 风险 | 对策 |
|------|------|
| Vue 响应式在大页面上抖动 | 每层 Scope 用 `shallowReactive`；依赖收集精确到表达式；避免 deep watch |
| 字符串函数带来的 RCE/XSS | 默认关闭；`env.trusted` 白名单；模板默认转义；CSP 文档化 |
| Schema 语义漂移 | 用 amis 文档示例做黄金用例；差距矩阵随实现更新 |
| 组件团队各自实现请求/联动 | 渲染器禁止直接 fetch；统一 `requestApi` 与 `dispatch` |
| YAML 引号/块标量踩坑 | `stringifyYaml` 自动加引号；多行走 `\|`；文档给出正反例；往返测试 |
| 兼容旧 schema | 归一化层保留未知字段；`test/weight` 兜底；未知 type 不崩 |

## 22. 验收样例（来自 amis 文档）

1. `datascope-and-datachain`：`page > service > tpl` 变量遮蔽 + `__super`。
2. `linkage`：`visibleOn/disabledOn` + `source` 接口依赖自动刷新。
3. `types/api`：`responseData` 映射 + `sendOn` + `replaceData`。
4. `event-action`：`onEvent` 上下文 + 弹窗 + 组件 setValue + 条件动作。
5. `form`：提交返回合并 + `clearValueOnHidden` + `validateOnChange`。
6. `crud`：filter 表单 + 分页/排序 + `loadDataOnce` + 批量操作。
7. `template/expression`：`${name|raw}`、`${obj|json}`、`ARRAYMAP` 箭头函数。
8. `classname`：对象 + 表达式 className。
9. `i18n`：locale 覆盖 + `replaceText`。
10. `dynamic target`：`target: "form2?name=${name}"` 数据合并刷新。

以上样例进入 `playground/src/examples/`，并作为回归用例保留。

## 23. 组件对齐 TODO

组件按 amis 中文文档侧栏分类（布局 / 功能 / 数据输入 / 数据展示 / 反馈 / 其他），不另起分类。

逐 type 的完成状态、进度和原因见 [组件 P0 TODO](./2026-10-20-vamis-component-todo.md)。

口径与本文一致：**已注册 ≠ 语义完成**；占位与精简实现单独标注；该清单阶段仍是 P0，实施顺序按依赖链拓扑 + 解锁分 U + 综合分（见组件 TODO「依赖与优先级」）。当前 155 项已完成 5（`container`、`hidden`、`toast`、`dialog`、`spinner`）、进行中 150、未开始 0，平均进度 62%；`page` 因 `pullRefresh` 未接按实现标准降为进行中。80% 必须双站逐章节核过。type 名称覆盖率仍只记在同步状态里。
