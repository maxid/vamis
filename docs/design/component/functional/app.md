# App 多页应用 · `app` 设计

> 状态：**进行中 85%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/app) · Amis：`/zh-CN/components/app`
> 盘点日期：2026-11-18（2026-12-26 按 [Vamis Pro 规范](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)与 [AI 生成规范](../../../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)复核导航、缓存与生成边界）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

App 是 Amis 多页外壳的通用渲染器：已接 `pages`/分组、schema/schemaApi/link、api 拉 pages、相对 url / 生成路径、`:param` 参数路由、hash 路由（`#/path` + hashchange/popstate）、redirect/rewrite、404/isDefaultPage、面包屑、brand/logo/slots、init/reload/setValue（证据：`app-routing-ui.test.ts` 与既有双站验证）。`isDefaultPage` 在现有 App 里只表示 **404**，不是首页（`app.ts` `appNotFoundPage` / `appDefaultPage`）。

企业后台（Vamis Pro / AI 多页应用）**直接复用 `app.pages` 或单页 Schema**，不覆盖 `app`、不新增 `pro-layout`/`pro-app` 渲染器，也不在交付物运行时依赖 `@maxid-open/vamis-pro`。App 自身的基础路由已接；面向企业后台的「位置 `params`/`query` 分域与白名单同步、离开确认先于本地位置提交、参数级 Schema/实例隔离与迟到丢弃、宿主路由上下文嵌入隔离、页面级 `definitions` 就近覆盖」已在 **Pro-01a** 落地（2026-12-26），但**身份/租户/权限分区的缓存隔离（`ACL-01`）、接口协议分类（`API-01`）与多列表独立分区键属 Pro-01b 及以后，多页签 Scope 隔离属 Pro-03**（见 §1 第 8–11 条与 §6），不能写成完整企业后台已具备。视觉与像素余项仍为：Amis Layout/AsideNav 像素皮肤（自定义 shadcn 壳，差异表）、SVG logo、`themeCss` 全局、`keepPageHistory`（Amis 6.13 无字段）。

## 1. 边界与优先级（先读）

1. **路由**：`appRoutes`/`appMatchRoute` 匹配 hash `#/path` 与 pathname（静态段与必填 `:param`）；无 hash 且未接宿主路由时回退首个普通页；显式未知 hash，或宿主 history 未知 path → isDefaultPage 或「页面不存在」。隐藏菜单只影响导航展示，不等于禁止访问。
2. **页面**：schema 内嵌 / schemaApi（post `_replace=1`，请求态 / 错态）/ rewrite（地址不变）/ redirect（更新 hash，外链 jumpTo，链式防环）；link 外链 blank。
   - **无壳路由属性 `pages[].bare`（已落地，Vamis 通用扩展，设计 §11 补充定稿）**：默认 `false`（省略或显式 `false` 时 App 根节点下 DOM 与原布局逐字节一致，`appRoutes` 只在 `page.bare === true` 时附加 `bare: true` 键）。命中解析后的 `activeRoute`（内嵌 `schema`、`schemaApi` 远程页、`rewrite` 后的目标页均按当前页项读取 `bare`）且非 404 时，App 只渲染该页 Schema（保留原加载中/错误/`partitionResetting`/空态分支与 `AppPageDefinitionsScope`、`pageExtraData` 的 `params`/`query` 注入），**不渲染**侧栏导航/`asideBefore`/`asideAfter`、顶栏 brand/logo/`header`、面包屑、`.vamis-app__main` 壳容器与页脚；根节点 `data-vamis-app` 仍挂载，`ref`、Scope、`scoped` 注册与页面实例 `:key` 生命周期不变。
   - **路由位置与守卫仍由 App 单一持有**：`bare` 只切换模板壳分支，所有 hash/`env.location`/`updateLocation` 同步、`params`/`query` 分域计算、`setRouteHash`/`flushWindowLocation` 与 `confirmEnvRouteGuard`（含 `promptPageLeave` 脏表单离开确认、取消后 `revertToCommitted` 回退）仍在 App 内原路径执行，不新建路由器、不在无壳分支绕过守卫。本属性不隐式修改 `visible`（是否显示在菜单仍由 `visible` 与参数路由规则决定，登录/回调等无壳页通常同时写 `visible: false`）。路由级权限守卫与 `App.initApi` 仍按本节后续任务单独评估，不在 `bare` 内扩张。证据：core `app-bare.test.ts`（2 项）与 SDK `app-bare-ui.test.ts`（4 项：初始无壳+query/params、默认与 `bare:false` innerHTML 完全一致、壳↔无壳双向切换、无壳脏表单守卫取消回退与确认放行），`app-routing-ui.test.ts`/`app-pro-navigation-ui.test.ts` 无回归。
   - **消费 Pro 预置登录模板（已落地首批）**：`@maxid-open/vamis-pro` 的 `createLoginShellTemplate` / `createCredentialSmsPanelTemplate` / `createMultiStepPanelTemplate` 产出的普通 Schema JSON 可直接作为 `bare` 页（或其内嵌面板）的 `schema`（如 `{ url: '/login', bare: true, visible: false, schema }`），SDK 双入口（`VamisRoot`/`vamis.embed`）已验证无壳下三种外观与认证交互运行正常；此外 `createProfilePageTemplate`（资料/改密）、`createExceptionPageTemplate`（403/404/500）与 `createResultTemplate`（结果页）均为普通 `page` Schema，可同时用于普通后台页或 `bare` 页；契约见[Pro 规范 §5.3](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)。
