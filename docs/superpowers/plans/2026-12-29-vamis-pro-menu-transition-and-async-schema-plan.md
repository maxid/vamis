# Vamis Pro 菜单转场模式（extend.type 条件）与异步菜单/Schema 加载实施计划

- 版本：1.3
- 日期：2026-12-29
- 模块：vamis-core（通用 requestApi 信封配置、app 通用 hideInMenu）、vamis-pro（菜单转场模式与 menuApi 异步菜单）、playground（独立低码平台异步菜单演示）
- 状态：已完成（本刀相关测试与门禁全绿；SDK 全量 1883/1884，唯一失败为 HEAD 并行 OfficeViewer/PdfViewer 去占位后旧冒烟断言未同步的既有失败，见 Checklist 末条归属）

## 1. 背景与目标

用户在 Pro 壳菜单场景下需要 xdmp `type='3'` 的「场景转场菜单」（见两张参考图：图 1 项目列表行操作「项目管理」→ 图 2 该项目专属侧栏 + 「返回上级菜单」+ 项目名标题 + 面包屑「项目管理 / 设备管理」）。同时明确两条架构原则与一条信封原则：

1. **`vamis` 必须业务无关，转场模式只由 `vamis-pro` 提供**：`extend.type` 是业务菜单数据里的字段，只作为**触发转场的条件**；`vamis-pro` 判断是否满足转场条件（默认 `extend.type` 为 `'3'`，可用公式条件表达式覆盖）即触发/退出转场。不在 `vamis`/`vamis-core` 的 `app` 契约里放 `scene`/`extend`/`projectName` 等业务概念。
2. **菜单与页面 Schema 异步分离**：演示的 bootstrap 一次性内联所有页面 `schema` 不代表生产形态。实际由低码平台管理：菜单接口只下发菜单元数据，进入路由再按需异步拉取该页 Schema。保留现有 `/pro/demo` 全量 bootstrap 不动（避免旧测试回归），新增独立演示路由 `/pro/scene-demo` 做「壳配置 + 异步菜单接口 + 异步页面 Schema 接口」三段式验证。
3. **后端不应为 Vamis 改消息格式**：`requestApi`（`vamis-core`）提供**通用、业务无关、纯 JSON 可声明的信封映射配置** `ApiEnvelopeConfig`（挂在 `RendererEnv.apiEnvelope` 与 `ApiObject.envelope`），默认无配置时保持现有 Amis `status:0` 行为 100% 不变；不在 `pro-admin` fetcher 包装层 hack 改包。

## 2. 线上真实数据核实基线（只读 curl 拉取，凭证/内网地址不入库）

- 响应信封：`{ code: 2000000, message: '成功', data: [...], success: true }`；`normalizePayload` 原先不识别 `code` 会把整个信封当 `data` 返回。
- 231 个节点：`extend.type` 为字符串，分布 `'0':9`、`'1':81`、`'2':140`、`'3':1`。
- 唯一 `type='3'` 节点 id `1120`：父 `1110`（项目管理 `/iot/project`），自身 `title='项目管理'`、`extend.path=''`、`extend.routePath='/iot/project'`、`extend.visibleFlag=false`、`component=''`，7 个可见子菜单（含设备管理 `/iot/project/device`）。

## 3. 分层设计

### 3.1 `vamis-core`（全部通用、业务无关）

- `ApiEnvelopeConfig`（`types.ts` 导出）：
  - `codeField?: string`（支持点路径，默认 `'status'`）
  - `successCode?: string | number | Array<string | number>`（成功业务码，标量宽松字符串比较；未配默认 `0`）
  - `successField?: string`（支持点路径，成功布尔/标记字段，如 `'success'`）
  - `successValue?: boolean | string | number`（默认 `true`）
  - `msgField?: string`（支持点路径，默认 `msg`，未配时回退 `msg`/`message`）
  - `dataField?: string`（支持点路径，默认 `'data'`）
  - 同时配 `codeField` 与 `successField` 时须同时满足（AND）。输出标准 `Payload`：成功时 `status: 0, ok: true`；失败时 `ok: false` 且 `status` 为非 0 非 200 数字（保留原数字业务码，若为 0/200 归一为 1，避免 `finalize` 硬编码 `status===200` 判成功）。`data` 为按 `dataField` 提取的内层数据。
