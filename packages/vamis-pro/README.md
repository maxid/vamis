# Vamis Pro

内部工作区模块，尚未发布到 npm。提供 **Pro Schema Type 渲染器** 与 **纯 Schema 生成器** 两层能力：

- **运行端（推荐）走 `@maxid-open/vamis-pro/renderers`**：注册 `pro-admin` / `pro-login` / `pro-page` / `pro-resource` 四个 schema type，Schema 直接写 `type: 'pro-admin'`（或 `pro-login` / `pro-page` / `pro-resource`）并可由接口 `schemaUrl` 下发纯 JSON。会话、Bearer 请求头、History 路由桥、登录守卫与词包内聚在 `pro-admin` 内部，浏览器端无需手写 `env` 胶水。扩展 API：`override` / `wrap` / `types`、`hooks`（`transformSchema` / `beforeRouteChange` / `onSessionChange` / `onLoginSuccess` / `onLogout` / `mustChangePassword` / `onMustChangePasswordChange` / `onRememberAccountChange`）、`rememberAccount` 存储适配器、`wrapFetcher`、`env`、`provideProExtensions`、`useProSession`（含 `mustChangePassword` 状态读取）、`provideProAdminHost`（含只读 `onSessionContext` 回调）。另内聚三项纯 JSON 可配的内置策略：`basePath`（内外路径前缀自动剥/补，会话桥与内层 App 桥分层）、`mustChangePassword`（后端布尔字段驱动的首登强制改密守卫、sessionStorage 刷新保持、改密接口成功自动清除并安全回跳）、`rememberAccount`（记住账号按白名单字段持久化与 `form.data` 初值回填，绝不存密码、不查 DOM）。另内聚四项通用纯 JSON 壳能力：`apiEnvelope`（通用响应信封字段映射 `ApiEnvelopeConfig`，协议会话路径映射进 `protocol.defaultService` 一次解包，非标准 `{status:0}` 后端无需改信封格式）、`menuApi`/`menuOptions`（异步菜单接口拉取业务菜单元数据并映射为带 `schemaApi` 的内层 `app.pages`，配合页面 Schema 接口按需异步加载，会话 token 变化自动重拉菜单；图标支持后端下发类名/图片 URL/内联 SVG 字符串经 `iconField` 读取，`iconMap` 可把业务图标枚举 key 映射为类名或 URL）、`menuTransition`（菜单转场模式：`condition` 公式条件默认 `extend.type == "3"` 可任意覆盖、`buttonCondition` 过滤按钮节点、`titleExpr` 上下文标题表达式、`backMode` 默认 `'root'` 或 `'parent'`，进入满足条件节点的子树时侧栏切换为专属子菜单并显示「返回上级菜单」与面包屑上级）与壳动作 `proReloadMenus`（原地重拉菜单/壳配置与权限主体）、`proLogout`（纯 JSON `actionType: 'proLogout'` 触发退出登录，内聚调用 `logoutUrl` 后端回调并清本地会话跳回 `loginRoutes[0]`；顶栏用户下拉经 `header` 槽由 Schema 声明，退出后回登录页可用 `pro-login` `panel` 表单 `data` 预填演示账号密码）；对应包根纯函数 `compileBusinessMenuTree` / `resolveMenuTransition` / `applyMenuTransitionToPages` / `mergeEnvelopeIntoProtocol` 纯 JSON 进出、不依赖 Vue。壳还可选 `schemaViewer`（`boolean` 或 `{ enabled, entry: 'header' | 'none', entryLabel }`，**默认关闭**）：开启后非 `bare` 页顶栏出现「查看 Schema」、`bare` 登录页右下角出现浮动入口，也可用纯 JSON 动作 `actionType: 'proViewSchema'`（常量 `PRO_VIEW_SCHEMA_ACTION` 从包根与 `./renderers` 导出）打开右侧只读查看抽屉（当前页 / 应用壳范围切换、YAML/JSON 高亮、`${...}` 原样保留、复制与下载；当前页 Schema 经 `env.onAppCurrentPageChange` 从内层 `app` 实时同步，覆盖 `schemaApi` 异步页与转场页）；纯配置归一 `normalizeProSchemaViewerConfig` 与 `toJsonSafeValue` 从包根导出。完整起步与扩展示例见[接入指南](../../website/src/pro/getting-started.md)（含从 Markdown 原样执行测试与纯 HTML `<script>` 跑法）。
- **纯 HTML + JS SDK**：`pnpm sdk:build` 后依次引入 `pro.css`、`sdk.js`、`pro-renderers.js`，直接 `vamis.embed('#app', { type: 'pro-admin', schemaUrl: '/api/bootstrap/schema' })`（`pro-renderers.js` 自动注册内置类型并复用 `sdk.js` 同源 Vue 与 core 运行时，无需打包器）。
- **包根与 `@maxid-open/vamis-pro/runtime`**：包根 `createAdminApp` 等仍是纯 JSON 生成器（可在服务端/Mock API/构建期生成配置与页面 Schema，不从包根导出运行时渲染器）；`./runtime` 子路径的 `createAdminRuntime` 提供独立会话/History 桥组装工具（支持 `wrapFetcher`、`routeBridge`、拦截器合并），适合自定义壳或非 `pro-admin` 场景。

