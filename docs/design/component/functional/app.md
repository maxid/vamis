# App 多页应用 · `app` 设计

> 状态：**进行中 85%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/app) · Amis：`/zh-CN/components/app`
> 盘点日期：2026-11-18（2026-12-26 按 [Vamis Pro 规范](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)与 [AI 生成规范](../../../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)复核导航、缓存与生成边界）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

App 是 Amis 多页外壳的通用渲染器：已接 `pages`/分组、schema/schemaApi/link、api 拉 pages、相对 url / 生成路径、`:param` 参数路由、hash 路由（`#/path` + hashchange/popstate）、redirect/rewrite、404/isDefaultPage、面包屑、brand/logo/slots、init/reload/setValue（证据：`app-routing-ui.test.ts` 与既有双站验证）。`isDefaultPage` 在现有 App 里只表示 **404**，不是首页（`app.ts` `appNotFoundPage` / `appDefaultPage`）。

企业后台（Vamis Pro / AI 多页应用）**直接复用 `app.pages` 或单页 Schema**，不覆盖 `app`、不新增 `pro-layout`/`pro-app` 渲染器，也不在交付物运行时依赖 `@maxid-open/vamis-pro`。App 自身的基础路由已接，但面向企业后台的「位置契约与查询分域、离开确认提交顺序、缓存身份隔离、嵌入路由适配」仍是 **Pro-01a / Pro-03 目标缺口**（见 §1 第 8–11 条与 §6），不能因为 Pro-00 骨架可序列化就写成已具备。视觉与像素余项仍为：Amis Layout/AsideNav 像素皮肤（自定义 shadcn 壳，差异表）、SVG logo、`themeCss` 全局、`keepPageHistory`（Amis 6.13 无字段）。

## 1. 边界与优先级（先读）

1. **路由**：`appRoutes`/`appMatchRoute` 匹配 hash `#/path` 与 pathname（静态段与必填 `:param`）；无 hash 回退首个普通页；显式未知 hash → isDefaultPage 或「页面不存在」。隐藏菜单只影响导航展示，不等于禁止访问。
2. **页面**：schema 内嵌 / schemaApi（post `_replace=1`，请求态 / 错态）/ rewrite（地址不变）/ redirect（更新 hash，外链 jumpTo，链式防环）；link 外链 blank。
3. **远程 pages**：`api` 拉 `data.pages`，成功替换页面树；加载中保留本地；支持 replaceText/envOverwrite。`reload`（`reloadApp`）当前只重拉顶层菜单 `api`（可合并 `extra` 到 `data`），**不等于刷新当前页 Schema 或业务列表**。
4. **导航**：appNav/appFlat 展平 pages，group 只作标题；visible false / 参数路由隐藏；icon IconMark；当前 active 按 matchedPath。
5. **面包屑 / 槽位**：AppBcn 默认显示；brand/logo/header/asideBefore/asideAfter/footer。
6. **事件 / 动作**：init、reload、setValue；scope 注册 + defineExpose。
7. **包边界**：无 `<style>`、无组件内 fetch（统一 requestApi）；app token。
8. **单一导航所有者与两种交付方式（Pro §2.2 目标，嵌入路由隔离未闭环）**：
   - **独立运行**：交付 `app.pages` + 业务词包，由 `VamisRoot` 或 `vamis.embed` 挂载；App 管理 `#/…` 并生成菜单/面包屑/正文，宿主提供 `env`、资源绑定与身份上下文，**不再挂第二个路由器**；一个浏览器窗口只允许一个实例写全局 hash。
   - **已有 Vue 后台**：宿主路由器拥有 URL、登录、菜单、页签与离开确认；消费 `compileResourcePage` 单页结果或把 `app.pages` 页面挂到宿主路由出口，不用隐藏 App 菜单假装嵌入。预览与同屏多实例默认用不写浏览器历史的内存导航。
   - **现状缺口（已核代码）**：`env.parseLocation: false` 当前只控制 `VamisRoot.vue` 是否把 `location.search` 合入根数据域（`VamisRoot.vue` `parseLocation === false ? {} : parseSearch()`），**`App.vue` 并不读取 `parseLocation`**，`readLocation` / `setRouteHash` 仍直接读写全局 `window.location.hash`。因此在 App 支持宿主位置上下文与「不读写全局地址」模式（§4.4 位置契约）落地前，嵌入 Vue 后台仅靠 `env.parseLocation: false` **不能**阻止 App 改写全局地址；Pro/AI 生成器在嵌入模式下未确认宿主路由适配前必须拒绝启用依赖全局路由的功能（Pro-01a）。Amis 对应的现成位置抽象（`env.isCurrentUrl` / `env.updateLocation` / `env.watchRouteChange` / 注入 `location`）已核对见 §3.1。