- 挂载点：
  - `RendererEnv.apiEnvelope?: ApiEnvelopeConfig`（实例 env 默认信封配置，作用于该 env 下 `requestApi` 的 HTTP fetcher 响应；SDK `operation` 分支契约信封不变）。
  - `ApiObject.envelope?: ApiEnvelopeConfig`（单接口覆盖 `env.apiEnvelope`）。
  - `finalize` 中 `normalizePayload(adapted, api.envelope ?? ctx.env.apiEnvelope)`；`mockResponse` 若为标准 `{status,data}` 形状在未显式传 `api.envelope` 时保持原样，避免误伤本地 mock 字面量（实现细节：仅对 `env.fetcher` 返回结果应用 env 默认 `apiEnvelope`，`api.envelope` 显式声明时也应用于 fetcher 结果；`mockResponse` 分支仅在有 `api.envelope` 时应用）。
  - 同步更新 `RendererEnv.fetcher` 注释与 `normalizePayload` 说明，导出 `ApiEnvelopeConfig`。
- `pages[].hideInMenu?: boolean`（`app` 通用菜单显隐字段，与已有 `hideInBreadcrumb` 对称）：
  - `appRoutes` 仅当 `page.hideInMenu === true` 时在 `AppNavItem` 上附带 `hideInMenu: true`（条件 spread，未用时对象 key 完全不变）。
  - `appRoutes` 本身不改 → `App.vue` `routes` 与内置 `appBreadcrumb` 层级原样保留。
  - `appNav` 的 `prune`：`visible === false` 或参数路由仍照旧整项不进菜单（不提升子项）；`hideInMenu === true` 时**节点自身不进菜单，把递归处理后的可见 `children` 原位提升**。
  - `pro-admin` 的 `walkProAdminPages` 目前末尾 `delete item.flatMenu / item.hideChildrenInMenu`，不得删除 `hideInMenu`（保持透传给内层 `app`）。

### 3.2 `vamis-pro`（转场模式与异步菜单全部内聚在此）