3. **远程 pages**：`api` 拉 `data.pages`，成功替换页面树；加载中保留本地；支持 replaceText/envOverwrite。`reload`（`reloadApp`）当前只重拉顶层菜单 `api`（可合并 `extra` 到 `data`），**不等于刷新当前页 Schema 或业务列表**。
4. **导航**：侧栏按树渲染；无 icon 且不可点的 children 父级是分组标题；带 icon 或可点的父级是可展开子菜单，默认展开；桌面折叠后子菜单改为 `VamisOverlay` 右侧浮动层。展开侧栏只高亮当前叶子；子菜单父级仅在自身路径命中，或侧栏折叠、子项不可见时高亮。visible false / 参数路由隐藏；icon IconMark；当前 active 按 matchedPath。`appFlat` / `appLayoutNav` 仍给 top / mix 做展平投影。
5. **面包屑 / 槽位**：AppBcn 默认显示；brand/logo/header/asideHeader/asideBefore/asideAfter/asideFooter/footer。`brandPlacement` 默认 `header`，品牌在顶栏。`aside` 时品牌进独立的侧栏品牌区，桌面侧栏铺满壳高度，顶栏只占右侧列。`asideHeader` 是菜单上方功能区，与品牌区分开。`breadcrumbPlacement` 默认 `main`，面包屑在内容区；`header` 时进顶栏，桌面折叠钮改挂顶栏并用传统折叠图标分隔品牌区和面包屑。`asideDark` 默认 `false`，打开后只让侧栏走深色。Pro 默认不输出 `asideFooter` 和 `footer`。`footer` 显示后默认左右居中。
6. **事件 / 动作**：init、reload、setValue；scope 注册 + defineExpose。
7. **包边界**：无 `<style>`、无组件内 fetch（统一 requestApi）；app token。
8. **单一导航所有者与两种交付方式（Pro §2.2 目标，嵌入路由隔离未闭环）**：
   - **独立运行**：交付 `app.pages` + 业务词包，由 `VamisRoot` 或 `vamis.embed` 挂载；App 管理 `#/…` 并生成菜单/面包屑/正文，宿主提供 `env`、资源绑定与身份上下文，**不再挂第二个路由器**；一个浏览器窗口只允许一个实例写全局 hash。
   - **已有 Vue 后台**：宿主路由器拥有 URL、登录、菜单、页签与离开确认；消费 `compileResourcePage` 单页结果或把 `app.pages` 页面挂到宿主路由出口，不用隐藏 App 菜单假装嵌入。预览与同屏多实例默认用不写浏览器历史的内存导航。
   - **Pro-01a 已落地（2026-12-26）**：`App.vue` 在宿主提供 `env.location` 或 `env.watchRouteChange`（宿主模式）时，从 `env.location` 读取已提交位置、经 `env.watchRouteChange` 订阅已提交位置变化（卸载时调用其注销函数）、经宿主 `env.updateLocation(to, replace)` 请求跳转；宿主模式下**不读写全局 `window.location.hash`、不挂全局 `hashchange`/`popstate` 监听、不调用默认 window 版 `updateLocation`**。同屏多个嵌入式实例各持独立内存 `env.location` 时互不干扰（已测双实例隔离）。`env.isCurrentUrl` 已加入 `RendererEnv` 类型，但当前 App 路由匹配统一走 `appMatchRoute`（静态段 + 必填 `:param`），尚未消费 `isCurrentUrl`。
   - **边界未变（仍须注意）**：`env.parseLocation` 既有语义未改（仍只控制 `VamisRoot` 是否把 `location.search` 合入根数据域）。**仅设 `env.parseLocation: false` 不能阻止非宿主模式（未传 `location`/`watchRouteChange`）的 App 读写全局 hash**；嵌入已有 vue-router 工程时，宿主必须提供 `location` + `watchRouteChange` + `updateLocation`，或按 §2.2 只消费 `compileResourcePage` 单页而不套 `app` 壳。