9. **位置与查询分域（Pro §4.4 目标，`params`/`query` 分离未接）**：现状 `App.vue` `readLocation` / `setRouteHash` / `navigateRoute` 都用 `.split('?')[0]` 丢掉 `?` 后查询，只向页面注入路径 `:param`（`params`）。目标「已提交位置」包含稳定路由 ID、实际路径、已解码 `params`、按页面声明解析的白名单 `query` 与历史条目标识；独立模式从 `#/orders?status=pending&page=2` 取查询，外层 `?lang=en` 归宿主、不并入订单筛选；`params` 与 `query` 分域，`query` 不能覆盖主键、身份、权限或请求地址，不把草稿/敏感值写入地址。列表只同步白名单 `page`、`perPage` 与声明筛选项：非法页码回退 1、每页条数限于声明选项、首次先还原再请求、筛选变化回第 1 页并 `replace`、进详情 `push`、返回恢复筛选/页码/滚动，多列表按稳定列表 ID 分区。接入前必须禁用内层 CRUD 自写 `syncLocation` 与内层 Tabs 的 `hash`（见 [CRUD](../display/crud.md)、[Tabs](../layout/tabs.md)）。
10. **离开确认与导航提交（Pro §4.4 目标，未接）**：现状 `createDefaultEnv` 的 `blockRouting` 包装只拦非新窗口的 `env.jumpTo`，**不拦 `env.updateLocation`**（`types.ts` 注释提及 `updateLocation` 与实现不符，属已知注释/实现差异）；且 `env.updateLocation` 返回 `void` 并同步 `pushState`/`replaceState`，`App.setRouteHash` 调用后**立即**设置本地 `loc.value`，不等待确认。目标顺序为：解析目标 → 检查访问权 → 收集脏表单/页签阻塞项并合并一次确认 → 允许后才提交历史与本地位置、高亮和目标请求；取消则 URL、当前页、焦点、草稿与请求次数均不变。确认期间只允许一个在途导航；处理 `popstate`/`hashchange` 按历史条目标识去重，取消后恢复上一条已提交位置且不新增历史或重复确认；整页卸载用原生 `beforeunload`，卸载注销订阅/阻塞器；强制登出/权限撤销优先于草稿提示（`NAV-02`）。
11. **缓存隔离、实例键与竞态（Pro §4.5 目标，未接）**：现状 `App.vue` `schemaStore` 以 `route.path`（模板路径）为键、按未展开 `schemaApi` 序列化判断是否复用，实例键为路由键 + Schema 版本——不同路由来回切换会重建，同一 `/orders/:id` 从 `1` 切到 `2` 可能沿用旧实例/远程 Schema。目标：
    - 缓存分区由应用实例、租户、用户与权限修订共同确定（键只含非敏感标识）；登出/切租户/撤权先使旧请求失效再清空页签、数据、Schema 与草稿。
    - 远程 Schema 键包含页面 ID、实际路径参数、影响结构的声明 `query`、资源/模板修订与有效请求标识；语言/移动端/宿主 `replaceText` 环境须区分或只缓存原始 Schema 后重新处理；列表翻页不重取布局。
    - 页签/实例默认只保留当前页；显式启用时按路由 ID、主键参数和声明参与身份的 `query` 区分（`/orders/1` 与 `/orders/2` 两个实例，`?page=1` 与 `?page=2` 同一列表）；Schema 修订改变先处理脏数据再重建实例、不新增同名页签。
    - 区分「刷新菜单 / 重新获取当前 Schema / 重新加载业务数据」三个意图，不改写现有 `reload` 含义；切页/刷新/关闭撤销可取消请求，不可取消时按分区+目标键+请求序号丢弃迟到结果（含错误提示）；失败可重试且不当作成功缓存。
    - 受保护的菜单、远程 Schema 与业务接口在具备身份隔离与失效能力前**禁止启用 `requestApi` 数字 `cache`**（模块级缓存只按 method/url/data 命中，见 [API 类型](../../types/api.md)）。局部 `definitions` 覆盖与多页签 Scope 隔离的前置约束分别见 [Definitions](../../types/definitions.md)、[数据域](../../concepts/datascope-and-datachain.md)。