- 新纯 TS 模块 `src/transition/menu-transition.ts`（不依赖 Vue/DOM，可从 `@maxid-open/vamis-core` import `appMatchPath`、`filterTpl`、`evalExpression` 等纯函数）：
  - `ProMenuTransitionConfig`：
    - `condition?: string`（转场容器判定公式，默认 `extend.type == "3"`，兼容默认表达式对数字 3 也成立：用 `(extend.type == "3" || extend.type == 3)`；上下文为业务节点原始 JSON）
    - `buttonCondition?: string`（按钮权限节点过滤公式，默认 `extend.type == "2"`，求值失败或缺省时按 `extend.type === '2'` 兜底）
    - `childrenField?: string`（默认 `'children'`）、`metaField?: string`（默认 `'extend'`）
    - `pageSchemaApi?: string | ApiObject`（叶子/页面节点的 `schemaApi` 模板，支持 `${code}`、`${key}`、`${title}`、`${routePath}`、`${url}`、`${component}`、`${id}` 及 `${meta.xxx}` 等模板插值；未配置时默认回退 `/api/...` 不猜——若未配 `pageSchemaApi` 且无内联 `schema` 的节点则仅作路由项，演示与文档显式配置）
    - `titleExpr?: string`（场景头部标题模板/表达式，上下文 `{ ...query, query, params, data, node, meta, title }`；缺省回退顺序：非空 `titleExpr` 求值 → `query.projectName` 非空值 → 栈顶节点 `title`）
    - `backMode?: 'root' | 'parent'`（默认 `'root'`）
    - `backLabel?: string`（返回按钮文案，支持词包 key `'Pro.transition.backToParent'`，默认词包 key）
    - `showContextTitle?: boolean`（默认 `true`）
    - `showBreadcrumbHome?: boolean`（转场态是否保留首页面包屑项，默认 `false`）
  - 纯函数：
    - `compileBusinessMenuTree(rawTree, options)` → `{ pages: PageItem[]（干净 app.pages 结构：label/url/icon/schemaApi/redirect/visible/children，无 extend/业务私有键、无内联 schema（除非 pageSchemaApi 未配且原节点显式提供 schema 映射））, entries: MenuEntryNode[]（含索引路径 `indices` 与原始 `bizNode` 引用、完整 `fullUrl`、isTransition/isButton/visibleInMenu/父子指针）, treeRoots }`。按钮节点不生成 `page` 但保留路由索引映射关系——**注意 `indices` 对齐**：为保证 `appSchema.pages` 与 `entries` 数组索引一致，过滤按钮节点在 `compileBusinessMenuTree` 阶段就完成（`pages` 与 `treeRoots` 同步构建、长度与顺序 1:1），后续 `pro-admin` 既有 `map` 函数不改数组长度（已核实 `normalizeProAdminPages`/`projectAdminMenuTree`（无 flatMenu 时）/`walkProAdminPages` 均为 map 不改长度；若 `mergeMixed` 合并本地登录页会导致下标错位，则采用**节点唯一映射键 `url` + 出现序号**或把 `transitionIndex` 直接构建在**最终算出的 `appSchema.pages` 之前的 `pages` 数组**上，在 `walkProAdminPages`/`projectAdminMenuTree` 之后做投影时用 `url` 全路径查找 entry——为避免 `1110`/`1120` 同 `url` 冲突，映射出的页面项在内部携带临时唯一字段 `__proMenuKey`（或在映射时把 `entry` 的 key 写入节点 `name` 可选字段——`app` `pages` 本身支持 `name` 字段！`appRoutes` 用 `name`? 检查 `appRoutes` 读取 `name` 仅用于 identity；最稳妥：映射时给每个页面项写 `name: entryKey`（Amis `pages[].name` 是合法可选字段，用于标识/动作作用域），`pro-admin` 投影后可选保留（对 `app` 无害）或按 `name` 建 `Map` 精确找回 entry！`name` 也是业务无关标识，且 `mergeMixed` 合并时 `name` 原样透传保留。就用 `name: entryKey` 关联，彻底免疫合并/重排导致下标漂移！）
    - `resolveMenuTransition(index, currentPath, query, data, config)` → `{ active, stackKeys, sceneKey, sceneTitle, backPath, sceneNode }`：
      - 命中页面：`index` 中所有非按钮、非转场容器且有 `fullUrl` 的节点按声明顺序用 `appMatchPath(fullUrl, currentPath)` 匹配（返回首个命中，与 `appMatchRoute` 一致）；若无精确模式命中，再在转场容器子树里做参数前缀补充匹配（容器子孙节点的 `fullUrl` 用 `appMatchPath` 已支持 `:param`）。
      - 沿命中节点 `parent` 链收集 `isTransition` 祖先（外→内）。
      - `backPath`：按 `backMode` 与栈层级计算（`'root'` 或栈长 1 → 栈底容器所在顶级祖先节点的 `fullUrl`（非空且非转场容器自身）→ 否则其首个非转场可见子页 `fullUrl` → `fallbackBackPath`（`home` 或 `'/'`）；`'parent'` 且栈长 > 1 → 上一层栈顶容器的首个可见子页 `fullUrl` 或其父级落地 `fullUrl`）。
    - `applyMenuTransitionToPages(projectedPages, index, state, config)` → 新 `pages`（纯函数不改入参）：
      - 非转场态（`!state.active`）：仅对 `entry.isTransition` 且 `!entry.visibleInMenu` 的节点确保 `visible: false`（`appNav` 不显示该容器及子菜单，`appRoutes` 保留全部路由）；若转场容器 `visibleInMenu` 为 true 则作为菜单项（将其 `children` 标 `visible: false` 防展开？更好：容器设 `hideChildrenInMenu` 会被删——在 `pro-admin` 投影时直接把容器在菜单副本里的 `children` 置 `visible:false` 会丢 children 路由? `appRoutes` `includeHidden=true` 保子路由！所以子项标 `visible:false` 即可既隐藏菜单又保留路由；仅当容器自身有 `fullUrl` 时可点，否则标 `visible:false` 隐藏）。为简单确定：转场容器在主菜单态统一 `visible: false`（自身不占主菜单入口，因为转场由业务行按钮/深链进入，与 xdmp 1120 一致；若宿主希望主菜单露出转场入口，可通过子菜单叶配置——记录为非目标扩展）。
      - 转场态（`state.active`）：
        - 当前栈顶 `sceneNode` 的所有可见后代子菜单项保持映射 `visible`（默认 true）正常显示；
        - 从 `pages` 根到 `sceneNode` 路径上的祖先容器节点（含外层顶级父页 `1110` 与场景容器 `1120` 本身）标 `hideInMenu: true`（自身不进侧栏菜单、可见子项原位提升）；
        - **所有其他不在栈顶 `sceneNode` 后代子树内的节点**（非祖先路径上的兄弟分支、其他顶级分支）标 `visible: false`（不进侧栏菜单，但 `appRoutes` 保留全部路由）；
        - 面包屑控制（`hideInBreadcrumb`）：只保留「面包屑上级代表节点」与「栈顶 `sceneNode` 到当前命中页之间的非转场可见祖先」，其余 `trail` 祖先一律标 `hideInBreadcrumb: true` 避免多出「首页/外层目录」：
          - 面包屑上级代表节点：若 `sceneNode` 自身有非空 `url`（`fullUrl`）且不等于当前页 → 用 `sceneNode`（label=节点标题如「项目管理」）；若 `sceneNode` 无自身 `url`（如 xdmp 1120 `path=''` 映射后 `url` 省略 → `appRoutes` 里 `path=''`）→ 用 `sceneNode` 最近的非转场父级祖先节点（1110，label「项目管理」，`url='/iot/project'`）作为上级代表并 `hideInBreadcrumb: false`；若仍无父级代表则回退用 `sceneNode`（给 `hideInBreadcrumb: false` 并确保其 `url` 或面包屑 path 可用——此时让 `sceneNode` 在 `appSchema.pages` 中 `url` 写 `backPath` 或 `scenePath`？`sceneNode` 标了 `hideInMenu:true` 不进侧栏，但 `appRoutes` 里若它有 `url` 就会生成一条与父页同 path 的路由（内容为空 schema）——**避免**！所以映射时 `scene` 容器一律**不写 `url`**（`path=''`，`appBreadcrumb` 因 `item.path` 为空自动滤掉），面包屑上级统一由「非转场父级祖先（如 1110）」或若容器直接在根下无父页时由 `pro-admin` 在 `pages` 最前补一个 **`visible:false, hideInMenu:true` 的面包屑上级承载页节点**？太复杂——简化并通用：**面包屑上级承载节点直接用 `stack` 中最内层 `sceneNode` 的「上级落点 `backPath`」对应的那个非转场页面节点**（如 `/iot/project` 对应的 1110）；若找不到对应页面节点，则 `appBreadcrumb` 只输出场景内面包屑（仍正确可读）。对 xdmp 标准结构（1120 挂在 1110 `/iot/project` 下）精确命中 1110 → 输出「项目管理 / 设备管理」100% 对齐图 2！
        - `appSchema.showBreadcrumbHomePath` 在转场态设为 `Boolean(config.showBreadcrumbHome)`（默认 false），非转场态恢复原值（`undefined` 删除或恢复原字段值）。
      - 场景头部 `asideHeader`：转场态在原有 `appSchema.asideHeader` **前面**插入一个场景头部 Schema（`type: 'container'` 或 `wrapper`，`className: 'vamis-pro-scene-header'`，包含返回按钮 `type:'button'` `level:'primary'` `block:true`（或 class 控制全宽） `icon:'fa fa-arrow-left'` `label: config.backLabel（词包 key 原样传，经 localizeProCompiledSchema 或 childEnv.translate 翻译）` `actionType:'link'` `url: state.backPath`；以及场景标题行 `type:'container'` `className:'vamis-pro-scene-title'` 含 `icon` 与 `tpl` 文本 `state.sceneTitle`）。非转场态恢复原 `asideHeader`（不插入）。