9. **位置与查询分域（Pro §4.4：分域与白名单列表同步已接；多列表独立分区键/滚动恢复未接）**：**已接**：hash 模式只解析 `#/path?query` 内的 query，外层 `?lang=en` 归宿主、不进页面 `query`；`pageExtraData` 下发 `{ params, query }` 两个独立域（`query` 不摊平，不能覆盖 `params`/主键）；App 提供 `AppRouteOwner` 桥接，CRUD 在 App 页内只通过桥接读写白名单 `page`/`perPage`/声明筛选字段（桥接下禁用 CRUD 自写外层 `syncLocation` 与外层 `location.search`），非法页码回退 1、`perPage` 限 `perPageAvailable` 内选项、首次先还原再请求且只发一次、筛选变化回第 1 页并 `replace`、写回地址只含白名单键并剔除空值/未声明键；内层 Tabs 在 App 页内不写 `#key`、不监听全局 hash（见 [CRUD](../display/crud.md)、[Tabs](../layout/tabs.md)）。**未接（后续阶段）**：多列表按稳定列表 ID 分区的独立 `page`/`perPage` 键、进详情返回后的滚动位置恢复、不把草稿写入地址的更强静态校验。
10. **离开确认与导航提交（Pro §4.4：单表单守卫与提交顺序已接）**：**已接**：默认 `createDefaultEnv` 的 `blockRouting` 同时拦 `jumpTo`（新窗口 `blank` 不拦）与 `updateLocation`，守卫状态挂在共享 `blockRouting` 函数引用上（跨多层 `createDefaultEnv` 展开与 `shallowReactive` 代理保持一致，见 `route-guard.ts`）；App 菜单/面包屑/`setRouteHash` 先 `confirmEnvRouteGuard` 再提交历史与本地 `loc`，取消则 URL、`loc`、草稿与目标请求均不变；确认在途时后续提交直接拒绝不叠弹窗（连续点击去重）；外部 `popstate`/`hashchange` 微任务合并去重，取消时用 `history.go(committedIdx - currentIdx)` 回退到已提交条目（同栈位/缺 idx 兜底 `replaceState`，500ms 超时兜底对齐地址），不新增历史也不二次确认；Form 的 `blockRouting` 在 `onMounted` 首个 `await` 前同步注册，判脏前先 `flushPendingFields()`（覆盖输入 250ms trailing 懒写窗口）；`runWithRouteGuardBypass` 支持强制登出/撤权跳过草稿提示（含随后一个微任务窗口）。整页卸载沿用 Form 原生 `beforeunload`。**未接**：多脏页签/多来源阻塞器的统一一次确认编排（当前多个 blocker 取首条非空文案合并为一次 `env.confirm`）；宿主显式传入自定义 `env.blockRouting` 时按约定由宿主原生路由守卫接管。
11. **缓存隔离、实例键与竞态（Pro §4.5：参数级与身份分区缓存/失效已接；多页签实例复用归 Pro-03）**：
    - **Pro-01a / 01b（S1/S2）已落地**：远程 Schema 缓存键含路由 key + 实际 `params`，`serial` 丢弃迟到结果，`refreshSchema`/`reloadSchema` 独立刷新、`App.reload` 只刷菜单；数字 `cache` 已改为**分区缓存**（`utils/cache-scope.ts`：分区键为 `appInstanceId + userId + tenantId + permissionRevision`，只含非敏感标识、绝不读 token 等凭据字段），且**失败、`skipped` 或期间已失效的结果不写入数字缓存**；登出/切租户/切用户/撤权通过 `invalidateEnvCache` / `setEnvCacheIdentity` **先递增 `epoch`、abort 在途请求并清空数字缓存，再通知 App** 清空 `schemaStore`、丢弃旧远端菜单、按 `activePageKey` 分代重挂页面并采用「先卸载旧页 → `nextTick` 后清根数据域 → 挂新页」的两阶段重置（覆盖卸载时 `lazy.flush` 写回草稿的竞态）；`requestApi` 在不可取消 fetcher 上同样按 `epoch` 丢弃迟到响应和迟到错误（不抛错、不发诊断、不弹 toast）。新菜单移除当前页时自动切到首个有权普通页。局部 `definitions` 覆盖与多页签 Scope 隔离的边界见 [Definitions](../../types/definitions.md)、[数据域](../../concepts/datascope-and-datachain.md)。
    - **后续阶段剩余项（归 Pro-03 / 模板增强）**：远程 Schema 键对影响结构的声明 `query` 与语言/`replaceText` 环境的进一步细分（当前按 `params` 与 `activePageKey` 区分，语言由重新挂载/重新加载处理）；多页签显式开启后的页签级实例复用、同名页签合并且重建前先处理脏数据的策略（未过隔离测试前多页签保活仍默认关闭）。