样式 `styles.css` 引入 `@maxid-open/vamis-ui/styles.css` 并包含 Pro 登录壳与认证面板默认皮肤（归本包维护，不迁入公共 `vamis-ui`）与 Pro 模板类扫描；纯 HTML 外链 SDK 跑 Pro 页面时引 SDK 预编译的 `pro.css`（编译自本文件，`sdk.css` 保持核心纯净），打包器工程直接引本 `styles.css`。HTTP 页面写相对路径；SDK 页面写 `operation`，由 `env.operations` 或 `registerProRenderers({ env: { operations } })` 分发。

以下为纯生成器的使用方式（生成期或 Mock 服务端）：

```ts
import { createAdminApp } from '@maxid-open/vamis-pro'

const configOrAppSchema = createAdminApp({
  brandName: '订单中心',
  layout: 'side',
  pages: [
    { label: '登录', url: '/login', schema: { mode: 'password', api: '/api/auth/login' } },
    { label: '工作台', url: '/dashboard', schema: { layout: 'page', title: '工作台', body: '开始' } },
  ],
})
```

旧签名 `createAdminApp(brandName, pages)` 仍保留，但不输出整屏壳。使用 `pro-admin` 时登录守卫与会话由 `pro-admin` 内聚管理（也可经 `provideProAdminHost` 复用宿主已有 `createAppSession`）；纯 JSON 编译结果不走 `pro-admin` 时，会话由宿主调用 `createAppSession` 并通过 `env` 注入。页面 `mode: 'resource'` 编译资源列表（`detail.presentation` 支持 `'drawer'` 抽屉（默认）或 `'dialog'` 弹框）；更完整的增删改查用包根 `compileResourceCrud(spec)`（`ProCrudSpec.presentation` 统一设定详情与新建/编辑默认 `'dialog'` 或 `'drawer'`，`detail.presentation`、`actions.detail.presentation`、`actions.read.presentation`、`actions.create/update.presentation` 可分别覆盖，非法值抛 `ProCompileError` 不静默回退）。登录布局 `layout: 'login'` 是纯外观骨架，表单字段、接口与交互由用户通过 `panel`（单个 Schema）或 `body`（Schema 数组）插槽自行决定（无需 `mode`，`createAdminApp` 识别 `layout: 'login'` 并生成 `bare` 无后台壳登录页）；可直接写自己的 `form` Schema，或调用 `createCredentialForm` / `createCredentialSmsPanelTemplate` 等预置生成器拿到普通 `form` Schema 后自行增改再传入 `panel`。旧的 `mode: 'password' / 'sms' / 'sso' / 'verify'` 写法保留为兼容入口（内部走预置面板 + 布局插槽），不再限制必须使用预置字段。能力状态以 `PRO_CAPABILITY_MANIFEST` 为准。

## 订单示例配方（已移出本包 `src` 与根导出）

`createOrderApp` 与 `createOrderCenterApp` 已按收敛契约移至文档站示例目录 `playground/src/examples/pro/orders.ts`、`order-center.ts`，**不再从本包根入口导出**（测试与本地示例可经 `test-fixtures/order-templates.ts` 或指向 `playground/src/examples/pro/` 的相对路径引用；Mock 在 `playground/src/pro/server/`）。本包根入口只保留通用 `createAdminApp`、`compileResourcePage`、`ProCompileError` 与下方通用预置登录模板组装函数：