### 边界用例

- 空 pages/分组/多页/缺 schema/link/visible false
- 默认页（首个无参普通页）/404（`isDefaultPage`）/参数页 `/orders/:id` 之间切换/当前 key 失效
- brand/logo/slots/窄屏/深色
- hash 路由/api/redirect/rewrite；hash 内查询 `#/orders?status=…` 与外层 `?lang=…` 分离（目标 Pro-01a）

### 优先级

1. 导航/页面与访问边界；2. 默认/404 与路由参数/查询正确性；3. 离开保护与缓存身份隔离（企业场景）；4. slots/brand；5. 路由/API 与像素皮肤。

## 2. 复杂度

- 等级：**L 重**（Amis 582 行；Vamis 95 行）；依赖 page/nav/service。
- 风险：页面切换/默认页/路由缺口。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| pages/分组 | 导航 | 已接（生成 /page-N；visible / 参数路由隐藏） |
| schema/schemaApi/link | 页面 | 已接；schemaApi 远程 + envOverwrite/replaceText |
| api 拉 pages | 远程页面树 | 已接（data.pages；加载 / 错误） |
| hash 路由 / :param | 路由 | 已接 #/path、hashchange/popstate、params 注入；文档预览多 App 隔离 |
| redirect / rewrite | 路由 | 已接；链防环；rewrite 地址不变 |
| isDefaultPage/404 | 默认 | 已接；无 hash 回退首页（差异表） |
| breadcrumb | 导航 | 已接 showBreadcrumb / showFullBreadcrumbPath / showBreadcrumbHomePath |
| icon / logo / slots | 外观 | icon IconMark；logo URL；slots 已接；SVG logo 未接 |
| init / reload / setValue | 事件动作 | 已接；`reload` 重拉顶层菜单 `api`（不刷新当前页 Schema / 列表）；scope 注册 + defineExpose |
| 位置 `params`/`query` 分域与离开守卫 | 企业导航目标 | **Pro-01a 未接**：现状丢 `?` 后查询、`updateLocation` 后立即改本地 `loc`；目标见 §1 第 9–10 条与 `NAV-01`/`NAV-02` |
| 缓存分区与 Schema 实例键 | 多页/多实例缓存目标 | **Pro-01a 未接**：`schemaStore` 按 `route.path` 键与未展开 `schemaApi` 复用；目标见 §1 第 11 条与 `NAV-03`/`ACL-01` |

### 3.1 Amis 6.13.0 源码核对（`../amis` commit `43a33ee06`）与差异归属

以下均已对照 Amis 源码/文档原文，用来区分「Vamis 未对齐」「Pro 刻意增强」与「宿主接入协议」，避免把 Pro 的目标约束误当成 Amis 现有行为：

- **`isDefaultPage` 与 404**：Amis 确认是**路由未命中时的回退/404 页**（`packages/amis-core/src/store/app.ts:241-247`：无 `isCurrentUrl` 命中时才找首个 `isDefaultPage` 页，仍无则 `activePage = null`；`packages/amis/src/renderers/App.tsx:539-542` 在 `!store.activePage` 时渲染 `<NotFound>页面不存在</NotFound>`；官方文档 `docs/zh-CN/components/app.md:70` 明确「当你需要自定义 404 页面的时候有用…只有第一个才会有用」）。Vamis 的 `appNotFoundPage` / `appDefaultPage` 与该语义一致，Pro `createAdminApp`「首个普通页作首页、`isDefaultPage` 仅作 404」也与 Amis 一致。
- **位置读取、匹配、监听与写入（Amis 现成的宿主抽象）**：Amis `App` **不在组件内部直接读写 `window.location.hash`**：匹配走 **`env.isCurrentUrl(item.path, item)`**（`store/app.ts:225`，宿主 env 实现可返回 `boolean | { params }`；默认实现 `packages/amis-core/src/factory.tsx:516-538` 用 `window.location.pathname`/`search` 匹配，不含 hash 路由逻辑，hash 支持靠宿主 env 覆盖）；路由变化监听走 **`env.watchRouteChange`**（`App.tsx:198-206`）与注入的 **`props.location`**（`App.tsx:230-236`；`packages/amis-core/src/Root.tsx:23,119` 的 `RootRenderProps.location` 沿渲染树传入）；跳转走 `env.jumpTo` / 宿主 `updateLocation`。`pageData` 只注入 `{ params: activePage?.params || {} }`（`store/app.ts:64-68`）。
  - **对 Pro 嵌入决策的含义**：Amis 在嵌入时隔离宿主路由靠的就是覆盖 `env.isCurrentUrl` / `env.updateLocation` / `env.watchRouteChange` 并传入 `location`，**而不是 `parseLocation`**。Vamis `App.vue` 目前没有调用 `env.isCurrentUrl`/`env.watchRouteChange`（自写 `appMatchRoute` + `window.location.hash`），因此 Pro 嵌入落地的首选路径是**让 Vamis `App` 接回这些 Amis 式 `env` 位置接口（或把 Pro §4.4 位置契约适配到它们）**，而不是改 `env.parseLocation` 的既有语义。`app.md` §1 第 8 条的缺口判断不变。