### 边界用例

- 空 pages/分组/多页/缺 schema/link/visible false
- 默认页（首个无参普通页）/404（`isDefaultPage`）/参数页 `/orders/:id` 之间切换/当前 key 失效
- brand/logo/slots/窄屏/深色
- hash 路由/api/redirect/rewrite；hash 内查询 `#/orders?status=…` 与外层 `?lang=…` 分离（Pro-01a 已接）

### 优先级

1. 导航/页面与访问边界；2. 默认/404 与路由参数/查询正确性；3. 离开保护与缓存身份隔离（企业场景）；4. slots/brand；5. 路由/API 与像素皮肤。

## 2. 复杂度

- 等级：**L 重**（Amis 582 行；Vamis 95 行）；依赖 page/nav/service。
- 风险：页面切换/默认页/路由缺口。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| pages/分组 | 导航 | 已接（生成 /page-N；visible / 参数路由隐藏） |
| `pages[].bare` | 无壳页面 | 已接（Vamis 扩展，默认 `false` 壳与 DOM 不变；命中时只渲染该页 Schema，路由/离开守卫仍由 App 持有） |
| schema/schemaApi/link | 页面 | 已接；schemaApi 远程 + envOverwrite/replaceText |
| api 拉 pages | 远程页面树 | 已接（data.pages；加载 / 错误） |
| hash 路由 / :param | 路由 | 已接 #/path、hashchange/popstate、params 注入；文档预览多 App 隔离 |
| redirect / rewrite | 路由 | 已接；链防环；rewrite 地址不变 |
| isDefaultPage/404 | 默认 | 已接；无 hash 且未接宿主路由回退首页；显式未知 hash / 宿主未知 path → 404（差异表） |
| breadcrumb | 导航 | 已接 showBreadcrumb / showFullBreadcrumbPath / showBreadcrumbHomePath |
| icon / logo / slots | 外观 | icon IconMark；logo URL；slots 已接；SVG logo 未接 |
| init / reload / setValue | 事件动作 | 已接；`reload` 重拉顶层菜单 `api`（不刷新当前页 Schema / 列表）；scope 注册 + defineExpose |
| 位置 `params`/`query` 分域与离开守卫 | 企业导航目标 | **Pro-01a 已接**：hash query 解析、外层 query 隔离、`{ params, query }` 分域下发、白名单列表 query 同步；`blockRouting` 同管 `updateLocation`、先确认后提交 `loc`、回退去重；多列表独立分区键/滚动恢复未接（§1 第 9–10 条） |
| 缓存分区与 Schema 实例键 | 多页/多实例缓存目标 | **参数级 Schema/实例隔离与竞态已接（Pro-01a）**：缓存键含 `params`、`serial` 丢弃迟到结果、`refreshSchema` 与 `App.reload` 分离、页面级 `definitions` 就近覆盖；**身份/租户/权限分区与 `ACL-01` 未接（归 01b）**（§1 第 11 条） |