```ts
// 路径按消费方文件位置相对调整（示意：从 packages/vamis-pro 下脚本指向仓库 playground 示例）
import { createOrderApp } from '../../playground/src/examples/pro/orders'

const schema = createOrderApp({ listUrl: '/api/orders' })
const json = JSON.stringify(schema, null, 2)
```

`/api/orders` 是宿主提供的示例路径，仓库不提供订单后端。运行时由宿主 `fetcher` 处理 `GET /api/orders?page=1&perPage=10` 及可选 `orderNo` 查询，响应示例：

```json
{
  "status": 0,
  "data": {
    "items": [{ "id": 1, "orderNo": "V-001", "amount": 100, "status": "待审核" }],
    "total": 1
  }
}
```

`createOrderApp` 模板只读，详情使用当前行。生成结果默认把词包 key 写进展示字段；宿主加载 `proLocalePack`（以及业务自己的词包）并 `registerLocalePack` 后，运行时按当前 `locale` 做 key 匹配。宿主也可以直接写字面量，未命中词包的字符串保持原样。`locale` 入参仍可传入，但不改变生成结果。已有导航的宿主可以直接使用 `schema.pages[0].schema`（或调用 `compileResourcePage` 生成单页）。

**导航与地址栏边界（Pro-01a）**：生成的 CRUD 显式带 `syncLocation: false`。把 `createOrderApp` 的 `app.pages` 交给 `App` 渲染时，`App` 作为导航所有者接管 `#/path?query` 内的查询分域与白名单同步：外层 `?lang=en` 保留且不进入列表请求，页内 CRUD 和 Tabs 不会改写外层 URL。嵌入已有 vue-router 工程的优先方式是只消费单页 Schema；若确需在宿主路由下嵌 `app` 壳，宿主必须通过 `env` 提供 `location`、`watchRouteChange` 和 `updateLocation`（仅 `env.parseLocation: false` 不能阻止非宿主模式的 `App` 读写全局 hash）。审核写操作见下方 `Order.approve` 说明；局部 `definitions` 静态检查、通用创建/编辑表单与多页签保活仍未开放。

## 扩展与验证

- 阶段执行进度与逐项验收 checklist 见[Vamis Pro 执行计划](../../docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md)（设计规范只维护长期契约）。
- **运行端独立性与 Pro-01 状态（Pro-01 已完成）**：生成后的序列化 JSON 在运行端**完全不依赖本包与模型服务**——仅 `VamisRoot` 或仅 `vamis.embed` 加宿主 `fetcher` 即可重跑只读+审核（已通过零 Pro 模块构建图与双入口验收，证据见[执行计划 §8](../../docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md)）。