- `pro-admin` 接入（`src/renderers/pro-admin.ts`）：
  - 读取 `props.schema.menuApi`、`props.schema.menuTransition`、`props.schema.apiEnvelope`（满足 `pro-schema-meta.test.ts` 的 `props.schema.<key>` 正则）。
  - `childEnv` 注入 `apiEnvelope`（`props.schema.apiEnvelope ?? remoteConfig.value?.apiEnvelope ?? parentEnv?.apiEnvelope`，用 watch 同步到 `shallowReactive(childEnv).apiEnvelope`），使内层 `app` 的 `schemaApi`、CRUD/Form 等所有 `requestApi` 请求统一按信封配置解析。
  - `menuApi` 拉取：`fetchMenuTree()` 用 `requestApi(props.schema.menuApi, { env: childEnv, data: { ... } }, { defaultMethod: 'post' })`（或 `defaultMethod: 'get'` 按 menuApi 声明），成功后从 `result.data` 提取菜单数组（若 `menuTransition.menuDataPath` 配置了点路径则按点路径提取；默认 `result.data` 本身是数组直接用，若 `result.data.data` 是数组兜底取一层——不写死品牌信封，只接受数组或显式 `menuDataPath`）。拉取期间 `startProgressTask()` 计入壳进度条；`seq` 防竞态；`remoteMenuTree` ref 存结果。
  - `compiledApp` 内：`menuApi` 存在且 `remoteMenuTree` 已返回时，用 `compileBusinessMenuTree` 生成 `menuPages`（带 `schemaApi`）替代后端 `pages` 来源（与本地 `inlinePages` 中 `bare`/`login` 登录页合并保留，沿用现有 `loginRoutes` 合并规则），再走原有 `normalizeProAdminPages`/`projectAdminMenuTree`/`walkProAdminPages`；最后应用 `applyMenuTransitionToPages` 与场景头部 `asideHeader` 组装，经 `localizeProCompiledSchema` 翻译词包 key。
  - 内层路由响应式位置 `innerRoutePos = ref({ path: ..., query: ... })`：在初始、`syncInner`、无 `basePath` 时也监听 `childEnv.watchRouteChange`（`pro-admin` 已有 `onRouteNotify` 订阅处一并更新 `innerRoutePos`）同步内层 pathname/search（按 `basePath` 剥前缀用 `innerLocation` 当前值），供 `compiledApp` 的转场 computed 使用。