### 3.1 Amis 6.13.0 源码核对（`../amis` commit `43a33ee06`）与差异归属

以下均已对照 Amis 源码/文档原文，用来区分「Vamis 未对齐」「Pro 刻意增强」与「宿主接入协议」，避免把 Pro 的目标约束误当成 Amis 现有行为：

- **`isDefaultPage` 与 404**：Amis 确认是**路由未命中时的回退/404 页**（`packages/amis-core/src/store/app.ts:241-247`：无 `isCurrentUrl` 命中时才找首个 `isDefaultPage` 页，仍无则 `activePage = null`；`packages/amis/src/renderers/App.tsx:539-542` 在 `!store.activePage` 时渲染 `<NotFound>页面不存在</NotFound>`；官方文档 `docs/zh-CN/components/app.md:70` 明确「当你需要自定义 404 页面的时候有用…只有第一个才会有用」）。Vamis 的 `appNotFoundPage` / `appDefaultPage` 与该语义一致，Pro `createAdminApp`「首个普通页作首页、`isDefaultPage` 仅作 404」也与 Amis 一致。
- **位置读取、匹配、监听与写入（Amis 现成的宿主抽象）**：Amis `App` **不在组件内部直接读写 `window.location.hash`**：匹配走 **`env.isCurrentUrl(item.path, item)`**（`store/app.ts:225`，宿主 env 实现可返回 `boolean | { params }`；默认实现 `packages/amis-core/src/factory.tsx:516-538` 用 `window.location.pathname`/`search` 匹配，不含 hash 路由逻辑，hash 支持靠宿主 env 覆盖）；路由变化监听走 **`env.watchRouteChange`**（`App.tsx:198-206`）与注入的 **`props.location`**（`App.tsx:230-236`；`packages/amis-core/src/Root.tsx:23,119` 的 `RootRenderProps.location` 沿渲染树传入）；跳转走 `env.jumpTo` / 宿主 `updateLocation`。`pageData` 只注入 `{ params: activePage?.params || {} }`（`store/app.ts:64-68`）。
  - **对 Pro 嵌入决策的含义**：Amis 在嵌入时隔离宿主路由靠的就是覆盖 `env.isCurrentUrl` / `env.updateLocation` / `env.watchRouteChange` 并传入 `location`，**而不是 `parseLocation`**。Vamis `App.vue` 在 Pro-01a 已接回 `env.watchRouteChange` 与 `env.location`/`env.updateLocation`（宿主模式由位置上下文驱动，不再碰 `window.location.hash`），但没有改 `env.parseLocation` 的既有语义，匹配仍走 `appMatchRoute`（`env.isCurrentUrl` 字段已入类型、当前未消费）；未提供位置上下文的非宿主模式仍用 `appMatchRoute` + `window.location.hash`（详见 §1 第 8 条）。