- 新业务先参考[订单示例配方](../../playground/src/examples/pro/orders.ts)，将字段白名单、词包和接口交给宿主。单页调用 `compileResourcePage`，多页再用 `createAdminApp` 组合。
- **订单中心参考模板与唯一已支持写操作 `Order.approve`（S3 只读 + S4 审核）**：订单示例配方 `createOrderCenterApp`（已移出本包 `src`，位于 `playground/src/examples/pro/order-center.ts`，测试经 `test-fixtures/order-templates.ts` 引用）生成「工作台 / 订单查询 / 管理报表 / 404」的 `app.pages` 普通 Schema（管理报表 `visible` 按 `role` 投影，页面内 `visibleOn` 用 `data.canViewAdminReport` 控制 403 提示与受限 CRUD 挂载；`isDefaultPage` 仅作 404）。默认 `enableApprove: false` 为只读输出；设 `enableApprove: true` 后订单列表带 `status` 枚举 `select` 筛选（`options` 标签走词包、`value` 为 `pending`/`approved` 原值，未知原值回显原值不自动选首项）和仅对 `status === 'pending' && canApproveOrder` 显示的「审核」按钮（点击打开带「审核原因」输入和后端复核说明的确认弹层），所有普通列均不带 `quickEdit`。宿主侧需同时提供运行时 `data.canApproveOrder`（由宿主根据 `order.approve` 权限计算，仅作显隐投影），并配置 `env.fetcher = createProtocolFetcher(...)`（注意 `isList` 回调要精确匹配 `/api/orders` 路径，不要把 `/api/orders/{id}/approve` 当列表校验）。`createOrderCenterMock({ locale, enableApprove })`（**已移出本包 `src` 与导出**：实现位于文档站 `playground/src/pro/server/order-center.ts`，测试经 `test-fixtures/order-center-mock.ts` 夹具引用）是纯内存、确定性的模拟数据网关（无网络、无定时器、无 Vue）：`handle({ method, url, role, body })` 返回 `{ httpStatus, contentType, bodyText, delayMs }`；唯一开放的写端点是 `POST /api/orders/{id}/approve`（其它写一律 405/404，非 `admin` 403，非 `pending` 或 `version` 版本不符返回业务冲突码），支持 `setScenario`（含 `writeFail500`/`writeBusinessError`/`writeConflict`/`writeNetworkError`，后者模拟服务端已提交但响应丢失返回 `httpStatus: 0`）、`delayFor`（纯读延时建议，便于宿主在 `handle` 前做可中止延时以避免超时请求落库）、`setDelay`/`clearDelays`、`mutateOrderExternally`（模拟并发改版本）和 `snapshotRequests`（只记白名单 query、角色与脱敏标量 body，不记凭据）。交付时先 `JSON.stringify` → `JSON.parse` 重挂，运行端只用 `VamisRoot` 或 `vamis.embed`，不依赖本包。
- 错误通过 `ProCompileError.code` 与 `.path` 定位。**当前唯一已支持的写操作是显式绑定且开启的 `Order.approve`**：在通用 `compileResourcePage` v1 中须由宿主 `binding.operations.approve` 提供 `method`（`post`/`put`/`patch`）、`{param}` 站内路径模板与 `pathParams`、`permission`（`order.approve`，须在 `allowedPermissions` 内）、`permissionFlag`、`when`、`confirm` 等，模式输入 `actions` 只允许 `operation`/`placement` 键；未绑定、缺权限、非法方法/路径（含主机名、query、`${}`、未绑定参数）抛 `UNBOUND_OPERATION`，输入自带 `api`/`onClick` 等覆盖抛 `UNSUPPORTED_PATTERN`。除 `Order.approve` 审核写之外的通用创建/更新/删除、动态路由生成、任意外部 JSON 或直接接入模型仍不支持。
- 仓库根目录运行 `pnpm --filter @maxid-open/vamis-pro test`；用 `pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/pro-order-ui.test.ts` 验证真实渲染和查询。两者均已接入 `pnpm test`。

## 通用登录骨架与账号短信面板（纯 JSON 预置模板）

以下两个函数从本包根入口导出，只生成普通 Schema JSON（纯函数、深拷贝不共享引用、无函数/随机 ID），序列化往返后运行端完全不依赖本包：

```ts
import { createCredentialSmsPanelTemplate, createLoginShellTemplate } from '@maxid-open/vamis-pro'

const panel = createCredentialSmsPanelTemplate({
  urls: { password: '/api/auth/pair', sms: '/api/auth/otp', sendCode: '/api/auth/otp/send' },
  fieldMapping: { username: 'account', password: 'pwd' }, // 提交 api.data 目标键名，内部 name 仍为 username/password
  labels: { username: '工号', password: '口令' },
  agreement: { show: true, required: true, targetField: 'acceptedTerms' },
  countDownVar: 'cooldownSeconds', // 发码响应 data.cooldownSeconds 写回表单数据后按钮自动倒计时
  modeStateField: 'loginChannel', // 外层 page Scope 内存状态键，不写 URL query / localStorage
  initialMode: 'password',
})
const loginPage = createLoginShellTemplate({ variant: 'split', panel })
// 可直接作为通用 App 无壳页 Schema：{ label: '登录', url: '/login', bare: true, visible: false, schema: loginPage }
```