- **同路由 `:param` 切换与实例复用**：Amis `setActivePage`（`store/app.ts:150-159`）在 **`activePage.id` 相同时直接 return，仅在传入 `params` 时更新 `activePage.params`**；页面渲染 key 为 `` `${store.activePage?.id}-${store.schemaKey}` ``（`App.tsx:533`），`schemaKey` 只在 `page.schema` 赋值或 `fetchSchema` 成功时刷新为时间戳（`store/app.ts:202`、`packages/amis-core/src/store/service.ts:474`）。**即 `/orders/:id` 从 `1` 切到 `2` 且路由项 id 相同时，Amis 默认也不重挂页面、不因参数变化自动重拉 `schemaApi`**。
  - 因此 Pro 要求的「`/orders/1` 与 `/orders/2` 独立详情实例/页签、按参数隔离缓存 Schema」是**面向后台并行详情页的显式增强策略**，需声明哪些参数参与实例与 Schema 身份，不能宣称 Amis 原生如此；`NAV-03`（延迟第一个远程 Schema 响应、最终只见订单 2）落地时也须保证参数变化确实触发新请求并按请求序号丢弃迟到响应（若沿用同 `apiKey` 不重拉，该场景不会产生第二次请求）。
- **`reload` 与 `document.title`**：Amis `App.reload`（`App.tsx:244-289`）同样只在 `isEffectiveApi(api)` 时重拉顶层 `api`（`fetchInitData` → `setPages` → `updateActivePage`），**无 `api` 时不重拉当前页 `schemaApi`**；所以 Pro「不改已有 `reload` 含义、区分刷新菜单/重取当前 Schema/重载业务数据」与 Amis 兼容。Amis `setActivePage` 会写 `document.title = page.label`（`store/app.ts:196-198`），而 Vamis `App.vue` 当前不写 `document.title`——Pro「嵌入页不改宿主标题」在 Vamis 现状天然满足，后续若补 title 同步须只在非嵌入模式启用。

## 4. 架构

- [`layout/App.vue`](../../../../packages/vamis/src/renderers/layout/App.vue)：nav/flat/current/schemaStore/slots 与 hash 读写。
- [`app.ts`](../../../../packages/vamis-core/src/utils/app.ts)：`appNav`/`appFlat`/`appMatchRoute`（静态段与必填 `:param`）/`appDefaultPage`（首个无参非 404 页）/`appNotFoundPage`（`isDefault` 页）/`appSlot`。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：页面 schema。
- 企业生成入口 [`vamis-pro`](../../../../packages/vamis-pro/src/layouts/admin.ts)（私有生成期包）：`createAdminApp` 只产出普通 `{ type: 'app', brandName, pages: [{ label, url, schema }] }`，首个普通页为首页，`isDefaultPage` 仅作 404；当前骨架只生成非空、唯一、静态路径（正则 `^(?:\/[\w-]+)+$`），参数页/菜单分组/外链直接用现有 App 能力。运行时渲染器**不得** import `@maxid-open/vamis-pro`；AI 多页清单候选 `UiApplication` 尚未加入 `lcdp.ir/v1`，须先对齐 LCDP 再编译到现有 App 页面与 widget 树，不能把未实现 kind 送运行时后以占位页冒充成功（[AI 规范 §5.2](../../../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)、[Pro 规范 §6](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)）。

## 5. 样式