- **同路由 `:param` 切换与实例复用**：Amis `setActivePage`（`store/app.ts:150-159`）在 **`activePage.id` 相同时直接 return，仅在传入 `params` 时更新 `activePage.params`**；页面渲染 key 为 `` `${store.activePage?.id}-${store.schemaKey}` ``（`App.tsx:533`），`schemaKey` 只在 `page.schema` 赋值或 `fetchSchema` 成功时刷新为时间戳（`store/app.ts:202`、`packages/amis-core/src/store/service.ts:474`）。**即 `/orders/:id` 从 `1` 切到 `2` 且路由项 id 相同时，Amis 默认也不重挂页面、不因参数变化自动重拉 `schemaApi`**。
  - 因此 Pro 要求的「`/orders/1` 与 `/orders/2` 独立详情实例/页签、按参数隔离缓存 Schema」是**面向后台并行详情页的显式增强策略**，需声明哪些参数参与实例与 Schema 身份，不能宣称 Amis 原生如此；`NAV-03`（延迟第一个远程 Schema 响应、最终只见订单 2）落地时也须保证参数变化确实触发新请求并按请求序号丢弃迟到响应（若沿用同 `apiKey` 不重拉，该场景不会产生第二次请求）。
- **`reload` 与 `document.title`**：Amis `App.reload`（`App.tsx:244-289`）同样只在 `isEffectiveApi(api)` 时重拉顶层 `api`（`fetchInitData` → `setPages` → `updateActivePage`），**无 `api` 时不重拉当前页 `schemaApi`**；所以 Pro「不改已有 `reload` 含义、区分刷新菜单/重取当前 Schema/重载业务数据」与 Amis 兼容。Amis `setActivePage` 会写 `document.title = page.label`（`store/app.ts:196-198`），而 Vamis `App.vue` 当前不写 `document.title`——Pro「嵌入页不改宿主标题」在 Vamis 现状天然满足，后续若补 title 同步须只在非嵌入模式启用。

## 4. 架构

- [`layout/App.vue`](../../../../packages/vamis/src/renderers/layout/App.vue)：nav/flat/current/schemaStore/slots 与 hash 读写。
- [`app.ts`](../../../../packages/vamis-core/src/utils/app.ts)：`appNav`/`appNavKind`/`appFlat`/`appMatchRoute`（静态段与必填 `:param`）/`appDefaultPage`（首个无参非 404 页）/`appNotFoundPage`（`isDefault` 页）/`appSlot`。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：页面 schema。
- 企业生成入口 [`vamis-pro`](../../../../packages/vamis-pro/src/layouts/admin.ts)（私有生成期包）：`createAdminApp` 只产出普通 `{ type: 'app', brandName, pages: [{ label, url, schema }] }`，首个普通页为首页，`isDefaultPage` 仅作 404；当前骨架只生成非空、唯一、静态路径（正则 `^(?:\/[\w-]+)+$`），参数页/菜单分组/外链直接用现有 App 能力。运行时渲染器**不得** import `@maxid-open/vamis-pro`；AI 多页清单候选 `UiApplication` 尚未加入 `lcdp.ir/v1`，须先对齐 LCDP 再编译到现有 App 页面与 widget 树，不能把未实现 kind 送运行时后以占位页冒充成功（[AI 规范 §5.2](../../../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)、[Pro 规范 §6](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)）。

## 5. 样式

- app 边框/侧栏/品牌/内容；token；无 `<style>`；窄屏/深色单独核。
- Pro 目标外框约束（Pro §4.2/§4.6，未验收）：默认桌面 1440px 与窄屏 375px 检查；窄屏侧栏改可收起抽屉、关闭后焦点回到触发按钮；侧栏折叠（`collapsibleSidebar` 默认关闭，仅显式开启生效）、多页签、缓存等可选能力未过隔离验收前默认不开启；嵌入页不改宿主 `document.title`、不重复渲染宿主导航。

## 6. 缺口