`variant` 支持 `'center'`/`'split'`/`'background'`，也可不传 `panel` 而改传 `panelOptions` 直接组合内置面板；骨架固定把认证子树放在 `name: 'authPanelSlot'` 的 `body[0]`，三种外观共享同一面板子树。URL 参数会拒绝 `javascript:`/`data:`/协议相对 `//`/内嵌凭据与控制字符（抛 `ProCompileError('INVALID_FIELDS', path)`）。密码加密不在模板内实现，由宿主请求拦截器或 `invoke` handler 组合 `@maxid-open/vamis-crypto` 积木完成。社交/SSO、Profile/改密与异常/结果模板见下方两节；全模板纯函数总契约与脱离本包双入口重挂已验收完成（§9.6.2 达 5/5：包根全部 9 个预置函数均经引用零共享深拷贝与 `VamisRoot`/`embed` 纯 JSON 重挂测试）；双异构协议多步骤模板级集成也已通过双入口验收（协议 A 参考多 API 换 token/建会话链与协议 B 异构枚举单步建会话链共用同一批未改模板，Mock 与参数配置见 `packages/vamis-sdk/__tests__/fixtures/auth-protocol-backends.ts` 与 `auth-flow-configs.ts`，`vamis-pro/src` 零改动）；RSA 与 SM2 密码保护模板级集成也已通过双入口验收（B 请求拦截器与 A `invoke` 动态公钥/nonce 两种接入、防双重加密归属及诊断/控制台默认脱敏均验证通过，且顺带补齐了 `run.ts` 动作调试 `console.debug` 的默认脱敏）；§9.6 模板层收敛与预置模板计划已全部完成（12/12），第 3 组 §9.4 文档站 `/pro` 宣传页与 `/pro/demo` 全站示例已满足前置放行；宣传与文档的「已支持/规划中」状态统一以本包根导出的 `PRO_CAPABILITY_MANIFEST` 常量为准（详见 Pro 规范 §5.3.1）。组合外层 Scope 票据进新表单时建议用 `{ type: 'hidden', name }` 默认继承，避免在 `form.data` 里写同名 `${同名键}` 自遮蔽（详见 Pro 规范 §5.3）。

### 多步骤状态骨架与「改密成功登出重登」片段

同目录另导出三个纯函数（均从本包根入口导出）：

```ts
import {
  createMultiStepPanelTemplate,
  createPasswordChangeLogoutSequence,
  createStepTransitionAction,
} from '@maxid-open/vamis-pro'

// 1. 多步骤骨架：状态键名、外层宿主组件 name、初始步骤与初始内存上下文全部可配
const flow = createMultiStepPanelTemplate({
  stateField: 'stageKey',       // 默认 'flowStep'
  hostName: 'secFlowHost',      // 外层 page 组件 name（默认 'multiStepHost'），决定跨表单 target
  initialStep: 'factor',
  initialData: { allowExtra: true },
  steps: [
    {
      value: 'factor',
      panel: {
        type: 'form',
        wrapWithPanel: false,
        api: { method: 'post', url: '/api/flow/factor', data: { otp: '${code}' } },
        body: [
          { type: 'input-text', name: 'code', label: '动态码', required: true },
          { type: 'submit', label: '下一步', primary: true, level: 'primary' },
        ],
        // 跨子表单写外层 Scope 必须经 target 指向外层 page 的 hostName（不指定 target 的 setValue 在表单内只写当前表单）
        onEvent: { submitSucc: { actions: [createStepTransitionAction({ stateField: 'stageKey', step: 'rotate', target: 'secFlowHost' })] } },
      },
    },
    {
      value: 'rotate',
      visibleOn: 'allowExtra === true', // 可选附加显隐条件，与状态相等以 && 组合
      panel: {
        type: 'form',
        wrapWithPanel: false,
        api: { method: 'post', url: '/api/flow/rotate', data: { secret: '${newPwd}' } },
        body: [
          { type: 'input-password', name: 'newPwd', label: '新口令', required: true },
          { type: 'submit', label: '确认改密', primary: true, level: 'primary' },
        ],
        // 2. 改密成功后串行：登出 → 跳转登录 URL；继续容错由 continueOnLogoutError 控制（默认 true）
        onEvent: { submitSucc: { actions: [createPasswordChangeLogoutSequence({ logoutUrl: '/api/flow/logout', loginUrl: '/index.html#/login' })] } },
      },
    },
  ],
})
```

步骤子面板在条件不满足时直接卸载，隐藏分支表单的 `required` 不会阻塞当前步骤提交；步骤状态仅存外层 `page` Scope 内存数据域，不写入 URL query 或 `localStorage`。`createPasswordChangeLogoutSequence` 也可单独用于任何 `onEvent` 的 `actions` 列表。

### Node / CodeGen 纯函数展开与前置校验（包根导出）