- 导出与契约/词包/样式：
  - `src/index.ts`（包根纯导出）：导出 `ProMenuTransitionConfig`、`compileBusinessMenuTree`、`resolveMenuTransition`、`applyMenuTransitionToPages` 纯函数与类型（纯 JSON 进纯 JSON 出）。
  - `schema-meta.ts`：`pro-admin` properties 增加 `menuApi`、`menuTransition`、`apiEnvelope` 三项声明（中文 title/description，非空）。
  - `locales/zh-CN.ts` / `en-US.ts`：新增 `'Pro.transition.backToParent'`（「返回上级菜单」/ `'Back to parent menu'`）、必要时 `'Pro.transition.title'`。确认 `proLocalePack` 双语 key 对等测试自动通过。
  - `packages/vamis-pro/styles.css`：新增 `.vamis-pro-scene-header` / `.vamis-pro-scene-back` / `.vamis-pro-scene-title` 规则（只用 token `var(--primary)`、`var(--primary-foreground)`、`var(--card)`、`var(--border)` 等，无 hex、无 `cxd-`、无 `!important`、无 `.pro-metrics`）。

### 3.3 演示 `/pro/scene-demo`（playground 独立路由，不碰 `/pro/demo` bootstrap）

- Mock 网关（`playground/src/pro/server/` 新增 `scene-transition-mock.ts` 并在 `handler.ts` 或独立前缀挂载，或放独立前缀 `/api/pro-scene-mock/` 并在 playground fetch/mock 拦截处注册——先查 `handleProMock` 在哪里被拦截挂载）：
  - `GET /api/pro-scene-mock/shell`：返回 `{ code: 2000000, message: '成功', success: true, data: { ...pro-admin 壳 JSON（type:'pro-admin'、basePath:'/pro/scene-demo'、menuApi、menuTransition、apiEnvelope、loginRoutes 等，不含业务 pages 内联 schema） } }`（壳 `schemaUrl` 原生 fetch + `defaultPickSchema` 已支持从 `data` 提取壳 JSON！所以壳接口也可以直接返回真实 `code:2000000` 信封验证 `defaultPickSchema`！）。
  - `POST /api/pro-scene-mock/menu/tree`：返回 `{ code: 2000000, success: true, data: [...] }`，菜单结构脱敏复刻真实 xdmp 231 节点中的代表性结构（目录 `type='0'`、菜单 `type='1'`、按钮 `type='2'`、隐藏页、以及 `1120` `type='3'` 项目管理转场容器含 7 个子菜单），带 150ms 模拟延迟。
  - `GET/POST /api/pro-scene-mock/page-schema`：按 `code`/`routePath` 查询参数返回 `{ code: 2000000, success: true, data: <单页纯 Schema> }`，带 240ms 模拟延迟便于观察顶部进度条。页面含：
    - `/iot/project`（`ROLE_PROJECT_MANAGEMENT`）项目管理列表 CRUD（列：项目名称/项目ID/设备数/创建时间/操作；操作列含链接按钮「项目管理」`actionType:'link'` `args:{ url:'/iot/project/device', params:{ projectId:'${id}', projectName:'${name}' } }`、编辑/查看/删除演示按钮；顶部筛选与「新建项目」按钮；页面头部图标+「项目管理」标题与说明，贴近图 1）。
    - `/iot/project/device`（`ROLE_DEVICE_MANAGEMENT`）设备管理页（贴近图 2：标题「设备管理」与描述文案、设备统计卡片/筛选行、「添加设备」等按钮与设备表格 + 数据）。
    - 其余 6 个场景子菜单页（项目驾驶舱/产品管理/机器人管理/分组管理/告警管理/主题映射管理）与主菜单常用页（工作台/平台首页/物模型管理等）各有独立纯 Schema，由各自 `schemaApi` 按需拉取。
  - 演示会话：复用 `/api/pro-mock/auth/login` 登录接口（或提供演示快捷进入），`/pro/scene-demo` 下未登录跳 `/pro/scene-demo/login`（复用 `pro-login` 本地内嵌登录页，提交到现有 `/api/pro-mock/auth/login` 建立会话；本地登录页 `url: '/login'`，在 `basePath: '/pro/scene-demo'` 下自然映射到 `/pro/scene-demo/login`）。