- app 边框/侧栏/品牌/内容；token；无 `<style>`；窄屏/深色单独核。
- Pro 目标外框约束（Pro §4.2/§4.6，未验收）：默认桌面 1440px 与窄屏 375px 检查；窄屏侧栏改可收起抽屉、关闭后焦点回到触发按钮；侧栏折叠、多页签、缓存等可选能力未过隔离验收前默认不开启；嵌入页不改宿主 `document.title`、不重复渲染宿主导航。

## 6. 缺口

- **视觉与 Amis 对齐缺口**：Amis Layout/AsideNav 像素皮肤（当前自定义 shadcn 壳）、SVG logo、`themeCss` 全局、深色 / 窄屏皮肤差。Amis 基础路由 / API 主路径已接。
- **Pro-01a / Pro-03 企业能力缺口（不得用「路由已收口」掩盖）**：hash 内 `query` 解析与白名单同步、外层查询与内层 Tabs/CRUD 自写 URL 隔离、异步离开守卫先于 `loc` 提交与 `popstate` 回退去重、宿主路由上下文接入（当前 `App.vue` 不读 `env.parseLocation`）、按身份/租户/权限修订分区的 Schema 与实例缓存、`/orders/:id` 参数切换隔离与迟到请求丢弃、局部 `definitions` 覆盖、多页签 Scope/注册表隔离（后两项见 [Definitions](../../types/definitions.md) 与 [数据域](../../concepts/datascope-and-datachain.md)）。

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

### 企业后台组合目标验收（Pro-01a / Pro-03，目标能力，未实现前全部保持未勾）

以下用例是通用 App / core 能力门槛，须先在所属模块补失败测试再改实现（Pro §7.1 01a），未通过前 Pro/AI 生成器不得启用依赖它们的场景：

- [ ] `NAV-01`：从 `/index.html?lang=en#/orders?status=pending&page=2` 打开，首个列表请求携带正确筛选 `status` 与 `page=2` 且只发一次；进详情返回后列表恢复第 2 页；外层 `lang` 不变且不进入列表请求。宿主路由版本执行相同流程，嵌入实例不另写 hash。组合内内层 CRUD `syncLocation` 与 Tabs `hash` 已关闭。
- [ ] `NAV-02`：编辑未保存时分别点菜单、面包屑、同窗外链与浏览器后退——取消保持草稿且目标请求为零，确认只切换一次；连续点击、重定向、`popstate` 与 `hashchange` 同时触发不重复确认；真实浏览器验证撤销回退后仍可继续前进/后退；强制登出/撤权不被草稿取消拦截。
- [ ] `NAV-03`：从 `/orders/1` 快速跳到 `/orders/2`（延迟第一个远程 Schema 响应），最终只见订单 2；刷新当前 Schema 请求次数 +1 而菜单请求不变；仅翻页不重新请求 Schema；含参数祖先面包屑链接不含字面量 `:id`；不同页同名 `$ref` 不串用（前置见 [Definitions](../../types/definitions.md)）。落地注意（§3.1 已核 Amis）：Amis 默认同 `activePage.id` 不重挂也不因 `params` 变化重拉 `schemaApi`，因此实现前须先明确「哪些 `params` 参与远程 Schema 身份/实例身份」，保证参数变化确实发起新请求（不为内联 `schema` 页多刷），再按请求序号丢弃迟到响应；「刷新当前 Schema」走独立动作意图、不复用 `App.reload`。
- [ ] 嵌入路由隔离：宿主传入路由上下文后，`App` 不读写全局 `window.location.hash`、不调用全局 `updateLocation`（不能仅靠当前只管 query 合并的 `env.parseLocation: false`）；预览/同屏多实例内存导航互不影响。
- [ ] 缓存身份隔离与失效（`ACL-01` 前置）：切换用户/租户或撤权后请求相同 URL 不复用前一身份响应；登出/撤权先使在途旧请求失效再清空缓存与草稿；迟到响应与迟到错误提示不回写新页面；未启用未隔离的数字 `cache`。

## 8. 后续

1. Amis 基础路由 / `schemaApi` / redirect / rewrite 主路径已在组件内收口，视觉与像素余项按组件双站对照推进。
2. 企业后台通用能力按 Pro-01a 顺序先补导航与离开保护（core / App / CRUD，配合 `NAV-01`～`NAV-03`），再补缓存身份隔离与嵌入路由适配；通过前 Vamis Pro 保持只读骨架（Pro-00）定位，不扩大生成范围。

---

返回 [组件设计索引](../README.md)