以下入口全部为纯函数纯数据，包根闭包零 `.vue`、零 `vue` 运行时导入，可在 Node 工具链（构建脚本、CLI、私有 CodeGen 工具）直接消费；YAML/JSON 解析与 IR 转换请配合纯函数子路径 `@maxid-open/vamis-core/authoring`（`parseSchemaText` / `stringifyYaml` / `documentToWidget`）：

- `compileProLoginNode(node)` / `compileProPageNode(node)` / `compileProResourceNode(node)`：整节点展开为普通 Schema，与浏览器运行端对应 `pro-*` 渲染器内部编译**同一函数实现**（含 `title`/`resource` 回填、`fields` 自动接线、`className`/`id`/`visibleOn` 回贴）。
- `compileProNode(node)`：按 `node.type`（`pro-login` / `pro-page` / `pro-resource`，常量 `PRO_COMPILE_NODE_TYPES`）分发的统一入口；`pro-admin` 壳需会话运行时组装，传入其它 `type` 抛 `ProCompileError('UNSUPPORTED_PATTERN', 'type')`。
- `validateProCrudSpec(spec, options?)`：`ProCrudSpec` 编译前静态预检，返回 `{ path, code, level, message }[]`（`path` 为输入侧 RFC 6901 JSON Pointer，根对象为 `''`）。除复用编译器全部结构/接口/字典规则外，额外拦截编译器静默放过的非法 `field.type`（白名单见 `PRO_FORM_FIELD_TYPES` / `isProFormFieldType`，可用 `options.customFieldTypes` 追加自定义 Block）、非 `'dialog'|'drawer'` 的 `presentation`、非法 `accessOnDeny`/布尔/枚举类型；`options.actionOverrides` 先套用再校验；未知键与重复字段名给 `warning` 不阻断。
- `PRO_CRUD_SPEC_JSON_SCHEMA`：Draft 2020-12 严格 JSON Schema 常量（`additionalProperties: false`），可直接交 Ajv 等校验器或模型 Structured Output；与前置校验的差异（未知字段 warning vs Schema 硬拒绝、`customFieldTypes` 放宽）见常量 JSDoc。

### 默认页面外壳模板（`pageChrome`）与分块积木原语

布局与分块样式内聚在包内默认模板与包级皮肤，不依赖宿主自定义 CSS：

- **默认开启 `blocks`**：`compilePageLayout`（含 `profile` / `result` / `exception`）、`pro-page`、`compileResourceCrud`（`ProCrudSpec.pageChrome`）、`pro-resource`（`pageChrome` 或 `crudSpec.pageChrome`）、`compileResourcePage` / `compileResourceConfig`、`createAdminApp` 与 `pro-admin`（`AdminStyleConfig.pageChrome`）默认给产物挂上 `vamis-pro-page` / `vamis-pro-crud` / `vamis-pro-admin` 结构类，并按模板结构输出原生 `page` / `panel` / `form` / `crud` / `grid` 普通 Schema。
- **三档可配**：`pageChrome: 'blocks'`（默认：灰画布、透明页头、独立白卡积木块、CRUD 筛选卡与表格卡分离）｜`'flat'`（整页白纸 `vamis-pro-page--flat`，保留页头分隔线）｜`false`（完全不加 Pro 外壳类，纯原生 `page`/`crud` 结构）。`bare` 路由与 `pro-login` 不注入页面外壳类；所有产物不残留 `pageChrome` 配置键。
- **样式归属**：模板分块皮肤只写在 `packages/vamis-pro/styles.css`（引用 `@maxid-open/vamis-pro/styles.css` 或 SDK 预编译 `pro.css` 即生效；只消费 token，深色与 `RuntimeAppearanceConfig` 换肤自动跟随）。`.vamis-pro-page` 下原生 `grid` 的同行卡片（`panel` 等）沿 flex 拉伸链自动等高对齐，并自带 16px `row-gap` 行距（未指定 `valign` 时交叉轴 `stretch`；列内卡片底外边距归零由行距统一控制）。普通 Amis `type: 'page'` 若不带这些 Pro 类，全局默认皮肤完全不变。
- **组合与二次扩展原语（包根纯函数/常量）**：`applyProPageChrome` / `applyProCrudChrome`（幂等类归一，保留业务 `className`）、`applyProAdminShellChrome` / `applyProAdminPagesChrome`、`normalizeProPageChrome`（非法值抛 `INVALID_RESOURCE_SPEC`）、`createProBlockCard(body, title?)`（包装为原生 `panel` 卡片积木，省略 `title` 即无标题白卡），以及类常量 `PRO_ADMIN_SHELL_CLASS` / `PRO_PAGE_BLOCK_CLASS` / `PRO_PAGE_FLAT_CLASS` / `PRO_CRUD_BLOCK_CLASS` / `PRO_TOOLBAR_CLASS` 与 `PRO_PAGE_CHROME_MODES`。横向紧凑工具条用 `vamis-pro-toolbar`（如 `container` 配 `wrapperBody: false` + `className: 'vamis-pro-toolbar'`）；自定义分区块直接包原生 `panel` 即可被 `.vamis-pro-page` 皮肤识别。