- **视觉与 Amis 对齐缺口**：Amis Layout/AsideNav 像素皮肤（当前自定义 shadcn 壳）、SVG logo、`themeCss` 全局、深色 / 窄屏皮肤差。Amis 基础路由 / API 主路径已接。
- **Pro-01b（S3）/ Pro-03 企业能力缺口（Pro-01a 导航分域/守卫/参数级 Schema 隔离/嵌入位置接口/App 页 `definitions` 与 01b 的 `API-01` 协议 fetcher 适配、`ACL-01` 缓存身份分区失效已交付；以下余项仍未接，不得写成已具备）**：默认 `defaultFetcher` 保持 Amis 宽松语义（企业后端须注入 `createProtocolFetcher` 或自定义 `env.fetcher` 才启用严格协议）、宿主侧前置访问权/菜单权限投影协议（非 fetcher 单独完成）、S3 隔离数据订单中心参考应用的双入口外壳/移动抽屉/双语/深浅色体验验收与 `api.md` 写幂等、AI 隔离预览项，以及多列表独立分页分区键与返回滚动恢复、多来源脏页签统一一次确认、非 App 边界的局部 `definitions` 与 `$ref` 静态循环检查、多页签 Scope/注册表隔离（见 [数据域](../../concepts/datascope-and-datachain.md)）与 App Layout/AsideNav 像素壳。

## 7. 验收

- 已接主路径：路由 / 参数 / schemaApi / api / redirect / rewrite / 404（`isDefaultPage` 仅 404）/ 面包屑 / slots；SDK + 浏览器 Vamis 活示例与 Amis 注入运行时对照（`app-routing-ui.test.ts`）；未接 Layout 像素 / SVG logo 不误标。Pro-01a 改动通用 App 时须保留原有无 hash 首页、隐藏页可路由、重定向和 `_replace=1` 行为（Pro §7.1）。

### 验收清单（文档核对 + 实测：15 / 15）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

### 企业后台组合目标验收（Pro-01a / Pro-03；已交付项打勾并附证据，未交付项保持未勾）

以下用例是通用 App / core 能力门槛，须先在所属模块补失败测试再改实现（Pro §7.1 01a），未通过前 Pro/AI 生成器不得启用依赖它们的场景：

- [x] `NAV-01`：从 `/index.html?lang=en#/orders?status=pending&page=2` 打开，首个列表请求携带正确筛选 `status` 与 `page=2` 且只发一次；进详情返回后列表恢复第 2 页；外层 `lang` 不变且不进入列表请求。宿主路由版本执行相同流程，嵌入实例不另写 hash。组合内内层 CRUD `syncLocation` 与 Tabs `hash` 已关闭。
- [x] `NAV-02`：编辑未保存时分别点菜单、面包屑、同窗外链与浏览器后退——取消保持草稿且目标请求为零，确认只切换一次；连续点击、重定向、`popstate` 与 `hashchange` 同时触发不重复确认；真实浏览器验证撤销回退后仍可继续前进/后退；强制登出/撤权不被草稿取消拦截。
- [x] `NAV-03`：从 `/orders/1` 快速跳到 `/orders/2`（延迟第一个远程 Schema 响应），最终只见订单 2；刷新当前 Schema 请求次数 +1 而菜单请求不变；仅翻页不重新请求 Schema；含参数祖先面包屑链接不含字面量 `:id`；不同页同名 `$ref` 不串用（前置见 [Definitions](../../types/definitions.md)）。落地口径（Pro-01a）：全部路由 `:param` 参与实例与远程 Schema 身份（`routeSchemaKey` / `activePageKey`），query 分页参数不参与；迟到响应按 `serial` 丢弃；「刷新当前 Schema」走独立 `refreshSchema`/`reloadSchema`（含 `doAction`），不复用 `App.reload`。
- [x] 嵌入路由隔离：宿主传入路由上下文后，`App` 不读写全局 `window.location.hash`、不调用全局 `updateLocation`（不能仅靠当前只管 query 合并的 `env.parseLocation: false`）；预览/同屏多实例内存导航互不影响。（宿主模式条件为 `env.location` 或 `env.watchRouteChange`；预览 `inDocPreview` 既有 DOM 隔离保留，同屏多实例已用独立 `env.location` + `watchRouteChange` 验证互不干扰。）
- [x] 缓存身份隔离与失效（`ACL-01`）：切换用户/租户或撤权后请求相同 URL 不复用前一身份响应；登出/撤权先使在途旧请求失效再清空缓存与草稿；迟到响应与迟到错误提示不回写新页面；未启用未隔离的数字 `cache`。（Pro-01b S2 已交付 `utils/cache-scope.ts` + `requestApi` 分区 `epoch` 缓存 + App 两阶段重置清 Schema/远端菜单/根域草稿与新菜单移除当前页自动选首个有权页；证据：`packages/vamis-core/__tests__/cache-isolation.test.ts`、`packages/vamis-sdk/__tests__/acl-01-cache-ui.test.ts`。）