- 宿主组件：`playground/src/pro/SceneDemoView.vue`（薄宿主：注册 `pro` 渲染器与词包、外层 vue-router 透传与 `provideProAdminHost` 位置桥，仿 `ProDemoView` 简化版去掉重型样式设计器/故障注入控制条，加一个小返回产品页/说明角标即可，保证画面干净贴近图 1/图 2）。
- 路由与入口：`playground/src/router.ts` 加 `/pro/scene-demo` 与 `/pro/scene-demo/:path(.*)*`；`playground/src/docs/base.ts` 的 Pro 专属路径判断加 `/pro/scene-demo`；`/pro` 落地页（`ProLandingView.vue`）加一个「低码菜单转场演示」入口按钮（检查落地页测试快照断言，最小增量）。确认 playground 站点顶栏对 `/pro/scene-demo` 是否自动隐藏（检查 `playground/src/App.vue` 里隐藏站顶栏的条件，若有 `/pro/demo` 判断则同步加 `/pro/scene-demo`）。

## 4. Checklist（验收时逐条实测勾选）

- [x] `vamis-core` `requestApi` 支持 `env.apiEnvelope` 与 `api.envelope`（`code:2000000`/`success`/`message`/`data` 信封归一提取内层 `data`、失败 `ok:false`），未配置时原行为零变化；同时 `createProtocolFetcher` `ProtocolServiceConfig` 补通用 `successField`/`successValue` 支持（无 `code` 字段纯 success 信封也可判成功），core 单测 `api-envelope.test.ts` 5 条、`api-protocol-envelope.test.ts` 2 条通过、core 全量 **1596/1596（174 文件）** 全绿。
- [x] `app` 支持通用业务无关字段 `pages[].hideInMenu`（`appNav` 子项原位提升，`appRoutes` 路由与 `appBreadcrumb` 层级不变，未传时不写该 key 零漂移）；core 单测 `app-hide-in-menu.test.ts` 3 条通过。
- [x] `vamis-pro` 纯函数 `compileBusinessMenuTree` / `resolveMenuTransition` / `applyMenuTransitionToPages` 与 `pro-admin` 的 `menuApi` / `menuOptions` / `menuTransition` / `apiEnvelope` 集成；`extend.type` 默认条件与自定义 `condition` 公式生效，按钮节点 `type='2'` 不进菜单，`extend` 不泄漏进内层 `app` `pages`；`apiEnvelope` 在 `pro-admin` 默认会话路径经 `mergeEnvelopeIntoProtocol` 映射进 `protocol.defaultService` 一次解包（无二次拆包），宿主裸 fetcher 路径由 `requestApi` `env.apiEnvelope` 处理。纯函数单测 `menu-transition.test.ts` 6 条与 SDK 集成测试 `pro-menu-transition-async-ui.test.ts` 4 条全过。
- [x] 转场态侧栏只显示当前场景子菜单、顶部出现「返回上级菜单」+ 上下文标题、面包屑「项目管理 / 设备管理」；返回按钮与面包屑上级均可回主菜单；支持深链刷新直达场景与 `backMode`（默认 `'root'`）；`titleExpr` 走 core `filterTpl`，配合 `pro-admin` 内场景上下文缓存保留 URL 初始 query 不被内层 CRUD 白名单清理后标题丢字；进度条与菜单单时间轴转场沿用 C9 收口。
- [x] `pro-admin` 壳内聚通用动作 `proReloadMenus`（`PRO_RELOAD_MENUS_ACTION` 从包根与 `/renderers` 导出）原地重拉 `menuApi`（或 `schemaUrl`）并刷新 `subjectApi`；`menuApi` 监听会话 token 变化自动重拉菜单，登录页未就绪菜单时本地 `inlinePages` 登录页始终可编译；`schema-meta.ts` 声明四新字段并通过 `pro-schema-meta.test.ts` 双向守卫，词包新增 `Pro.transition.backToParent`（中英对等守卫通过），`vamis` 与 `vamis-core` 源码零 `extend.type` / 转场业务词。
- [x] **`/pro/demo` 菜单权限管理生产级同源改造**：删除旧写死 4 组 8 叶假树 `BENCHMARK_MENU_TREE` 与仅预览不生效的 `roleMenus`；权限树 `GET /benchmark/menu-tree` 直接从左侧导航同一 `pages` 源投影（同层级、同中文标题、同权限码 `value`）；`/bootstrap` 下发的页面项携带 `access: { codes: [...] }` 规则，壳 `ProAccess`（`subjectApi: /api/pro-mock/auth/subject`、`onDeny: 'hide'`）统一驱动菜单显隐、URL 直达 403（统一 `vamis-pro-access-forbidden` 禁止页）与报表后端接口 `/admin-report` 权限（`canViewReport` 随菜单授权变化）；权限页表单字段 `role` 在表单内、初始值取当前会话角色，保存后 `submitSucc` 触发 `proReloadMenus` 原地刷新左侧导航，并提供「以所选角色预览左侧导航」（支持 `admin`/`manager`/`viewer` 会话切换与 Chrome 角色按钮同步）；SDK `pro-demo-*` 13 文件 + `pro-access-ui` **108/108** 测试全过（含真实「保存后左侧消失/恢复」与「角色授权隔离/跨角色切换预览/未授权直达 403」新增断言），`pro-mock-channels` 等其余 Pro 测试与桥/样式守卫通过。
- [x] 独立 `/pro/scene-demo` 三段式异步演示上线：壳配置接口 `/api/pro-mock/scene/shell`、菜单接口 `POST /api/pro-mock/scene/menu/tree`（Bearer 角色鉴权、不含页面 `schema`、按钮节点不进菜单）、页面 Schema 接口 `GET /api/pro-mock/scene/page-schema?code=...`（按角色鉴权下发单页纯 Schema，默认模拟 180ms 网络延迟便于进度条稳定呈现）全部使用真实 `{ code: 2000000, message, success: true, data }` 信封；两条 Mock 通道（Vite dev 中间件与生产 `installMockFetch`）透传请求头供后端解析 `Authorization: Bearer`；SDK 端到端测试 `pro-scene-demo-rbac-transition-ui.test.ts` 2/2 全过；`/pro` 落地页 Hero 新增「低码菜单转场演示」入口。
- [x] 真实 Chromium 生产构建（preview 4179）端到端验收 **21/21** 通过并截图自检：`pageerror` 0、外部非本机请求 0、菜单接口无内联 `schema` 且登录后菜单请求带 Bearer、切场景顶部进度条 `active` 满透明度采样 36 帧、深链刷新保持专属侧栏、保存权限左侧实时消失/恢复、viewer 切换预览生效、移动端 375 抽屉 `transform` 平滑展开且无横向溢出；目检打磨了 banner 标题/副标题纵向布局、场景标题图标间距与统计三列横排（截图在 `/tmp/vamis-scene-verify/`）。
- [x] 菜单图标后端下发链路：`iconField`（支持点路径，默认 `'icon'` 依次读节点与 `meta`/`extend`）+ `iconMap`（业务图标枚举 key → 图标 class 或图片 URL，空串隐藏图标，未命中透传类名/含 `.` 的 URL/`<svg>` 字符串），场景头标题图标同源取编译映射后的 `sceneEntry.icon`；`/pro/demo` `bootstrap` 菜单图标从 `ICON_SVG` 内联源码改为 `NAV_ICONS` FA 短类名，`/pro/scene-demo` 菜单接口下发 `fa fa-*` 类名与 `'icon-project'` 枚举 key（演示 `iconMap` 映射），转场容器下发 `fa fa-project-diagram` 驱动场景头图标；`menu-transition.test.ts` 7/7、`pro-schema-meta.test.ts` 6/6 与 SDK 相关 7 文件 55/55 测试通过。
- [x] `pnpm typecheck` **0**、`version:check`、`registry:check`、`editor-i18n-guard`、包边界守卫、`git diff --check` 全过；`pnpm build` 与 `preview:size` 通过（raw 2,196,746 / 2,200,000，JS 948,290 / 1,000,000，未放宽阈值）。
- [x] 根各包全量测试与类型/静态门禁收口：formula **185/185**（9 文件）、core **1596/1596**（174 文件）、pro **301/301**（35 文件）、editor **1327/1327**（484 文件）全绿；SDK `--maxWorkers=2` 全量 **1883/1884**（300/301 文件）。两处本刀问题已修复并复跑通过：① `extension-envelope-template-entry` 通用性守卫（清理 `menu-transition.ts` 两行注释里的消费方专名）；② `pro-demo-accessibility-ui.test.ts` 移动抽屉点击 `/orders` 断言竞态（根因：演示壳 `motion.page:'fade'` 走 `<Transition mode="out-in">` 且 `.vamis-page-fade-leave-active` 为 160ms，固定 `flushUi` 只等约 25ms，高负载或 CSS 已注入时新页尚未挂载；改为 `vi.waitFor` 等待异步转场完成后全量复跑通过）。SDK 唯一失败 `playground-examples-ui.test.ts` 的 `display-extra.yaml` 冒烟断言属 HEAD 既有失败：测试第 39 行仍写死期望占位文案 `'office-viewer'`、`'pdf-viewer'`，而 HEAD 并行提交 `384b4c9e`（OfficeViewer 真实预览）及 PdfViewer 真实预览已把占位组件替换为真预览、离线拉取示例 URL 失败渲染「加载失败 url:...」；本刀未改 `OfficeViewer.vue`/`PdfViewer.vue`/`display-extra.yaml`/`playground-examples-ui.test.ts`，按不越权改无关测试约定保留并如实上报。`pnpm typecheck` **0**、`version:check`、`registry:check`、`contract:plan:check`、`editor-i18n-guard`、`git diff --check`、`preview:size` 全部通过。

## 5. 非目标

- 不改现有 `/pro/demo` bootstrap 一次性下发模式（仅为 pages 注入同源 `access` 权限规则并接通真实角色菜单授权）；不改 Pro-03/04、`PRO_CAPABILITY_MANIFEST` `planned` 与 `vamis-pro` `private: true`。
- 不在 `vamis`/`vamis-core` 中引入 `extend`、`type='3'`、项目名或转场业务逻辑；`requestApi` 信封配置只提供通用字段映射，不硬编码 `2000000` 或任何业务后端常量。