### 社交/SSO 按钮片段、Profile/改密与异常/结果页模板

以下四个纯函数均从本包根入口导出，只返回普通 Schema JSON：

- `createSocialSsoButtonFragment(items, options?)`：接收 `{ label, icon?, url }` 数组（`url` 做安全校验），返回 `button` + `actionType: 'url'` 节点列表，可直接放进任意 `page`/`container` 的 `body`；不硬编码任何厂商域名、不内嵌外部授权页 iframe，点击通过运行时 `jumpTo` 跳转。
- `createProfilePageTemplate({ profile, password })`：生成资料 + 改密组合 `page`。资料表单支持 `initUrl` 回显（GET）、`fields` 字段描述（`input-text`/`input-email`/`input-password`/`textarea` 等）与 `fieldMapping` 保存白名单映射；密码表单三字段 `input-password` 默认必填，支持 `fieldNames`/`fieldMapping`/`labels`，传 `onSuccessRelogin` 即在改密成功后执行登出重登序列。
- `createExceptionPageTemplate({ kind, ... })`：`kind` 为 `'403' | '404' | '500'`，默认文案可覆写，支持 `homeUrl`/`homeLabel` 回首页按钮与 `showBack` 返回按钮开关。
- `createResultTemplate({ kind, ... })`：`kind` 为 `'success' | 'error' | 'warning' | 'info'`，全 token 文字色类配明确文字标题，支持 `description` 与 `actions: [{ label, url, primary? }]` 按钮列表。

```ts
import {
  createExceptionPageTemplate,
  createProfilePageTemplate,
  createResultTemplate,
  createSocialSsoButtonFragment,
} from '@maxid-open/vamis-pro'

const ssoButtons = createSocialSsoButtonFragment([
  { label: '企业 IdP 登录', url: 'https://sso.example.com/authorize?client_id=app1' },
])
// 用法：{ type: 'container', body: ssoButtons }

const profilePage = createProfilePageTemplate({
  profile: {
    url: '/api/me/save',
    initUrl: '/api/me/detail',
    fieldMapping: { displayName: 'nick' },
    fields: [
      { name: 'displayName', label: '昵称', required: true },
      { name: 'email', label: '邮箱', inputType: 'input-email' },
    ],
  },
  password: {
    url: '/api/me/password',
    fieldMapping: { oldPassword: 'oldPwd', newPassword: 'newPwd', confirmPassword: 'confirmPwd' },
    onSuccessRelogin: { logoutUrl: '/api/me/logout', loginUrl: '/index.html#/login' },
  },
})

const forbidden403 = createExceptionPageTemplate({ kind: '403', homeUrl: '/index.html#/home' })
const donePage = createResultTemplate({ kind: 'success', title: '提交完成', actions: [{ label: '返回首页', url: '/index.html#/home' }] })
```

资料 `initApi` 回填的字段对应表单内部 `name`，保存请求只发送 `fields` 中声明且经 `fieldMapping` 映射后的 `api.data` 白名单键。

## 宣传口径能力清单常量（`PRO_CAPABILITY_MANIFEST`）

`PRO_CAPABILITY_MANIFEST` 是从本包根入口导出的深冻结纯 JSON 只读数组（每项含 `id`/`group`/`label`/`status`（`'supported' | 'planned'`）/`note`），作为文档站与对外材料「已支持 / 规划中」标注的单一真源：