> Pro-01a 验收证据（2026-12-26）：单测/SDK 组合测试见 `packages/vamis-core/__tests__/app-location.test.ts`（8 项）与 `packages/vamis-sdk/__tests__/app-pro-navigation-ui.test.ts`（9 项）；另在隔离 worktree 用生产构建 `sdk.js`/`sdk.css` + Playwright Chromium 在随机端口实测深链 `#/...?status=pending&page=2`、外层 `?lang=en` 保留、首次列表仅 1 次请求、原生 `history.back()` 恢复第 2 页、脏表单菜单/后退取消与确认、`history.length` 回退不变、后续前进后退正常。Amis `?page=` 对照（`compare`）与 `components/app` 双站文档页截图未跑（5173/8888 端口被并行任务及 `amis-r` 占用，未抢占）。`ACL-01` 属于 Pro-01b，不在本阶段标过。

## 8. 后续

1. Amis 基础路由 / `schemaApi` / redirect / rewrite 主路径已在组件内收口，视觉与像素余项按组件双站对照推进。
2. Pro-01a（导航与离开保护、参数级 Schema/实例隔离、嵌入位置接口、页面级 `definitions`）已交付；下一步进入 **Pro-01b**（隔离 Mock 数据与双入口订单中心参考应用、`API-01` 宿主请求协议适配与 HTTP/错误分类、`ACL-01` 缓存身份分区与失效、侧栏折叠/移动抽屉/窄屏/双语/深浅色验收），01a 与 01b 均通过后才开放 Pro-01c（`approve` 写操作与 `WRITE-01`）。在 01b 完成前，受保护的远程 Schema/列表接口继续禁用 `requestApi` 数字 `cache`，多页签保活仍保持默认关闭。

## 订单中心参考模板与宿主运行方式（Pro-01b S3，只读）

- 订单示例配方（示例目录 `playground/src/examples/pro/order-center.ts`，已移出 `vamis-pro/src` 与根导出；通用布局 `createAdminApp` 与 `compileResourcePage` 仍由 `@maxid-open/vamis-pro` 导出）：`createOrderCenterApp({ locale, role, listUrl = '/api/orders', perPage = 2, menuUrl })` 返回普通 `app.pages` JSON（`/dashboard`、`/orders`、`/admin-report`、`/404`；`menuUrl` 可指向宿主菜单接口拉取按角色裁剪的 `pages`）。`createOrderCenterMock({ locale })`（Mock 实现已移出 `vamis-pro/src`，位于 `playground/src/pro/server/order-center.ts`；测试使用 `vamis-pro/test-fixtures/order-center-mock.ts` 夹具入口）是纯内存 Mock（不直接 fetch、不启定时器），通过宿主 transport 适配给 `createProtocolFetcher` 后注入 `env.fetcher`。
- 运行：交付前将生成结果 `JSON.stringify` 再 `JSON.parse`；独立运行用 `VamisRoot`（带 `<OverlayHost>` 默认 slot，同官方 `VamisApp`）或 `vamis.embed` 挂载，宿主把运行时 `env.locale` 同步设为模板 `locale`；App 提供可选外壳开关 `collapsibleSidebar`（Vamis 扩展字段，**默认 `false`**：不渲染折叠按钮栏/移动触发条、不加侧栏假圆图标、保持原 App 布局与网格/窄屏堆叠类）；显式设 `collapsibleSidebar: true` 才启用桌面侧栏折叠与窄屏 off-canvas 抽屉（Esc / 关闭钮 / 点选菜单关闭并把焦点还给触发按钮，样式在 `vamis-ui/styles.css` 且全部走主题 token，不引入硬编码色值）。`canViewAdminReport` 作为宿主注入根数据的权限投影标志，App 切身份重置时会保留该基线键、清除页面草稿键。

---

返回 [组件设计索引](../README.md)