```ts
import { PRO_CAPABILITY_MANIFEST } from '@maxid-open/vamis-pro'

// 渲染标签时直接用 status 映射：'supported' -> 已支持，'planned' -> 规划中
const rows = PRO_CAPABILITY_MANIFEST.map((item) => ({
  name: item.label,
  statusText: item.status === 'supported' ? '已支持' : '规划中',
  note: item.note,
}))
```

清单项状态由契约测试与包导出、包 `private` 状态及执行计划勾选进度双向锁定；交付进度变化时必须同步更新常量状态，不要在宣传页另写冲突的手写标签。

## 样式设计规范与 token 字典

Pro 外观遵循 `website/src/pro/style-design.md`《Vamis Pro 样式设计规范》（在线路径 `/docs/pro/style-design`，侧栏 `proNav` 已挂载）：分层 token（Seed/Scale/Semantic/Shell/Component）、六主题包与品牌色派生、`pageChrome` 三档、断点/间距/动效标尺与局部/全局覆盖优先级。包根提供纯数据导出（深冻结、不含 hex 色值真源、零 Vue/DOM 依赖）：`PRO_STYLE_TOKEN_LAYERS`、`PRO_STYLE_TOKEN_GROUPS`、`listProStyleTokens(layer?)`（按层过滤的纯函数）与 `PRO_STYLE_APPEARANCE_PRESETS`（命名预设主题组合，`theme` 自动被 `normalizeRuntimeAppearance` 归一为 `pack`）。

S1–S4 已落地外观能力（全部默认不改变既有视觉）：

- **壳布局与区域显隐（S1）**：`AdminStyleConfig` / `pro-admin` 新增 `contentWidth`（`fluid`/`fixed`）、`contentMaxWidth`（960–1920，默认 1200）、`showHeader`、`showMenu`、`menuHeader`、`fixedHeader`，由原生 `App.vue` 真实消费；分块间距与壳画布内边距支持 `--pro-page-gutter`、`--pro-page-canvas-padding` token 覆盖。
- **品牌与可访问性（S2）**：纯函数 `checkBrandColorContrast(color, { surface?, minRatio? })`（非阻断对比度提示与自动字色）、`relativeLuminance`/`contrastRatio`/`brandOnColorText`；表格 td 与 `.vamis-pro-numeric` 工具原语等宽数字；`appearance.colorWeak`（`saturate(0.2) contrast(1.2)`）与 `appearance.grayMode`（`grayscale(1)`）作用于 `pro-admin` 壳并自动挂局部 portal 浮层。
- **样式设置体验（S3）**：纯函数 `serializeProStyleUrlParams(flatPrefs)` / `parseProStyleUrlParams(query)` 与 `PRO_STYLE_URL_PARAM_KEYS` 提供白名单 URL 外观参数（扁平 `ProPreferences`）；`createProPreferencesForm` 默认包含扩展壳/辅助模式项（`withShellExtras: false` 可关，持久化仍按 `persistKeys` 白名单）。演示站「样式设计」抽屉含预设色板（来自 `THEME_BRAND_COLOR`）、复制配置、复制分享链接、恢复默认与「URL 预览不落盘 → 保存/放弃」闭环。
- **页面/卡片与动效（S4）**：`compilePageLayout` / `pro-page` 支持页头 `tabs`（仅 `layout: 'page'`，与 `body` 互斥）、`fixedHeader`、`footer`（`vamis-pro-page-footer` 容器原语）与卡片修饰 `cardVariant`/`cardGutter`/`cardHeaderBordered`/`cardHoverable`（`pageChrome: false` 下不注入 Pro 类）；辅助函数 `proPageModifierClasses(options)` 与动效标尺 token `--pro-motion-duration-fast/mid/slow`、`--pro-motion-ease` 已落地。

文档站 Pro 说明指南位于 `website/src/pro/`（接入指南、配置说明、样式设计规范、权限管理与访问控制、异步菜单与场景转场、企业协议接入、认证模板与密码保护，侧栏配置为 `website/nav.mjs` 的 `proNav`），在站点内对应 `/docs/pro/*` 路由，可直接跳转 `/pro`、`/pro/demo`（同源 RBAC 菜单权限）与 `/pro/scene-demo`（异步菜单 + 场景转场 + 非标准信封三段式低码演示）。详见[企业后台应用设计规范](../../docs/superpowers/specs/2026-12-26-vamis-pro-design.md)。
