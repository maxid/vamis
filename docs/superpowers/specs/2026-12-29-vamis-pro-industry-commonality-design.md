# Vamis Pro 业界共性能力提取与演进设计规划

- 版本：1.6
- 日期：2026-12-29
- 模块：vamis-pro（业界 Pro 类产品共性能力提取、现状缺口与 vamis-pro 演进设计规划）
- 状态：实现中

> **交付性质与方向说明**：本文件为**纯设计规划**（未实现 `vamis-pro` 新特性代码，`状态: 待实现`），实施须按 §7 分批经用户授权后启动。
>
> **方向修订记录**：本文件取代同日未提交的草稿《Vamis Pro 对标 Ant Design Pro Components 缺失特性分析与设计规划》（`2026-12-29-vamis-pro-procomponents-gap-design.md`，已删除、从未入库）。用户明确指出目标**不是对标 Ant Design Pro Components 单个组件库的参数与组件命名**，而是**提取业界 Pro 类产品共有的能力本质，且不破坏 Vamis 自身设计原则**。因此本版做了三项根本调整：
> 1. **证据源从单一竞品改为四个不同流派的一手官方文档交叉验证**（CRUD 资源框架 Refine、Vue 企业框架 Vben Admin、应用工程平台 Umi Max / Ant Design Pro 运行时、后端 RBAC 全栈模板 RuoYi），只有 ≥3 个流派共有的能力本质才进入共性内核；单家私有参数名、组件名、构建机制不进入 Vamis 契约。
> 2. **废弃上一版模仿竞品的词汇设计**：不再设计 Ant 式 `valueType`（`money`/`digit`/`formSet` 等）第二套字段类型枚举，不再设计 `layoutType: ModalForm/DrawerForm/...` 八形态竞品枚举，不引入 React `request` 函数 props 或 `actionRef` 概念，也不新增一批模仿竞品的运行时 `pro-*` 组件类型。字段直接沿用 Vamis/Amis 已注册的控件 `type`、`options`、`validations` 词表，优先扩展现有 4 个 `pro-*`（`pro-admin`/`pro-login`/`pro-page`/`pro-resource`）的输入契约与包根纯函数预置，编译产物为纯原生 Schema。
> 3. **把「不破坏 Vamis 设计原则」写成逐条可机器验收的硬约束**（§3 与 §8 自查门禁表），而非口号：Amis 字段语义不改写、后端无关且接口不猜测、纯函数确定性、函数不进 Schema、复用底座请求/状态内核不引第二引擎、单一导航所有者、token 皮肤与 i18n 纪律、默认悲观写与权限非授权边界、轨道 A/B 双轨与高码为主模板为辅。
> **v1.1 修订（2026-12-29，用户追加特性与自定义扩展通道）**：新增 **C9（§4.9）顶部页面加载进度条与左侧导航菜单转场**（核实顶部进度条主流高度为 **2px** 而非 1px：NProgress 官方默认 `.bar` `height: 2px`、Vben 5 `nprogress.css` 用 Tailwind `h-0.5`=2px、用户生产壳 `xdmp/web-shell` 未改高度即 2px，仅 RuoYi-Plus 自定义为 3px；菜单转场对齐 `web-shell` 实测的 `0.28s` 宽度轴、`:collapse-transition="false"` 单宽度驱动、280ms `is-expanding` 文字延迟显隐、`withoutAnimation` 程序化抑制与移动端 `translate3d` 抽屉）与 **C10（§4.10）业务自定义组件与行为扩展通道**（不另造第二套注册表，复用 `registerRenderer`、实例级 `:renderers`/`provideRendererScope` 与 E2 已交付的 Block `defineVamisBlock` 机制，明确表单 `type` 与列表展示列 `type` 的解耦映射优先级及设计器接入的真实边界）。同步补充 §5–§8 文件落点、探针 P-11/P-12、G-B/G-C/G-D 验收项与非目标。
>
> **v1.5 修订（2026-12-29，C9 实测收口回写）**：C9 已在 `/pro/demo` 真实 Chromium 复验中补齐可见性与单时间轴细节：① 内联 `pages` 前端路由 `pathname` 切换纳入壳进度白名单（`RendererEnv.onAppSchemaLoadingChange` 新增 `kind: 'route-nav'`，仅 `loc.value.path` 变化触发，纯 `query` 翻页/筛选不触发），进度控制器 `start({ immediate: true })` 跳过 `delayMs` 立即进入 `active` 并仍受 `minVisibleMs` 约束；② 进度条 CSS 改为 `active` 态立即满透明度 `opacity: 1`（`transition: none`，消除快速切页时容器 160ms 淡入未完成即被收束到 0.1 低透明度的问题），`finishing` 态先 `scaleX(1)` 铺满并保持满透明度 150ms 再做 `opacity 200ms` 淡出；③ 菜单文字/图标改为纯 CSS 单时间轴（不再用 JS `is-expanding` 计时器把文字压 0 满 280ms 后硬弹），展开 `opacity` 延迟 `0.35×durationMs` 用 `0.5×durationMs` 淡入防折行，收起立即 `opacity: 0`（`0s`）并同步过渡 `max-width`（`.vamis-app--motion` 内覆盖折叠 `display: none`，桌面 `@media (min-width: 1024px)` 隔离不影响移动抽屉 `transform`），折叠 `aside` 横向 `padding-inline` 过渡到 0 使图标中心精确对齐 64px 列中心；④ 演示站 `motion` 显式传 `page: 'fade'`（`pro-admin`/`app` 契约默认 `page: false` 不变），清理 `styles.css` 中重复的 C9 块。
>
> **v1.6 修订（2026-12-29，菜单转场模式与异步菜单/信封增量）**：用户明确「菜单转场」指进入业务子空间时侧栏切换为专属子菜单（`type='3'` 场景转场）而非折叠动画，并明确 `vamis` 必须业务无关、转场只由 `vamis-pro` 提供（`extend.type` 仅作业务条件）、菜单与页面 Schema 异步分离、`requestApi` 提供通用信封转换配置。已落地 `apiEnvelope`（`requestApi` + `protocol` 双通道通用映射）、通用 `pages[].hideInMenu`、 `pro-admin` 的 `menuApi`/`menuOptions`/`menuTransition` 与壳动作 `proReloadMenus`，并将 `/pro/demo` 菜单权限管理改为与左侧导航同源的生产级 RBAC，新增独立三段式异步演示 `/pro/scene-demo`。完整契约与证据见 [Vamis Pro 菜单转场模式与异步菜单实施计划](../plans/2026-12-29-vamis-pro-menu-transition-and-async-schema-plan.md)。
> **v1.2 修订（2026-12-29，现有 Pro 示例页对标竞品以验证可行性）**：采纳示例页保留在 `playground` 的结论，将现有 `/pro` 与 `/pro/demo` 的定位升级为「**竞品对标的活体可行性验证台 + 宣传橱窗**」，新增 §9：基于 Ant Design Pro 官方预览路由源码、Vben 官方演示工程路由源码与在线预览、Refine 官方 CRM 示例、RuoYi 官方演示四组一手清单做页面级对标；给出保留旧 URL 的目标演示信息架构、「`vamis` 原生 Schema 独立运行 / `vamis-pro` 内聚降本（可证伪量化）/ 宿主 Block 扩展兜底」三线验证模型、每页诚实的承载透明标签，以及 D-B1（不依赖未实现 Pro 特性、可立即实施先拿实测结论）→ D-B4 的分批路线与旧测试保护约束。本轮仍为纯设计规划，未改示例页代码。
> **v1.3 修订（2026-12-29，进入实施阶段）**：用户下达「将前面的交流成果编写实施计划，并开展实施」，授权 G-A～G-D、G-E（仅 E-1）、轨道 A（B0-1/B0-2 及探针发现的 Amis 原生底座缺口）与 D-B1～D-B4 实施；Pro-03/Pro-04/E-2 仍未授权、保持 `planned` 与未勾，`private: true` 不变，旧执行计划 Pro-02/03/04 不预勾。实施拆解与逐项证据 Checklist 见 [实施计划](../plans/2026-12-29-vamis-pro-commonality-and-benchmark-plan.md)。本版回填 P-01～P-15 全部探针实测结论（§6.2.1），并记录已完成的首批实施证据（G-A 轨道 B 纯编译核心、轨道 A 首轮底座补齐、D-B1 Mock 与配方第一批）；G-B～G-E 与 D-B1 剩余宿主集成正在分批推进，未验收项一律不预标完成。
> **v1.4 修订（2026-12-29，批次实施与实测验收回填）**：已完成 B0 探针 P-01～P-15、轨道 A（B0-1 CRUD 轮询、B0-2 `app` 菜单 `visibleOn`，及探针确认的 Amis 原生缺口 Form 校验失败滚动聚焦、CRUD 列 `fixed` sticky）、G-A～G-D 全部共性内聚、G-E 的 **E-1** 低码模板复用，以及示例对标 **D-B1～D-B4** 与三线验证；同步修复实施/浏览器目检发现的边界缺陷（命名 `accessExpr` 解包、mixed 分组/URL 合并规则保留、筛选继承编辑 `required`、弹窗内下拉 z-index、局部深色浮层 token 提前解析、偏好初值与无 api 消息、`input-tree` schema 重建丢远程值）。详细实测数字与证据见 §7.8、§9.8 与 [实测报告](../reports/2026-12-29-vamis-pro-commonality-benchmark-report.md)。**E-2（Pro-03/Pro-04）与 `oauth2-vendor-sdk-builtins` 仍未获单独授权未启动、保持 `planned` 与未勾**，旧执行计划 Pro-02/03/04 未预勾，`private: true` 不变，故规划总状态保留 `实现中`。

---

## 1. 对标样本：跨四个流派的一手官方证据

调研日期 2026-12-29。以下 4 个样本覆盖四种不同的「Pro」形态：纯 CRUD 抽象框架（无固定 UI 库绑定）、Vue 全家桶企业框架、React 工程平台（布局与插件运行时）、后端 RBAC 驱动的全栈管理模板。它们的技术栈、路由方案、组件库乃至服务端语言都不同，因此**三者及以上共有的能力**具有很强的跨行业共性证据力。

### S1. Refine（CRUD 资源与 Provider 解耦框架，React 系）

一手来源：
- [`<Refine>` Component 官方文档](https://refine.dev/core/docs/core/refine-component)
- [Data Provider 官方文档](https://refine.dev/core/docs/data/data-provider)

已核实原文事实：
- **资源（`resources`）是第一等公民**：一个 resource 代表 API 中的一个实体，声明四个标准动作入口 `list` / `create` / `edit` / `show`（支持参数路径如 `/posts/edit/:id` 或组件覆盖）；`meta` 携带 `label`（菜单显示名）、`icon`、`canDelete`（控制 CRUD 视图是否显示删除按钮）、`parent`（菜单与面包屑父子层级）、`hide`（菜单隐藏但资源可用）、`dataProviderName`（指定非默认数据源）与自定义 `filter` 默认参数；同一 `name` 可用不同 `identifier` 区分同接口不同上下文实例。
- **后端与基础设施全部走接口适配器（Provider）**：`dataProvider`（API 通信适配）、`authProvider`（登录/登出/身份校验）、`accessControlProvider`（权限判定，组件库的 List/Create/Edit/Show/Delete 按钮与 `Sider`/`useMenu` 菜单统一消费它，且支持返回拒绝原因 `reason` 用于提示）、`routerProvider`（位置/query 同步与导航）、`i18nProvider`、`notificationProvider`、`liveProvider`、`auditLogProvider`。核心层不直接绑死某一种 HTTP 库或后端协议。
- **标准数据方法契约**：必选 `getList({ resource, pagination, sorters, filters, meta }) => { data, total }`、`create({ resource, variables })`、`update({ resource, id, variables })`、`getOne({ resource, id })`、`deleteOne({ resource, id })`；可选批量 `getMany`/`createMany`/`updateMany`/`deleteMany`（未实现时由单条方法组合兜底）与 `custom`；错误统一扩展为 `HttpError`（`{ message, statusCode }`）。Provider 支持局部 spread 覆盖单个方法（`{ ...simpleRestProvider, update: customUpdate }`）而不必 fork 整个 provider。
- **通用 CRUD 行为策略**：`mutationMode` 默认 **`pessimistic`**（写请求成功后才执行跳转与 UI 更新；文档另提供 `optimistic` 与 `undoable` 选项，`undoableTimeout` 默认 5000ms）；`redirect` 默认成功回列表（可配 `afterCreate`/`afterEdit` 等跳详情或 `false` 不跳转）；`syncWithLocation`（列表分页/排序/筛选同步 URL query，支持手改 URL 恢复列表状态，默认 `false`）；`warnWhenUnsavedChanges`（未保存离开确认）；查询客户端默认 `keepPreviousData: true`（翻页加载期间保留上一份数据减少闪烁）、`refetchOnWindowFocus: false`；`liveMode`（`auto`/`manual`/`off`）控制实时事件到来时自动刷新或手动刷新或关闭订阅。

### S2. Vue Vben Admin（Vue 企业级应用框架）

一手来源：
- [权限 | Vben Admin 官方文档](https://doc.vben.pro/guide/in-depth/access.html)
- [配置（扩展偏好设置）| Vben Admin](https://doc.vben.pro/guide/essentials/settings.html)
- [缓存 | Vben Admin](https://doc.vben.pro/guide/essentials/cache.html)
- [状态管理（持久化白名单）| Vben Admin](https://doc.vben.pro/guide/essentials/stores.html)
- [路由和菜单 | Vben Admin](https://doc.vben.pro/guide/essentials/route.html)

已核实原文事实：
- **三种访问控制来源模式**（`preferences.app.accessMode`）：`'frontend'`（前端静态路由按角色 `authority` 过滤，文档明确缺点：角色改动需同步改前端，适合角色较固定系统）、`'backend'`（后端接口返回菜单树动态生成路由）、`'mixed'`（并行处理前端固定路由与后端动态菜单并合并，且文档说明**需同时满足前端路由权限与后端菜单要求**）。这是跨权限体系部署的重要共性：**权限菜单来源不应被写死成唯一模式**。
- **路由级权限与展示解耦的元数据**：`authority`（允许角色数组）；`menuVisibleWithForbidden: true`（**菜单保持可见，但禁止进入并跳 403 页**，用于让用户知道有该功能但当前无权——比单纯隐藏多一种产品选择）；`noBasicLayout`（无壳裸页，不带顶栏/侧栏）；`hideInMenu` / `hideInTab` / `hideInBreadcrumb` 分离；`hideSidebar`（临时隐藏侧栏但顶栏/标签/面包屑保留，**不修改也不持久化用户偏好设置**，子路由继承）。
- **按钮细粒度控制两个通用维度**：角色（`roles` 数组，如 `['super','admin']`）与权限码（`accessCodes` 字符串数组，由独立接口拉取），支持组件、指令与 API 三种消费方式，多码支持传入数组判定。
- **偏好设置（Preferences）作为白名单纯数据**：应用级偏好（布局、主题、语言 `locale`、`accessMode` 等）有默认值与覆盖合并；偏好面板支持**业务扩展自定义偏好项**，`label`/`placeholder`/`tip`/`options[].label` 直接写 i18n key 由面板自动翻译；持久化支持 `persist: { pick: [...] }` **字段白名单**，且原文明确「注入的处理逻辑属于运行时配置，不持久化」（函数不持久化）。
- **缓存存储驱动接口与容错**：存储接口统一异步封装、自动 JSON 序列化/反序列化、**数据损坏时自动清除并返回 `null`**，可按场景选 localStorage / sessionStorage / IndexedDB 驱动。状态管理中按 `pick` 持久化白名单键。

### S3. Umi Max / Ant Design Pro 运行时（布局与权限插件工程）

一手来源：
- [布局与菜单 | Umi 官方文档](https://umijs.org/docs/max/layout-menu)
- [权限（access 插件）| Umi 官方文档](https://umijs.org/docs/max/access)
- 补充背景证据：[Umi issue #6517](https://github.com/umijs/umi/issues/6517)（用户反馈调用 `refresh` 刷新权限后菜单已刷新，但当前所在路由未重新做权限判断，需整页 reload 才生效——典型的「只刷菜单忘刷当前页权限」工程缺陷）。

已核实原文事实：
- **布局从路由配置派生**：顶栏/侧栏菜单按路由配置（`name`/`icon`）自动生成；内置支持路由 403（`unAccessible` 可自定义组件）与 404（`noFound`）处理及 **ErrorBoundary（默认错误页，可自定义）**；支持 `logout`/`rightRender` 与 `initialState` 初始用户数据联动。
- **权限定义与路由解耦**：权限文件导出一个基于 `initialState` 的函数，返回「权限名 → 布尔值或数据判定函数」对象（如 `canUpdateFoo: role === 'admin'`、`canDeleteFoo: (foo) => foo.ownerId === userId`，说明**按钮级权限既有全局角色/权限码判断，也有按当前记录数据判断的需求**）；路由声明 `access: '权限名'`，无权限默认渲染 403；组件级用 `<Access accessible={...} fallback={...}>` 控制，支持传入 **`fallback`（无权限时的降级展示内容）而非只能隐藏**。
- **路由与壳区域显隐细分配置**：`hideInMenu`（自身与子项都隐藏于菜单）、`hideChildrenInMenu`（菜单隐藏子项但保留自身）、`hideInBreadcrumb`（面包屑隐藏）、`flatMenu`（自身隐藏、子菜单提升到同级展示）、外链 `target: '_blank'`；支持 `headerRender: false`/`footerRender: false`/`menuRender: false`/`menuHeaderRender: false` **按路由声明临时不渲染壳的局部区域**。菜单国际化 key 采用带命名空间的 `menu.<key>`（多级 `menu.<sub>.<key>`）映射并可用 `locale: false` 关闭，防止误翻普通业务值。

### S4. RuoYi（若依，后端 RBAC 与元数据 CRUD 全栈模板流派）

一手来源：
- [RuoYi 官网首页特性说明](https://ruoyi.vip/)（内置菜单/角色/用户/字典/参数等通用系统模块；在线配置表信息一键生成模块，包含增删改查/排序/导出/权限控制；内置完整权限架构）。
- [RuoYi-Vue 官方更新日志](https://doc.ruoyi.vip/ruoyi-vue/document/gxrz.html)（近期官方条目实证：「角色权限变更后刷新所有持有该角色的在线用户权限」「代码生成支持表单布局选项」「支持表格列显隐状态记忆」「代码生成子表支持日期/字典配置」「代码生成同步保留必填/类型选项」）。
- [RuoYi 常见问题（权限标识排查）](https://doc.ruoyi.vip/ruoyi/other/faq.html)（权限标识如 `system:config:view` 需菜单按钮权限配置与后端代码一致；数据权限控制可见数据范围）。
- [RuoYi 后台手册](https://doc.ruoyi.vip/ruoyi-vue/document/htsc.html)（目录涵盖参数验证、数据脱敏、操作日志、数据权限、代码生成、防重复提交、国际化支持等内建能力）。

已核实共性事实：
- **RBAC 角色-菜单-按钮权限标识一致性**：菜单权限、按钮权限标识与后端接口权限注解使用同一套权限标识字符串，角色权限变更后需要让在线用户权限生效（刷新权限而非残留旧权限）。
- **字段元数据（类型/字典/必填/长度/校验）驱动 CRUD 模块生成**：字段绑定字典类型后，查询区与表单自动生成对应字典下拉/回显标签，列表生成对应列与排序、导出按钮、增删改查接口和权限控制；支持表单布局选项与子表（一对多明细行录入）。
- **企业后台基础防护**：防重复提交、参数验证、数据脱敏、操作日志、数据权限（数据行可见范围）与列显隐记忆属于长期使用中沉淀出的标准后台体验要素。

---

## 2. 共性提取规则：只取交集，显式剔除「流派私货」

### 2.1 进入共性内核的三条判据

1. **跨流派重复出现**：至少 3 个上述不同流派在官方文档中明确具备该**能力本质**（UI 皮肤、方法名、配置字段名允许不同）。
2. **与技术栈实现解耦**：抽离后可以用「纯数据配置 + 接口适配 + 表达式/模板」描述，不依赖 React Hooks、Vue Router `addRoute`、Umi 插件生命周期或 Java 注解才能成立。
3. **能在不违反 §3 Vamis 设计原则的前提下落地**：若某个常见功能必须靠函数注入 Schema、接管全局路由或引入第二套请求引擎才能实现，则不把它做成 Pro 核心机制，只保留符合原则的等价表达或列为非目标。

### 2.2 显式排除的非共性与违背原则的机制（重要边界）

下表这些特性虽然出现在部分 Pro 产品里，但**要么只是某一家组件库的命名糖衣，要么会破坏 Vamis 原则**，明确**不进入本规划的契约内核**（前两项也是对上一版错误草稿设计的正式纠正）：

| 被排除的机制 | 为什么不是跨流派共性 / 为什么违背 Vamis 原则 | 本规划采用的 Vamis 原生等价物 |
|---|---|---|
| Ant 式 `valueType` 枚举（`money`/`digit`/`formSet`/`dateRange`/`password` 等） | Refine 没有 `valueType`（用组件本身）、Vben/RuoYi 用组件或输入类型、Umi 无此字段；纯属单一组件库词表。且 Vamis 表单控件本身已有注册 `type`（`input-number`/`select`/`input-date` 等） | 字段描述直接写 Vamis 已注册的控件 `type` 与 `options`/`validations`；只读/表格展示由纯规则映射到原生列/`mapping`/`status`/`property`，需要特殊展示时用可选 `display` Schema 片段覆盖 |
| `layoutType: 'ModalForm' \| 'DrawerForm' \| 'StepsForm' \| 'QueryFilter' \| 'CompactFilter' \| 'Embed' ...` 固定枚举 | 不同流派根本不用这套枚举（Refine 用资源动作路径 + modal/drawer/page，RuoYi 用弹窗/表单布局参数）；且 Vamis 已有原生 `form`/`dialog`/`drawer`/`wizard`/`container` | 在资源动作或页面插槽上用呈现方式字段 `presentation: 'dialog' \| 'drawer' \| 'page' \| 'inline'` 与插槽片段表达；裸字段数组由纯函数 `compileProFields()` 直接返回供任意 `form.body` 嵌入 |
| React `request(params, sort, filter)` 回调、`render`/`transform`/`fieldProps(form)` 函数 props、`actionRef`/`formRef` 对象 | 函数闭包不能进纯 JSON Schema；若用字符串 `eval` 会破坏安全与 `vamis.template/v1` 确定性；Vamis 已有 `requestApi`/`env.fetcher`/`env.operations` 与 `name`/`target` 组件动作体系 | 数据只写 `{ api }` 或 `{ operation }`（二选一）；行/列表编程操作通过组件 `name` 发标准动作（`reload`/`setValue` 等），跨组件逻辑用 `sequence`/`invoke` 命名 `actionHandlers` |
| 资源名自动推导 URL（如 `/${name}` 直接当列表接口）与英文单复数自动转换（`pluralize`） | 接口路径属于宿主后端契约，不能靠前端猜路径；中文界面不需要英文单复数库 | 所有接口必须**显式绑定** `api`/`operation`，未绑定拒绝编译；菜单/标题文案显式配置 `label`（字面量或词包 key） |
| 乐观更新写（`optimistic`）与延迟撤销写（`undoable`）作为默认 CRUD 行为 | 连 Refine 自己都把默认设为 `pessimistic`；乐观写在权限/库存/审批场景会让用户误以为已落库，违背 Vamis `WRITE-01` 安全语义 | 全部写操作坚持**默认悲观写**（后端成功响应后才关窗/跳转/刷新列表），不做乐观写内核 |
| 多页签强制默认开启、`router.addRoute` 动态接管宿主路由 | Refine 无多页签，Vben/RuoYi/Umi 提供可开关页签；Vue Router 归属宿主工程时不能被库抢占 | 共性落点是「导航状态保真（返回列表保留筛选页码）+ 离开脏数据确认 + 401/403 与错误边界」；多页签作为默认关闭的可选增强，仅在通过 Pro-03 隔离基线后开启，且只在独立壳或经宿主桥接的位置接口工作 |
| Umi `addRoute`/`src/access.ts` 代码文件、React `<Access>`/Vue 指令作为唯一权限形态 | 绑定特定框架运行时与工程目录约定 | 权限模型做成纯数据规则（`roles`/`codes`/`accessExpr`）+ 纯函数编译与 `pro-admin` 内聚守卫 + 标准 Schema `visibleOn`/`disabledOn` 兄弟节点投影 |
| 后端代码文件生成（Java Controller/Mapper/XML）与 Umi 构建链 | 属于后端工程或特定构建平台范畴，不是前端 Pro Schema 层共性 | 只提取「**字段元数据驱动生成 CRUD 页面 Schema**」；开发期工具可输出 JSON/YAML Schema，运行端只消费普通 Schema |
| 具体 Ant 色板 hex 列表、Antd cssinjs token/`prefixCls`、组件库自带皮肤 | 违背 Vamis 的 shadcn/token 与样式规范 | 偏好只定义「主题/外观键值数据与持久化」，视觉全部消费现有 `--colors-*` 与 token CSS 变量 |

---

## 3. 不可破坏的 Vamis 设计原则（硬约束与机器门禁）

本节每一条原则都给出**在本规划中的具体落法**和**实施时用什么自动化测试守它**（汇总自查见 §8）。

| # | Vamis 原则（来源） | 本规划如何遵守 | 实施时的机器门禁 |
|---|---|---|---|
| P-1 | **Amis Schema 字段名与语义不改写，扩展只加新字段或新 kind/type**（AGENTS 架构约定；Pro 规范 §2.1） | 不改 `crud`/`form`/`app`/`property` 已有字段语义；不往 `type: 'app'` 塞 `ProLayout` 私有字段。Pro 配置输入只出现在 `pro-*` 输入参数或新增可选字段上；编译输出只写底座真实支持的原生字段 | 编译产物对照底座 schema-meta 做字段白名单断言；旧 `pro-resource` v1 快照与既有 Pro 测试 0 修改通过 |
| P-2 | **后端与产品无关，不绑定具体信封/接口/权限前缀**（Pro 规范 + 通用扩展上位原则） | `vamis-pro` 不内置业务接口路径、权限码默认值（不写死 `system:` 之类前缀）、字典编码、成功码数值；URL 和 `operation` 必须显式由宿主绑定，不从资源名猜接口 | 通用性源码守卫（`packages/vamis-pro/src` 禁消费方词与后端硬编码路径断言）；负向测试「未绑定接口直接拒绝编译而非默认猜路径」 |
| P-3 | **包根纯函数、确定性、深拷贝与纯度边界**（Pro 规范 §2、`package-boundary.test.ts`、`preset-purity-contract`） | 新增纯编译/预置文件放 `vamis-pro` 非 `renderers/` 目录，仅 `import type` core，零 `vue`、零运行时 import；输出纯 JSON Schema，无函数/随机 ID/时间戳；纯函数重复调用字节一致、输入输出零共享引用 | `package-boundary` 测试与扩展纯度契约测试（冻结入参字节相等、JSON 往返恒等、引用交集为 0、产物 AST 无函数字面量） |
| P-4 | **函数与字符串脚本不进 Schema；表达式走标准引擎**（运行时安全、`env.trusted` 门） | 联动/条件展示用 `visibleOn`/`disabledOn`/`requiredOn`/`staticOn`/`hiddenOn` 原生表达式；跨步与回调动作走 `sequence`/`invoke` 命名 `actionHandlers`；禁生成 `adaptor`/`onClick`/`eval`/`new Function` 字符串脚本 | 静态守卫扫描编译输出无 `adaptor`/`onClick`/`new Function`；非 `trusted` 下 Pro 输入校验直接拒绝脚本字段 |
| P-5 | **复用底座请求与状态内核，不引第二套引擎**（M3 收口核查、状态 Pinia hub 约定） | 所有网络请求继续走 `requestApi` → `env.fetcher` 或 `env.operations`（M3 已验证零直调 `fetcher`）；字典/列表缓存复用 `requestApi` 数字缓存与 ACL-01 分区 + E4b `invalidateApiCache` 精确失效；不引入 React Query/SWR 或另一套 store 框架；轮询复用底座 CRUD 原生 `interval`（B0 轨道 A 补齐后使用） | 源码守卫禁 `vamis-pro` 内 `new XMLHttpRequest`/`fetch(` 直发请求与自写游离 `setInterval` 轮询（测试用计时器 spy 断言卸载零遗留） |
| P-6 | **单一导航所有者，离开守卫与位置分域**（Pro 规范 §4.4） | 不调用宿主 `router.addRoute` 抢路由表；独立运行用 `app` 内建路由，嵌入已有 vue-router 用 `ProAdminHostAdapter`/`env.location`/`env.updateLocation` 桥；参数 `params` 与 `query` 分域；跳转/URL 同步经过 `blockRouting` 守卫 | 深链刷新、前进后退、取消离开确认不丢草稿/不新增历史、嵌入模式 `parseLocation: false` 不改地址栏测试 |
| P-7 | **样式 token 与 Pro 样式归属纪律**（样式规范、Pro 样式留 `vamis-pro` 决策） | 视觉全部用 `var(--primary)` 等语义 token 与 shadcn/Vamis 色阶；Pro 新增样式进 `packages/vamis-pro/styles.css`（SDK `pro.css` 带出），不在公共 `vamis-ui` Amis 默认皮肤里加 Pro 私有皮肤；组件源码不含 `<style>` 硬编码 hex | `pro-style-source.test.ts` / style 守卫与 style-system 标尺测试、Mock/品牌守卫全过 |
| P-8 | **i18n 统一标准，业务值不翻译**（AGENTS i18n 条款） | Pro 公共提示/按钮/空态/校验说明文案走 `proLocalePack` 的 `Pro.*` 稳定键（`registerLocalePack` 非覆盖 + `makeTranslator`/`env.translate`）；业务字段 `label` 可显式给词包 key（带 `.`）或字面量，字段 `name`/枚举原值绝不翻译 | i18n 键完整性测试（zh/en 键集相等）；切 `env.locale` 测试断言界面文案切换且表单值/草稿不重置、提交枚举原值不变 |
| P-9 | **安全与权限非授权边界**（Pro 规范 §5/WRITE-01） | 前端权限投影只控制显隐/入口，写表单保留后端复核文案与显式权限说明；写操作单飞防重、默认悲观写、失败保留输入、版本乐观锁支持、后端最终鉴权；401 与 403 分离；密码/token 不存 localStorage/URL，诊断默认脱敏 | `WRITE-01` 结构断言 + 并发连点只 1 请求 + 失败弹层不关/输入保留测试；敏感字段禁入 URL 持久化白名单断言 |
| P-10 | **轨道 A / 轨道 B 双轨与高码为主、模板复用、设计器为辅**（通用扩展规范 v1.6 §8） | 底座缺 Amis 原生字段（如 CRUD `interval`）先回底座走轨道 A 补并跑 `compare`；Pro 共性模板/预置走轨道 B（豁免 `compare`、不计 Amis 百分比）；低码复用输出预编译普通 Schema 的 `vamis.template/v1` 模板，接 E4 `TemplateParamsPanel` 第 0 档参数表单，不新造专用重型设计器 | 轨道 B 清单登记与契约测试（独立性、50 次挂载卸载资源回基线、双入口一致）；不改动任何 Amis 组件 TODO 百分比 |

---

## 4. 共性能力域（C1–C9）与业务扩展通道（C10）

把 §1 四流派证据按 §2 规则取交集后，得到 C1–C8 八个「至少 3 个流派共有」的能力域；v1.1 按用户补充追加 C9（Pro 壳普遍具备的页面加载进度反馈与导航转场，满足 ≥3 壳层流派共性）与 C10（业务组件不满足时的通用扩展通道，源自 Vamis 既有 Block/扩展内核而非竞品私有词表）。每个域按「交叉证据 → 共性本质 → Vamis 现有家底（已读源码核实）→ 真实共性缺口 → 落地方案」给出结论。

**全局核心判断**：Vamis 底座的请求、表单、CRUD、状态与词包内核**已经具备绝大多数硬能力**；`vamis-pro` 的真实缺口不在「再造一套组件」，而在三条**连接层**与**契约收口**：

1. **字段/资源描述到多视图（列表 / 查询 / 新增编辑 / 详情）的统一组装连接**：底座已有全部控件与 `Form`/`CRUD`/`Property`，但 `pro-resource` 目前只接受字符串字段名数组（`list.columns`/`filters` 是 `string[]`），不会按字段元数据自动生成输入控件、字典映射与四种写视图；`pro-page` 的 `detail` 仍要手写 `items[{label, content}]`。
2. **多来源可插拔权限模型与统一判权投影**：`pro-admin` 菜单过滤目前只看 `item.visible === false || item.bare === true`（`src/renderers/pro-admin.ts`），底座 `utils/app.ts` 只看 `visible === false`，都没有 `roles`/`codes`/`accessExpr` 规则模型、后端动态菜单与前端静态规则合并、以及「权限变化后复核当前已打开路由」的闭环。
3. **偏好、字典与刷新策略的纯数据契约及包内预置接线**：偏好设置面板脚本目前放在演示站 `playground/src/pro/demo-style-designer.ts` 而非 `vamis-pro` 包内可复用预置；字典同源（一处声明同时驱动列表标签、查询下拉、表单选项与详情回显）和「按用户/权限分区缓存失效」尚未在 Pro 预置层连成标准契约。

优先级约定：**P0** 为共性价值最高且不依赖未授权门槛的首批；**P1** 为紧随其后的增强；**P2** 为需单独授权或属既有 `planned` 门槛的收口项。

### 4.1 C1 壳与导航组织（菜单树投影、可见性分离、局部区域与错误隔离）｜优先级 P1

- **交叉证据**：S1 Refine `resources.meta` 的 `label`/`icon`/`parent`/`hide`（菜单隐藏但资源路由可用）与 `canDelete`（[`<Refine>`](https://refine.dev/core/docs/core/refine-component)）；S2 Vben `hideInMenu`/`hideInTab`/`hideInBreadcrumb` 分离、`menuVisibleWithForbidden`、`noBasicLayout` 与 `hideSidebar`（**临时隐藏侧栏但不修改/持久化用户偏好**，子路由继承）（[路由和菜单](https://doc.vben.pro/guide/essentials/route.html)、[权限](https://doc.vben.pro/guide/in-depth/access.html)）；S3 Umi `hideInMenu`/`hideChildrenInMenu`/`flatMenu`/`hideInBreadcrumb`/`target: '_blank'` 与按路由 `headerRender: false`/`menuRender: false` 临时关壳区域，内置 403/404/ErrorBoundary（[布局与菜单](https://umijs.org/docs/max/layout-menu)）；S4 RuoYi 目录/菜单/按钮三级树与菜单显隐控制（[RuoYi 官网](https://ruoyi.vip/)）。**≥3 流派共有本质**成立。
- **共性本质**：菜单展示与可访问路由是两回事；菜单树需要纯声明式的「隐藏自身但子级上提 / 隐藏子级但保留自身 / 面包屑隐藏 / 外链」变换；单个路由可临时收起部分壳区域而不污染用户全局外观偏好；局部页面渲染异常不应击垮整个后台壳。
- **Vamis 现有家底**：
  - `pro-admin` 内层输出原生 `type: 'app'`，已支持 `layout: side/top/mix`、`brandPlacement`、`asideDark`、`basePath`、`schemaUrl`、`pages` 与 `bare`（裸页对应 Vben `noBasicLayout`）。
  - 底座 `packages/vamis-core/src/utils/app.ts` 已实现参数路由 `/x/:id` 不进菜单、面包屑按路径推导与 `AppRouteOwner` 导航。
  - **局部错误隔离已内建**：`packages/vamis-core/src/SchemaRenderer.vue:375,422` 自带 `onErrorCaptured` + `renderError` 局部错误兜底（`role="alert"`），`pro-resource`/`pro-page` 内部已用嵌套 `<SchemaRenderer>` 渲染编译产物（如 `src/renderers/pro-resource.ts`），天然具备子树级错误边界。
- **共性缺口**：
  1. 无 `flatMenu`（隐藏自身子级上提）与 `hideChildrenInMenu`（保留自身隐藏子级）的声明与纯函数树变换；`hideInBreadcrumb` 无 Pro 输入映射。
  2. 菜单显隐只看 `item.visible` 布尔值，没有「仅当前路由临时隐藏侧栏/顶栏且不写偏好存储」的契约。
  3. `SchemaRenderer` 的局部错误兜底为固定 `role="alert"` 文案，缺少带「重新加载本页 / 返回列表」动作的可定制 `exception` 兜底预置。
- **落地方案（全部纯函数 + 原生 `app` 字段，不新增运行时 type）**：
  - 扩展 `AdminRoute`（`src/layouts/admin.ts` 与 `pro-admin` `pages` 项）可选字段：`flatMenu?: boolean`、`hideChildrenInMenu?: boolean`、`hideInBreadcrumb?: boolean`、`chrome?: { hideSidebar?: boolean; hideHeader?: boolean }`（仅当前路由生效）。
  - 纯函数 `projectAdminMenuTree(pages, options?): AdminRoute[]`（放 `src/layouts/admin-menu.ts`）做纯树变换：
    - `flatMenu: true`：输出中移除该分组节点，把其子节点按原顺序提升到父级位置（递归处理）。
    - `hideChildrenInMenu: true`：该节点保留，子项在菜单投影中标记 `visible: false`（**仅菜单投影副本**，路由解析用的原始 `pages` 不变，因此子路由仍可直接访问——对齐 `utils/app.ts:122` 菜单与路由分离语义）。
    - `hideInBreadcrumb: true` 透传到 `app.pages` 对应项前，先用 B0 探针确认底座 `app` 面包屑是否消费该字段；若底座不支持，列入 B0 轨道 A 补 `app` 原生面包屑过滤，Pro 绝不自绘面包屑。
  - 路由级 `chrome.hideSidebar`/`hideHeader`：先用 B0 探针核查 `App.vue` 是否已有按当前路由覆盖 chrome 的字段；无则由 `pro-admin` 在路由切换时**仅修改内存态**覆盖值（不落 `sessionStorage`/`localStorage`，离开该路由立即恢复用户偏好值，子路由默认继承）——与 Vben `hideSidebar` 语义一致。
  - 页面级错误兜底：用原生 `page`（`layout: 'exception'` 已有）作为 `schemaUrl` 加载失败与 403/404 的标准预置；运行时子组件渲染异常继续复用 `SchemaRenderer` 内建 `onErrorCaptured`（B0 探针验证 `schema` 引用更新时 `renderError` 是否复位，若不复位回 core 修复位而非在 Pro 强制重挂载）。

### 4.2 C2 会话与数据通道解耦（统一请求管线与局部方法覆写）｜优先级 P0

- **交叉证据**：S1 Refine `dataProvider`/`authProvider`/`accessControlProvider`/`routerProvider`/`i18nProvider`/`notificationProvider`/`liveProvider` 接口族与「spread 局部覆写单个数据方法而不 fork 整套 provider」、标准 `{ data, total }` 与 `HttpError { message, statusCode }`（[Data Provider](https://refine.dev/core/docs/data/data-provider)）；S2 Vben `request` 拦截/响应归一、权限码独立接口拉取、存储与路由驱动接口化（[偏好设置](https://doc.vben.pro/guide/essentials/settings.html)、[缓存](https://doc.vben.pro/guide/essentials/cache.html)）；S3 Umi `request` 插件运行时拦截器、`initialState` 会话与 `access` 解耦（[权限](https://umijs.org/docs/max/access)）；S4 RuoYi 统一响应码/防重提交/后端接口路径与前端权限标识约定（[后台手册](https://doc.ruoyi.vip/ruoyi-vue/document/htsc.html)）。虽然各家叫法不同（Provider / 拦截器 / 请求封装），**「UI 不直发 HTTP，所有读写经过可替换的统一数据通道，且允许局部覆写单个动作适配而不复制整份实现」**是 ≥3 流派共性。
- **共性本质**：视图只声明「要读/写哪个资源动作」，不硬编码 HTTP 细节；后端协议差异（分页字段、信封、鉴权头、单条接口定制）由宿主在统一请求管线或显式动作绑定层适配。
- **Vamis 现有家底**：
  - 底座 `requestApi` 统一收口 `env.fetcher` / `env.operations`，M3 已完成数据源收口与精确缓存失效（`env.invalidateApiCache(matcher)`，`packages/vamis-core/src/utils/api.ts:703` 与 `types.ts:291`）。
  - Pro 已有 `ProExtensionOptions.env`（`Partial<RendererEnv>`，拦截器拼接、`actionHandlers`/`operations` 浅合并）与 `wrapFetcher`（`src/renderers/context.ts:61-69`），以及 `createAdminRuntime` 会话 fetcher（`src/runtime.ts`）。
  - 底座 CRUD 分页解析已兼容 `items || rows || list` 与 `total ?? count`。
- **共性缺口**：缺少一份明确的「Pro 资源动作接口绑定契约」与纯函数局部覆写工具；开发者想只改「更新走批量接口 / 详情走 `operation` 而非 URL」时，目前只能整体替换模式编译产物或手写 `hooks.transformSchema` 深度遍历。
- **落地方案**：
  - 定义纯数据 `ProApiBinding`（JSON 安全）：`{ api: { url: string; method?: 'get'|'post'|'put'|'patch'|'delete' } }` 或 `{ operation: string }` 二选一（`operation` 对应底座 `env.operations` 命名操作，互斥由编译期校验保证）。
  - 纯函数 `withResourceActionOverrides<T>(base: T, overrides: Record<string, Partial<ProActionBinding>>): T`（放 `src/resource/overrides.ts`）：只对显式给出的动作键做深拷贝合并覆写（接口、`params` 白名单映射、`data` 字段白名单），其余动作与字段原样保留；返回全新对象，输入不变，供 `compileResourceCrud` 在生成最终 Schema 前调用。
  - 信封差异（如 `{ data: { list, totalCount } }` 或自定义 `statusCode`）只通过两种官方通道适配：① 宿主 `env.fetcher`/`env.operations` 与 `ProExtensionOptions.wrapFetcher`（JS 侧，既有）；② 原生 API 对象自带的字段映射/响应配置（仅限底座 `requestApi` 真实支持的字段，B0 探针核实清单，禁止 Pro 私自发明 `adaptor` 字符串函数）。**不引入第二套数据缓存或查询客户端**（P-5）。

### 4.3 C3 可插拔访问控制 `ProAccess`（多来源模式、细粒度判权与权限变更闭环）｜优先级 P1

- **交叉证据**：
  - 三来源模式：S2 Vben `accessMode: 'frontend' | 'backend' | 'mixed'`（mixed 需同时满足前后端约束）（[权限](https://doc.vben.pro/guide/in-depth/access.html)）；S1 Refine `accessControlProvider.can({ resource, action, params })` 作为统一权限入口供 `Sider`/`useMenu` 菜单与按钮共用（[`<Refine>`](https://refine.dev/core/docs/core/refine-component)）；S3 Umi 路由 `access: 'canXxx'` 字段声明权限（[权限](https://umijs.org/docs/max/access)）；S4 RuoYi 菜单权限与按钮权限标识绑定（[FAQ](https://doc.ruoyi.vip/ruoyi/other/faq.html)）。
  - 两个通用判权维度 + 数据维度：S2 Vben 角色 `roles` 与权限码 `accessCodes` 双维（[权限](https://doc.vben.pro/guide/in-depth/access.html)）；S3 Umi 权限表既有布尔值也有 `(foo) => foo.ownerId === userId` 按记录数据判定函数（[权限](https://umijs.org/docs/max/access)）；S4 RuoYi 角色权限 + 数据权限（行可见范围）（[后台手册](https://doc.ruoyi.vip/ruoyi-vue/document/htsc.html)）。
  - 无权限反馈不止「隐藏」：S2 Vben `menuVisibleWithForbidden`（菜单可见进 403）；S3 Umi `<Access fallback>` 降级内容与默认 403；S1 Refine `accessControlProvider` 返回 `{ can: false, reason }` 拒绝原因。
  - 权限变更必须生效：S4 RuoYi 官方更新日志明确「角色权限变更后刷新所有持有该角色的在线用户权限」（[更新日志](https://doc.ruoyi.vip/ruoyi-vue/document/gxrz.html)）；S3 反例实证 Umi issue [#6517](https://github.com/umijs/umi/issues/6517)（只刷菜单权限、当前路由权限未重算，必须整页刷新）。
- **共性本质**：权限判定的**输入**（角色、权限码、记录属性）和**来源**（前端声明、后端下发、二者混合）是可插拔的；判权规则需要同时服务菜单、路由页面与行内/表单按钮，且支持「隐藏 / 禁用 / 可见但拒绝进入 / 降级内容」四种产品策略；权限变化必须立即影响**当前已显示内容**而不只是菜单。
- **Vamis 现有家底**：
  - `pro-admin` 已有 `schemaUrl` 动态拉页面与 `hooks.transformSchema`（可按角色裁剪 `pages`）、`ProSessionContext`（`useProSession()`）与 `hooks.beforeRouteChange`（返回 `false` 撤销跳转或返回字符串重定向，`src/renderers/context.ts:35`）。
  - 底座 `setEnvCacheIdentity(env, { userId, tenantId, permissionRevision })`（`@maxid-open/vamis-core/runtime`，`packages/vamis-core/src/utils/cache-scope.ts:66`）与 `invalidateEnvCache` 已实现「权限修订号变化 → 递增 epoch、中止在途请求、清空缓存分区」的 ACL-01 机制。
  - 公式引擎已有数组包含函数 `ARRAYINCLUDES(arr, value)`（`vamis-formula` 文档与实现核实）。
  - `FormItem` 原生支持 `visibleOn`/`hiddenOn`/`disabledOn`（`packages/vamis-core/src/utils/form-item.ts`）；`Property` 原生支持 `item.visibleOn`（`Property.vue` `isVisible(item, data)`）。
- **共性缺口**：`pro-admin` 目前只按 `item.visible === false || item.bare === true` 过滤菜单（`src/renderers/pro-admin.ts`），没有权限码/角色规则模型、没有 `mixed` 合并规则、没有 `forbidden`（可见禁入）与 `fallback` 投影、没有权限变更后对当前已打开路由与已挂载按钮的自动复核。
- **落地方案（核心类型 `ProAccess` 纯数据，规则→原生 Schema/表达式纯编译）**：

  ```ts
  /** 权限规则：codes/roles 至少给一项；mode 默认 'any'（满足任一维度即可），'all' 要求两组同时满足。 */
  export interface ProAccessRule {
    codes?: string[]
    roles?: string[]
    mode?: 'all' | 'any'
  }

  /** 当前主体（纯数据）：由 JS 上下文或显式 subjectApi 提供，绝不内置写死的管理员角色名。 */
  export interface ProAccessSubject {
    userId?: string | number
    roles: string[]
    codes: string[]
    /** 权限修订号：后端角色/权限调整后变化，驱动 setEnvCacheIdentity 失效缓存与重算当前页。 */
    permissionRevision?: string | number
    attrs?: Record<string, string | number | boolean | null>
  }

  /** 无权限处理：hide 隐藏入口；disable 禁用按钮/字段；forbidden 菜单可见但内容区渲染 403；fallback 展示降级 Schema。 */
  export type ProAccessOnDeny = 'hide' | 'disable' | 'forbidden' | 'fallback'
  ```

  - **主体来源与 `accessMode` 映射**（`pro-admin` 新增可选 `access` 配置对象）：
    - `access.subject` 静态声明初始主体，或 `access.subjectApi` 显式 `ProApiBinding` 拉取主体（未就绪前 `ready = false`）。`subject` 也可由宿主经 JS `provideProAccess` / `ProAdminHostAdapter` 注入；纯 JSON 配置与 JS 注入二选一或合并（显式声明优先级高于接口默认值）。
    - `accessMode: 'frontend'`：菜单来自 `pages` 声明，按每项 `access?: ProAccessRule` 由 JS `evaluateAccess(rule, subject)` 计算 `visible` 布尔写入内层 `app.pages` 菜单投影。
    - `accessMode: 'backend'`：菜单来自 `schemaUrl` 后端下发的已裁剪页面树，前端仍可对按钮/局部区域应用 `access` 规则；`pro-admin` 不再二次猜接口过滤后端未下发的路由，但**直接访问未下发 URL 时按 `onRouteUnlisted: 'forbidden' | 'allow'` 处理（默认 `'forbidden'` 防越权直达）**。
    - `accessMode: 'mixed'`：前端 `pages` 声明的补充/固定路由与后端 `schemaUrl` 菜单合并（按 `url` 去重，冲突时显式抛 `ProCompileError` 而非静默覆盖），合并后每个节点**同时满足**前端 `access` 规则与后端菜单包含关系（对齐 Vben mixed 双条件约束）。
    - 不调宿主 `router.addRoute`，不改写宿主路由表（P-6）；全部通过 `pro-admin` 内层 `app` 的 `pages` 投影与内聚内容守卫完成。
  - **纯函数判权与原生表达式编译**（`src/access/rule.ts`、`src/access/expression.ts`，仅纯 TS）：
    - `evaluateAccess(rule, subject): boolean`：纯布尔求值，供 `pro-admin` 菜单投影与路由守卫调用。
    - `compileAccessExpr(rule, subjectVar = 'accessSubject'): string`：把规则编译为**原生 Vamis 表达式字符串**，供静态独立 Schema 的 `visibleOn`/`disabledOn`/`hiddenOn` 使用。权限码先经白名单正则 `/^[A-Za-z0-9_.:-]+$/` 校验（防单引号注入，不合法抛 `ProCompileError('INVALID_ACCESS_RULE', path)`），然后生成如 `ARRAYINCLUDES(accessSubject.codes, 'order:approve')`、角色同理，再按 `mode` 用 `&&`/`||` 连接。
    - 行级/数据级判权：按钮或动作配置 `accessExpr?: string`（如 `ownerId == accessSubject.userId`），作为数据域表达式与 `compileAccessExpr` 结果用 `&&` 拼接。纯函数只做非空、长度上限与禁用危险标识（`eval`、`Function`、`import`、`constructor`）的结构检查，**真实求值完全交给 Vamis 原生表达式引擎**（纯函数文件遵守包边界不 import core/formula 运行时代码）。
  - **四态 `onDeny` 落地矩阵**（绝不往 `app` 菜单项写未支持的字段）：

    | 位置 | `hide`（默认） | `disable` | `forbidden` | `fallback` |
    |---|---|---|---|---|
    | 菜单 / 路由（`app` pages） | 菜单投影 `visible: false` | 不适用（配置即抛 `ProCompileError` 并提示改用 `forbidden`） | 菜单项保留 `visible: true`，内容区守卫判定不通过时渲染原生 `pro-page` `layout: 'exception'`（403）而非目标 `schema` | 目标页内容区整体替换为调用方提供的原生 `fallback` Schema（如空态 `page`/`tpl`） |
    | 按钮 / 表单字段 / 详情项 | 输出 `visible: false`（或 `visibleOn` 条件表达式） | 输出 `disabled: true`（或 `disabledOn`），按钮加原生 `tooltip` 说明无权限原因（若底座支持 `tooltip` 字段，B0 探针核实，不支持则 `label` 后缀或 `fallback` 提示） | 同 `disable` 处理（按钮/字段无「403 页」概念） | 用 `visibleOn`/`hiddenOn` 一对兄弟节点渲染原按钮与降级 `tpl`/`alert` 节点（`alert` 为已注册原生反馈 type） |

  - **路由守卫与当前页复核闭环（直接规避 Umi #6517 类缺陷）**：
    - **未就绪零受保护请求**：`access.subjectApi` 未完成前，`pro-admin` 不渲染受 `access` 约束的正文子树（先渲染原生 `spinner` 加载壳），受保护页面因此不会发出 0 权限下的列表/详情请求；公共登录/改密/异常页不受此限。
    - **进入路由前守卫**：接入既有 `hooks.beforeRouteChange` 链路（`pro-admin` 内聚守卫先执行，宿主 `beforeRouteChange` 后执行，任一返回 `false`/重定向即生效），禁止绕过脏数据离开确认。
    - **权限/主体变化立即复核当前页**：`pro-admin` 内以响应式 `subject` 为依赖，当 `subject` 或 `permissionRevision` 变化时：
      1. 立即重算全部菜单 `visible` 投影与当前路由的访问结论——若当前路由变为无权限且策略为 `forbidden`/`hide`，**立即在当前视图内切换为 403/空态内容**（菜单与正文同步，无需整页 reload）；
      2. 调 `setEnvCacheIdentity(env, { userId, permissionRevision })` 使缓存分区键与 epoch 更新、在途旧权限请求被中止（底座 `cache-scope.ts` 已内建）；
      3. 对无权限改走 `fallback` 的已挂载局部内容，因 `visibleOn`/`hiddenOn` 依赖同一表达式响应式数据域，随数据域更新自动切换，无需重挂载根节点。
    - **401 与 403 严格分离**：401（未登录/会话过期）走既有 `ProSessionContext.logout()` 与登录跳转；403（已登录无权限）留在壳内展示 403 `exception` 或 `fallback` 降级内容，不踢出登录态。
    - **非授权边界声明**：编译器输出的所有权限说明/降级提示在 `Pro.*` 词包中包含固定安全提示「前端权限仅用于界面展示控制，最终操作权限由服务端校验」；后端 403 响应仍走 `requestApi` 错误通知链，不伪装成功。

### 4.4 C4 元数据驱动资源 CRUD 闭环（字段元数据 → 列表/查询/编辑/详情 + 悲观写 + 字典同源）｜优先级 P0

- **交叉证据**：
  - S1 Refine `resources` 标准四动作（`list`/`create`/`edit`/`show`）+ `meta`（`label`/`icon`/`canDelete`/`hide`/`parent`/默认 `filter`），`mutationMode` 默认 `pessimistic`，`redirect`（默认回列表，可配详情/不跳转），`syncWithLocation`（URL query 同步分页/筛选/排序），`warnWhenUnsavedChanges`，`keepPreviousData`（翻页保留旧数据）与 `liveMode`（`auto`/`manual`/`off`）（[`<Refine>`](https://refine.dev/core/docs/core/refine-component)、[Data Provider](https://refine.dev/core/docs/data/data-provider)）。
  - S4 RuoYi 字段元数据（类型/字典/必填/长度）驱动 CRUD 页面生成、字典类型同时驱动表单下拉与列表回显标签、子表（一对多明细）配置、「表格列显隐状态记忆」、防重复提交与参数校验（[官网](https://ruoyi.vip/)、[更新日志](https://doc.ruoyi.vip/ruoyi-vue/document/gxrz.html)、[后台手册](https://doc.ruoyi.vip/ruoyi-vue/document/htsc.html)）。
  - S2 Vben 表格/表单封装与路由 `meta`（标题/图标/隐藏）驱动列表与弹层表单；S3 Umi/Pro 运行时以资源列配置驱动查询区、表格与弹窗表单（见 S3 布局/路由元数据文档及本仓库既有可行性评估 §3 对 ProTable/ProForm 公共需求的归纳）。「一份字段元数据驱动多视图 + 默认悲观写 + 查询状态与 URL 同步 + 字典同源」满足 ≥3 流派共性判据。
- **共性本质**：开发者的核心资产是「**实体有哪些字段、每个字段什么控件、什么校验、对应哪个字典、在哪些视图出现、增删改查分别绑定哪个接口**」；其余（列定义、筛选表单、弹层/抽屉表单、详情展示、提交后刷新哪个列表、失败保不保留输入）应由同一描述确定性派生，并且**改一处字段描述，四个视图同步变化**。
- **Vamis 现有家底（代码核实）**：
  - 原生控件已注册齐全：`input-text`（alias `input-password`）/`textarea`/`input-number`/`select`/`switch`/`input-tag`/`input-color`/`checkboxes`/`radios`/`input-date`（alias `input-datetime`/`input-time`）/`input-date-range`/`tree-select`/`cascader-select`/`combo`/`input-table`/`input-array`/`input-kv`/`input-group`/`group`/`fieldset` 等；原生校验 `validations` 与 `required`、`requiredOn`、`disabledOn`（`form-item.ts:48`）、只读 `static`/`staticOn`/`staticSchema`（`form-item.ts`）均已实现。
  - 展示侧已注册 `mapping`（`map` 键值字典 + `source`）、`status`、`badge`、`number`、`tag` 类标签渲染、`image`、`link`、`color`、`progress`、`date` 类原生格式化字段。
  - `CRUD.vue` 已支持 `mode: table|list|cards`、`primaryField`（默认 `'id'`）、`filterTogglable`/`filterDefaultVisible`、`columnsTogglable`（`false` 关闭；`true` 或列数 >5 自动出现列显隐工具按钮）、`bulkActions`、`quickEdit`/`quickSaveItemApi`/`quickSaveApi`、行 `copyable`、URL 同步（独立 CRUD 用 `syncLocation: true`，App 内由 `AppRouteOwner` 统一读写白名单 query，`CRUD.vue:619,663`）。
  - `Form` 已有 `WRITE-01` 运行时语义（同步 `submitInFlight` 单飞、弹层在途禁用提交钮、失败保留输入且弹层不关、成功经 `onEvent.submitSucc` 发不带 `data` 的标准 `reload` 目标动作，`packages/vamis-pro/__tests__/order-write.test.ts` 与 SDK `pro-order-center-write-ui.test.ts` 已验证）。
  - `compileResourcePage` 已存在于 `src/patterns/resource-management.ts`（Pro-01 模式），`pro-resource` 运行时经 `compileProResourceNode`（`src/renderers/compile.ts`）+ `localizeProCompiledSchema` 输出原生 Schema。
- **共性缺口**：
  1. `pro-resource` 当前输入契约里 `list.columns`/`filters` 是**字符串数组**、`fields` 只是 `{ name, label }` 标签字典（`resource-management.ts:388,401`），详情只支持「当前行只读抽屉」，写操作只放行 `approve`。改字段控件类型/字典/校验需要调用方手写整份 Schema。
  2. 没有通用 `create`/`update`/`remove`/批量写动作的 `WRITE-01` 组装器（创建/编辑弹窗与目标列表 `reload` 接线、版本字段与主键路径映射、`WRITE-01` 单飞/不污染 `store.query`/空页回退尚未泛化到通用资源）。
  3. 字典（枚举/远程字典接口）没有「一处声明同时供列表 `mapping`、查询 `select.source`、编辑 `select.options`/`source`、详情标签」的同源机制，也没有字典变更后的缓存精确失效接线。
  4. 刷新策略（手动/定时静默刷新/事件触发刷新）、未保存离开确认与列显隐持久化没有统一的 Pro 输入契约。
- **落地方案（核心纯函数 `compileResourceCrud` + `pro-resource` 可选新输入 `crudSpec`）**：

  不改动 `pro-resource` 旧的 `fields`、`list.columns`、`list.filters` 语义（旧调用 0 修改通过）；新增可选顶层 `crudSpec`（也可由包根纯函数 `compileResourceCrud(spec)` 直接离线调用），声明如下：

  ```ts
  /** 字段描述：直接写 Vamis 已注册控件 type，不发明第二套 valueType 词表。 */
  export interface ProResourceField {
    name: string                       // 数据字段名（提交值键，绝不翻译）
    label: ProDisplayText              // 字面量或带 '.' 的词包 key
    type: string                       // 原生控件 type，如 'input-text' | 'input-number' | 'select' | 'switch' | 'input-date-range' | 'combo' | 'input-table'
    options?: Array<{ label: ProDisplayText; value: string | number | boolean }>
    dict?: string                      // 引用顶层 dicts 字典键（与 options 二选一）
    /** 原生表单透传白名单子集（原值原样透传，不改语义）：placeholder / validations / required / requiredOn / disabled / disabledOn / static / staticOn / min / max / step / multiple / format / joinValues / delimiter / subForm 片段等 */
    formProps?: Record<string, unknown>
    /** 列表列附加原生配置（如 align / width / sortable / copyable / quickEdit）；自定义复杂展示用 display 覆盖片段 */
    columnProps?: Record<string, unknown>
    display?: { list?: SchemaObject; detail?: SchemaObject }  // 显式原生 Schema 覆盖片段，优先于自动展示映射
    views?: Array<'list' | 'search' | 'create' | 'edit' | 'detail'> // 默认全部视图；create/edit 差异用 visibleOn 或分视图字段
    colSpan?: number                   // 表单多列布局跨度提示（映射原生 columnCount / group 布局）
    sensitive?: boolean                // 敏感字段：默认不进 URL 同步白名单、不进诊断明文、不写入偏好/缓存持久化
  }

  export interface ProDictSpec {
    options?: Array<{ label: ProDisplayText; value: string | number | boolean }> // 静态字典
    api?: ProApiBinding                // 远程字典（显式 url 或 operation，必填其一）
    labelField?: string                // 远程字典项 label 键，默认 'label'
    valueField?: string                // 远程字典项 value 键，默认 'value'
    cacheKey?: string                  // 字典缓存标识（供 invalidateApiCache 精确失效）
  }

  export interface ProResourceActionBinding extends ProApiBinding {
    enabled?: boolean                  // 默认按是否提供绑定决定（未绑定接口的动作不生成按钮，绝不猜 URL）
    presentation?: 'dialog' | 'drawer' | 'page'   // update 额外允许 'inline'（映射 CRUD quickEdit）
    label?: ProDisplayText
    confirmText?: ProDisplayText       // remove 与批量 remove 默认开启原生二次确认
    afterSuccess?: 'back' | 'detail' | 'stay'     // 默认：create 回列表（'back' 等价），edit 'stay' 保持弹层关闭后回原列表；显式可配
    versionField?: string              // 乐观锁版本字段（如 'version'）：编辑提交自动携带原行版本号
    dataFields?: string[]              // api.data 显式白名单（默认只提交当前表单字段 name 集，绝不带整行多余状态）
    access?: ProAccessRule             // 动作级权限规则（叠加 C3）
  }

  export interface ProCrudSpec {
    resource: string                   // 资源标识（用于默认组件 name 前缀与错误路径定位，绝不用于拼 URL）
    primaryField?: string              // 默认 'id'，透传原生 CRUD primaryField
    dicts?: Record<string, ProDictSpec>
    fields: ProResourceField[]
    actions: {
      list: ProApiBinding              // 必填：列表接口显式绑定
      read?: ProApiBinding             // 详情抽屉/详情页按需显式绑定；未绑定时详情直接用当前行数据（本地回显）
      create?: ProResourceActionBinding
      update?: ProResourceActionBinding
      remove?: ProResourceActionBinding
      batchRemove?: ProResourceActionBinding
      batchUpdate?: ProResourceActionBinding
    }
    search?: { togglable?: boolean; defaultVisible?: boolean } // 映射原生 filterTogglable / filterDefaultVisible
    view?: { mode?: 'table' | 'list' | 'cards'; syncLocation?: boolean; pageSize?: number }
    refresh?: { mode: 'manual' | 'interval' | 'event'; intervalMs?: number; silent?: boolean }
    persistColumnsKey?: string         // 开启列显隐记忆（仅持久化 JSON 列名显隐表，见下方存储规则）
    unsavedGuard?: boolean             // 表单页/抽屉未保存离开守卫
  }
  ```

  **四视图自动组装规则（纯函数 `compileResourceCrud(spec, options?): SchemaObject`，放 `src/resource/compile-crud.ts`）**：

  1. **查询视图（`view: 'search'`）**：为 `views` 含 `search` 的字段生成原生表单项：`type` 原样使用（若 `type` 是宽输入如 `textarea` 且 `formProps` 未覆盖，仍可原样输出）；`dict`/`options` → 原生 `select`/`radios`/`checkboxes` 的 `options` 或 `source`（当字段 `type` 显式给了非选择类如 `input-number`，不强行改成 `select`，只把 `dict` 映射写入字段原生支持的选项配置；用户要下拉字典应在字段上写 `type: 'select'` + `dict`，保证控件语义可预期）。日期范围用原生 `input-date-range`（`format`/`joinValues`/`delimiter` 由 `formProps` 透传）。`search.togglable` → 原生 `filterTogglable`，`search.defaultVisible` → `filterDefaultVisible`。
  2. **列表视图（`view: 'list'`）**：CRUD `columns` 由 `views` 含 `list` 的字段生成 `{ name, label, ...列映射 }`。**列展示类型按固定优先级链派生（`display.list` > `columnProps` > `dict`/`options` > 内置安全只读映射 > 纯文本兜底），表单控件 `type` 绝不盲目原样写进列 `type`**（否则 `input-text`、自定义交互 Block 会把输入框塞进表格单元格）：
     - 第 1 优先：显式 `field.display.list` 片段（合并 `{ name, label }` 缺省值）。
     - 第 2 优先：`field.columnProps` 白名单片段（含调用方显式给出的 `columnProps.type` 展示列类型，如 `'mapping'`/`'status'`/`'number'`）。
     - 第 3 优先（有 `dict` 或 `options`）：默认输出原生列 `{ name, label, type: 'mapping', map: { [value]: label } }`（或远程字典就绪后解析出的静态 `map` / 原生 `source`，具体列映射形态以 B0 探针验证 `Mapping` 对远程 `source` 的支持为准，不支持远程 `source` 时纯编译只接静态 `options` 并在远程字典场景由 `pro-resource` 运行时把已加载字典项物化为 `map`）。
     - 第 4 优先（无字典且为内置已知输入 type）：做**安全只读**保守映射——`switch` → 映射展示（「是/否」词包标签，可用 `columnProps` 覆盖）、`input-number` → 原生 `number`、`input-color` → 原生 `color`、`input-date` → 原生文本日期格式化（`type: 'tpl'` 或底座原生日期列配置，B0 探针确认 CRUD 列 `type: 'date'`/`datetime` 支持矩阵后选原生列 type）。
     - 兜底：其余（含未提供 `display.list` 的自定义 Block `type`）一律输出纯文本列 `{ name, label }`（只显示原始值文本，绝不把自定义表单交互组件直接放进每一行单元格；需要交互或自定义徽标展示时由调用方显式写 `display.list`）。与 C10 §4.10 一致。
  3. **编辑视图（`view: 'create' | 'edit'`）**：生成原生 `form`（`body` 为 `views` 含对应视图的字段控件，`formProps` 白名单原样展开，`required`/`validations` 保留原生语义；`api` 取该动作 `ProApiBinding`；`data` 白名单来自 `dataFields` 或表单 `name` 集合；`edit` 的 `versionField` 自动从原行数据带入）。**写提交严格复用 `WRITE-01` 语义**：
     - `Form` 不设污染查询的 `Form.reload`；改由 `onEvent.submitSucc` 发不带 `data` 的标准 `reload` 动作，`target` 指向编译期生成的唯一 CRUD `name`（不污染 `store.query`、不重置当前页筛选；空页超最大页码收敛由 CRUD 内建逻辑处理）。
     - 弹层/抽屉在途 `loading` 与 `Form` 单飞保证连点只发 1 次请求；`remove`/`batchRemove` 默认包一层原生确认 `dialog`（`confirmText` 可配）；批量写基于 CRUD 选中项主键集合经原生批量动作数据表达式传入，**不自动逐条循环发 N 个请求**（若宿主接口仅支持单条删除，提供显式 `batchMode: 'sequential'` 选项并在文档声明 N 次请求语义，默认仍要求显式 `batchRemove` 接口）。
     - 失败（业务非零码 / 4xx / 5xx / 超时）保留输入、不关弹层、单次错误通知、不自动重放写请求；版本冲突按宿主业务码返回原样提示。
     - `presentation: 'page'` 时生成独立 `page` + `form` 节点，`afterSuccess` 用原生 `redirect`（目标 URL 必须显式给 `afterSuccessUrl` 或由当前资源已声明路由路径推导，未声明路由时回退 `'stay'` 并给成功提示，绝不跳猜测 URL）；`presentation: 'inline'` 只允许配在 `update` 上，映射 CRUD 列 `quickEdit` + 原生 `quickSaveItemApi`（配 `'inline'` 于 `create` 时抛 `ProCompileError('UNSUPPORTED_PATTERN', ...)`）。
  4. **详情视图（`detail`）**：生成原生 `property`（`{ type: 'property', title, column: 3, items: [...] }`），每个 `views` 含 `detail` 的字段生成 `item: { label, content, span: field.colSpan ?? 1 }`：
     - 无字典且无自定义展示：`content` 用原生模板字符串 `` `${name}` ``（`Property.vue` `textOf` 已走 `filterTpl`，且空值兜底 `${name || '-'}` 形态经探针确认后选定）。
     - 有 `dict`/`options`：`content` 传原生 Schema 节点 `{ type: 'mapping', name, map }`（B0 探针验证 `Mapping` 在 `Property` `item.content` 子 SchemaRenderer 上下文中按 `name` 读取行字段；若 `Mapping` 只认 `value` 表达式则生成 `{ type: 'mapping', value: '${name}', map }`（此处单引号内为模板占位字符串）的已验证形态，并在 B0 回填结论）。
     - `field.display.detail` 显式片段优先；敏感字段若配 `sensitive: true` 仅影响持久化/诊断，详情是否脱敏由 `display.detail` 显式配置或宿主 `format` 决定（不在前端猜脱敏规则）。
     - 详情承载默认复用 `pro-resource` 既有详情抽屉模式（无 `read.api` 直接用当前行数据，保证打开零额外请求；配 `read.api` 才进详情抽屉内层 `service`/`form` 拉详情，B0 探针确认 `Service` 初始化拉取字段后选用）。
  5. **接口与操作命名绑定**：`list.api` 编译为 CRUD 原生 `api`（`{ url, method }`），`operation` 绑定形态的透传支持以 B0 探针确认 CRUD/Form 对 `operation` 字段的直接消费为准（M3 已收口请求层；若组件层只收 `api` 对象，由 `pro-resource` 在 `compile.ts` 运行时桥接为 `env.operations` 或经 `requestApi` 原生 `operation` 字段，不回退私发 `fetch`）。
  6. **URL 查询同步与离开守卫**：
     - `view.syncLocation: true`（默认在独立 CRUD 页面预置建议显式开启，编译器原样输出原生 `syncLocation: true`）：独立页走 CRUD 内建 `syncLocation`；嵌入 `app` 页时遵循 `AppRouteOwner` 统一读写白名单 query 的底座规则（`CRUD.vue:619`）。
     - **敏感字段绝不进 URL**：编译器构造 URL 同步/查询参数白名单时自动剔除所有 `sensitive: true` 字段与 `password` 类字段名，并用测试断言 URL 中不出现敏感值。
     - `unsavedGuard: true`：表单 `presentation: 'page'` 或独立编辑态接入既有 `blockRouting` 守卫（P-6）与 `hooks.beforeRouteChange`；弹层/抽屉表单沿用原生关闭确认与 `Form` 脏检查（B0 探针确认底座弹层取消是否已有未保存确认，不重复造确认框）。
  7. **刷新策略 `refresh`（不私造游离轮询）**：
     - `manual`：仅工具栏原生 `reload` 按钮（CRUD 默认 `headerToolbar`/`toolbar` 支持项，B0 确认 Pro 编译输出的工具栏数组写法）。
     - `event`：外部按钮/事件通过标准 `reload` 动作按 `target` 刷新本 CRUD（纯 Schema `onEvent` 已有能力）。
     - `interval`：**底座 CRUD 运行时尚未实现 `interval`/`silentPolling`（meta 有声明、`CRUD.vue` 无实现，见 §6 B0-1）**。因此 G-A 前置 B0-1 走轨道 A 补齐底座后，`refresh.mode: 'interval'` 直接映射原生 `interval: intervalMs`（夹紧 ≥1000ms）与 `silentPolling: silent`；**若 B0-1 未完成，`compileResourceCrud` 收到 `interval` 直接抛 `ProCompileError` 明确报错，绝不在 `pro-resource` 里用 `setInterval` 私造第二套轮询**（守 P-5）。`liveProvider` 类 WebSocket 推送不进入内核，宿主可用 `event` 模式自行在 `env` 监听消息后发 `reload` 动作。
  8. **列显隐记忆 `persistColumnsKey`（纯 JSON、白名单、损坏回退）**：
     - 底座 CRUD 已有 `columnsTogglable` 列显隐交互，但显隐状态是否已持久化需 B0 探针确认；未持久化时，由 `pro-resource` 运行时在挂载后读取宿主传入的存储适配器（默认 `localStorage`，接口同 C5 `ProStorageAdapter`），键名 `${namespace}:pro-columns:${persistColumnsKey}`，值仅为 `Record<columnName, boolean>` 纯 JSON；读取时 `JSON.parse` 包 `try/catch`，损坏数据立即 `removeItem` 并回退全部默认可见；**不持久化列宽拖动以外的任何业务数据或函数**。
     - 若底座 CRUD 未暴露「外部控制列显隐」受控属性（B0 探针确认），则列显隐记忆归入轨道 A 小改（在 `CRUD.vue` 增加可选 `columnsTogglableKey` 持久化支持，Amis 无此键但属于可选扩展新字段、不改默认行为），不在 Pro 层 hack DOM 隐藏 `<th>`。
  9. **字典同源与精确缓存失效**：
     - `dict` 同时驱动搜索项 `options`/`source`、编辑项 `options`/`source`、列表与详情 `mapping.map`，保证「改一处字典选项，四处同步」。
     - 远程字典统一声明为原生 `{ source: api }`（下拉类控件原生 `source`）与列 `map` 物化，缓存继续走 `requestApi` 数字缓存与 ACL-01 分区（P-5）。字典刷新入口在 `vamis-pro/runtime`（纯 TS）提供 `invalidateDictCache(env, dictKeyOrApi)`，内部调 `env.invalidateApiCache({ urlPrefix })` 或 `invalidateApiCache(env, { operation })`（精确失效已核实于 `utils/api.ts:703`），字典写操作（如「字典管理」页保存成功）的 `onEvent.submitSucc` 除 `reload` 列表外，通过标准命名 `actionHandlers`（`invoke` 动作，JS 侧经 `mergeActionHandlers` 注册）调 `invalidateDictCache` 并刷新引用该字典的组件 `name`——JSON 里只出现动作名，不出现函数体（P-4）。

### 4.5 C5 外观与偏好持久化 `ProPreferences`（纯数据白名单 + 原生表单 + 命名空间隔离）｜优先级 P1

- **交叉证据**：S2 Vben 偏好设置（布局/主题/`locale` 等默认值合并 + 业务自定义扩展项 `extensionFields`，其 `label`/`placeholder`/`tip`/`options[].label` 写 i18n key；持久化 `persist: { pick: [...] }` **白名单**且「注入的处理逻辑属于运行时配置，不持久化」；存储驱动自动 JSON 序列化、损坏自动清除返回 `null`）（[偏好设置](https://doc.vben.pro/guide/essentials/settings.html)、[持久化](https://doc.vben.pro/guide/essentials/stores.html)、[缓存](https://doc.vben.pro/guide/essentials/cache.html)）；S3 Umi `layout` 配置（`navTheme`/`layout`/`contentWidth`/`fixedHeader`/`fixSiderbar`/`colorPrimary` 等纯数据布局偏好）与 SettingDrawer 类面板（[布局与菜单](https://umijs.org/docs/max/layout-menu)）；S4 RuoYi 主题风格、页签/侧栏/固定头部等界面设置持久化（[RuoYi 官网](https://ruoyi.vip/) 特性与后台设置说明）。**≥3 流派共性**：外观与壳布局偏好是可持久化的纯数据；持久化只存白名单纯值；运行时回调不进存储。
- **共性本质**：偏好是「可序列化键值数据 + 默认值 + 白名单持久化 + 变更通知」；偏好设置面板本身也只是**一个普通的设置表单**，不应该绑死某种抽屉实现或只能写在演示站脚本里。
- **Vamis 现有家底（代码核实）**：
  - 已有纯数据类型 `AdminAppearance`（`theme: 'cxd'|'antd'|'ang'|'green'|'amber'|'gold'`、`dark`、`density: 'compact'|'comfortable'`、`chromeRadius`、`brandColor`，见 `src/layouts/admin.ts:37`）与 `AdminStyleConfig`（`layout: side|top|mix`、`brandPlacement`、`breadcrumbPlacement`、`asideDark`、`sidebarWidth`、`headerHeight`、`sidebarFolded` 等，`src/layouts/admin.ts:45`）。
  - core 已有 `createThemeChrome(options?: { namespace?, storage? })`（`packages/vamis-core/src/theme-chrome.ts:116`）：按 `namespace` 生成隔离存储键，`read`/`write`/`apply` 管理 `dark`/`density`/`pack`，并支持传入 `target` 根节点避免多实例污染全局 `documentElement`。
  - `runtime.ts` 已有会话存储适配惯例（`storage` 注入、默认 `sessionStorage`），`remember-account.ts` 已有 `RememberAccountStorageAdapter` 局部覆盖适配器模式。
  - 样式设计器代码现位于演示站 `playground/src/pro/demo-style-designer.ts`（演示级实现，非包内通用契约）。
- **共性缺口**：`vamis-pro` 包内没有「偏好默认值合并 + 白名单持久化 + 损坏回退 + 生成原生偏好表单 Schema + 应用到壳与主题」的统一预置；业务自定义偏好项无纯数据声明入口；多实例并存时命名空间隔离与 `createThemeChrome` 接线未收口。
- **落地方案**：
  - 偏好类型直接复用并组合已有接口，不另造冲突键名：`ProPreferences = AdminAppearance & Pick<AdminStyleConfig, 'layout' | 'brandPlacement' | 'breadcrumbPlacement' | 'asideDark' | 'sidebarFolded'> & { locale?: string } & Record<string, unknown>`（`locale` 对应壳语言切换，与 `env.locale` 联动）。`theme` 键沿用 `AdminAppearance.theme`；映射到 `createThemeChrome` 时按其 `pack`/`dark`/`density` 参数转换，转换表集中在纯函数 `toThemeChrome(prefs): ThemeChrome` 中，两边词表差异显式列出（`AdminAppearance.theme` 值域是 `cxd` 等，与 `ThemeChrome.pack` 值域不一致时以 B0 探针核对的 `ThemePack` 实际值域为准做显式映射表，不做隐式字符串强转）。
  - 纯函数（`src/preferences/prefs.ts`，仅 `import type` core）：
    - `mergeProPreferences(defaults, saved): ProPreferences`：深拷贝合并，只接受纯 JSON 原始值（字符串/数字/布尔/纯数组/纯对象），跳过函数与 `undefined`。
    - `pickPersistablePreferences(prefs, persistKeys?: string[]): Record<string, unknown>`：只提取 `persistKeys` 白名单键（默认白名单为上述已知外观与布局键，**不含 `locale` 除非显式加入**，避免误改宿主全局语言），并递归断言无函数、无敏感键（`password`/`token` 命名直接剔除）。
    - `createProPreferencesForm(options: { extensionFields?: ProResourceField[]; persistKeys?: string[] }): SchemaObject`：直接复用 §4.4 的字段控件组装器 `compileProFields(extensionFields)`（把 C4 的字段→表单项纯函数单独导出复用），加上内置外观/布局控件（`switch` 深浅色、`radios`/`select` 布局与密度、`input-color` 品牌色），输出**纯原生 `form` Schema**（`body` 列表 + `actions` 重置按钮），**不内嵌 `drawer`/`dialog` 壳**。调用方放进 `drawer`、`dialog`、`pro-page layout: 'settings'` 或页面任意插槽均可（满足 S2 扩展项与多容器诉求，同时保持 Vamis 容器与表单正交原则）。
  - 存储与运行时接线（`src/runtime.ts` 纯 TS 导出 + `pro-admin` 内聚消费）：
    - `ProStorageAdapter` 接口：`{ getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }`（与 DOM Storage 形状兼容，测试可传内存 Map 适配器）。
    - `createProPreferencesStore({ namespace, storage, defaults, persistKeys })`：读写键统一 `${namespace}:pro:prefs`（默认 `namespace = 'vamis-pro'`，不同应用/租户实例传不同 `namespace` 即互不覆盖）；`load()` 对 `JSON.parse` 失败或解析结果非纯对象时**立即 `removeItem` 并返回深拷贝 `defaults`**（对齐 Vben 损坏清除返回空语义）；`save(prefs)` 只写 `pickPersistablePreferences` 结果；存储写抛错（隐私模式满额）时捕获降级为内存态，不让偏好保存打崩页面。
    - 变更通知只走 JS 钩子：在 `ProRuntimeHooks` 增加可选 `onPreferencesChange?: (prefs: ProPreferences, ctx: ProHookContext) => void`（沿用 `src/renderers/context.ts` 既有钩子注入机制，经 `registerProRenderers({ hooks })` 或 `provideProExtensions({ hooks })` 传入，**绝不写进 JSON Schema**）。`pro-admin` 在 `access`/`preferences` 启用时提供内置「偏好设置」入口按钮（可配 `preferences.entry: 'header' | 'none'`，默认 `'none'` 不自动加按钮以免改变现有布局快照，显式开启时把原生设置按钮节点追加到既有 `AdminAppConfig.header` 节点集合末尾），点击打开 `drawer` 包裹 `createProPreferencesForm` 的原生 Schema；表单值变化实时预览（内存应用 `applyThemeChrome` 到指定根节点），点保存才写 `storage` 并触发 `onPreferencesChange`。
  - 去演示化收口：把 `playground/src/pro/demo-style-designer.ts` 中的通用部分提炼为上述包内纯函数与 `pro-admin` 可选接线；演示站改为消费包内 API（属于 G-D 实施内容，本轮不改演示站代码）。样式规则全部消费现有 `--primary` 等 token 与 `applyThemeChrome` 的 `dark`/`data-theme`/`data-density` 属性（P-7），不在 `vamis-ui` 加 Pro 私有皮肤。

### 4.6 C6 页面组织模板接线（`pro-page` 字段自动接线、左树右表、描述列表与指标卡）｜优先级 P1

- **交叉证据**：S1 Refine `show`/`list` 视图内聚页面头（标题/返回/操作按钮）与资源详情内容；S2 Vben `Page` 包装组件（页头标题/描述/操作区 + 内容容器）与路由 `meta` 标题；S3 Umi `PageContainer`（`header` 面包屑/标题/标签/操作 + 内容区）与详情/设置/结果页布局惯例（见 S3 布局文档）；S4 RuoYi 主从子表（左树右表/上下主从、一对多明细）与表单布局选项（[官网](https://ruoyi.vip/) 代码生成表单布局与子表支持）。≥3 流派共有本质：**「页头（标题/描述/工具栏）+ 内容区按字段或结构插槽填充」与「常见页面骨架（列表/表单/详情/左树右表/指标看板）的标准组装」**。
- **共性本质**：页面骨架是稳定壳，字段与结构片段是可替换内容；显式给的插槽永远优先于自动接线（自动接线只是默认值，不是黑盒）。
- **Vamis 现有家底**：
  - `pro-page` 已支持 12 种 `layout`（`page`/`list`/`form`/`detail`/`dashboard`/`split`/`tree-table`/`wizard`/`settings`/`profile`/`result`/`exception`）与 `frame()` 外框（`title` → `page.title`、`description` → `page.subTitle`、`toolbar` → `page.toolbar`）。
  - 底座已注册 `property`（支持 `items[{ label, content, span }]`、`column`、`mode: table|simple`、`title`、`source` 与 `item.visibleOn`，`Property.vue` 全部核实）、`tree`、`card`/`cards`、`number`/`badge`/`progress` 等展示组件。
  - `Table.vue` 行拖拽完成事件为原生 `orderChange`（`{ movedItems }`）（本仓库源码核实）。
- **共性缺口**：`pro-page` 现在只摆外框，调用方仍需手写内部 `form.body`、`detail.items` 等重复结构；左树右表 `tree-table` 没有现成的「点树节点 → 按节点字段过滤右侧列表并刷新」接线预置；指标卡点击下钻筛选列表需手写事件动作。
- **落地方案**（扩 `pro-page` 可选输入 + 包根纯函数预置，全部产原生 Schema）：
  - `pro-page` 新增可选 `fields?: ProResourceField[]`（与 `crudSpec.fields` 共用同一 `ProResourceField` 定义与 `compileProFields` 纯函数）与 `dicts?: Record<string, ProDictSpec>`：
    - `layout: 'form'` / `'settings'` / `'profile'`：未显式传 `body`/`form` 插槽时，用 `fields` 自动生成 `form`（含 `api` 或 `operation` 显式绑定才提交；未给提交绑定的纯表单只生成表单不猜提交地址）。
    - `layout: 'detail'`：未显式传 `items`/`body` 时，用 `fields` 自动填充 `detail` 的 `items[{ label, content, span }]`（与 C4 详情同一映射函数，含字典标签映射与 `display.detail` 覆盖）。显式传 `items` 时原样尊重调用方（保持现有 12 布局测试快照零变化）。
    - `layout: 'tree-table'`：新增可选 `tree: { source: ProApiBinding; labelField?: string; idField?: string; field: string }`（左树接口显式绑定，节点点击把节点 `id` 写入右侧 CRUD 查询参数 `field` 并重置第 1 页后 `reload`，通过原生 `tree` 节点 `onEvent.click`/`select` + `setValue` 隐藏查询字段 + 目标 `reload` 动作串联，B0 探针确认底座 `tree` 触发事件名与选中值变量名后落定）。显式传 `treeSchema` 或完整 `body` 插槽优先覆盖。
  - 新增包根纯函数预置 `compileProDescriptions(input: { title?: ProDisplayText; column?: number; items: ProResourceField[]; mode?: 'table' | 'simple' }): SchemaObject`（`src/presets/description.ts`）：内部直接生成原生 `{ type: 'property', ... }`，供任何 `page.body`、`drawer.body` 或 CRUD 详情抽屉引用。
  - 指标卡点击下钻预置 `compileProStatFilterCards(input: { items: Array<{ label: ProDisplayText; valueExpr: string; filterField: string; filterValue: unknown; icon?: string }>; targetName: string }): SchemaObject`（`src/presets/stat-cards.ts`）：输出原生 `cards`/`card` 列表，每张卡 `onEvent.click` 执行原生动作序列（`setValue` 设置外层筛选表单或 CRUD `filter` 对应字段值 + `reload` `target: targetName`），值只走数据表达式 `${...}`，不写 JS 函数。指标数字展示复用原生 `number` / `tpl`，不引图表库。

### 4.7 C7 国际化、通知与错误反馈一致性｜优先级 P0（随各批内建）

- **交叉证据**：S1 Refine `i18nProvider` 与 `notificationProvider`（`notificationProvider` 统一成功/失败/权限拒绝 `reason` 提示）；S2 Vben 偏好项文案直接写 i18n key 自动翻译、`locale` 全局偏好（[偏好设置](https://doc.vben.pro/guide/essentials/settings.html)）；S3 Umi 菜单 `menu.<key>` 命名空间映射并可用 `locale: false` 关闭防误翻业务值（[布局与菜单](https://umijs.org/docs/max/layout-menu)）；S4 RuoYi 后台内建国际化支持（[后台手册](https://doc.ruoyi.vip/ruoyi-vue/document/htsc.html)）。≥3 流派共性：**框架自带文案走可热切换的词包命名空间；业务数据 `label`/枚举值不被误翻译；操作结果与错误有统一反馈通道**。
- **共性本质**：「显示什么文字」与「提交什么值」彻底分离；语言切换只更新文字，不清空用户已填草稿、不改变枚举原值、不重新挂载表单组件。
- **Vamis 现有家底（代码核实）**：
  - `proLocalePack`（`zh-CN`/`en-US`）+ `putDisplay`（`src/locale.ts`）：未给字面量时写入 `Pro.*` 词包 key；宿主给字面量时原样写入。
  - `pro-*` 渲染器统一走 `localizeProCompiledSchema(schema, env)`（`src/renderers/localize.ts`）：管线为 `applySchemaEnv` → `translateSchemaText` → `replaceSchemaText`，且**在 Vue `computed` 内读取 `env.locale`**——语言变化时只重新计算并更新编译产物的文案属性，交给同一个 `<SchemaRenderer>` 做局部 diff 更新，不销毁重建表单实例。
  - 脱离 `vamis-pro` 的纯原生 Schema 经 `VamisRoot` 根挂载时，`VamisRoot` 根管线执行同一套 `applySchemaEnv`/`translateSchemaText` 本地化（`localize.ts` 注释明确与之完全对齐）。
  - 底座 `Form` 提交成功/失败原生消息、`env.notify`、`errorInfo` 结构与字段级 `is-invalid` 回显均已具备。
- **共性缺口**：新预置（CRUD 写确认/成功提示、权限拒绝原因、偏好面板、字典加载失败提示）需补齐统一 `Pro.*` 键与英文词条，防止硬编码中文散落在新代码里；`putDisplay` 对「宿主给中文业务字面量但希望随词包翻译」的场景区分规则需写明。
- **落地方案**：
  - **业务文案规则（对齐 `putDisplay` 现状）**：`label`/`title`/`placeholder` 若调用方传含 `.` 的 `Pro.*` 或其他已注册词包 key（由调用方在 `proLocalePack` 或 core `registerLocalePack` 中登记，Pro 提供可选 `localePrefix` 配置如 `'app.order'` 供 `putDisplay` 拼接词包键），输出 key；否则视为业务字面量原样输出（业务字面量默认不被自动硬翻，避免把商品名、人名翻错——与 Umi `menu.<key>` 显式命名空间映射同理）。字段 `name`、枚举 `value`、权限码、URL 永不过 `putDisplay`。
  - **词包补全**：所有新增公共按钮/确认/空态/无权限提示（含「前端权限仅作展示控制」固定声明）/偏好面板标签/刷新失败提示，统一进 `src/locales/zh-CN.ts` 与 `src/locales/en-US.ts` 的 `Pro.*` 命名空间（保持两语言键集严格相等，`pro-locale.test.ts` 扩展守卫）。不修改 core 默认 `en-US` 覆盖宿主自定义翻译（`extendLocale(..., false)` 规则由既有注册入口保证）。
  - **热切不丢草稿验收**：测试在 `pro-resource`（运行时 `computed` 管线）与纯 Schema 经 `VamisRoot` 挂载两种形态下，先修改输入框草稿、改选一个非中英文枚举值（如 `'pending_v2'`），再切换 `env.locale` `'zh-CN' ↔ 'en-US'`，断言：① 表单 `label`/按钮文案变为目标语言；② 输入框草稿值与 select 提交值原样不变、不触发重新提交请求；③ 词包注册的 `Pro.*` 提示同步切换。若 B0 探针发现 `VamisRoot` 根 `replaceSchemaText` 在切换时触发了子 Form 数据重置，回 core/`vamis` 根挂载属主修复 key 稳定性，Pro 不用 `v-if` 重挂载掩盖。
  - **通知与错误反馈**：写操作成功提示优先用原生 `Form`/`action` 成功消息字段或 `env.notify`（B0 确认原生 `Form` 成功消息字段名 `feedback`/`messages`/`toast` 支持矩阵后输出真实字段）；失败沿用 `requestApi` 统一错误链与 `errorInfo`（单次通知，不重复弹两个 toast）；所有通知文案不拼接敏感字段值（`sensitive: true` 字段不进错误详情透传模板）。

### 4.8 C8 工程交接、独立运行与低码模板复用｜优先级 P1 / P2（P2 对齐既有 Pro-04 门槛）

- **交叉证据**：S1 Refine Provider 局部 spread 覆写替代 fork 整个包（[Data Provider](https://refine.dev/core/docs/data/data-provider)）、资源视图可用 `components` 局部覆盖默认页；S2 Vben `accessMode` 可切换前端路由生成与后端菜单模式、支持无壳 `noBasicLayout` 页面独立挂载（[路由](https://doc.vben.pro/guide/essentials/route.html)）；S3 Umi `unAccessible`/`noFound`/`layout` 支持自定义组件或关闭布局局部渲染（[布局与菜单](https://umijs.org/docs/max/layout-menu)）；S4 RuoYi 代码生成产物可导出源码二次修改（其模式是后端代码文件生成，本规划只取「产物脱离生成器可独立维护与局部修改」这一本质，不取 Java 代码生成机制）。≥3 流派共性：**「生成/预置产物不依赖运行时生成器在场也能跑；修改是局部的而非整页 fork；同一页面既能嵌进已有后台也能独立运行」**。
- **共性本质**：低代码/预置的最大长期价值是「起点可交付、后续可演进」——产物一旦交付就是普通前端资产，开发者接管局部不需要反编译器，AI/编辑器改局部不需要理解私有黑盒。
- **Vamis 现有家底**：
  - Pro 规范已确立「生成与运行分离」与「序列化后的普通 Schema 可脱离 Pro 包运行」原则；`compileResourcePage`/`compileLoginPage`/`createAdminApp` 均已是纯函数产出普通 Schema。
  - 通用扩展架构 E1–E4（已验收完成，规格 `2026-12-28-vamis-extension-architecture-design.md` v1.6 `状态: 已完成`）已交付：`vamis.template/v1` 模板信封（模板防覆盖、参数 `props`）、`TemplateParamsPanel` 第 0 档参数面板、`EnvelopeCodec` 自定义信封、`validateSchema`、沙箱工程验证（独立消费方脱离 playground 挂载）。
  - Pro 既有 JS 扩展点：`hooks.transformSchema`/`beforeRouteChange`/`onSessionChange`（`src/renderers/context.ts`）、`override`/`wrap`/`types`、`provideProExtensions` 局部覆盖、`ProAdminHostAdapter`（`provideProAdminHost`）与 `env.parseLocation: false` 嵌入契约。
- **共性缺口**：当前 CRUD/页面产物与 Pro-02 字段契约（执行计划 §9.1 未勾项）尚未统一为「通用字段元数据纯编译器」；`vamis.template/v1` 模板库（Pro 规范 §9.6.2 预置模板方向）尚未把通用 CRUD/详情/偏好模板做成可直接接 `TemplateParamsPanel` 的参数化模板；npm 预编译产物（ESM + `.d.ts` + 免 Tailwind `@source` 的 CSS）与仓库外空目录安装验证仍属未授权门槛。
- **落地方案**：
  - **纯 Schema 独立可运行硬门槛**：所有 `compile*` 纯函数（含 `compileResourceCrud`、`compileProFields`、`compileProDescriptions`、偏好表单）输出**只含已注册原生 Amis type**（不含 `pro-*` type）的纯 JSON。测试必须把这批纯 Schema 深拷贝并 `JSON.parse(JSON.stringify(...))` 往返后，在**不 import `vamis-pro/renderers`、不调 `registerProRenderers`** 的干净测试环境中，用 Vue `VamisRoot` 与 SDK `vamis.embed` 双入口挂载成功（交互可用、写操作 `WRITE-01` 通过）。
  - **三种局部接管方式并存，替代整页 fork**：
    1. **配置级局部覆写**：`withResourceActionOverrides`（C2）覆写指定动作接口/参数；字段级用 `ProResourceField.display` / `formProps` / `columnProps` 精确覆盖单字段表现。
    2. **Schema 树级局部变换**：宿主用 `hooks.transformSchema`（`pro-admin` `schemaUrl` 或外层包装）或纯函数 `mapSchemaNodes(schema, predicate, updater)`（包根新增纯工具函数，深拷贝返回，只改命中节点）按 `name`/`id`/`type` 定点替换某个按钮或列。`vamis.template/v1` 的 `props` 槽位映射用于结构化替换已声明插槽。
    3. **渲染器/行为级 JS 扩展**：`override`/`wrap`（替换或包装某个 `pro-*` 根组件）、`types`（追加私有 `pro-*` type）、`env.actionHandlers`（`invoke` 自定义动作名）——全部只走 JS API，不污染 JSON。
  - **低码模板复用（高码为主、模板为辅、设计器辅助）**：把 `compileResourceCrud` 的静态骨架预编译为**纯原生 Schema 骨架**，封装为符合 `vamis.template/v1` 的通用模板资产（放 `src/presets/templates/` 纯数据文件，不带函数）：参数声明 `params` 只暴露**标量与简单字符串数组/键值**（如 `title`、`listUrl`、`createUrl`、`fieldsJson` 或预定义字段枚举键、`primaryField`、`detailMode`），经 E4 已交付的 `paramsToFormSchema` / `TemplateParamsPanel` 第 0 档表单直接渲染参数面板；复杂字段结构不硬塞进第 0 档（遵守沙箱缺口 G4 已知边界，字段级深度编辑留给高码 `compileResourceCrud` 或后续 D1/D2 设计器规划，不在本规划自造重型字段设计器）。模板 `apiVersion: 'vamis.template/v1'`、ID 防覆盖与实例隔离直接复用 E3 内核，不另写模板注册表。
  - **嵌入与独立双模式**：
    - 独立模式：`createAdminApp`/`pro-admin` 内层 `app` 管导航，一个浏览器窗口一个实例写全局 hash；离开确认与 URL 白名单同步走底座。
    - 嵌入模式：已有 vue-router 宿主只消费 `compileResourceCrud` 单页结果（普通 `crud`/`page` Schema），或通过 `ProAdminHostAdapter` 注入 `location`/`updateLocation`/`jumpTo`/`watchRouteChange` 并设置 `env.parseLocation: false`（不改写浏览器地址栏）；同屏多实例用内存导航（P-6）。
  - **npm 预编译产物与仓库外安装（严格归既有 Pro-04 门槛，本规划不越权翻牌）**：`@maxid-open/vamis-pro` 当前 `private: true`，`PRO_CAPABILITY_MANIFEST` 中 `npm-public-publish`、`oauth2-vendor-sdk-builtins`、`pro-02-03-04-roadmap` 均为 `planned`，`capability-manifest.test.ts` 双向锁定 `private` 与执行计划勾选状态。预编译 ESM + `.d.ts` + 免 `@source` CSS 构建与「仓库外空目录 `npm pack` tarball 安装消费」验收，归入 §7 G-E 的**前置依赖 Pro-04 授权项**，只有用户显式批准 Pro-04 且全部验收通过后才修改 `private` 与 manifest；本规划所有 P0/P1 交付在 `private: true` 下即可完整验收（与 E4c 独立消费方沙箱同样的 workspace/tarball 源码消费方式）。


### 4.9 C9 顶部页面加载进度条与左侧导航菜单转场｜优先级 P1

- **交叉证据（一手源码与官方文档实测）**：
  - **顶部加载进度条**：
    - S2 Vben 5 官方默认偏好 `transition: { enable: true, loading: true, name: 'fade-slide', progress: true }`，其中 `progress` 注释即「是否开启页面加载进度动画」（[Vben 配置](https://doc.vben.pro/guide/essentials/settings.html)）。Vben 5 源码 `packages/@core/base/shared/src/utils/nprogress.ts` 实现 `startProgress`/`stopProgress`：动态 `import('nprogress')`（用到才加载），`configure({ showSpinner: true, speed: 300 })`，且 **`start`/`done` 均包在 `try/catch` 中静默降级**（源码注释原话：「进度条是增强体验：nprogress 加载失败时静默降级（不抛出），调用方可放心 fire-and-forget」）。Vben 5 `packages/@core/base/design/src/css/nprogress.css` 把 `#nprogress .bar` 设为 `@apply bg-primary fixed top-0 left-0 z-1031 h-0.5 w-full`，`#nprogress` 设 `pointer-events-none`，`peg` 光晕用 `hsl(var(--primary))`。
    - S4 RuoYi 系官方实现：RuoYi-Plus 官方手册《路由配置与守卫》（[原文链接](https://ruoyi.plus/frontend/router/config-guards.html)）在 `router.beforeEach` 首行 `NProgress.start()`、`router.afterEach` 调 `NProgress.done()`，`NProgress.configure({ showSpinner: false, minimum: 0.1, easing: 'ease', speed: 500, trickle: true, trickleSpeed: 200 })`，自定义 `src/assets/styles/nprogress.scss` 中 `.bar` 为 `background: var(--el-color-primary)`、`height: 3px`、`pointer-events: none`，并展示 `<transition :name="transitionName" mode="out-in">` 页面过渡（`.fade-transform` `transition: all 0.3s ease`，由 `layout.animationEnable` 偏好开关控制）。经典 RuoYi-Vue 与 Ant Design 官方文档「社区精选组件」亦把 `nprogress` 列为「顶部进度条」标准生态方案（[Ant Design 社区精选组件](https://3x.ant.design/docs/react/recommendation-cn)）。
    - 企业生产壳实证（用户指定参考仓 `xdmp/xdmp-frontend/web-shell`，只读核查未改动）：
      - 进度条：`web-shell/src/permission.ts:11` `NProgress.configure({ showSpinner: false })`，`beforeEach` 第 32 行 `NProgress.start()`，在重定向登录、白名单放行、菜单未加载拉取成功/失败、catch 等 **7 处以上分支分别手写 `NProgress.done()`**（第 40/46/72/83/93/102/109 行）；`web-shell/src/App.vue:365` 仅写 `#nprogress .bar { background: var(--el-color-primary) !important; }`，未覆盖高度。
      - 侧栏与菜单转场：`web-shell/src/styles/sidebar.scss` 中外层 `.main-container { transition: margin-left .28s }`（第 4 行）、`.sidebar-container { transition: width 0.28s }`（第 10 行）、`.horizontal-collapse-transition { transition: 0s width ... }`（第 19-20 行关闭内层菜单自带宽度过渡）；`web-shell/src/layout/components/Sidebar/index.vue:37` 给 `el-menu` 显式传 `:collapse-transition="false"`，并通过 `syncExpanding(opened)` + 280ms `expandTimer` 维护 `is-expanding` 状态（源码注释：「与侧栏 width 0.28s 同步：展开过程中先不要露出返回文字」），`beforeUnmount` 执行 `clearTimeout(this.expandTimer)`；文字用 `span { white-space/opacity }` 过渡（`transition: opacity 0.12s ease`，第 250 行），折叠态文字直接隐藏、图标用绝对定位居中（`left: 50%; top: 50%; transform: translate(-50%, -50%)`），折叠宽度 `64px`（`layout/index.vue:289` `width: 64px !important`）。
      - 菜单项反馈与移动端：`sidebar.scss` 中 `.el-menu-item { transition: .3s }`（背景/字色过渡，第 397 行）、激活项 `::before` 左侧 **3px 宽指示条**（`position: absolute; left: 0; top: 0; height: 100%`）带 `transition: .3s`；移动端 `.mobile .sidebar-container { transition: transform .28s }`、收起态 `transform: translate3d(-$sideBarWidth, 0, 0)` 配 `.drawer-bg` 遮罩点击关闭；`web-shell/src/store/modules/app.ts:29,41,51-59` 维护 `sidebar.withoutAnimation`（用户手动 `toggleSideBar` 置 `false` 播动画，程序化 `OPEN_SIDEBAR`/`CLOSE_SIDEBAR` 传 `withoutAnimation` 抑制动画）。
    - 旁证边界（诚实说明）：S1 Refine（headless）与 S3 Umi `ProLayout` 内核本身不强制全局顶部进度条，主要用组件级 `loading`/骨架反馈；顶部进度条属于 **Vben 偏好、RuoYi/RuoYi-Plus 守卫、xdmp `web-shell` 生产壳与 AntD 生态惯例（≥3 壳层流派共有）**，因此做成壳层可选开关，不强行塞进每个组件。

  **关于「1px 还是 2px」的核实结论**：用户印象中「好像 1px」，经源码实测主流标准是 **2px**，不是 1px：
  | 来源 | `.bar` 高度实测 | 右上角 spinner 默认 | 颜色来源 |
  |---|---|---|---|
  | NProgress 官方默认（`nprogress.css:15`） | **`2px`**（`height: 2px`） | 显示（默认） | 默认蓝，可配 |
  | Vben 5（`nprogress.css` `h-0.5`） | **`2px`**（Tailwind `h-0.5` = 0.125rem = 2px，注意不是 `h-px`） | 工具类写 `true`，偏好场景常关 | `bg-primary` token |
  | `xdmp/web-shell`（未改高度只改背景色） | **`2px`**（沿用 NProgress 默认） | **`false`**（`permission.ts:11` 显式关闭） | `var(--el-color-primary)` |
  | RuoYi-Plus（自定义 `nprogress.scss`） | `3px`（自定义覆盖） | **`false`** | `var(--el-color-primary)` |

  因此本规划锁定：**默认高度 `2px`**（与 NProgress 默认、Vben 5、`web-shell` 三处一致），允许显式配置整数 `1–4` px（兼容想要 1px 或 3px 的宿主），右上角 spinner 默认 `false`（减少视觉噪音，与 `web-shell`/RuoYi 一致），进度条与光晕颜色一律用 `var(--primary)`。

- **共性本质**：壳级页面切换需要「不打断当前内容阅读的非阻塞进度暗示」（区别于组件内部 loading 遮罩），并且左侧菜单转场必须是一条**协调的时间轴**——容器宽度、主内容偏移、文字显隐、图标居中、箭头旋转在同一节奏内完成，不能各自动画互相打架或在宽度未到位时挤出文字。

- **Vamis 现有家底与精确缺口（源码核实）**：
  - **进度条家底**：底座 `packages/vamis-ui/src/styles.css:523` 的 `--progress-bar-h: 8px` 与 `type: 'progress'` 是**业务数值进度条**（8px 条状/环形值展示），不是壳加载指示；全仓 `vamis`/`vamis-ui`/`vamis-pro`/`vamis-core` 与 Amis 均无 `nprogress`/`loadingBar` 顶部进度条实现。`pro-admin` 在 `schemaUrl` 远程配置加载时（`src/renderers/pro-admin.ts:417,633-637`）把内层 `app` 整体换成一个纯文本 `div`（`data-pro-admin-loading`，文案 `Pro.runtime.loading`），首次之后刷新壳配置也会闪掉整页内容。
  - **侧栏与菜单转场现状**：
    - `App.vue`（`packages/vamis/src/renderers/layout/App.vue`）桌面侧栏通过 `.vamis-app__layout` 的 `display: grid` 列宽切换：`13rem minmax(0, 1fr)`（208px）与 `.is-folded` 的 `4rem minmax(0, 1fr)`（64px）（`packages/vamis-ui/src/styles.css:15480-15485`），**没有 `transition` 声明**；折叠状态 `sidebarFolded` 是 `App.vue` 内部 `ref`（第 558-565 行），内部 `toggleSidebar` 只翻本地 ref。
    - `.vamis-app__nav` / `.vamis-app__nav.is-active` 无过渡属性，激活样式固定为实底 `var(--primary)` + `var(--primary-foreground)`（`styles.css:15313-15321`）。
    - `AppAsideNav.vue:127` 子菜单容器用 `v-if="!folded && isOpen(item)"` **立即挂载/卸载**，`.vamis-app__submenu-children` 为普通 flex 列（`styles.css:15665`），无高度动画；折叠态 `.vamis-app__nav-label` 直接 `display: none`（`styles.css:15496`），而壳模式下 `.vamis-app--shell .vamis-app__nav-label` 设了 `overflow-wrap: anywhere`（`styles.css:15707` 附近）——**若不加编排直接给列宽加动画，文字会在侧栏变窄的 280ms 内逐字断行挤压**。
    - 已有基础：折叠态悬浮子菜单已用 `VamisOverlay`（`.vamis-app__submenu-flyout`）渲染并带 `scheduleCloseFlyout`/`cancelFlyoutClose` hover 桥（`App.vue:1278` 附近）；移动端 `.vamis-app__aside` 已有 `transform: translateX(-100%)` + `transition: transform 0.18s ease-out` 和 `[dir="rtl"]` 方向支持（`styles.css:15447-15463`）。

- **落地方案**：

  #### A. 配置契约（纯数据，扩展新可选字段，不改任何 Amis 原生字段语义）

  `pro-admin` 新增可选 `progressBar`、`motion`、`menuStyle` 三个输入（`app` 底座对应接收 `progressBar`、`motion` 扩展字段；缺省不传时 `type: 'app'` 行为与今天完全一致）：

  ```ts
  export interface ProProgressBarConfig {
    enabled?: boolean           // 也支持布尔简写 progressBar: true；pro-admin 默认 false（保快照），企业预置建议 true
    height?: number             // 像素整数，默认 2，合法区间 1–4（越界抛 ProCompileError）
    showSpinner?: boolean       // 右上角小圆环，默认 false（对齐 web-shell / RuoYi）
    delayMs?: number            // 延迟出现阈值，默认 120ms（普通壳请求小于 120ms 直接完成则不显示；内联路由切换 route-nav 走 immediate 立即显示）
    minVisibleMs?: number       // 一旦显示，最短停留时长，默认 200ms（防一闪而过）
    scope?: 'shell' | 'viewport' // 默认 'shell'（相对应用视口顶部 fixed）；嵌入宿主已有顶栏时用 'viewport'（定位在壳内容区顶部，不盖宿主顶栏）
  }

  export interface ProShellMotionConfig {
    sidebar?: boolean           // 桌面侧栏宽度折叠过渡；app 裸组件默认 false（保 Amis compare 零漂移），pro-admin 默认 true
    submenu?: boolean           // 内联子菜单展开/收起高度过渡 + 箭头过渡，默认随 sidebar
    flyout?: boolean            // 折叠态悬浮子菜单淡入过渡，默认随 sidebar
    page?: boolean | 'fade' | 'fade-slide' // 页面内容切换过渡，默认 false（对齐 Vben transition.enable/name 与 RuoYi 页面动画开关）
    durationMs?: number         // 统一时间轴时长，默认 280ms（对齐 web-shell 0.28s），合法区间 100–500
  }

  export type ProMenuStyle = 'solid' | 'indicator' // 默认 'solid' 保持现状实底；'indicator' 为左侧 3px 主色指示条样式
  ```

  属性接收类型简写约定：`progressBar` 在 `pro-admin`/`app` 上的输入类型为 `boolean | ProProgressBarConfig`（`true` 等价 `{ enabled: true }`，缺省 `false`）；`motion` 输入类型为 `boolean | ProShellMotionConfig`（`pro-admin` 缺省开启默认项，`app` 裸组件缺省关闭，`true` 等价默认开启项，`false` 全部关闭）；`ProShellMotionConfig` 另含可选 `collapseWidth?: number`（桌面折叠宽度 px，默认 `64` 即 Vamis 现有 `4rem`，合法范围 `48–96` 整数）。

  #### B. 顶部进度条：纯状态机 + 作用域 DOM，不引 `nprogress` npm 包、不绑全局请求

  1. **为什么不用 `nprogress` 库**：
     - NProgress 通过 `document.body.appendChild` 操作全局固定 `#nprogress` ID 节点并自带硬编码颜色 CSS 文件——违背多实例隔离（同页两个 `pro-admin` 会抢同一个 `#nprogress` DOM）、P-7 token 样式纪律（还要额外引外部 css 再 `!important` 覆盖）和嵌入隔离。
     - Vamis 已有完整 CSS transition/`@keyframes` 与 token 体系，用**纯 Vue 渲染一个壳内 `<div>` + 纯 TS 状态机**（约百行无依赖代码）即可等价实现，还能彻底去掉 NProgress 的高频 `setInterval` trickle 定时器。
  2. **状态机放哪、怎么守包边界**：纯 TS 状态机 `createProProgressController(options)` 放 `packages/vamis-pro/src/runtime.ts`（纯 TS、不 import `vue`，可放内部模块 `src/progress-controller.ts` 由 `runtime.ts` re-export，遵守 `package-boundary` 对 `runtime.ts` 闭包的规则）。它只管理 `Set<token>` 活跃任务集、`delayTimer`/`minTimer` 两个受管 `setTimeout` 与订阅回调，**无任何 DOM/window 依赖**，Node fake timer 可 100% 测。
     - 接口：`start(options?: { immediate?: boolean }): () => void`（返回该任务的幂等 `done` 释放函数，重复调用只生效一次；`immediate: true` 跳过 `delayTimer` 立即进入 `active` 并记录 `shownAt`，仍受 `minVisibleMs` 约束）、`doneAll(): void`、`subscribe(fn): () => void`、`updateConfig(partial)`、`dispose(): void`（清空全部定时器、清空任务集、通知归零、清订阅）。
     - **状态推导（基于真实计数，不伪造随机百分比）**：
       - 任务加入 → 若当前未显示，启动 `delayTimer`（`delayMs` 默认 120ms）；到点时若任务集仍非空 → 置 `visible = true` 并记录 `shownAt`。
       - 任务移除 → 若任务集归零且 `visible`：计算剩余最短停留 `max(0, minVisibleMs - (now - shownAt))`，用 `minTimer` 延迟到点后执行收束（`finishing = true` → CSS transition 把内条推到 `scaleX(1)` 并淡出）；`delayTimer` 未到点则直接取消计时器不显示。
       - `finishing` 动画结束（监听一次 `transitionend` + 300ms 兜底 timeout 双保险）后彻底移除可见状态回到 `idle`，中间若有新任务进来立即取消收束恢复流动态（连续切页条不断流）。
     - **纯 CSS 流动动画，零 JS 轮询**：内条用 `transform: scaleX(...)`（GPU 合成，不改 `width` 避免 reflow；`[dir="rtl"]` 下 `transform-origin` 切到右侧）配合 CSS `@keyframes vamis-pro-progress-indeterminate` 做缓慢推进到 80% 区间往返流动，`active` 态外层容器立即满透明度 `opacity: 1`（`transition: none`，保证短任务也清晰可见），进入 `finishing` 态时内条 CSS transition `transform 180ms` 收束到 `scaleX(1)`、外层容器延迟 150ms 后 `opacity 200ms` 淡出（总可见约 450–500ms）。**全程 JS 只有上述 2 个低频 `setTimeout`**，卸载 `dispose` 清零，绝无游离 interval（守 P-5/P-9 与基线门禁）。
  3. **挂载位置与 `pro-admin` 接线（不改底座也能完整跑通 C9 主路径）**：
     - **外层壳进度条**：`pro-admin`（Vue 渲染器，本就在 `src/renderers/` 可用 Vue 与 DOM API）在自身根容器渲染一个进度条节点（`class="vamis-pro-progress"`，CSS 放 `packages/vamis-pro/styles.css`），驱动源只包含**壳级任务**：
       1. `pro-admin` `schemaUrl` 初始/变更拉取（接管 `remoteLoading`）；
       2. 路由切换与异步守卫等待（含 `hooks.beforeRouteChange` 返回 Promise 期间、C3 `ProAccess` `subjectApi` 首次加载与权限复核守卫 pending、目标路由内嵌页面远程 `schemaUrl`/`schemaApi` 拉取——通过 B0 探针 P-12 确认的 `app` 加载状态通知桥把内层 `app` 远程页加载事件传给 `pro-admin`；若 `pro-admin` 只拿到 `app` 内部状态无桥接，则由 `app` 自身的进度条节点直接承担内层路由加载，见下条，**两层共用同一个 controller 语义但各管各的作用域，绝不重复同时显示两根条**）。
     - **单一可见条归属规则（避免双条叠罗汉）**：当 `progressBar.enabled` 开启时，统一由 **`pro-admin` 外层那一根进度条**负责显示；`pro-admin` 通过既有 `childEnv`（`pro-admin.ts` 已创建并向内层 `provideEnv` 的 `childEnv`）挂一个纯函数回调句柄（如 `childEnv` 的非 Schema 运行时属性或由 `pro-admin` 监听的自定义内部事件/共享 `AppLoadingBus`——**具体通道按 P-12 探针选最贴合 core `RendererEnv` 现有扩展字段的方式**，优先复用 `env` 上已有的页面加载状态通知或给 core `RendererEnv` 增可选内部钩子类型，不在 JSON Schema 上传函数）。这样 `app` 内远程页加载只需通知这个句柄 `start/done`，外层进度条统一计数显示；`app` 自己不再渲染第二根条。
     - **独立 `type: 'app'`（不走 `pro-admin`）**：若用户直接在原生 Schema 里给 `type: 'app'` 配 `progressBar: true`，由 `App.vue`（`packages/vamis`）自己渲染一根同 class 规范的原生进度节点（样式放 `vamis-ui/src/styles.css` 的 `app` chrome 规则区），此时 `pro-admin` 不参与；当 `pro-admin` 开启 `progressBar` 时，它在编译内层 `app` Schema 中**不向下传 `progressBar`**（或显式置 `false`），保证同一时刻 DOM 里只有一根可见进度条。
     - **保留当前页内容，不再整页闪纯文本**：`progressBar.enabled` 且壳已成功加载过一次（已有 `compiledApp.value.schema`）后，因 `schemaUrl` 重新拉取处于 `remoteLoading` 时，`pro-admin` 继续渲染已有壳 Schema（顶部进度条提示刷新中），仅在**首次尚无内容**时才显示带 `role="status"` 的加载容器（且不再只是干巴巴文字，带基础加载指示）。这是对 `pro-admin.ts:622` 现有分支的最小增量改进（仅在 `progressBar.enabled` 时走新分支，默认 `false` 完全走原分支）。
  4. **任务来源白名单（绝不绑所有 HTTP）**：
     - 计入：壳 `schemaUrl` 拉取、路由切换（内联 `pages` 前端路由 `loc.value.path` 变化发 `route-nav` 任务、`immediate` 立即显示并在 `nextTick`+下一帧释放；`app` 远程页 `schemaApi` 拉取发 `route-schema` 任务）、异步路由守卫（`beforeRouteChange` Promise、`ProAccess` 守卫 pending）、宿主 JS 手动调用 `useProProgress()`（由 `pro-admin` provide 的 `{ start, done }` JS API，供宿主大文件导出/批量任务等显式调用）。
     - **不计入**：CRUD 翻页/筛选/排序/轮询、Form 提交与校验、普通按钮 `ajax` 动作、字典 `source` 下拉加载——这些继续用底座组件自身的 `loading`/`Spinner`（对齐 Vben `transition.progress` 与业务 `loading` 分离，以及 P-5 不侵入 `requestApi` 内核）。提供配置项 `progressBar.includeApiUrls?: string[]`（默认空数组）供宿主显式点名少量特殊 URL 前缀纳入进度条（通过 `wrapFetcher` 只包装匹配前缀的请求并在 `finally` 调任务 `done`），默认不开启。
  5. **视觉、a11y 与样式归属**：
     - 结构：外层 `div.vamis-pro-progress`（`pointer-events: none`、`role="progressbar"`、`aria-label` 取 `Pro.progress.loading` 词包 key 经 `env.translate` 翻译、`aria-busy` 或数据属性标识活跃态；不确定态不设 `aria-valuenow`）→ 内层 `.vamis-pro-progress__bar`（`background: var(--primary)`）+ 可选 `.vamis-pro-progress__spinner`（`showSpinner: true` 时渲染，颜色 `var(--primary)`，`aria-hidden="true"`）。
     - `scope: 'shell'` 时相对应用壳根 `position: fixed; inset-inline-start: 0; inset-inline-end: 0; top: 0`（若嵌入在宿主演示框/子容器内，宿主可传 `scope: 'viewport'` 改为 `position: absolute; top: 0` 并把外层壳根设为 `position: relative; overflow: hidden` 的包含块——注意此时 overflow 裁剪不能裁掉侧栏 flyout，因此 `viewport` 模式只裁纵向或定位到主内容列顶部 `.vamis-app__main` 上方，B0 探针确认包含块不裁浮层）；`z-index` 用局部 CSS 变量 `--vamis-pro-progress-z`（默认高于壳吸顶 header，低于全局 Dialog/Drawer 浮层，避免盖在弹窗上面——值与 core 浮层 z-index 标尺对齐，不写死 99999）。
     - 光晕 `peg` 与阴影全部用 `var(--primary)`（可用 `color-mix(in srgb, var(--primary) 45%, transparent)` 做柔光，禁 hex 字面量）。样式守卫 `pro-style-source` / style-system 全过。
     - `@media (prefers-reduced-motion: reduce)`：关闭流动 `@keyframes`，保留静态 2px 纯色条（仍表达「正在加载」，不用运动表达）。

  #### C. 左侧导航菜单转场：单宽度时间轴 + 文字延迟显隐 + 子菜单可访问动画

  1. **落点与默认行为边界（保 Amis 对照零漂移）**：
     - 底座 `App.vue` / `AppAsideNav.vue`（`packages/vamis/src/renderers/layout/`）与 `packages/vamis-ui/src/styles.css` 支持可选 `app` 扩展字段 `motion` 与 `menuStyle`。**`type: 'app'` 未传 `motion` 时，所有现有类与 CSS 行为保持不变**（桌面 `grid-template-columns` 不加 transition、子菜单仍走原 `v-if` 路径或 `0fr` 关闭态 CSS 默认 `transition: none`，确保轨道 A `pnpm compare --page app` 前后像素零差异、不触发 Amis 组件百分比变动）。
     - `pro-admin` 新增 `motion`（默认 `{ sidebar: true, submenu: true, flyout: true, durationMs: 280, page: false }`，传 `motion: false` 可整体关闭）与 `menuStyle`（默认 `'solid'`），在编译内层 `app` Schema 时写入 `motion`/`menuStyle` 扩展字段。由于 `vamis-pro` 只产出 JSON Schema 给 `SchemaRenderer`，**`vamis-pro` 一行底座组件代码都不用 import**，严格遵守 `package-boundary`。
  2. **桌面宽度与主内容区同步过渡（单时间轴）**：
     - 当 `motion.sidebar` 开启时，`App.vue` 根/布局容器加类 `vamis-app--motion` 并写内联 CSS 变量 `--pro-motion-duration: ${durationMs}ms`（CSS 侧用 `var(--pro-motion-duration, 280ms)` 与缓动 `cubic-bezier(0.2, 0, 0, 1)`，所有侧栏宽度、主内容、顶栏固定区宽度、折叠钮图标旋转统一引用这一个变量——消除 `web-shell` 里 `0.28s` 与 `.3s` 混用的轻微不同步）。
     - `.vamis-app--motion .vamis-app__layout` 在桌面媒体查询（`min-width: 1024px`）下加 `transition: grid-template-columns var(--pro-motion-duration) cubic-bezier(0.2, 0, 0, 1)`，列宽继续在 `13rem`（208px，或 `sidebarWidth` 配置值）与 `4rem`（64px，或 `motion.collapseWidth` 可配项，默认保持 Vamis `4rem`）间切换；B0 探针 P-11 用 Chromium 实测 `grid-template-columns` 插值帧率与最终计算宽度精确等于目标值（现代 Chromium 支持 grid 轨宽插值；若探针发现插值不平滑，再在 `vamis-app--motion` 下改 flex + `width` 过渡，只选一条主路径实现，不两套并存）。
     - 收起/展开态的类切换立即生效以保证路由与菜单激活态逻辑不变，纯视觉过渡交给 CSS。
  3. **文字、分组标题与图标的显隐编排（单时间轴纯 CSS，不用 JS timer 硬卡文字）**：
     - `.vamis-app--motion` 下，`.vamis-app__aside` 与菜单项统一 `overflow-x: hidden`，`.vamis-app__nav-label` 强制 `white-space: nowrap`（覆盖壳模式 `overflow-wrap: anywhere` 的折行倾向，避免过渡中文字换行）。
     - **收起时（立即隐字）**：仅桌面 `@media (min-width: 1024px)` 内生效：`.vamis-app__nav-label` 覆盖折叠态旧规则为 `display: inline` + `opacity: 0`（`transition: opacity 0s linear 0s` 立即透明）+ `max-width` 从 `20rem` 平滑收到 `0`（过渡时长 `var(--pro-motion-duration)`），图标 `padding-inline`/`gap` 同步过渡至居中（折叠 `aside` 横向 `padding-inline` 过渡到 `0`，消除侧栏内边距造成的 8px 图标偏右），文字不折行、图标不瞬移、不挤压。移动端抽屉保持展开布局不受这些规则影响。
     - **展开时（延迟淡入）**：纯 CSS `transition` 驱动——label 从 `max-width: 0; opacity: 0` 恢复到 `max-width: 20rem; opacity: 1`，其中 `max-width` 用 `var(--pro-motion-duration)` 全程插值，`opacity` 用 `calc(var(--pro-motion-duration) * 0.5)` 时长加 `calc(var(--pro-motion-duration) * 0.35)` 延迟（默认 280ms 时即约 98ms 侧栏已展开过半后开始淡入、约 238ms 完成），无需 JS 计时器压文字（`App.vue` 的 `is-expanding` 根类与受管 `expandTimer` 保留以兼容既有状态与测试，但 CSS 不再用它把文字锁为 `opacity: 0`）。
  4. **子菜单展开/收起高度过渡（不用 JS 量 scrollHeight，且守键盘可访问性）**：
     - `motion.submenu` 开启时，`AppAsideNav.vue` 把子菜单容器改为带状态类的外层网格容器：`<div class="vamis-app__submenu-wrap" :class="{ 'is-closed': !isOpen(item) }" :inert="!isOpen(item) ? '' : undefined">`（内层保留 `.vamis-app__submenu-children`），CSS 用现代纯 CSS `grid-template-rows` 插值：`grid-template-rows: 1fr` ↔ `0fr`，`transition: grid-template-rows var(--pro-motion-duration) cubic-bezier(0.2, 0, 0, 1)`，内层 `overflow: hidden; min-height: 0`。
     - **关闭态不可聚焦（关键 a11y 细节）**：`0fr` 高度为 0 但 DOM 还在，若不处理，键盘 `Tab` 会聚焦到看不见的子菜单按钮。因此在关闭态给外层设 `inert`（Chromium 原生支持 `inert` 属性阻止聚焦与点击）并在 `transition` 结束后（或兜底 timeout 后）置 `visibility: hidden`，展开开始前立即移除 `inert` 与 `visibility: hidden`；同时保留 `aria-expanded` 在触发按钮上的正确布尔值。未开启 `motion.submenu` 时继续走原 `v-if` 分支（零行为变化）。
     - 箭头旋转：核实 `VamisCaret` 的 `open` 视觉实现（B0 探针 P-11 顺手确认它是改 SVG path 还是 CSS transform），只补 `transition: transform 160ms ease`（或对应属性过渡），不重复写旋转角度导致反向。
  5. **折叠态 flyout 与移动端抽屉过渡**：
     - flyout：在 `motion.flyout` 开启时给 `.vamis-app__submenu-flyout` 加开合过渡（`opacity` + `translateX(4px)` 微位移，`150ms ease-out`；`[dir="rtl"]` 位移取反），hover 打开/关闭延时复用 `App.vue` 已有的 `scheduleCloseFlyout`/`cancelFlyoutClose`（P-11 探针记录现有延时时长，若现有延时为 0 导致斜向移入闪烁，仅在 `motion.flyout` 开启时把关闭延时设为 `160ms` 默认可配，不动默认 `app` 行为）。
     - 移动端抽屉：沿用现有 `.vamis-app__aside` `transform: translateX(-100%)` / `.is-open` 与 `[dir="rtl"]` 规则，仅在 `.vamis-app--motion` 下把过渡时长统一为 `var(--pro-motion-duration, 280ms)`；遮罩 `.vamis-app__backdrop` 加 `opacity` 淡入淡出（`v-if` 改 `Transition` 或渐隐类，默认 `app` 不加过渡保持对照不变）。移动端点击菜单项跳转后的自动收起沿用正常滑动动画（时长同 `--pro-motion-duration`），只有跨断点 resize 走无动画抑制。
  6. **`withoutAnimation` 程序化抑制与初始帧保护**：
     - 在 `App.vue`（或 `pro-admin` 控制 `motion` 开关时）增加内存态 `motionSuppressed`：初始挂载首个 `requestAnimationFrame` 前、窗口 `resize` 导致跨越 `1024px` 桌面/移动断点（用 `matchMedia('(min-width: 1024px)')` 监听 `change`，不手写高频 resize 计算）时、以及从存储恢复 `sidebarFolded` 偏好初次同步时，给根节点临时加 `.is-without-motion` 类（`.is-without-motion, .is-without-motion * { transition: none !important }`），下一帧移除。
     - 效果对齐 `web-shell` 的 `withoutAnimation`：浏览器窗口缩放、手机旋转屏幕、首次刷新页面时侧栏不会莫名其妙从 0 滑出来或播一遍折叠动画；只有用户真实点击折叠钮/菜单项才播过渡。
  7. **`menuStyle` 激活样式与悬停过渡（全部走 token）**：
     - `.vamis-app--motion .vamis-app__nav` 加 `transition: background-color 160ms ease, color 160ms ease`。
     - `menuStyle: 'solid'`（默认）：保持现有 `background: var(--primary); color: var(--primary-foreground)` 不变。
     - `menuStyle: 'indicator'`（对应 `web-shell` 左侧 3px 指示条产品风格）：激活项 `.vamis-app__nav.is-active` 背景用 `var(--select-option-hover-bg)`（已核实 token）、文字与图标色用 `var(--primary)`，并在菜单项 `inset-inline-start: 0` 画一条宽 `3px`、高 `100%`（或上下各留 `6px` 内缩圆角条，默认高 `100%` 对齐 `web-shell`）、`background: var(--primary)` 的 `::before` 指示条（RTL 自动到右侧）；带 `submenu` 子级的激活子项同样显示该指示条；折叠态下指示条仍贴边显示而图标居中，不穿模。
  8. **`page` 页面内容切换过渡（可选，默认关闭）**：
     - 对齐 Vben `transition.enable`/`name` 与 RuoYi-Plus `animationEnable`：仅当显式配置 `motion.page: 'fade' | 'fade-slide'` 时，`App.vue` 主内容区当前路由 Schema 容器包一层原生 Vue `<Transition mode="out-in">`（`fade` 为纯透明度 `160ms`；`fade-slide` 为 `opacity` + `translateY(8px)`，`200ms`），并配 `:key` 为规范化路由 path（`loc.value.path`，不含 query，避免改个筛选 query 就重播页面动画导致表单重建——**重要：query 变化同步 URL 时绝不因 key 变化重挂载业务页面**）。契约默认 `false` 维持现有渲染结构不变；Pro 演示站 `buildProDemoAdminSchema` 显式传 `motion: { sidebar: true, submenu: true, flyout: true, page: 'fade', durationMs: 280 }` 让菜单切页有轻淡入淡出转场。

---

### 4.10 C10 业务自定义组件与行为扩展通道（不新造第二套注册机制）｜优先级 P1

> 本节回答用户问题：「如果 Vamis 本身组件不满足业务需求，如何提供扩展支持？提供新组件注册机制？」——结论是：**扩展必须支持，但复用现有唯一组件注册内核（`registerRenderer` / `:renderers`），不发明第二套注册表**；对业务团队最常见的「封装业务组件供复用」场景，直接复用 E2 已交付的 **Block 机制**（`@maxid-open/vamis/blocks`）。

- **设计依据与共性来源**：这不是照搬某家 Pro 组件库词表的竞品共性，而是 Vamis 运行时语义 D11「内置能力与第三方扩展走同一注册机制、同权消费」原则与 E1–E2 扩展架构（已验收）的自然延伸；跨流派的共性本质只有一条——**基础组件库覆盖 80% 通用场景后，剩余 20% 行业专属交互必须允许宿主在不改框架源码、不把函数塞进 JSON 的前提下，以业务自定义组件/动作接入并保持同一套 Schema 驱动语义**（RuoYi/Refine 的自定义渲染器与 `custom` 资源页、Vben 的自定义表单组件适配、企业平台普遍的主子表行业控件均属此列）。

- **Vamis 现有扩展家底（全部源码核实，已可投产）**：
  1. **唯一组件注册内核**（`packages/vamis-core/src/factory.ts`）：`registerRenderer(config: RendererConfig)`（第 75 行）与 `unRegisterRenderer(type)`；`RendererConfig` 支持 `type`、`alias`、`component`、`isFormItem`、`scope`/`isolateScope`（数据域隔离，`types.ts:223-245`）、`wrap`（是否落 `.vamis-node` 包装层）、`weight`/`test` 兜底匹配、`name`/`description`/`schema`（`RendererSchema` 自述）。注册时 `publishRendererIntellisense` 自动把 `schema`/`isFormItem` 合并进 `TYPE_CATALOGS` 与 Schema 智能感知目录（`factory.ts:37-60`），无需手工维护第二份补全目录。
  2. **实例/子树级局部渲染器作用域（不写全局表）**：`VamisRoot` 的 `:renderers?: Record<string, LocalRendererEntry>` prop（`packages/vamis-core/src/VamisRoot.vue:47,51`）与 SDK `vamis.embed(el, schema, { renderers })`（`packages/vamis-sdk/src/embed.ts:118`）底层都走 `provideRendererScope`（`packages/vamis-core/src/renderer-scope.ts:43`）：就近作用域优先查找，未命中回退父级与全局，**组件树卸载即自动销毁、零全局污染**，同页两套应用同名 `type` 可用不同实现互不干扰。组件接收 props 约定 `{ schema, data }`。
  3. **E2 业务 Block 封装套件**（子出口 `@maxid-open/vamis/blocks` → `packages/vamis/src/blocks/index.ts`，`package.json` 已声明 `./blocks`，闭包测试保证无 `.vue`、不拉全量注册入口）：
     - `defineVamisBlock({ type, component, contract, renderer })`（第 236 行）：一次返回 `{ renderer: RendererConfig, contract: BlockContract }`；`contract.formItem` 自动映射到 `renderer.isFormItem`；`contract` 含 `propsSchema`（业务参数 JSON Schema）、`events`、`actions`（含 `argsSchema`）。
     - `useBlockValue(schema)`（第 78 行）：复用 `useFieldValue` 接入 Form store/数据域（有 `name` 绑表单/数据域同名变量，无 `name` 用本地 `value`），继承 `pipeIn`/`pipeOut`/250ms `flush`/`commit`（派 `change` 并尊重 `event.prevented`），提供 `disabled`/`readonly`/`static`/`error`/`validate()`。
     - `useBlockEvents().emitEvent(name, payload)`（第 160 行）：走节点 `RendererApi.dispatch`，完整触发 `onEvent` 动作链与 `preventDefault`。
     - `useBlockActions(schema, handlers, { valueApi })`（第 176 行）：按 `name`/`id` 注册 scoped（卸载自动注销），支持外部按钮用 `target`/`componentId` + `actionType` 调用 Block 专有 handler（`args` 经 `dataMapping` 求值），内置 `setValue` 自动写回 `valueApi`。
     - `resolveBlockProps(schema, data)` 与 `blockContracts(...)`：把 `schema.props` 业务参数求值，把 Block 契约汇总成 `validateSchema`（`@maxid-open/vamis-core/schema-ops`）可消费的 `contracts` 映射（`block-types.ts:62`、`schema-validate.ts:31,453`）。
  4. **行为扩展（不写 Vue 组件）**：
     - 自定义 `actionType` 自动兜底：非内置 `actionType` 在 `run.ts:481` 自动查实例 `env.actionHandlers[actionType]`（Schema 直接写 `"actionType": "myBusinessAction"`）。
     - `invoke` 命名动作：`{ actionType: 'invoke', handler: 'name', input: {...}, outputVar: 'res' }`（字段名 `handler`/`input`/`outputVar` 核实于 `run.ts:1668-1692`），函数经 `registerActionHandler`（全局）或 `env.actionHandlers`（实例优先，`resolveActionHandler` 查表，`invoke.ts:31-65`）注入，返回 `{ ok, value, msg, errorInfo }` 统一信封并接入 `sequence` 结局语义；`registerAction(type, handler)`（`actions/registry.ts:8`）可注册全局内置级动作类型。
     - 校验/过滤器/词包：`addRule(name, fn, message)`（`validate.ts:459`）、公式 `registerFilter`（来自 `@maxid-open/vamis-formula`，与 core `filters.ts` 同源）、`registerLocalePack`（`locale.ts:44`）；数据通道走 `env.fetcher`/`env.operations`/`wrapFetcher`。
  5. **局部替换内置与 Pro 组件**：`RendererConfig` 的局部覆盖可用于同名替换内置组件（如只在某子树把 `select` 换成业务增强版）；`registerProRenderers({ override, wrap, types })`（`packages/vamis-pro/src/renderers/index.ts:95-128`）提供 4 个 `pro-*` 根组件的替换、高阶包装与追加 `pro-*` type，其内部本质也是调用全局 `registerRenderer`（且对 `BASE_COMPONENTS` 同名 type 有防跳过重写保护）。

- **落地方案（`vamis-pro` 侧只做「消费规则与测试保障」，不另造注册表）**：

  #### A. 四级业务扩展选型规则（写进文档让读者一眼选对路）
  | 业务诉求 | 首选扩展方式 | 产出是否纯 JSON Schema | 是否写 Vue 组件 |
  |---|---|---|---|
  | 布局/字段组合/提示/局部展示不满足 | 既有 Schema 组合 + `vamis.template/v1` 参数化模板 + Pro `formProps`/`columnProps`/`display` 与 `withResourceActionOverrides`/`mapSchemaNodes` | 是（零自定义 type） | 否 |
  | 点击行为、业务动作、校验规则、值格式化不满足 | `env.actionHandlers` 自定义 `actionType` / `invoke` 命名动作 / `addRule` / `registerFilter` | 是（JSON 只写动作名/规则名/过滤器名） | 否 |
  | 出现行业专属交互单元（如 TSL 物模型编辑器、组织级联卡片、特殊金额区间控件） | **`defineVamisBlock` 封装业务 Block**，用 `useBlockValue`/`useBlockEvents`/`useBlockActions` 接入表单与事件动作体系 | 是（JSON 里只是 `"type": "biz-xxx"` 纯数据） | 是（1 个 Vue 组件 + Block 定义） |
  | 想换掉某个已有内置组件或 Pro 壳的行为 | 局部 `:renderers` 同名覆盖（子树范围）或全局同名 `registerRenderer`；Pro 壳用 `override`/`wrap`/`provideProExtensions` | Schema 不变（实现侧 JS 替换） | 是 |

  明确**不**为业务扩展再造一个 `registerProComponent()` 或 `registerBizRenderer()` API：任何这类封装都会把「实现注册」与「Schema 编译」耦合起来，破坏 `:renderers` 的实例级隔离与纯 Schema 可移植性。业务组件对 `vamis-pro` 而言只是「挂载环境里已注册的一个 `type` 字符串」。

  #### B. `ProResourceField` 与页面模板消费自定义组件的规则
  1. **表单控件与列表列展示解耦（关键防踩坑规则）**：字段的 `type` 表示**表单编辑控件 type**，列的 `type` 表示**表格展示列 type**，二者在 Vamis/Amis 中本就不同（表单写 `'input-text'`，表格列通常不写 `type` 或写 `'mapping'`/`'status'`）。因此 `compileResourceCrud` 严格执行 §4.4 修正后的优先级链：`display.list` > `columnProps`（可显式给列展示 `type`）> `dict`/`options` 映射 > 内置安全只读映射表 > 纯文本兜底。自定义表单 Block（如 `type: 'biz-score'`）在表单里照常作为输入控件渲染并读写 `field.name` 的值；在列表里若调用方没给 `display.list`/`columnProps`，**默认输出纯文本列显示原始值**，绝不把交互表单组件塞进每一行单元格。调用方想在列表直接展示自定义徽标或只读自定义视图时，在 `display.list` 里显式写原生节点（如 `{ "type": "biz-score", "readonly": true }` 或 `{ "type": "mapping", "map": {...} }`）。
  2. **表单值与校验打通**：只要自定义 Block 满足 `contract.formItem: true`（`renderer.isFormItem`）且在内部使用 `useBlockValue`，`ProResourceField` 的 `name`/`label`/`required`/`validations`/`requiredOn`/`disabledOn`/`static` 以及 `formProps` 白名单都照常工作——因为底层走的就是原生 `FormItem`/`useFieldValue` 通道，Pro 编译器无需知道它是自定义组件。
  3. **`formProps`/`columnProps` 白名单开放业务参数透传**：自定义 Block 的业务参数（如 `max`、`prefix`）放在字段的 `formProps`（或新增显式 `blockProps` 别名映射到 `props`——**定死用 `formProps` 透传顶层自定义属性**）中传入。为避免白名单过窄挡住自定义 Block 的合法业务属性，`compileProFields` 的白名单规则定为：**拒绝已知危险/函数字段键**（`adaptor`、`onClick`、任何值为 `function` 的键、`__proto__`/`constructor`/`prototype` 污染键），其余纯 JSON 自有键**原样透传到编译出的表单项 Schema 顶层**（如 `max`、`prefix` 直接落在 `{ type: 'biz-score', name, label, max, prefix }` 上，供 `schema.max`/`resolveBlockProps` 读取）。这样既守 P-4（无函数/脚本）又不限制 Block `propsSchema` 的自由度。
  4. **宿主注入实现与「未注册组件」可诊断兜底**：
     - 纯编译函数 `compileResourceCrud` 本身不需要调用方注册组件就能运行（纯计算，只输出 `type: 'biz-score'` 字符串）。
     - 挂载时由宿主通过 `<VamisRoot :renderers="{ 'biz-score': def.renderer }">` 或 `vamis.embed(el, schema, { renderers })`（推荐局部注入，跟 `compileResourceCrud` 产物放在同一个挂载调用里）或全局 `registerRenderer` 提供实现。
     - **未注册时的行为**：若产物含自定义 `type` 但宿主忘了传 `:renderers` 也没全局 `registerRenderer`，底座 `SchemaRenderer` 按既有未注册 type 处理（B0 探针 P-12 顺手核实未注册 type 在 `VamisRoot` 默认与 `enableVamisDebug` 下的具体表现）；Pro 的 `validateSchema` / 预检工具提供 `validateProBindings(schema, { knownTypes })` 纯函数，让宿主在发布前静态检查产物中所有 `type` 都在「内置已注册 type ∪ 宿主声明的自定义 type 列表」内（未知 type 给出精确 JSON path 的警告/错误清单），把「页面空白找不到组件」提前到交付/部署前发现。
  5. **局部替换与包装**：若业务只是「列表的 `input-text` 想换成带扫码按钮的业务输入框」而不想改 Pro `type` 配置，推荐直接用 `:renderers` 子树覆盖或 Pro `override`/`wrap`（包一层现有渲染器），保持 Schema 字段语义 100% 不变（P-1）。

  #### C. 设计器（可视化编辑器）接入的真实边界与路线（不夸大现状、不越界造轮子）
  1. **今天已能做到的**：`registerRenderer({ name, description, schema: {...}, isFormItem })` 会自动写入 `TYPE_CATALOGS` 与 JSON 智能感知（代码补全、悬停提示、类型文档）；自定义 `actionType` 字符串可直接写在 Schema `onEvent.actions` 中运行。同时可通过 `VamisEditor` 的 `plugins` prop（`EditorManagerConfig.plugins: PluginRegistration[]`，`packages/vamis-editor/src/manager.ts:101-114`）或全局 `registerEditorPlugin(klass)`（`manager.ts:76`）编写编辑器插件，声明物料项、插入脚手架与专用属性/动作面板。这条路**今天就能用**，但每做一个业务组件写专用面板插件成本较高。
  2. **今天尚未自动打通的（诚实标注）**：`ComponentContract` 查询器 `createComponentContractQuery(entries = DEFAULT_ENTRIES, rendererDefs = RENDERER_DEFS)`（`packages/vamis/src/contracts.ts:2167`）默认只索引内置 `DEFAULT_ENTRIES` 与内置 `RENDERER_DEFS`；`vamis-pro` 的 4 个 `pro-*` 类型与外部 Block 的 `BlockContract`（`propsSchema`/`events`/`actions` 结构也与 `ComponentContract` 的 `properties`/`events`/`actions` 数组结构不同）目前**不会自动出现在设计器内置契约查询与物料面板里**。要让外部自定义 Block 获得与内置组件同等的「左侧拖拽物料 + 属性/事件/动作面板自动生成」体验，需要**外部契约注册表 + `BlockContract` 到 `ComponentContract` 的规范化适配（或统一投影器）**。
  3. **边界归属**：这部分属于编辑器与组件契约层，已由仓库中的 [组件契约的设计器配套规划](2026-12-29-vamis-designer-contract-support-plan.md) 规划统一推进；本规划**不**在 `vamis-pro` 中另建设计器物料面板框架，只在 §7 G-E / 后续衔接项中登记一条对齐关系（`BlockContract` → `ComponentContract` 的桥接与外部契约注入入口由编辑器配套规划提供后，Pro 文档直接接入该标准入口）。`vamis-pro` 现有 4 个 `pro-*` type 接入设计器物料同样遵循这一外部契约路线（需 `@maxid-open/vamis/contracts` 契约声明由宿主或适配层提供，不产生 `vamis-pro → vamis` 反向依赖）。

---

## 5. 包内文件落点、导出与依赖边界

### 5.1 首阶段不新增运行时 `pro-*` type

**本规划明确取消上一版错误草稿中的 `pro-form`、`pro-table`、`pro-check-card` 三个新组件 type 计划**，也不为权限、偏好或描述列表各造一个 `pro-*` 组件。原因：

1. 权限四态、偏好表单、描述列表、统计卡、左树右表都可以用**纯函数编译为已注册的原生 Schema**（`visibleOn`/`disabledOn` 兄弟节点、`form`、`property`、`cards`、`tree` + `crud`），底座 `SchemaRenderer` 已能直接渲染；
2. 新增运行时 type 会扩大编辑器契约、词包、样式与注册维护面，而 Pro 规范 §2.1 早已明确「不重复实现 `ProTable`/`ProForm` 或路由器，Pro 只约束这些能力如何组合」；
3. 只扩展现有 4 个 `pro-*` type 的**可选**输入字段（`pro-admin` 加 `access`/`preferences`、`pro-resource` 加 `crudSpec`、`pro-page` 加 `fields`/`dicts`/`tree`），它们在运行时经既有 `compile.ts` + `localizeProCompiledSchema` 编译成普通原生 Schema，**宿主拿到纯编译产物后甚至不需要加载 `./renderers`**。

唯一保留的 `pro-*` type 集合仍是 `pro-admin` / `pro-login` / `pro-page` / `pro-resource`（`pro-login` 本规划不改）。

### 5.2 拟新增 / 修改文件与包边界对照表

`package-boundary.test.ts` 现行硬规则（已读源码确认）：非 `src/runtime.ts`、非 `src/renderers/` 的源码文件**只允许 `import type` from `@maxid-open/vamis-core`**（禁任何值 import、禁 `vue`、禁 `vamis`/`vamis-ui` 包）；`src/runtime.ts` 为纯 TS（从 `@maxid-open/vamis-core/runtime` 引入，禁 `vue`）；全包 `package.json` workspace 依赖只允许 `@maxid-open/vamis-core`。下表严格按此分工落位：

| 路径 | 性质（边界约束） | 承载内容 | 对应共性 |
|---|---|---|---|
| `src/resource/fields.ts`（新增） | 纯函数（仅 `import type` core） | `ProResourceField` 类型与校验、`compileProFields(fields, mode)`（字段→原生表单项数组纯函数）、字段展示类型保守映射表、`formProps`/`columnProps` 安全键白名单过滤 | C4 / C5 / C6 |
| `src/resource/dict.ts`（新增） | 纯函数 | `ProDictSpec` 校验、静态 `options` → `map`/`options` 派生、远程字典 `source` 原生片段生成（不写请求代码） | C4 |
| `src/resource/overrides.ts`（新增） | 纯函数 | `withResourceActionOverrides`、`mapSchemaNodes(schema, predicate, updater)` 定点 Schema 变换（深拷贝、不共享引用） | C2 / C8 |
| `src/resource/compile-crud.ts`（新增） | 纯函数 | `compileResourceCrud(spec, options?): SchemaObject`：查询/列表/新增/编辑/详情/批量动作/`WRITE-01` `onEvent.submitSucc` reload 组装、URL 同步白名单剔除 `sensitive`、未绑定接口与 `interval` 未就绪负向抛 `ProCompileError` | C4 |
| `src/access/rule.ts`（新增） | 纯函数 | `ProAccessRule`/`ProAccessSubject`/`ProAccessOnDeny` 类型、`evaluateAccess(rule, subject)`、`projectAccessOnNode`（四态到原生节点属性/兄弟节点的映射） | C3 |
| `src/access/expression.ts`（新增） | 纯函数 | `compileAccessExpr(rule, subjectVar)`：权限码/角色白名单字符校验 + `ARRAYINCLUDES(...)` 原生表达式拼接；`accessExpr` 结构检查（禁 `eval`/`Function`/`import`/`constructor`） | C3 |
| `src/preferences/prefs.ts`（新增） | 纯函数 | `ProPreferences`（复用 `AdminAppearance`/`AdminStyleConfig` 键）、`mergeProPreferences`、`pickPersistablePreferences`、`toThemeChrome`（显式映射表）、`createProPreferencesForm` | C5 |
| `src/presets/description.ts`（新增） | 纯函数 | `compileProDescriptions`（产原生 `property` Schema） | C6 |
| `src/presets/stat-cards.ts`（新增） | 纯函数 | `compileProStatFilterCards`（产原生 `cards`/`card` + `setValue`/`reload` 动作序列） | C6 |
| `src/layouts/admin-menu.ts`（新增） | 纯函数 | `projectAdminMenuTree(pages, options)`：`flatMenu`/`hideChildrenInMenu`/`hideInBreadcrumb` 树投影（不改路由真源） | C1 |
| `src/layouts/admin.ts`（修改） | 纯函数 | `AdminRoute` 增加可选 `flatMenu`/`hideChildrenInMenu`/`hideInBreadcrumb`；`AdminAppConfig` 类型衔接（默认行为与现有输出完全不变） | C1 |
| `src/presets/templates/*.ts`（新增，G-E） | 纯数据（无函数） | `vamis.template/v1` 预编译模板资产（通用 CRUD/详情/偏好设置骨架），只暴露标量参数接 `TemplateParamsPanel` 第 0 档 | C8 |
| `src/runtime.ts`（修改） | 纯 TS（无 `vue`） | `ProStorageAdapter`、`createProPreferencesStore`（内存回退 + 损坏清除）、`invalidateDictCache`（调 `env.invalidateApiCache` 或 core `invalidateApiCache`） | C4 / C5 |
| `src/renderers/compile.ts`（修改） | Vue 外纯编译适配 | `compileProResourceNode` 识别 `crudSpec` 并调用 `compileResourceCrud`；`compileProPageNode` 处理 `fields`/`dicts`/`tree` 自动接线；`pro-admin` 编译链路接入菜单投影 | C1 / C4 / C6 |
| `src/renderers/pro-admin.ts`（修改） | Vue 组件（无 `<style>`） | `access` 主体加载/守卫/`forbidden`/`fallback` 投影/权限修订变化复核当前页 + `setEnvCacheIdentity`；`preferences` 入口按钮与抽屉表单挂载；路由级临时 chrome 覆盖内存态 | C1 / C3 / C5 |
| `src/renderers/pro-resource.ts`（修改） | Vue 组件（无 `<style>`） | `crudSpec` 下字典物化与 `persistColumnsKey` 显隐记忆（按 B0 探针结论决定走原生受控或轨道 A 小改） | C4 |
| `src/renderers/context.ts`（修改） | Vue 注入上下文 | `ProRuntimeHooks` 增加可选 `onPreferencesChange`；按需增加 `provideProAccess` / `useProAccess` 上下文（与 `ProSessionContext` 同模式，函数钩子仅 JS 注入） | C3 / C5 |
| `src/renderers/schema-meta.ts`（修改） | 纯数据元信息 | 在 `PRO_RENDERER_META` 既有 4 个 type 上登记新增可选输入属性说明；同步 `pro-schema-meta.test.ts`。**不改 `packages/vamis/src/register.ts` 与 `renderer-defs` 生成文件** | 全部 |
| `src/error.ts`（修改） | 纯 TS | `ProErrorCode` 联合类型追加 `'INVALID_RESOURCE_SPEC' \| 'INVALID_ACCESS_RULE' \| 'INVALID_PREFERENCE' \| 'INVALID_DICT' \| 'INVALID_SHELL_CONFIG'`（C9 `progressBar`/`motion` 参数越界用 `INVALID_SHELL_CONFIG`；保留原 8 个 code 不变） | 全部 |
| `src/locales/zh-CN.ts`、`src/locales/en-US.ts`（修改） | 纯数据 | 新增 `Pro.*` 公共文案键（两语言键集严格相等），覆盖 CRUD 确认/反馈、权限拒绝与降级提示、偏好面板、字典提示 | C3–C7 |
| `src/index.ts`（修改） | 包根纯函数出口 | 仅导出纯类型与纯函数（`compileResourceCrud`、`compileProFields`、`compileProDescriptions`、`compileProStatFilterCards`、`withResourceActionOverrides`、`mapSchemaNodes`、`evaluateAccess`、`compileAccessExpr`、`projectAdminMenuTree`、`mergeProPreferences`、`pickPersistablePreferences`、`createProPreferencesForm` 等）。存储实例工厂从 `src/runtime` 既有出口或 `index` 纯导出规则核对后放置 | C8 |
| `packages/vamis-pro/styles.css`（按需修改） | 样式文件 | 仅放确需的 Pro 壳内布局微调（优先复用现有类与 token 不加新 CSS）；禁 hex 硬编码与 `cxd-` 类 | P-7 |
| `src/progress-controller.ts`（新增，G-C） | 纯 TS（无 `vue`、无 DOM 依赖） | `createProProgressController`：任务 token 集合 + `delayTimer`/`minTimer` 两个受管 timeout 状态机（`start`/`done`/`doneAll`/`subscribe`/`updateConfig`/`dispose`），由 `src/runtime.ts` re-export | C9 |
| `src/renderers/pro-admin.ts`（C9 增量） | Vue 组件（无 `<style>`） | `progressBar` 外层唯一可见进度条节点（`role="progressbar"`、词包 `aria-label`、作用域 class）、`childEnv` 桥接内层 `app` 远程页加载与异步守卫 pending、首次后刷新保留当前壳内容；`motion`/`menuStyle` 编译进内层 `app` Schema（且外层开启进度条时不向内层下传 `progressBar`）；provide `useProProgress` JS 句柄 | C9 |
| `packages/vamis-pro/src/layouts/page.ts` 或 `presets`（G-D 按需） | 纯函数 | `motion`/`progressBar`/`menuStyle` 预置默认值（`pro-admin` 默认 `motion` 开、`progressBar` 默认关而企业预置开）与 `ProPreferences` 新增 `progressBar`/`motion`/`menuStyle` 可选持久化键（默认 `persistKeys` 是否包含由配置显式声明，默认不含自动变更用户偏好的项） | C9 / C5 |
| `packages/vamis-pro/styles.css`（C9 修改） | 样式文件 | `.vamis-pro-progress` 外层进度条样式：`var(--primary)` 颜色、默认 2px（按 `height` 内联样式覆盖）、`pointer-events: none`、`transform: scaleX` 收束与纯 CSS `@keyframes` 流动、`prefers-reduced-motion` 降级、局部 `--vamis-pro-progress-z` 层级变量；禁 hex 硬编码 | C9 / P-7 |
| `packages/vamis/src/renderers/layout/App.vue`、`AppAsideNav.vue`（C9 增量，轨道 B 扩展字段） | 底座 Vue 渲染器 | 识别可选 `motion`/`menuStyle` 扩展字段（不传时行为 100% 不变）：`.vamis-app--motion` 类、`--pro-motion-duration` 变量、`is-expanding` 受管计时器与 `.is-without-motion` 首帧/断点抑制、子菜单 `grid-template-rows` 包裹与 `inert`/`visibility` 防 Tab 聚焦、独立 `app` 直配 `progressBar` 时的进度节点渲染与远程页加载计数、`motion.page` `<Transition mode="out-in">`（key 不含敏感 query） | C9 |
| `packages/vamis-ui/src/styles.css`（C9 增量） | 默认皮肤样式 | 仅在 `.vamis-app--motion` 作用域下新增的桌面列宽过渡、`nowrap` 防断行、`opacity` 文字淡入、子菜单 `0fr↔1fr`、flyout/遮罩淡入、`.vamis-app__nav` 颜色过渡与 `[data-menu-style="indicator"]` 左侧 3px `var(--primary)` 指示条；供独立 `app` 复用的 `.vamis-pro-progress` 同 token 规则。**默认 `app` 无新增样式差异** | C9 / P-1 / P-7 |
| `packages/vamis/src/index.ts` 或 runtime 桥（按 P-12 探针结论最小增量） | 底座类型/导出 | 若采用 `env` 运行时回调句柄传递内层 `app` 加载状态，仅补 TS 类型与透传，不改 `requestApi` 语义 | C9 / P-5 |
| `src/resource/validate-pro.ts`（新增，G-B/C10） | 纯函数 | `validateProBindings(schema, options: { customTypes?: string[]; knownTypes?: readonly string[] }): ProBindingDiagnostic[]`：静态检查编译产物引用的所有 `type`（含嵌套 `body`/`columns`/`items`/`dialog`/`drawer` 等容器子节点）均在已知内置集合 ∪ 宿主声明的 `customTypes` 内，未知名给出精确 `path` | C10 || `playground/src/pro/demo-style-designer.ts`（G-D 按需修改） | 演示站消费方 | 改为调用包内 `createProPreferencesStore`/`createProPreferencesForm`，删除重复的本地持久化逻辑 | C5 |

### 5.3 manifest、执行计划与版本门禁纪律

- `PRO_CAPABILITY_MANIFEST`（`src/capabilities.ts`）中的 `oauth2-vendor-sdk-builtins`、`npm-public-publish`、`pro-02-03-04-roadmap` **保持 `planned`**；`capability-manifest.test.ts` 对 `private: true` 与执行计划 §5/§9 勾选状态的双向断言不因本规划文档而改动。
- 执行计划 `docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md` §9.1（Pro-02）、§9.2（Pro-03）、§9.3（Pro-04）未勾项保持未勾，直到对应批次获用户显式授权且硬验收实测通过。本规划 G-A/G-B 的通用资源 CRUD 编译与 Pro-02 有交集的部分，实施时把验收证据同步回填执行计划对应条目并在届时申请勾选，**不在纯设计轮次预勾**。
- `vamis-pro` 保持 `private: true`；本规划 P0/P1 批次不要求 npm 公开发布。

---

## 6. 底座轨道 A 前置与 B0 探针清单（实施 G-A 前先完成）

按 P-10 双轨原则：**Amis 6.13 原生已有而 Vamis 未实现的底座能力走轨道 A**（修所属包并跑对照）；**Vamis Pro 自有组合契约走轨道 B**（豁免 Amis compare、不计组件百分比）。下表所有结论基于 2026-12-29 源码阅读（探针编号 P-01~P-15）；标「探针」的项必须在写对应编译规则前用真实挂载测试或读对应渲染器源码给出定论，并把结论回填本节表格，禁止靠猜字段名写编译器。

### 6.1 轨道 A 底座补齐项

| 编号 | 底座缺口（已核实证据） | 归属与轨道 A 修法 | 验收要求 |
|---|---|---|---|
| B0-1 | **CRUD 轮询运行时空缺**：`packages/vamis/src/renderers/CRUD.meta.ts:372-384` 已声明 `interval`/`silentPolling`/`stopAutoRefreshWhenModalIsOpen`，但 `packages/vamis/src/renderers/CRUD.vue` 中这三个标识出现次数为 **0**（Form/Page/Service 有 `interval` 实现，CRUD 无）。Amis 6.13 `CRUD.tsx` 原生支持（轮询间隔最小 1000ms、静默拉取不闪 loading、弹层打开时可暂停自动刷新） | 回 `packages/vamis` `CRUD.vue`（及所属 core 轮询工具，若有）按 Amis `CRUD.tsx` 语义实现，组件内统一使用生命周期清理的定时器；同步 i18n 词条与契约测试（若契约 meta 已有字段则补运行时契约用例） | ① 单测 fake timer 验证 `interval < 1000` 夹紧或按 Amis 规则处理、静默刷新不清空列表 loading 态、弹层打开时 `stopAutoRefreshWhenModalIsOpen` 暂停、卸载后 0 遗留定时器与 0 后续请求；② 按批次规则执行 `pnpm sdk:build` + `pnpm compare --page crud`（及 `--mobile` 若触及移动 DOM） |
| B0-2 | **`app` 菜单 `visibleOn` 未求值**：`packages/vamis-core/src/utils/app.ts:70,122` 只判断 `visible === false`，未评估 `visibleOn`（Amis `App` 菜单过滤支持表达式） | 回 `packages/vamis-core/src/utils/app.ts` 菜单树构建处用底座标准 `evalExpression`/`isVisible` 对当前数据域求值，保持 `visible === false` 优先级与参数路由隐藏逻辑不变 | 单测覆盖 `visibleOn` 真/假、与 `visible:false` 同时存在、深层 children；`pnpm compare --page app`。注意：**`ProAccess` 主链路不强依赖本项**（`pro-admin` 在 JS 侧用 `evaluateAccess` 算好布尔 `visible` 投影给 `app`），本项是为了底座独立 `app` 的 Amis 对齐 |

### 6.2 B0 实现探针表（先出结论再写编译规则）

| 探针编号 | 待确认问题（现状已核实部分） | 探针方法与通过标准 | 结论对编译规则的影响 |
|---|---|---|---|
| P-01 | `Property` `item.content` 传 Schema 子节点时，子节点数据域是否为当前行数据、`Mapping` 按 `name` 还是 `value` 取值 | 已读 `Property.vue`：`nodesOf(item.content)` 支持对象/数组 Schema，`textOf` 走 `filterTpl`；`item.visibleOn` 经 `isVisible` 生效。再写一个挂载测试渲染 `items: [{ label: '状态', content: { type: 'mapping', ... } }]` 核对取值字段 | 确定 C4 详情 `dict` 列的 `content` 是 `{ type: 'mapping', name, map }` 还是 `{ type: 'mapping', value: '${...}', map }`；测试结论回填此处 |
| P-02 | CRUD `api` 与 Form `api` 是否直接接受 `{ operation: 'xxx' }` 或 `operation` 顶层字段 | 读 `requestApi` 入参解析与 `CRUD.vue`/`Form.vue` 调用点，写 `operation` 绑定挂载测试 | 决定 `ProApiBinding` 编译为原生 `api: { operation }` 还是 `{ url, method }`；若组件层只收 URL 形态，`operation` 绑定仅在 `pro-*` 运行时桥接并在静态纯编译中要求显式 `url`（纯编译产物不得依赖 Pro 运行时私有字段） |
| P-03 | CRUD 工具栏显式配置字段名（`headerToolbar`/`toolbar`）及 `reload`/`export-csv`/`columns-toggler` 内建标识、`columnsTogglable` 显隐状态是否已受控/持久化 | 读 `CRUD.vue:179-200` 工具栏构建与列显隐状态实现 | 决定 `refresh.mode: 'manual'` 的工具栏写法与 `persistColumnsKey` 是 Pro 纯 JS 接线还是 B0 轨道 A 给 CRUD 加可选持久化键 |
| P-04 | 独立 CRUD `syncLocation: true` 的 query 白名单键集合与 `AppRouteOwner` 模式下的参数读写边界 | 读 `CRUD.vue:619-680` 与 `AppRouteOwner` 实现，挂载验证带 `password`/`token` 字段时不出现在地址栏 | 确认敏感字段剔除策略是否需编译器额外处理 `CRUD` 原生同步键（`page`/`perPage`/`orderBy` 等非业务键清单） |
| P-05 | `App.vue` 是否已有按当前路由临时隐藏侧栏/顶栏、以及面包屑隐藏的原生字段 | 读 `packages/vamis/src/renderers/App.vue` 与 `packages/vamis-core/src/utils/app.ts` 面包屑生成函数 | 有则 `pro-admin` 直接透传原生字段；无则轨道 A 补 Amis 对应能力（若为 Amis 原生字段）或由 `pro-admin` 内存态局部控制（不改偏好存储） |
| P-06 | Amis 6.13 `CRUD.tsx` 是否有保留旧数据翻页（`keepPreviousData` 类）原生 prop，及 Vamis `CRUD.vue` 翻页时是否清空 rows | 对照 `../amis/packages/amis/src/renderers/CRUD.tsx` 检索相关 prop 与 Vamis `CRUD.vue` 拉数赋值逻辑 | 仅当 Amis 有对应原生字段时才在轨道 A 对齐；若只是 Refine/TanStack 特性而 Amis 无此字段，则**不把它做成 Amis CRUD 属性**（归入非目标，翻页体验遵循底座现状） |
| P-07 | `SchemaRenderer` 局部错误兜底 `renderError` 在 `schema` 引用更新后是否复位 | 已见 `SchemaRenderer.vue:419` 有 `renderError.value = ''` 复位代码，写测试验证 A 子树抛错 → 切路由/换 schema → B 子树正常显示且原 A 错误不残留 | 若复位的 watch 条件不含 `schema` 引用，回 core 修 watch 依赖；Pro 不用外层 `key` 强制整壳重挂载 |
| P-08 | 弹层/抽屉内 `Form` 取消或关闭按钮在表单脏值时是否已有确认能力；`blockRouting` 对 `presentation: 'page'` 表单的守卫粒度 | 读 `Dialog.vue`/`Drawer.vue`/`Form.vue` 关闭链路与 core `blockRouting` | 有原生确认字段（如 `closeOnEsc`/`close` 确认配置）则直接透传；无则在 `unsavedGuard` 下用原生 `onEvent`/`blockRouting` 组合，不拦截用户强制取消的正常路径 |
| P-09 | 原生 `Form` 提交成功/失败提示字段名与 CRUD 日期/数字列展示 type 支持清单 | 读 `Form.vue` 消息构造与 `CRUD.vue` 列渲染分支 | 只写底座真实消费的字段名（不猜 `toast`/`feedback`）；日期列确定用原生列 `type` 还是 `tpl` |
| P-10 | 原生 `tree` 点击/选中事件名（`onEvent` 事件表）与节点值在事件数据域中的路径 | 读 `packages/vamis/src/renderers/Tree.vue` 及 `Tree.meta.ts` 事件契约，对照 Amis `Tree.tsx` | 落定 `pro-page` `tree-table` 左树点击 → `setValue` → `reload` 的精确 `onEvent` 事件名与 `${...}` 取值路径 |

| P-11 | 桌面 `.vamis-app__layout` `grid-template-columns` 宽度插值流畅度与终值精度；`VamisCaret` `open` 的视觉实现（transform 旋转还是换 path）；`App.vue` 现有 `scheduleCloseFlyout` 延时时长 | 在 Chromium 真实挂载开启 `motion.sidebar` 的 `App`，采样折叠/展开过程中 `getBoundingClientRect().width` 是否单调过渡且终值为 208px/64px（或配置值）；读 `VamisCaret` 与 `App.vue` 源码 | 选定 grid 列宽过渡或 flex `width` 过渡作为唯一实现；确定 caret 只补过渡属性不重复旋转；确定 flyout 关闭延时是否需局部调整 |
| P-12 | 内层 `app` 远程页（`schemaUrl`/`schemaApi`）加载开始/结束状态在 `App.vue` 何处维护、能否通过运行时句柄通知外层 `pro-admin`；未注册 `type` 在 `VamisRoot` 默认与 `enableVamisDebug` 下的表现 | 读 `App.vue` 页面加载代码与 `SchemaRenderer.vue` 未命中分支，写测试验证路由切换触发远程页请求与完成/失败/取消的时机 | 确定进度条任务 token 在 `app` 远程页上的精确挂接点（确保只有一个可见进度条、失败/中止也释放任务）；确定 `validateProBindings` 的未知 type 诊断严重级别 |
| P-13 | `chart` 组件折线/柱状/饼图的配置结构（`data`/`series`/`xAxis`/`yAxis` 或数据集字段）与图表元素点击 `onEvent` 数据载荷 | 读 `packages/vamis/src/renderers/` 下 Chart 实现与 `Chart.meta.ts`/官方文档示例，写真实挂载测试渲染柱状+折线+饼图并点击柱条取事件参数 | 落定 `/dashboard` 真图表替代手写 `pro-bars` 的精确 Schema 字段与下钻联动写法 |
| P-14 | `calendar` 组件数据源/视图切换/日期点选事件的 schema 字段与窄屏显示 | 读 `Calendar.vue` 与 `Calendar.meta.ts` 及 Amis `Calendar` 文档示例，写挂载测试验证 `source` 或数据字段拉取日程与点击日期事件 | 落定 `/calendar` 对标 Refine 日历页的显式 Schema 与 375px 适配说明 |
| P-15 | `Form` 提交校验失败是否自动滚动到首个错误项（`scrollIntoView` 或配置开关）；`tree` 父子联动多选与选中值字段；`Table`/`CRUD` 列固定 `fixed` 字段支持矩阵 | 读 `Form.vue` 校验失败分支、`Tree.vue` 勾选模型与 `Table` 列 fixed 实现并各写一个挂载测试 | 确定 `/form-validation`、`/system/role-menu`、`/tree-master` 的原生字段写法；若底座缺 Amis 原生滚动定位/固定列能力则记入轨道 A 缺口，不在演示页写 DOM hack 冒充底座能力 |

### 6.2.1 B0 探针实测结论回填（2026-12-29，P-01～P-15 全部定论）

| 探针 | 实测结论（含关键修正） | 证据与验证 |
|---|---|---|
| P-01 | `Property` `item.content` 子 Schema 的数据域为 `Property` 所在外层业务数据域（经 `SchemaRenderer` provideData 链，`Property.vue:115-127` 传 `:data` 非正式 prop 但数据域链同源）；`Mapping` 按 `name` 从数据域取值，`schema.value` 存在时优先作字面原始值（**不解析 `${}`**，动态行字段必须写 `name`）；`map` 支持字符串/Schema 对象/label 对象，变量映射源写 `source: '$map'`，API `source` 支持返回数组或 `data.options/items/records`（默认带缓存，需实时更新时传 `cache: 0`）。`item.visibleOn`、`item.span`、根 `column` 均支持；无 `item.column`。 | `packages/vamis/src/renderers/rest/Property.vue:47,79-88,115-127`；`packages/vamis/src/renderers/Mapping.vue:20-168`；`G-A` 详情 `property` Chromium 实测通过 |
| P-02 | `api` 字段支持 `{ url, method }` 与 `{ operation, method }`（**互斥，`operation` 形态不可含 `url` 键**；`normalizeApi` 默认 method `'get'`）；组件顶层 `schema.operation` 不被请求层消费；`env.operations` 为 `Record<string, (data, {signal}) => Promise<{status,msg?,data}>>`，找不到 handler 直接抛错不回退 fetch。`pro-resource` 现有 `list.operation` 编译为 `crud.api = { method:'get', operation:'...' }`；`approve` 仅 HTTP URL，`api.data` 白名单只含 `version` 与 `reason`。 | `packages/vamis-core/src/utils/api.ts:590-660,877-906,1017-1047`；`types.ts:85-103,292`；`patterns/resource-management.ts:141-151,283-342` |
| P-03 | 工具栏字段为 `headerToolbar`/`footerToolbar`（默认 `['bulkActions']` 与 `['statistics', pager]`）；内建字符串支持 `'bulkActions'`、`'columns-toggler'`、`'reload'`、`'export-csv'`、`'filter-toggler'`、`'pagination'`、`'statistics'` 等；`columnsTogglable` 支持 `true/false/'auto'`，CRUD **原无**列显隐持久化（仅 `Table.vue` `persistKey` 有，`useColumnToggle` 第三参 `preset` 可复用）；`filterTogglable` 不自动注入按钮，须 `headerToolbar` 显式写 `'filter-toggler'`；**筛选只读顶层 `filter`（`CRUD.vue:142`），顶层 `filterSchema` 不被消费**；`quickSaveItemApi` 配列级 `quickEdit.saveImmediately` 生效，非即时批量保存用 `quickSaveApi`。 | `CRUD.vue:142,174-199,575-591,1144-1335`；`crudHost.ts:48-134`；`Table.vue:175-188` |
| P-04 | App 内 `CRUD` 自有 `syncFromLocation`/`syncToLocation` 被 `appRouteOwner` 跳过，但 `syncBridgeLocation` **不看 `syncLocation` 字段**仍向 `AppRouteOwner.writeListQuery` 写 query；URL 白名单 = `filter` 表单全部 `name`（排除 `page`/`perPage`/`$` 前缀）+ 非默认 `page`/`perPage`；**`orderBy`/`orderDir` 不进 URL**，**`password`/`token` 若在 `filter` 中会被写进 URL（原生无敏感屏蔽）**。结论：`compileResourceCrud` 强制 `sensitive: true` 字段不进 `filter.body`，从编译源头保证敏感值不进 URL。独立 CRUD 原生 `syncLocation` 仅同步 `page`/`perPage`。 | `CRUD.vue:620-681`；`App.vue:751-797`；`core/utils/crud.ts:381-405`；`app.ts:331-364`；G-A Chromium 实测 URL 无敏感键 |
| P-05 | 单页隐藏整套壳（侧栏+顶栏+面包屑）的原生字段是 **`pages[].bare: true`**（仍带 `params`/`query` extraData 渲染页面）；`pages[].visible: false` 只隐藏菜单不隐藏壳也不拦截直达；`layout`/`aside`/`header`/`hideInBreadcrumb` 在 `pages[]` 上**不被消费**；根 `showBreadcrumb` 控制整个 App 面包屑。菜单 `visibleOn` 原缺失（见 B0-2 已补齐）。 | `core/utils/app.ts:68-103,286-315`；`App.vue:104,466,1117-1133`；`app-bare-ui.test.ts` |
| P-06 | **Amis 无 `keepPreviousData`/`keepOldData` 字段**（全 `../amis` 0 命中）；Amis 翻页本就保留旧 `items` 到新数据返回并显示 loading 遮罩。Vamis `CRUD.vue` 现状已一致（翻页不清 `store.items`，`store.fetching` overlay Spinner 只盖内容区）。结论：不新增该 prop（列非目标）。 | `../amis/packages/amis-core/src/store/crud.ts:307,455,494`；`CRUD.vue:1072-1081,1451-1550` |
| P-07 | `SchemaRenderer` `renderError` 由 `watch(normalized)` 监听重置：**换成新 schema 引用可自动恢复**，原地改同一对象引用不会复位；未注册 `type` 渲染 `<Placeholder>`（`data-slot="unknown-renderer"`，文案「未知类型：`<type>`」），debug 开关只加诊断日志与 `data-debug-id` 不改变占位 DOM。`validateProBindings` 据此把未知 type 定为 `level: 'error'` 静态预检诊断（发布前拦截漏注册），运行时兜底行为不变。 | `SchemaRenderer.vue:116-144,375,418-431,476`；`Placeholder.vue:13-31`；`diagnostic.ts:13-18` |
| P-08 | 无 `closeConfirm`/`confirmBeforeClose` 字段；`closeOnEsc`/`closeOnOutside` 默认 `false`；弹层关闭前派发 `onEvent.cancel`（`preventDefault` 可阻止关闭，`close` 直关不发 cancel，`closeDialog` 不派发 cancel）。`blockRouting` 挂在共享 `env.blockRouting` 引用上，拦 `jumpTo`/`updateLocation` 与 App `setRouteHash`/`popstate` 路由离开（Form `promptPageLeave` 脏值触发，不拦弹层关闭）。`pro-admin` 另有 `hooks.beforeRouteChange`（`ProExtensions` JS 钩子，`navSeq` 防乱序，返回 `false`/`string` 回退或重定向），不走 `confirmEnvRouteGuard`。 | `OverlayHost.vue:229-276`；`core/route-guard.ts:16-109`；`Form.vue:187-193`；`pro-admin.ts:578-610` |
| P-09 | Form 消息键 `messages.saveSuccess/saveFailed/validateFailed/fetchFailed`（无 `messages.success`/`showErrorToast`；成功 `payload.msg` 优先，失败固定 `env.notify('error')` 一次）；单飞 `submitInFlight` 内置；成功事件 `submitSucc`、失败事件 **`submitFail`**（非 `submitFailed`），`event.data.result` 为响应 data；`reload` target 匹配 `name`/`id`，**不带 `data` 时 `extra === undefined` 保留筛选页码不污染 `store.query`**；失败不关弹窗，成功默认关（`closeDialogOnSubmit !== false` 且 Dialog 内）；**`drawer` 下 `actionType: 'confirm'` 只关窗不提交表单**（须 `submit` target form.name 或 Form 内提交按钮）。列展示 `type` 非 `text`/`plain` 走注册表渲染。`CRUD` 批量上下文 `ids` 为逗号字符串、`selectedItems` 为行数组。 | `Form.vue:636-656,833-974`；`actions/run.ts:1214-1228,1290-1323`；`TableCellBody.vue:63-135`；`compile-crud.ts` Chromium 实测 |
| P-10 | **`type: 'tree'` 未注册**！真实注册 type 为 **`input-tree`**（与 `tree-select`）。事件名为 **`itemClick`**（节点点击，payload `{ ...data, item, items, options }`，取 `event.data.item.value` 或 `${item.value}`）与 `change`（勾选值变化），**无 `select`**。`labelField`/`valueField` 支持，`childrenField` 不读（固定 `node.children`）。值格式：`multiple: true` 默认 `joinValues: true` 拼逗号串，要 `string[]` 必须 **`joinValues: false, extractValue: true`**（配 `resetValue: []`）。 | `register.ts:166-167`；`InputTree.vue:142-147`；`InputTree.meta.ts:8-88`；`useTreeField.ts:98-123,200-240,527-545`；`utils/tree.ts:158-214` |
| P-11 | 桌面断点 `@media (min-width: 1024px)`（移动抽屉 `< 1024px`）；非壳布局 `13rem`↔`4rem`（208↔64px），壳模式 `--app-aside-size`（默认 `--app-sidebar-width: 15rem` 240px，`schema.sidebarWidth` 可覆盖）与 `--app-folded-width: 4rem`；`brandPlacement: 'aside'` 时布局在 `.vamis-app--shell.is-aside-brand` 外层 grid。`sidebarFolded` 仅内存 ref 无 localStorage。`VamisCaret` `variant="tree"` 固定 SVG path 用 CSS `transform: rotate(0↔90deg)`（补 transition 即可，勿重复写角度）。flyout 关闭延时 **180ms**（`scheduleCloseFlyout`），Teleport 到 `body`（`.vamis-app__submenu-flyout`）。折叠按钮 `.vamis-app__header-fold` 与 `.vamis-app__desktop-fold` 调 `toggleSidebarFold`；已有 `window.resize` 维护 `narrow`（`innerWidth < 1024`），无 `matchMedia`。 | `styles.css:15443-15485,15818-15870`；`VamisCaret.vue:20-28`；`App.vue:551-596,618-621,672-681,1150-1232,1275-1303`；`styles.css:8785-8791` |
| P-12 | 内层 `app` 路由远程页字段是 **`schemaApi`**（非 `schemaUrl`）：`loadRouteSchema`（`App.vue:862-926`）维护 `schemaStore[key].loading` 与派生 `activeSchemaLoading`（`:853`），开始 `:872-880`、成功 `:904-916`、失败 `:897-903,917-925`、迟到用 `serial` 丢弃（无 AbortController），越界无 cancel；App 级远程菜单 `schema.api` 走 `reloadApp`（`apiLoading`，`:162-191`）。`pro-admin` 用 `<SchemaRenderer>` 渲染内层 `app`（非 `VamisRoot`），`childEnv` 在 `:369-390` 展开 `parentEnv` 构造并 `provideEnv`。`RendererEnv` 无索引签名，C9 桥接采用显式可选字段 `onAppSchemaLoadingChange`（`createDefaultEnv` `...overrides` 自动保留）。`setEnvCacheIdentity(target, { userId?, tenantId?, permissionRevision? })` 自动 abort 在途并使缓存分区失效；`invalidateApiCache(env, { operation?, urlPrefix? })` 从 `@maxid-open/vamis-core` 包根导出（`/runtime` 不导出），实例方法 `env.invalidateApiCache(matcher)` 也可直接调用。 | `App.vue:162-191,800-926,1024-1046`；`pro-admin.ts:369-395,620-638`；`core/utils/cache-scope.ts:66-110`；`core/utils/api.ts:703-739`；`types.ts:281-398` |
| P-13 | `chart` 读 **`config`**（ECharts option 本体，`chart` 为别名；无 `chartType`/顶层 `series`）；`api` 返回 `data` 无 `series` 时并入 Chart 本地数据域按 `config` 中 `${...}` 重绘；`source` 为直接解析成 option 的变量表达式；`trackExpression` 变化才因外部数据重绘。`onEvent` 事件：`init`/`click`/`mouseover`/`legendselectchanged`/`finished`（**无 `chartClick`**），点击取 `event.data.name`、`event.data.value`（另有 `clickAction`）。测试环境 happy-dom 用 `setChartRuntimeLoader` 注入假 runtime 或给 `config` 加 **`animation: false`**（否则 happy-dom `canvas.getContext('2d')` 为 null 时 echarts rAF 循环报 `clearRect` 未捕获错误导致测试 exit 1）。 | `Chart.vue:49-60,83,101-125,258-329,376-414,552-580`；`utils/chart.ts:154-167`；`Chart.meta.ts:10-16`；`chart-ui.test.ts`；D-B1 配方实测 |
| P-14 | `calendar` 对齐 Amis 紧凑月历日程控件（**非 FullCalendar**）：日程只读 **`schedules`**（数组或 `"${schedules}"` 映射，须数组经对象包装由 `service` 合并数据域），项字段固定 **`startTime`/`endTime`/`content`/`className`**（无 `startField` 等映射）；无 `view`/`month-week` 视图切换字段；选中日期 `name`/`value`（`valueFormat: 'YYYY-MM-DD'` 时事件 `event.data.value` 为该格式）；事件 **`change`/`click`**（点日期格）；点日程 chip 走 **`scheduleAction`**（数据域含 `scheduleData`，默认弹只读表格）；无内建新增表单弹窗。`largeMode: true` 才在格内显示事项文字（375px 下注意跨日连条 `overflow: visible`，以实测 `scrollWidth` 为准）。 | `utils/calendar.ts:63-90,356-384`；`Calendar.vue:49,62,159-234`；`Calendar.meta.ts:11-121`；`calendar.md:186-197`；`styles.css:12810-13098`；D-B1 实测 |
| P-15 | ① Form 校验失败自动滚动/聚焦：**Amis 内建**（`amis-core Form.tsx:527-534,1165-1193` 防抖 250ms 优先 focus 再 scrollIntoView），Vamis 原缺失 → **已走轨道 A 补齐**（`Form.vue:782-834` 在 Form 根内找 `.vamis-form-item.is-error` 聚焦控件并 `scrollIntoView({ behavior:'smooth', block:'center' })`，250ms leading 防抖、卸载清 timer）。② 树多选见 P-10（`input-tree` + `multiple/cascade/joinValues/extractValue`）。③ 列 `fixed`：`table` 支持 `'left'/'right'`（不支持 `true`），`table2` 支持 `true`，`crud` 原不支持 → **已按轨道 A 补 `CRUD.vue` `col.fixed: 'left'/'right'` sticky**。④ 确认密码用 `validations: { equalsField: 'password' }`（或 `equals: '${password}'`），强度用 `matchRegexp1..9`；60s 倒计时用按钮原生 **`countDown` + `countDownTpl`**（点击成功后自动禁用倒计时并写 sessionStorage 恢复），勿用 `disabledOn` + `NOW()`（无 tick 不重算）。⑤ 未注册 type 纠正：`badge` 未注册（用 `tag`/`status`）、`export-csv` 仅为 CRUD 工具栏字符串简写。 | `../amis/packages/amis-core/src/renderers/Form.tsx:527-534,1165-1193`；`Form.vue:782-834`；`Table.vue:1048-1150`；`validate.ts:296-317,454-457`；`utils/action.ts:204-215,305-314`、`Action.vue:120,184-217,282`；`register.ts` |

**B0-1 / B0-2 与首轮轨道 A 实施状态（2026-12-29）**：B0-1（CRUD 链式 `setTimeout` 轮询、`silentPolling`、`stopAutoRefreshWhen`、`stopAutoRefreshWhenModalIsOpen`、卸载清理）与 B0-2（`app.ts` 菜单 `visible` 用 `isVisible(page, data)` 求值含 `visibleOn`/`hiddenOn`）及 P-15 轨道 A 补充项（Form 校验失败滚动聚焦、CRUD 列 `fixed` sticky）代码与单测已完成（`track-a-crud-polling-ui.test.ts` 6、`track-a-crud-fixed-ui.test.ts` 2、`track-a-form-scroll-ui.test.ts` 3、`app-menu-visible-on.test.ts` 2，相关既有回归 33 文件全过）；`sdk:build` + `compare --page crud`/`--page app` 对照在 G-B 列显隐持久化增量并入后由主流程串行执行并回填结果。

---

**探针纪律**：探针发现底座缺 Amis 原生语义 → 在所属包补（轨道 A），不改 Pro 词表绕过；探针发现属于宿主私有协议（如特殊分页参数名）→ 走 `env.fetcher`/`wrapFetcher` 或显式 `formProps`/`api.data` 配置，不在 `vamis-pro` 里写 `if (backend === 'xxx')` 分支。

---

## 7. 分阶段演进路线与验收门禁（G-A → G-E）

路线按「**先底座原生对齐与字段纯编译核心 → 再接现有 `pro-*` 输入与字典/详情联动 → 再做权限模型与菜单投影 → 然后收口包内偏好与去演示化 → 最后低码模板复用与需授权的发布门槛**」推进。每一批独立可交付、可验收、可单独授权，不跨批捆绑。每批开工前由用户确认该批授权（本文件为 `状态: 待实现` 设计规划，本身不授权改代码）。

### 7.1 批次总览与既有 Pro-02/03/04 门槛的关系

| 批次 | 范围与共性域 | 轨道归属 | 与执行计划既有未授权门槛的关系 | 建议优先级 |
|---|---|---|---|---|
| **G-A** | B0 探针 P-01~P-12 回填 + B0-1（CRUD 轮询三件套）轨道 A 补齐 + B0-2（`app` `visibleOn`）轨道 A 补齐 + `compileProFields` / `compileResourceCrud` 纯编译核心 + `withResourceActionOverrides` / `mapSchemaNodes` | B0-1/B0-2 走**轨道 A**；`vamis-pro` 纯编译核心走**轨道 B** | 覆盖 Pro-02 通用增删改纯函数部分的核心能力，但 Pro-02 另有「第二个不同资源不改模式分支」「业务词包热切」验收，留 G-B 一并验证后才申请勾 Pro-02 | P0 |
| **G-B** | `pro-resource` 可选 `crudSpec` 接入与字典同源/失效/列显隐记忆、`pro-page` `fields`/`dicts`/`tree` 自动接线、`compileProDescriptions` / `compileProStatFilterCards` 预置 | 轨道 B（豁免 compare、不计 Amis 百分比） | 与 G-A 共同支撑 Pro-02 验收（多资源复用与词包热切）；Pro-02 的 AI 静态校验与隔离预览部分若按执行计划 §9.1 属于同批，则届时一并在授权后实测勾选，不提前勾 | P0 |
| **G-C** | `ProAccess` 三来源模式、四态 `onDeny`、行级 `accessExpr`、权限变更复核当前页与缓存分区失效；C1 `projectAdminMenuTree` 菜单树变换与路由级临时壳区域隐藏；C9 进度条状态机与顶部进度条渲染 + 底座 `motion`/`menuStyle` 壳与菜单转场（G-C 可先交运行时行为，偏好持久化开关随 G-D） | 轨道 B（底座若有缺口先按轨道 A 回属主修） | 企业权限增强，不改动 `PRO_CAPABILITY_MANIFEST` 中任何 `planned` 项 | P1 |
| **G-D** | C5 `ProPreferences` 纯数据契约、白名单持久化 store、原生偏好表单与 `pro-admin` 入口（偏好表单含 `progressBar`/`motion`/`menuStyle` 可选开关）；`ProRuntimeHooks.onPreferencesChange`；演示站 `demo-style-designer.ts` 去重改调包内 API | 轨道 B | 与已验收的企业样式设计器衔接但不重复造样式构建器，不改已验收结论 | P1 |
| **G-E** | E-1（P1）：`vamis.template/v1` 预编译模板资产 + `TemplateParamsPanel` 第 0 档联测与 50 次挂载卸载资源基线；E-2（P2，需单独授权）：Pro-03 多页签隔离基线（如申请）与 Pro-04 预编译 npm 产物 / AI 三入口评测 / 空目录 tarball 安装 | E-1 轨道 B；E-2 按 Pro-03/Pro-04 原门禁执行 | E-1 只交付模板与参数化联测；**Pro-03 多页签、Pro-04 npm 发布/AI 交接未获显式授权前一律不启动、不勾选、`manifest` 保持 `planned`** | E-1 P1 / E-2 P2 |

### 7.2 G-A：底座轨道 A 补齐与资源字段/CRUD 纯编译核心（P0）

**交付文件**：§6 B0-1/B0-2 底座修改与测试；`src/resource/{fields,dict,overrides,compile-crud}.ts`；`src/error.ts` 增加错误码；`src/locales/{zh-CN,en-US}.ts` 增加 G-A 所需 `Pro.*` 键；`src/index.ts` 导出；`packages/vamis-pro/__tests__/{resource-fields.test.ts,resource-compile-crud.test.ts,resource-overrides.test.ts}` 新增；§6.2 探针结论回填本文件。

**硬验收（DoD）**：

1. **B0 探针全有定论**：P-01~P-12 每一项都填上「结论 + 验证测试文件/源码行号」，编译器代码中不再残留「待确认字段名」分支。B0-1 与 B0-2 按轨道 A 完成 `pnpm sdk:build` + `pnpm compare --page crud` / `--page app` 对照（对照规则见 `.cursor/rules/compare.mdc`）。
2. **纯度与确定性**（沿用并扩展 `preset-purity-contract.test.ts` 模式）：
   - 同一 `ProCrudSpec` 输入连续调用两次，输出 `JSON.stringify` **字节完全一致**；输出中无函数、无 `Date`/`Math.random`/自增计数器生成的随机 id（CRUD `name` 等需要区分多实例的标识符由 `spec.resource` 经确定性 slug/哈希或显式 `idPrefix` 派生，重复实例由调用方传 `idPrefix` 区分并在文档写明）。
   - 入参 `Object.freeze` 深冻结后调用不抛错且入参序列化前后不变；输出 `JSON.parse(JSON.stringify(out))` 深度等于 `out`；输入对象与输出对象之间无任何共享可变引用（递归遍历引用交集为 0）。
   - `ProResourceField.formProps`/`columnProps` 传入未在白名单内的键或含函数/`adaptor`/`onClick` 字符串脚本键时，编译器按白名单忽略或直接抛 `ProCompileError('INVALID_RESOURCE_SPEC', path)`（选定「抛错」更安全，不静默吞掉用户错误配置），保证 P-4。
3. **未绑定接口不猜路径**：`actions` 缺 `list`、任一写动作有 `enabled: true` 但既无 `api.url` 又无 `operation`、`dict` 引用不存在的 `dicts` 键、`refresh.mode: 'interval'` 时（若 B0-1 已完成则允许并映射原生 `interval`），分别给出指向具体 JSON path 的 `ProCompileError`。测试专门断言错误 path 精确到 `actions.create` / `fields[2].dict` 级别。
4. **编译产物形态示例（目标快照，100% 原生 type）**：对包含 `status`（`select` + 静态 `dict`）与 `title`（`input-text`）的 `orders` 配置，`compileResourceCrud` 产物的结构骨架如下（仅示意关键字段，完整断言以测试快照为准）：

```json
{
  "type": "crud",
  "name": "ordersCrud",
  "primaryField": "id",
  "api": { "url": "/api/orders", "method": "get" },
  "syncLocation": true,
  "columns": [
    { "name": "title", "label": "标题" },
    { "name": "status", "label": "状态", "type": "mapping", "map": { "pending": "待处理", "done": "已完成" } }
  ],
  "filter": {
    "type": "form",
    "body": [
      { "type": "input-text", "name": "title", "label": "标题" },
      { "type": "select", "name": "status", "label": "状态", "options": [{ "label": "待处理", "value": "pending" }, { "label": "已完成", "value": "done" }] }
    ]
  }
}
```

  （注：CRUD `filter` 是原生支持还是 `filter` 属性内嵌对象由 P-09/B0 探针核实 Vamis `CRUD.vue` 实际读取的筛选配置键后确定——`CRUD.vue:590` 已核实读取 `filterSchema`，测试快照以其真实字段名为准；写操作按钮、弹层 `Form` 与 `onEvent.submitSucc` `reload` 结构同属原生 Schema。）

### 7.3 G-B：`pro-resource` `crudSpec`、`pro-page` 字段接线与四视图联动（P0）

**交付文件**：`src/renderers/compile.ts`、`src/renderers/pro-resource.ts`、`src/renderers/pro-page.ts`、`src/renderers/schema-meta.ts` 增量修改；`src/presets/description.ts`、`src/presets/stat-cards.ts` 新增；`src/runtime.ts` 增加 `invalidateDictCache`；`pro-schema-meta.test.ts`、`page-layout.test.ts` 兼容更新（旧用例断言不改）并新增 `resource-crud-runtime.test.ts`；SDK 新增 `packages/vamis-sdk/__tests__/pro-resource-crud-ui.test.ts`（双入口 `it.each` 覆盖 Vue `VamisRoot` 与 `vamis.embed`）。

**硬验收（DoD）**：

1. **旧契约零回归**：未传 `crudSpec`/`fields` 的 `pro-resource` 与 `pro-page` 既有测试 **0 修改通过**（字符串 `list.columns`/`filters` 行为、12 种 `layout` 快照、仅 `approve` 写操作不变）；新旧输入同传时显式 `crudSpec` 与旧 `list`/`fields` 互斥并报 `ProCompileError`（不静默合并造成歧义）。
2. **纯 Schema 脱离 Pro 独立挂载**：`compileResourceCrud` 与 `pro-page` 自动接线产物经 JSON 序列化往返后，在测试环境**不调用 `registerProRenderers`、不 import `vamis-pro/renderers`**，分别在 `VamisRoot` 与 `vamis.embed` 下挂载渲染，列表列/表单项/详情项齐全且双入口行为一致。
3. **`WRITE-01` 泛化到通用四写动作**（对齐既有 `order-write.test.ts` 与 `pro-order-center-write-ui.test.ts` 标准，在 SDK 双入口各跑全矩阵）：
   - 创建 / 编辑 / 删除 / 批量删除分别验证：取消 0 请求；连续快速点击提交只发 1 个请求（`submitInFlight` 单飞）且在途禁用；业务非零码、HTTP 500 HTML、403 三类失败下弹层/抽屉不关闭、输入原样保留、错误通知恰好 1 次、列表不重拉；成功后目标 CRUD 重拉且 `store.query` 不被额外字段污染、筛选与页码保留、末页删空后页码最多补拉一次收敛到最大页码；超时/断网不自动重放写请求；带 `versionField` 时提交体携带原行版本号且版本冲突失败保留输入并提示刷新；非 `id` 主键（如 `orderNo` 作 `primaryField`）时删除/编辑精确作用于目标行主键。
   - 动作权限叠加：声明了 `access` 且判权不通过时按 `onDeny` 隐藏或禁用对应操作按钮；未声明写绑定（如 `actions.remove` 缺省）时编译输出**完全不出现删除按钮**。
4. **字典同源与缓存失效**：同一个 `dict` 同时出现在查询下拉、编辑下拉、列表 `mapping` 与详情展示中；切语言后四处字典 `label` 同步变英文而提交 `value` 保持原值；字典更新后调 `invalidateDictCache(env, key)` 只失效匹配的字典缓存条目（断言其他无关 URL 缓存不失效）并触发引用方刷新。
5. **安全与 URL 边界**：`sensitive: true` 字段值（如手机号/密钥）在筛选提交后不出现于浏览器 `location`/hash query 中；远程字典或 `list.api` 未配置时绝不向 `/api/<resource>` 之类猜测路径发请求（拦截器 spy 断言请求 URL 集合严格等于显式声明集合）。
6. **`pro-page` 接线**：`detail` 未传 `items` 时按 `fields` 与 `dicts` 生成正确 `property` 项（含字典标签、跨列 `span`、`visibleOn`）；显式传 `items` 时完全按 `items` 渲染；`tree-table` 点击左树节点后右侧 CRUD 查询参数包含 `field=选中节点 id`、页码归 1 且只触发 1 次目标列表请求；`compileProStatFilterCards` 点击指标卡后目标 CRUD 按对应 `filterField=filterValue` 刷新。
7. **样式与视觉目检（轨道 B）**：双入口 Chromium 1440px 桌面与 375px 移动、浅色与深色两主题截图目检列表/表单弹层/详情抽屉/指标卡/异常提示，无横向溢出破版、无未 token 化色块，`pageerror` 计数为 0。
8. **自定义 Block 与 `compileResourceCrud` 协同（C10）**：测试用 `defineVamisBlock` 定义一个 `formItem: true` 的自定义输入 Block（如 `biz-score`），通过 `VamisRoot` `:renderers` 与 `vamis.embed` `renderers` 两种局部注入挂载 `compileResourceCrud` 产物：
   - 该字段在新增/编辑表单中正常显示、读写 `field.name` 的值并触发 `Form` 提交 `api.data` 白名单携带该字段；`required`/`validations` 与 `disabledOn` 生效；业务参数 `max`/`prefix` 通过 `formProps` 原样透传到 Schema 顶层且组件内可读。
   - **列展示解耦断言**：未给 `display.list` 时，列表对应列输出为纯文本 `{ name, label }`（`type` 不是 `'biz-score'`），绝不把交互输入框渲染进每一行；给 `display.list` 时按指定片段渲染。
   - **作用域隔离断言**：同页挂两个 `VamisRoot`，分别注入 `type: 'biz-score'` 的不同实现，互不串染；卸载其中一个后另一个不受影响，且全局 `resolveRenderer('biz-score')` 仍为 `null`（证明局部 `:renderers` 零全局污染）。
   - **静态预检断言**：`validateProBindings(schema, { customTypes: ['biz-score'] })` 返回 0 错误；不传 `customTypes` 时返回精确指向该字段 `path` 的未知 type 诊断；`formProps` 携带函数值或 `adaptor`/`onClick` 键时编译期抛 `ProCompileError`。
   - 包边界断言：`packages/vamis-pro/package.json` workspace 依赖仍只有 `@maxid-open/vamis-core`（未因自定义 Block 引入 `@maxid-open/vamis` 或 `@maxid-open/vamis-ui` 依赖），`package-boundary.test.ts` 全过。

### 7.4 G-C：`ProAccess` 访问控制与菜单树投影（P1）

**交付文件**：`src/access/{rule,expression}.ts`、`src/layouts/admin-menu.ts` 新增；`src/renderers/context.ts`、`src/renderers/pro-admin.ts`、`src/renderers/compile.ts`、`src/renderers/schema-meta.ts`、`src/error.ts`、两语言词包增量修改；新增 `__tests__/{pro-access.test.ts,admin-menu-projection.test.ts}` 与 SDK `__tests__/pro-access-ui.test.ts`。

**硬验收（DoD）**：

1. **三种 `accessMode` 精确语义**：`frontend` 下静态 `pages` 按 `access` 规则过滤菜单；`backend` 下菜单完全取自 `schemaUrl` 响应（前端不自行增删后端未声明业务菜单），未下发 URL 直达按 `onRouteUnlisted`（默认 `forbidden`）处理；`mixed` 下合并结果中每个受约束路由同时满足前端规则与后端菜单包含，URL 重复且配置冲突时抛 `ProCompileError` 而非静默覆盖；全程 spy 断言宿主 `router.addRoute` 调用次数为 **0**。
2. **判权规则正确性**：`roles`/`codes` 的 `all`/`any` 组合逻辑真值表全过；`accessExpr` 行级判权（如仅本人 `ownerId == accessSubject.userId` 可显示「编辑」）对本人行/他人行分别给出启用与禁用/隐藏结果；权限码含单引号/空格/括号等非法字符（如 `a');alert(1)//`）时编译期抛 `ProCompileError('INVALID_ACCESS_RULE', path)`；`accessExpr` 含 `eval(`、`new Function`、`import(`、`constructor` 时拒绝编译。
3. **四态 `onDeny` 落地与位置合法性**：菜单 `hide`（不可见但 URL 按策略守卫）、`forbidden`（菜单仍可见，点击进入壳内 403 而非登录页）、`fallback`（内容区显示自定义降级提示 Schema）；按钮/字段 `disable`（`disabled` 且点击 0 写请求）、`fallback`（原按钮隐藏、降级提示节点可见，二者任意时刻有且只有一个可见）；菜单配 `onDeny: 'disable'` 明确抛 `ProCompileError` 提示改用 `forbidden`。
4. **未就绪零受保护请求**：`subjectApi` 人为延迟 resolve（可控 Promise），在 resolve 前断言拦截器记录的**受保护业务列表/详情/写请求数为 0**；resolve 后才发起。
5. **权限变更立即复核当前页（反 Umi #6517 回归）**：用户初始拥有 `order:view` 并停留在订单列表页 → 测试更新主体使 `codes` 移除 `order:view` 且 `permissionRevision` 加 1 → 断言：① 不刷新页面、不重挂根实例的情况下，当前内容区立即切换为 403/`fallback`，订单菜单项立即变为不可见；② `setEnvCacheIdentity` 生效（在途旧权限请求被 abort，新请求缓存分区键 `permissionRevision` 变化）；③ 切回有权限主体后菜单与入口恢复。401 响应仍触发会话登出跳登录，403 响应保持登录态留在壳内。
6. **菜单树变换纯函数**：`flatMenu`（自身移除、子级按序上提一级且孙级归属正确）、`hideChildrenInMenu`（自身保留可见、菜单副本子项 `visible:false`、原 `pages` 输入未变且子 URL 仍可路由访问）、多层嵌套混合变换均通过快照与输入不可变断言；`hideInBreadcrumb` 按 P-05 结论验证面包屑文本列表不含该项标题但含父级标题。
7. **通用性、安全与基线**：`src` 不出现特定业务权限前缀硬编码（如默认拼 `system:`/`order:`，全部来自输入规则）；i18n 切换权限拒绝提示语言时表单草稿不丢；50 次挂载/卸载循环后定时器、全局事件监听、env 订阅回基线；Chromium 1440/375 浅/深四组合权限页（正常/菜单可见禁入 403/fallback 降级/按钮禁用提示）0 `pageerror`。
8. **顶部进度条状态机与壳集成（C9-A/B）**：
   - **默认参数与高度**：`progressBar: true` 时高度 `2px`、颜色计算样式引用 `var(--primary)` 解析值、`showSpinner` 默认 `false`（DOM 中无 spinner 元素）、`pointer-events: none` 不拦截下方点击（用 `document.elementFromPoint` 断言进度条下方坐标命中的仍是底层按钮元素而非进度条）。`height` 传 `0`/`5`/非整数抛 `ProCompileError('INVALID_SHELL_CONFIG', ...)`，传 `3` 时渲染高度为 `3px`。
   - **状态机 fake timer 精确测试**（纯 Node 环境测 `createProProgressController`，不挂 DOM）：120ms 内完成的任务集**从不触发 `visible = true`**（防快页闪烁）；任务持续超过 `delayMs` 后显示；显示后在 `minVisibleMs`（默认 200ms）内即使任务全部完成也不提前收束；两个重叠任务 A/B 中 A 先 `done` 后进度条**不结束**（计数器未归零），B `done` 后才进入收束；同一任务的释放函数重复调用 2 次不会把计数扣成负数；收束中途新 `start` 取消收束继续显示；`dispose()` 后所有定时器清零且不再有任何订阅回调触发。
   - **壳集成与分支归零**：`pro-admin` 开启 `progressBar` 后，在路由切换触发远程页加载、异步 `beforeRouteChange` 守卫 pending、守卫返回 `false` 取消、守卫返回重定向字符串、401 跳登录、403 拒绝、接口 reject 所有分支下，最终稳定态都断言「进度任务计数归零、进度条完全隐藏」；连续快速点击 3 个菜单项制造并发导航时 DOM 中**始终最多只有一根进度条节点**（`document.querySelectorAll('.vamis-pro-progress').length <= 1`）。
   - **不绑普通业务请求**：在页面内触发 CRUD 翻页、筛选查询、表单提交、按钮 `ajax` 动作时，若对应 `api.url` 未列入 `includeApiUrls`，进度条任务计数保持 0、进度条不出现。
   - **已加载壳刷新保留内容**：`progressBar.enabled` 下已渲染出正常业务页面后重新触发 `schemaUrl` 拉取（延迟响应），断言旧业务页面 DOM 仍在未被替换成 `Pro.runtime.loading` 纯文本，同时顶部进度条处于可见态；加载完成后新内容平滑替换。默认未开启 `progressBar` 的既有 `pro-admin` 测试 0 修改通过。

### 7.5 G-D：偏好持久化契约、原生偏好表单与去演示化（P1）

**交付文件**：`src/preferences/prefs.ts` 新增；`src/runtime.ts`（`ProStorageAdapter`/`createProPreferencesStore`）、`src/renderers/context.ts`（`onPreferencesChange`）、`src/renderers/pro-admin.ts`（`preferences` 入口与抽屉预览/保存）、`src/index.ts`、词包与 `schema-meta.ts` 增量修改；`playground/src/pro/demo-style-designer.ts` 改为调用包内 API；新增 `__tests__/pro-preferences.test.ts` 与 SDK `__tests__/pro-preferences-ui.test.ts`。

**硬验收（DoD）**：

1. **白名单与无函数持久化**：`pickPersistablePreferences` 只输出 `persistKeys` 键；偏好对象混入函数（如 `onCustom`）与 `token`/`password` 命名键时，存储字符串中绝不包含函数源码或敏感值；`mergeProPreferences` 对默认值、已存值与 `undefined` 合并优先级正确且不修改入参。
2. **损坏回退与命名空间隔离**：预置 `storage.setItem(key, '{broken json')` 后 `load()` 返回深拷贝默认值且该损坏键已被 `removeItem`；预置合法 JSON 但含非对象值（如 `123`）同样回退默认；两个不同 `namespace` 的 store 同页并存互不读写对方键；`storage.setItem` 抛 `QuotaExceededError` 时内存偏好仍生效且页面不报错。
3. **主题应用边界**：`toThemeChrome` 映射表每个 `AdminAppearance.theme` 值都有显式目标 `pack`（无静默 fallback 到未声明色板）；偏好保存时 `applyThemeChrome` 只作用于 `pro-admin` 指定的根节点或显式配置的 `target`（多实例测试中断言另一实例根节点 class/data 属性不被改写）。
4. **原生表单与交互**：`createProPreferencesForm` 输出不含 `drawer`/`dialog` 外层壳的纯 `form` Schema，`extensionFields` 项的 `label` 支持词包 key 且切换 `env.locale` 即时翻译；在 `pro-admin` 偏好抽屉中修改未保存时关闭抽屉二次确认（或丢弃预览恢复原偏好，按明确 UX 规则实现并写测试），点保存才写 storage、触发 `onPreferencesChange` 恰好 1 次并更新壳布局/深色态；词包 `zh-CN`/`en-US` 键集相等。
5. **演示站去重**：`demo-style-designer.ts` 不再维护独立的 localStorage 读写函数，演示页功能与截图对比不劣化（1440/375 浅/深 0 `pageerror`），i18n guard 与样式守卫全过。
6. **菜单与壳转场行为与视觉验收（C9-C）**：
   - **默认零漂移**：未传 `motion` 的原生 `type: 'app'` 编译产物不含 `motion`/`menuStyle`，计算样式中 `.vamis-app__layout` 无 `grid-template-columns` transition、子菜单仍走原 `v-if` 渲染；轨道 A 跑 `pnpm compare --page app` 确认默认页与既有对照用例零新增差异。`pro-admin` 未显式传 `motion` 时按默认开启壳转场（自有轨道 B 行为），传 `motion: false` 后退回无动画模式。
   - **单时间轴与文字编排**：Chromium 真实挂载（非仅单测断言 class）点击折叠钮 → 采样过程中侧栏宽度单调收窄至 64px（或配置折叠宽）且主内容区同步占满无空白重叠 → 展开时前 280ms 内文字保持隐藏/透明不抢跑、280ms 后文字在 120ms 内淡入且全程 `white-space: nowrap` 无中途折行；连续快速点击 4 次折叠钮后终态与最后一次点击一致、无残留 `is-expanding` 类、无残留计时器。
   - **子菜单键盘可访问性**：`motion.submenu` 开启时展开子菜单有 `grid-template-rows` 高度过渡；收起完成后子菜单外层带 `inert` 且 `visibility: hidden`，用键盘 `Tab` 遍历断言焦点**绝不落入已收起子菜单内的按钮**；`aria-expanded` 值与视觉开合状态一致。
   - **`withoutAnimation` 抑制**：初始挂载首帧与模拟 `matchMedia` 跨越 1024px 断点时根节点应用 `.is-without-motion`（过渡被禁用），不出现侧栏从全宽滑入动画；用户手动点击折叠钮时动画正常触发。模拟 `prefers-reduced-motion: reduce` 时进度条无 `@keyframes` 运动且菜单过渡时长归零。
   - **`menuStyle` 与偏好持久化**：`menuStyle: 'indicator'` 时激活菜单项左侧（RTL 下右侧）出现 3px 宽 `var(--primary)` 指示条且无 hex 硬编码，文字色为 `var(--primary)`；`pro-admin` 偏好抽屉中把进度条开关、侧栏动画开关、`menuStyle` 改为目标值并保存后写入 `${namespace}:pro:prefs`，刷新/重挂载实例后恢复对应外观；`progressBar` 切换开关本身不会触发顶部进度条自我闪烁（保存偏好的存储写入是同步本地操作，不发 HTTP）。

### 7.6 G-E：低码模板复用与授权型工程交接（E-1 P1 / E-2 P2）

**E-1 交付（P1，轨道 B）**：`src/presets/templates/` 新增纯数据 `vamis.template/v1` 模板（如通用 CRUD 资源页骨架、详情页骨架、偏好设置骨架）；`src/index.ts` 导出模板资产；新增 `__tests__/pro-templates-e1.test.ts` 与编辑器/SDK 联测。

- **硬验收**：模板对象符合 `vamis.template/v1`（版本、`id` 命名空间、参数声明完整）；经 E3 模板实例化与 E4 `TemplateParamsPanel` 第 0 档渲染参数表单 → 填入参数 → 实例化输出纯原生 Schema；模板重复实例化到同一环境不因相同 `id` 互相覆盖；实例化产物脱离 `vamis-pro` 在 `VamisRoot`/`vamis.embed` 双入口挂载运行并通过对应 `WRITE-01` 核心路径；连续 50 次实例化/挂载/卸载后组件实例、定时器、DOM 节点与全局监听回基线；不改动 Amis 组件百分比。

**E-2 交付（P2，必须逐项单独授权，未授权保持 `planned`）**：

- 若申请 **Pro-03（多页签）**：严格按执行计划 §9.2 验收「应用清单/协同修改/多页签 50 次隔离基线」；多页签默认关闭，只在独立壳或 `ProAdminHostAdapter` 桥接宿主位置接口下工作，不用完整 URL（含敏感 query）作页签键，不接管宿主 `addRoute`。
- 若申请 **Pro-04（发布形态与 AI 交接）**：严格按执行计划 §9.3 完成预编译 ESM `.js` + `.d.ts` + 免宿主 Tailwind `@source` 扫描即可用的 CSS 产物、仓库外空目录 `npm pack` tarball 安装消费验证、高码/模板/设计器三入口 AI 交接评测；全部实测通过后才把 `npm-public-publish` / `pro-02-03-04-roadmap` manifest 状态与 `private` 按规则翻转。
- **OAuth2 厂商 SDK 内建**继续保持非目标（`oauth2-vendor-sdk-builtins` 保持 `planned` 且不在路线内主动启动）；Pro 登录侧只保留现有后端 SSO/协议适配接口，不内置特定厂商前端 SDK。

### 7.7 每批通用门禁清单（收工前必须实测通过）

1. **类型与单元/集成测试**：
   - `pnpm typecheck` 必须为 **0**（CI 门禁，非 0 不许声称完成）。
   - `pnpm --filter @maxid-open/vamis-pro test`、`pnpm --filter @maxid-open/vamis-core test`、`pnpm --filter @maxid-open/vamis-sdk test` 全绿；若动了底座 `packages/vamis` 源码或共享 UI 样式，补跑根 `pnpm test` 全量（含 `vamis-editor`、`vamis-formula`）。
2. **边界与专项守卫测试**（已存在或本规划对应批次新增）：
   - `package-boundary.test.ts`（纯文件只 `import type` core、无 `vue`、workspace 依赖唯一、`runtime.ts` 无 `vue`）。
   - `preset-purity-contract.test.ts` 及新增纯度用例（冻结入参、字节一致、JSON 往返、引用零交集、AST 无函数）。
   - `pro-style-source.test.ts` / style-system 标尺测试（无硬编码 hex、无 `cxd-` 前缀皮肤、`vamis-pro` 不带 `<style>` 私皮）。
   - i18n 守卫（`pro-locale.test.ts` 键集相等、新代码无硬编码中文界面文案）与 Mock/品牌守卫（示例/测试无 Amis 自称、无第三方假主机占位域名（如以旧框架名拼接的假域名），示例接口统一用 `/api/...` 相对路径或 Vamis 品牌 mock）。
   - `spec-layout.test.ts`（本规格文件名已登记 `GLOBAL_SPECS`）。
3. **轨道 A / B 对照与双站验收**：
   - 轨道 A（B0-1/B0-2 等底座改动）：按 `.cursor/rules/compare.mdc` 批次规则跑 `pnpm sdk:build` + `pnpm compare --page <对应type>`；涉及可见底座 UI 变化时按 `amis-visual-verify.mdc` 拍 Amis 与 Vamis 对应示例截图自检。
   - 轨道 B（全部 `pro-*` 与纯预置）：豁免 Amis `compare` 对标组件百分比，不计入 Amis 覆盖率与组件 TODO 百分比；但必须完成本文件 §7.3–§7.6 列出的双入口（`VamisRoot` + `vamis.embed`）真实浏览器验收与 Chromium 1440/375 浅深目检（0 `pageerror`）。其中 C9 给 `App.vue` 加的 `motion`/`progressBar` 属扩展字段，须跑 `pnpm compare --page app` 验证**未传这些字段的原生 `app` 页面零视觉/盒模型漂移**（只验证零回归，不上调 `app` 任何完成度百分比）。
4. **仓库卫生与发布门槛**：`pnpm version:check`、`git diff --check` 通过；不擅自 `git commit`/`git push`（除非用户当轮明确要求）；不修改未授权的 Pro-02/03/04 勾选与 manifest 状态。
5. **文档围栏纪律**：Pro 文档与本规格中的示例统一使用 ` ```json `、` ```yaml `、` ```ts ` 静态代码围栏，**不使用 ` ```schema ` 围栏**，避免对照用例收割脚本把设计说明片段当成 `/sdk/compare.html` 运行用例。

---

### 7.8 各批实测验收记录（2026-12-29 实测回填）

> 汇总口径：包内测试用 `pnpm --filter @maxid-open/vamis-<pkg> exec vitest run ... --maxWorkers=2/3` 实跑；UI 验收在 Vitest happy-dom 双入口（`VamisRoot` 与 `vamis.embed`）与真实 Playwright Chromium（生产构建 `playground/dist` 随机端口静态服务、生产 `dist/sdk.js`+`pro-renderers.js` 纯 HTML `embed`）执行。完整逐条证据见 [实测报告](../reports/2026-12-29-vamis-pro-commonality-benchmark-report.md)。

| 批次 | 实测状态 | 关键测试与证据 | 未覆盖/边界说明 |
|---|---|---|---|
| 轨道 A（B0-1、B0-2 及探针底座项） | **代码与测试通过，对照通过** | `track-a-crud-polling-ui.test.ts` 6、`app-menu-visible-on.test.ts` 2、`track-a-form-scroll-ui.test.ts` 3、`track-a-crud-fixed-ui.test.ts` 2、`pro-crud-persist-columns-ui.test.ts` 4；`sdk:build` + `compare --page crud` 95 例 pass 74（21 条全为存量语义探针差异、0 盒模型新增差异、p0-fail 0）；`compare --page app` 2/2 通过零漂移。双站验图：Form 离屏 `-200px → 462px` 居中且聚焦 `email`、CRUD fixed 横滚偏移恒定、CRUD/App 文档页对比无本轮新增破坏（截图 `/tmp/vamis-pro-verify-b/shots/dual/`） | CRUD 轮询与 `fixed` 未上传 Amis 完成度百分比；`app` `visibleOn` 求值走 `useData()` 数据域（不含 `app` 根 `schema.data` 合并层） |
| G-A（纯编译核心 + `validateProBindings`） | **已完成** | pro 包全量 289 条全绿（含 G-A 新增 5 个 resource 测试文件 43 条及后续增量）；纯度（深冻结、字节一致、JSON 往返、零共享引用、无函数/危险键）与精确 path 负向断言全过；G-A 纯编译产物 Chromium 实测 Dialog/Drawer 提交、批量删除、URL 无敏感键通过 | `presentation: 'page'/'inline'` 在 `compileResourceCrud` 抛 `UNSUPPORTED_PATTERN`（弹层模式完整内聚）；`persistColumnsKey` 经 G-B 映射原生 `persistKey` |
| G-B（`crudSpec`、`pro-page` 接线、字典与预置、C10 协同） | **已完成** | `pro-resource-crud-ui.test.ts` 41 条（`VamisRoot` + `vamis.embed` 双入口 `WRITE-01` 全矩阵、字典热切与缓存失效、C10 `biz-score` 协同与局部隔离、纯产物脱离 Pro 独立挂载）；pro 单测 `resource-crud-runtime` 11、`pro-presets-gb` 4；`pro-crud-persist-columns-ui.test.ts` 4；CRUD `persistKey` 用原生 `persistKey` 落盘 | 缓存失效只清网络缓存不自动重拉已挂载组件（配合标准 `reload` 刷新）；打开中的弹窗 label 随下次重开更新（底座弹层快照既有行为） |
| G-C（`ProAccess`、菜单投影、C9 状态机与进度条/转场底座与壳） | **已完成** | `pro-access-ui.test.ts` 9、`pro-progress-shell-ui.test.ts` 6、`pro-access.test.ts` 7、`admin-menu-projection.test.ts` 5、`progress-controller.test.ts` 13、`pro-shell-config.test.ts` 8、`pro-access-edge-regressions.test.ts` 5；底座 `app-motion-menu-ui.test.ts` 7、`app-progress-bar-ui.test.ts` 5；Chromium C9 六项实测全过（见 §9.8 与报告 §6.2） | 原生 `app` 未传扩展字段零漂移（`compare --page app` 2/2）；`pro-admin` 默认 `motion` 开而 `progressBar` 默认关（保快照），演示站显式开 `progressBar` |
| G-D（`ProPreferences` 持久化与偏好抽屉、演示去重） | **已完成** | `pro-preferences.test.ts` 8、`pro-preferences-ui.test.ts` 6、`pro-demo-preferences-e2e-ui.test.ts` 5；旧 `pro-demo-control-bar-ui`（6）等样式抽屉测试 0 修改通过；Chromium 实测偏好恢复刷新、多实例局部应用（不动 `document.documentElement`） | 未保存关闭规则定为「丢弃预览草稿恢复已存偏好」（DoD 允许的二选一）；`brandColor` 未配置时取色器显示占位表示跟随主题默认色 |
| G-E E-1（`vamis.template/v1` 第 0 档低码模板） | **已完成** | `pro-templates-e1.test.ts` 6、`pro-templates-e1-ui.test.ts` 11：3 个模板 `validateTemplate` 全 valid、`TemplateParamsPanel` 第 0 档填参 apply 实例化、同环境重复实例化隔离、脱离 Pro 双入口 `WRITE-01`、50 次挂载卸载与 10 次弹窗开关后定时器/注册表/DOM 全回基线 | **E-2（Pro-03/Pro-04）未启动**：未获单独授权，保持 `planned` 与未勾，不翻转 `private` |

底座桥接配套：`packages/vamis-sdk/src/index.ts` `proCore` 与 `packages/vamis-sdk/build-pro-renderers.mjs` `PRO_CORE_BRIDGE_EXPORTS` 按契约测试双向核对补齐了 G-C/G-D 用到的 core 导出（`createScope`/`evalExpression`/`provideScope`/`requestApi`/`useScope`/`applyThemeChrome`），`pro-renderers-bridge.test.ts` 2/2 通过，`sdk:build` 产出的 `pro-renderers.js` 在纯 HTML `vamis.embed` 浏览器中实测可用。

---

## 8. Vamis 设计原则自查表与非目标清单

### 8.1 P-1 ~ P-10 原则落实自查表

| 原则 | 本规划落实位置 | 具体守住它的自动化测试（实施时落地） | 本规划是否破坏 |
|---|---|---|---|
| **P-1 Amis 字段名与语义不改写** | §3 P-1、§4.4 只透传原生 `type`/`options`/`validations`/`mapping.map`/`property`/`filterTogglable`/`columnsTogglable`/`primaryField`；新字段只加在 `pro-*` 输入或可选新键上；不往 `type: 'app'` 塞私有字段 | `resource-fields.test.ts` 编译产物原生字段白名单断言；既有 `pro.test.ts`/`page-layout.test.ts`/`pro.test` 快照 0 修改通过；B0-1/B0-2 走轨道 A 对齐 Amis 原生语义 | 否（且撤销了旧草稿对标命名） |
| **P-2 后端与产品无关、接口不猜测** | §2.2 排除 pluralize 猜 URL；§4.2 `ProApiBinding` 显式 `url`/`operation` 二选一；§4.4 `dict`/`actions` 未绑定即抛 `ProCompileError`；权限码/字典编码全部来自输入 | 负向测试「缺 `list.api`/`create` URL 抛错 path 精确」；通用性源码守卫扫描 `src` 无厂商/后端分支与硬编码业务 URL/权限前缀 | 否 |
| **P-3 包根纯函数、确定性与纯度边界** | §5.2 逐文件标明仅 `import type` core 的纯文件位置与 `runtime.ts`/`renderers/` 边界（含 §4.9 `progress-controller.ts` 纯 TS 无 DOM 依赖状态机）；§4.10 自定义 Block 只经 JS `:renderers`/`registerRenderer` 注入，不 import 进 `vamis-pro`；§7.2 纯度 DoD | `package-boundary.test.ts`；`preset-purity-contract.test.ts` 扩展用例（深冻结入参、两次 `JSON.stringify` 字节一致、JSON 往返恒等、引用零交集、产物 AST 无函数） | 否 |
| **P-4 函数与字符串脚本不进 Schema** | §3 P-4、§4.3 权限走 `ARRAYINCLUDES` 表达式与原生 `visibleOn`/`disabledOn`；`accessExpr` 禁危险标识；`formProps`/`columnProps` 拒绝函数值与 `adaptor`/`onClick` 键（自定义 Block 纯 JSON 业务参数允许透传）；跨组件逻辑走 `invoke` 命名 `actionHandlers` 或 `env.actionHandlers` 自定义 `actionType`（§4.10） | 编译产物深度扫描断言无 `function`/`adaptor`/`onClick`/`new Function`；非 `trusted` 环境挂载无脚本执行 | 否 |
| **P-5 复用底座请求与状态内核，不引第二引擎** | §4.2 全部请求走 `requestApi`/`env.fetcher`/`env.operations`/`wrapFetcher`；§4.4 轮询只映射原生 CRUD `interval`（B0-1 未就绪则拒绝编译），禁 Pro 私造 `setInterval` 轮询；缓存用 `requestApi` 数字缓存 + ACL-01 分区 + `invalidateApiCache` | 源码守卫禁 `vamis-pro/src` 出现裸 `fetch(`/`XMLHttpRequest` 与轮询 `setInterval`；fake timer 断言卸载 0 遗留；缓存失效测试断言只命中目标 `urlPrefix`/`operation` 与当前分区 | 否 |
| **P-6 单一导航所有者，位置分域与离开守卫** | §2.2 不调 `router.addRoute`；§4.3 `accessMode` 通过 `pages` 投影实现而非抢路由表；§4.4 URL 同步复用 `syncLocation`/`AppRouteOwner` 白名单且剔除 `sensitive`；`unsavedGuard` 走 `blockRouting`；嵌入用 `ProAdminHostAdapter` + `parseLocation: false` | `pro-access-ui.test.ts` 断言 `addRoute` 0 调用与 `forbidden` 不丢历史/不整页刷新；深链刷新/前进后退/离开取消确认不丢草稿测试；敏感字段不出现在 URL 断言 | 否 |
| **P-7 样式 token 与 Pro 样式归属纪律** | §2.2 排除 Ant hex 色板/cssinjs；§4.5 只通过 `createThemeChrome`/`applyThemeChrome` 与 `AdminAppearance` 消费既有主题通道；§5.2 样式只进 `vamis-pro/styles.css` | `pro-style-source` / style-system 测试、`package-boundary.test.ts`、hex 扫描守卫全过 | 否 |
| **P-8 i18n 统一标准，业务值不翻译** | §4.7 复用 `proLocalePack`/`putDisplay`（`Pro.*` 键）与 `localizeProCompiledSchema`/`VamisRoot` 根管线；业务字面量与带点词包 key 显式区分；`name`/`value`/权限码永不翻译 | `pro-locale.test.ts` zh/en 键集相等；SDK UI 测试切 `env.locale` 断言标签变化、草稿与枚举 `value` 不变、0 额外请求 | 否 |
| **P-9 安全与权限非授权边界、`WRITE-01` 悲观写** | §2.2 排除默认乐观写/undoable 写；§4.3 权限提示固定声明后端最终校验、401/403 分离、权限未就绪 0 受保护请求、权限修订即时复核当前页；§4.4 全写动作 `WRITE-01` 单飞/失败保留输入/成功定点 reload/超时不重放/版本字段 | §7.3 `WRITE-01` 双入口全矩阵测试；§7.4 权限复核当前页与 abort 在途请求测试；密码/token 禁入 URL 与存储断言；诊断脱敏测试 | 否 |
| **P-10 轨道 A/B 双轨与高码为主、模板为辅、设计器为辅** | §6 轨道 A（B0-1/B0-2 底座原生缺口）与轨道 B（Pro 组合模板）严格分开；§4.8/G-E 低码只输出预编译原生 Schema 的 `vamis.template/v1` 接 `TemplateParamsPanel` 第 0 档；Pro-02/03/04 未授权门槛不越权 | `pnpm compare --page crud`/`app`（仅轨道 A 跑）；轨道 B 50 次挂载卸载基线、`vamis.template/v1` 契约测试；`capability-manifest.test.ts` 与执行计划勾选状态保持未授权前不变 | 否 |

### 8.2 明确非目标（本规划及后续批次均不做）

1. 不做 Ant 式 `valueType`（`money`/`digit`/`dateRange`/`formSet` 等）第二套字段类型词表，不做 `layoutType: 'ModalForm' | 'StepsForm' | ...` 竞品固定枚举，不恢复上一版草稿的 `ProFieldSpec.valueType`/`layoutType` 设计。
2. 不新增 `pro-form`、`pro-table`、`pro-check-card` 等模仿 ProComponents 的运行时组件 type；不改 `pro-login`；不把私有布局语义塞进 `type: 'app'`。
3. 不在 Schema JSON 中引入 React/Vue 函数回调（`request`/`render`/`transform`/`fieldProps`/`actionRef`/`formRef`）、`eval`/`adaptor` 字符串函数或 `new Function`；不引入第二套 HTTP 客户端、查询缓存库（如 TanStack Query）或状态管理框架。
4. 不按资源英文名猜测 REST URL、不做英文单复数 `pluralize`、不内置特定后端响应成功码数值或权限码前缀、不针对某个具体业务资源在模式层写 `if (resource === ...)` 分支。
5. 不把乐观更新写（optimistic）或延迟撤销写（undoable）作为写操作模式；所有写操作坚持 `WRITE-01` 默认悲观写与服务端最终鉴权。
6. 不默认开启多页签、不调用宿主 `router.addRoute` 接管路由、不强制接管嵌入宿主的地址栏；多页签仅在获得 Pro-03 授权并通过 50 次隔离基线后作为可选关闭态能力提供。
7. 不做后端 Java/Mapper 代码文件生成、不内置 OAuth2 厂商前端 SDK（`oauth2-vendor-sdk-builtins` 保持非目标）、不在 `vamis-pro` 引入 Ant Design / React / cssinjs 依赖或 `cxd-` SCSS。
8. 不把权限模型做成依赖文件目录约定（如 Umi `src/access.ts`）或特定框架指令的唯一形态；前端 `ProAccess` 永远只是展示与入口投影，不替代服务端鉴权。
9. 不在本设计规划阶段修改 `vamis-pro` 生产代码、不把任何规划项写成「已实现」、不提前勾选执行计划 Pro-02/03/04 未授权项、不翻转 `PRO_CAPABILITY_MANIFEST` 的 `planned` 状态。
10. 不引入 `nprogress` npm 依赖或 `document.body` 全局固定 `#nprogress` DOM ID；不把顶部进度条绑定到全部 `requestApi` 请求（普通 CRUD 翻页/表单提交只走组件内 loading）；不在进度条里跑高频 JS `setInterval` 自增定时器或用假进度百分比误导「已完成」；不在同一时刻同时显示外层与内层两根进度条。
11. 不给未传 `motion` 的原生 `type: 'app'` 强加桌面侧栏宽度过渡或页面切换动画（避免 Amis `compare --page app` 基线漂移与表单因动画 key 重建）；不在侧栏宽度动画过程中放任菜单文字逐字折行；不让收起态子菜单内不可见按钮仍能被 Tab 聚焦。
12. 不发明第二套组件注册 API（如 `registerProComponent`/`registerBizRenderer`）替代 `registerRenderer`/`:renderers`/`provideRendererScope`；不要求业务 Block 为了被 `compileResourceCrud` 使用而 import `vamis-pro` 或在 `vamis-pro` 再登记一次；不把表单编辑控件的 `type` 无条件复制为列表展示列的 `type`（未给 `display.list` 的自定义表单 Block 在列表默认显示纯文本值）；不在 `vamis-pro` 内私造设计器物料面板框架绕过编辑器配套规划。


---

## 9. 现有 Pro 示例页对标竞品的改造与 `vamis` / `vamis-pro` 可行性验证方案（v1.2 新增）

### 9.1 定位调整与对标原则

上一节（及 §4.8）已明确：文档站的 `/pro` 与 `/pro/demo` **保留在 `playground`**，不整体迁往 `examples/`（在线演示依赖文档站双通道 Mock 与 GitHub Pages 纯静态部署）。本节回答用户最新方向：**「现在的 Pro 示例页应对标竞品，以验证 `vamis-pro` 和 `vamis` 的可行性」**。

定位升级后，`/pro`（宣传落地页）与 `/pro/demo`（在线演示站）承担双重职责：
1. **宣传橱窗**：让访客第一眼看到企业后台外观与完整度（保留现有实拍、场景入口、开发者代码片段优势）。
2. **活体可行性验证台**：每个业务场景都能指出**对标哪家竞品的哪个演示页面**，并在真实运行时里当场验证三层问题——`vamis` 底座原生组件能不能承载这个场景？`vamis-pro` 的 `pro-*` 声明能不能比手写原生 Schema 更省胶水？内置组件不够时宿主自定义 Block / `env` 扩展能不能不改 Vamis 源码兜住？

**对标纪律（不破坏 Vamis 原则）**：
- **对标「页面场景与交互闭环」，不抄竞品组件命名与私有词表**：不出现 Ant 式 `valueType`/`layoutType` 第二词表，不引入 React、Ant Design、Element Plus、`vxe-table`、`nprogress` 等依赖到 `vamis` 或 `vamis-pro`；演示页只使用已注册的 Vamis 原生 `type`、现有 4 个 `pro-*` `type`、`defineVamisBlock` 宿主自定义 Block 与公开 `env`/`hooks` 扩展点。
- **诚实标注铁律（防「演示看起来行 = Pro 已内聚」的误判）**：若某个对标场景当前 `vamis-pro` 尚未内聚（例如通用增删改查 `crudSpec` 尚未实现），演示页可以先用「宿主预置组装胶水 + 原生 Schema」把它做出来验证 `vamis` 底座可行性，但**必须在页面自检卡与 `/pro` 宣传页矩阵中明确标注「宿主预置组装（待 C4 内聚）」，绝不把演示站组装脚本包装成 `vamis-pro` 已交付能力**。`PRO_CAPABILITY_MANIFEST` 的 `planned` 项与执行计划 Pro-02/03/04 未勾状态不受演示页上线影响。
- **可证伪原则**：验证可行性不是为了「只写成功案例」，也要允许验证结论为「这个场景靠 `vamis-pro` 声明式表达反而更啰嗦/不划算，应该简化 Pro 抽象或交给原生 Schema / Block」。§9.5 给出量化的降本与独立性指标，用数据说话。

### 9.2 四个竞品对标靶场（2026-12-29 核实的一手页面与路由清单）

| 靶场编号 | 竞品与官方演示入口 | 一手核实的关键演示页面 / 场景（源码或官方页实证） | 对本演示站的主要对标价值 |
|---|---|---|---|
| **T1 Ant Design Pro** | 官方预览 [`https://preview.pro.ant.design/`](https://preview.pro.ant.design/)（如 `/welcome`）；路由真源 [`ant-design/ant-design-pro` `config/routes.ts`](https://github.com/ant-design/ant-design-pro/blob/master/config/routes.ts)；组件场景说明另见 [`pro-components.antdigital.dev`](https://pro-components.antdigital.dev/docs/index.html)（仅参考场景，不搬词表） | `/user/login`、`/user/register`、`/user/register-result`（`layout: false` 无壳认证组）；`/welcome`；`/admin`（路由声明 `access: 'canAdmin'`，子页 `/admin/sub-page`）；`/dashboard/analysis`、`monitor`、`workplace`；`/form/basic-form`、`step-form`、`advanced-form`；`/list/table-list`（`component: './table-list'` 标准查询表格）、`basic-list`、`card-list`、`/list/search`（下分 `articles`/`projects`/`applications` 三个搜索 Tab）；`/profile/basic`、`/profile/advanced`；`/result/success`、`fail`；`/exception/403`、`404`、`500` 及 `/*` 兜底；`/account/center`、`/account/settings`；当前 master 还含 `/chatbot` | 最完整的「标准后台页面族」参照系：页面骨架、页头工具栏、查询表格动作栏、多 Tab 详情、分步/高级表单、结果页与账户设置 |
| **T2 Vben Admin** | 在线预览 [`https://ant.vben.pro`](https://ant.vben.pro)、[`https://ele.vben.pro`](https://ele.vben.pro)、[`https://naive.vben.pro`](https://naive.vben.pro)（官网 [`doc.vben.pro`](https://doc.vben.pro/) 导航链接实测）；官方演示工程路由源码 [`vbenjs/vue-vben-admin` `playground/src/router/routes/modules/`](https://github.com/vbenjs/vue-vben-admin/tree/main/playground/src/router/routes/modules) | `/demos/access`：`page-control`、`button-control`、**`menu-visible-403`**（组件 `menu-visible-403.vue` 且路由 `authority: ['no-body']`，菜单可见但 403 的代码实证）、`super-visible`/`admin-visible`/`user-visible`；`/demos/features`：`login-expired`（登录过期）、`watermark`、`preferences-extension`（自定义偏好项 `min`/`max`/`step` 运行时校验）、`tabs` 与 `detail/:id`、`hide-menu-children`；`/examples/form`：`basic`/`query`/`value-format`/`rules`/`dynamic`/`custom-layout`/`custom`/`api`/`merge`/`scroll-to-error-test`（校验错误滚动定位）/`collapsible-test`/`label-width`/`form-array-demo`；`/examples/vxe-table`：`basic`/`remote`/`tree`/`fixed`（只对标远程表格/树表/固定列本质，**不用 `vxe-table`**）；`/system`：`user`/`role`/`menu`/`dept`/`dict`/`dict/data/:code`（字典类型到字典数据的参数路由联动）；`/dashboard/analytics`、`workspace` | 同技术栈（Vue 3）参照系：权限四态与角色切换、动态/校验表单细节、偏好持久化与自定义偏好项、树表/固定列、字典与系统管理闭环 |
| **T3 Refine** | CRM 官方示例 [`https://example.crm.refine.dev/`](https://example.crm.refine.dev/)（仓库示例 `examples/app-crm`）、官方模板说明 [`crm-application`](https://refine.dev/core/templates/crm-application/)、[Data Provider](https://refine.dev/core/docs/data/data-provider) 与 [`<Refine>`](https://refine.dev/core/docs/core/refine-component) 文档 | Dashboard（指标与转化概览）、Calendar（日程日历）、Scrumboard（项目看板）与 **Sales Pipeline**（销售阶段管道看板）、Companies（公司列表与详情）、Contacts（联系人）、Quotes（报价单状态流转）、Administration（用户角色与权限）；资源四动作、`pessimistic` 默认悲观写、`syncWithLocation`、`warnWhenUnsavedChanges`、`accessControlProvider` 返回 `reason` | 「非纯表格型」业务视图参照系：看板管道、日历、主记录详情里嵌关联子列表与活动时间线、URL 同步筛选状态 |
| **T4 RuoYi** | 官方在线演示 `http://vue.ruoyi.vip`（演示账号 `admin/admin123`，来自 [RuoYi-Vue 官方介绍](https://doc.ruoyi.vip/ruoyi-vue/) 与 [Gitee 仓说明](https://gitee.com/y_project/RuoYi-Vue)）、[更新日志](https://doc.ruoyi.vip/ruoyi-vue/document/gxrz.html)、[FAQ](https://doc.ruoyi.vip/ruoyi/other/faq.html) | 系统管理经典模块：用户管理（部门树 + 列表 + 新增/编辑/分配角色）、角色管理（角色-菜单树勾选授权 + 数据权限范围）、菜单管理（目录/菜单/按钮三级树与权限标识一致）、部门管理（树结构）、岗位管理、**字典管理（字典类型 → 字典数据维护与回显标签同源）**、参数设置、通知公告；列显隐记忆、防重复提交、排序与导出 | 国内中后台最普遍的「RBAC + 字典 + 主数据」交互范式，检验权限标识/字典/树表在中国式后台里的落地手感 |

### 9.3 当前 `/pro` 与 `/pro/demo` 基线审计（源码核实）

当前演示数据全部由 `playground/src/pro/server/` 的同构纯 TS 模拟网关通过 `/api/pro-mock/` 提供（dev 走 Vite 中间件 `ssrLoadModule('/src/pro/server/handler.ts')`，preview/线上 GitHub Pages 走 `playground/src/mock/install.ts` 浏览器侧 fetch/script 拦截），外壳 Schema 由 `GET /api/pro-mock/bootstrap` 下发纯 JSON，`pro-admin` 用 `schemaUrl` 拉取（`playground/src/pro/server/bootstrap-schema.ts:3-5,453`）。

| 现有位置 / 路由（`basePath` 为 `/pro/demo`，下表 `pages` 内 `url` 为相对路径） | 当前已有内容与已证明的能力 | 对照 T1–T4 的主要差距 |
|---|---|---|
| `/pro`（`playground/src/views/ProLandingView.vue`） | Hero、`#pro-showcase` 实拍巡览、`#pro-features`（`data-pro-matrix` 能力矩阵）、`#pro-scenarios` 场景卡、`#pro-developers`（`data-cap-id` 读取 `PRO_CAPABILITY_MANIFEST` 状态） | 能力矩阵偏静态展示/锚点跳转，缺「一键直达对应可交互对标场景页」的逐项验证入口；未区分「纯 `vamis` 原生能力 / `vamis-pro` 已内聚 / 需宿主 Block 或胶水组装」 |
| 登录体系：`/pro/demo/login`（`loginLayout` query 切外观、独立 SSO 路由、`bare` 无壳）与 `/first-password` | 账号密码正确/错误、会话守卫跳登录（`pro-demo-shell-and-login-ui.test.ts:203` 实证）、退出清会话、首登强制改密（第 277 行实证）、`pro-login` 多外观参数 | 对标 T1 `/user/register` + `/user/register-result` 缺注册与注册结果页；缺登录方式聚合切换演示页；对标 T2 `login-expired` 缺「登录过期弹窗续登（保留表单草稿）vs 跳登录页」对照演示 |
| `/dashboard`（工作台） | `container` + 手写 CSS 柱图 `pro-bars`（7 根静态 `div` 高度百分比）+ 文本排行；测试断言含「演示数据」与「趋势」文案（`pro-demo-business-pages-ui.test.ts:109-115`） | 对标 T1 `dashboard/analysis|monitor|workplace`、T2 `dashboard/analytics|workspace`、T3 Dashboard：**用的是手写 div 假柱图而非原生 `chart` 图表组件**，缺真折线/柱状/饼图、指标联动筛选、工作台快捷入口与待办/动态流 |
| `/orders`（订单中心）与 `/reports`（管理报表） | 分页、`orderNo`/`status` 筛选、详情抽屉、`Order.approve` 审核弹窗写（`WRITE-01` 已全矩阵验收）；`/reports` 按角色投影（`viewer` 时 `visible: false` 且直达 URL 显示 403 提示） | 对标 T1 `table-list`、T2 `system/user`、T4 用户管理：缺**通用新增/编辑/删除/批量写**（`pro-resource` 现仅支持 `approve` 写）；查询区收起展开、批量操作栏、列显隐/导出 CSV/URL 同步筛选回显未作为独立对标点展示；无字典联动维护闭环 |
| `/profile`（个人中心）与 `/settings` | `layout: 'profile'` 资料回填与保存、修改密码；`/settings` 含偏好表单与长英文/URL 断行压力验证 | 对标 T1 `/account/settings`（左侧二级菜单+右侧表单分区：基本设置/安全设置/账号绑定/消息通知）与 `/account/center`（个人主页动态与卡片），当前 `/settings` 偏技术压力测试，缺竞品式账户设置分区导航 |
| `/states`（loading/empty/error 三卡）与 `/403`、`/404`、`/500` | 慢请求 `delayMs: 1200` 加载态、合法空态、业务错误提示三者明确区分（`pro-demo-business-pages-ui.test.ts:233` 实证）；`layout: 'exception'` 三异常页 | 对标 T1 `/result/success`、`/result/fail` 缺独立的「操作结果成功/失败 + 后续动作引导」场景（如提交审批单成功页带单号、返回列表、查看详情）；`/exception` 缺与菜单权限 403 的联动说明 |
| 完全缺失的演示族 | — | ① 表单族对标页（分步 `wizard`、主从 `input-table` 子表、动态联动 `visibleOn`/`requiredOn`、校验失败滚动定位、自定义组件入表单）；② 详情族对标页（`profile/advanced` 多 Tab + `property` 分组 + `timeline` 操作日志 + 明细表）；③ 树表/左树右表/固定列横向滚动；④ 权限实验室（按钮权限码、行级 `accessExpr` 数据判权、`menuVisibleWithForbidden` 与 `hideChildrenInMenu` 可视化对照）；⑤ 字典类型/字典数据维护与跨页同源回显；⑥ **自定义 Block 扩展示范（C10 当前演示页为 0 个自定义 Block）**；⑦ 日历与看板类非表格业务视图（Refine `Calendar`/`Scrumboard`） |

### 9.4 目标演示信息架构与页面级对标矩阵

原则：**全部现有 URL 与角色语义保留**，采用增量新增与原地升级，不推翻现有演示；`pages` 顶层节点继续满足现有测试约束（每项含内嵌 `schema` 或为含 `children` 的分组，`pro-demo-business-pages-ui.test.ts:95`）。在 `pro-admin` 中新增页面分组让菜单结构与竞品侧栏同构，便于一眼对照。

| 分组（菜单中文名示例） | 目标路由（`basePath: '/pro/demo'` 下） | 对标来源（§9.2） | 页面核心交互与演示内容 | 验证层与 D-B1 承载方式 | D-B1 可实现性 |
|---|---|---|---|---|---|
| **工作台** | `/dashboard`（原地升级） | T1 `dashboard/analysis` + `workplace`、T2 `analytics`/`workspace`、T3 Dashboard | 保留 `.pro-demo-page-dashboard` 根类与「演示数据」「趋势」文案；用原生 `tabs` 分「分析看板」（`number`/指标卡 + **`chart` 真折线/柱/饼图**（ECharts 底座组件，B0 探针核对 `chart` `data`/`series` 配置格式）+ 渠道占比 `mapping`/列表排行）与「工作台」（快捷入口 `cards`/`link`、我的待办 `crud`/`table` 点击跳详情、`timeline` 最新动态）两个 Tab | `vamis` 原生 `chart`/`tabs`/`timeline`/`cards` + 现有壳；验证真图表替代静态占位 | **立即可做**（`chart` 已注册于 `register.ts:101`） |
| **表单场景**（新增分组） | `/form-basic` | T1 `form/basic-form`、T2 `examples/form/basic`、`custom-layout`、`label-width` | 分栏栅格/分组（`fieldset`/`group`）、`columnCount` 多列、`input-group` 组合输入、`input-date-range`、`select`/`tree-select` 级联数据，提交显式 `api` | 原生 Schema（经 `pro-page layout: 'form'` 外框或内嵌 `form`）；验证复杂表单布局与提交 | **立即可做** |
| 表单场景 | `/form-step` | T1 `form/step-form` | 原生 `wizard` 三步（填写基础信息 → 配置明细与规则 → 确认信息摘要 `property`）→ 提交成功后跳 `layout: 'result'` 成功结果页（带单号、查看详情/再建一单动作） | 原生 `wizard`（已注册 `register.ts:90`）+ `pro-page` `result`；验证跨步数据保持与提交后路由 | **立即可做** |
| 表单场景 | `/form-advanced` | T1 `form/advanced-form`、T2 `dynamic`/`rules`/`form-array` | 主从单据表单：主表字段 + `input-table`/`combo` 明细行增删改与行内校验 + `visibleOn`/`requiredOn` 条件联动 + `staticOn` 查看态切换 + `input-rich-text` 备注 | 原生表单控件组合；验证复杂主从与动态校验（`WRITE-01` 提交失败保留所有明细行输入） | **立即可做** |
| 表单场景 | `/form-validation` | T2 `scroll-to-error-test`/`value-format`/`form-array-demo` | 长表单底部放必错字段，点提交触发校验失败，验证**自动滚动定位到第一个错误字段**；演示值格式化（`pipeIn`/`pipeOut` 或原生字段映射）与 `input-array`/`input-tag` 数组值提交结构 | 原生 `Form` 校验与滚动定位（B0 探针核实 Vamis `Form` 校验失败自动 `scrollIntoView` 行为，缺失则记为底座缺口而非演示页 hack） | **立即可做（含底座探针）** |
| **列表与表格**（新增分组，保留 `/orders`） | `/orders`（原地增强） | T1 `list/table-list`、T4 用户管理列表 | 保留现有分页/筛选/详情抽屉/审核 `WRITE-01`；补查询区收起展开（`filterTogglable: true`、`filterDefaultVisible`）、列显隐面板（`columnsTogglable: true` 显式开启）、批量选择工具栏（`bulkActions` 展示选中项计数与批量标记只读动作）、`export-csv` 导出、URL `syncLocation` 筛选状态刷新恢复（只同步白名单非敏感字段） | 原生 `crud`/`pro-resource` 兼容输入 + 底座 `crud` 能力；逐项证明底座表格能力（不冒充 `pro-resource` 新内聚） | **立即可做**（需先核实 `/orders` 由 `pro-resource` 编译而来时如何透传 `filterTogglable`/`syncLocation`——若 `pro-resource` 模式暂不透传，则在 `/orders` 外层包一层原生 `crud` 对照视图或新增 `/list-advanced` 承载增强项并互链） |
| 列表与表格 | `/crud-general`（**通用增删改查标尺页**） | T1 `table-list` 新建/编辑/删除、T2 `system/user`、T4 用户 CRUD | 完整五动作闭环：列表 + 筛选 + 新建弹窗/抽屉 + 编辑抽屉（回填当前行）+ 删除二次确认 + 批量删除 + 乐观锁版本冲突模拟（mock 提供 `?mockScenario=writeConflict` 触发按钮）+ `WRITE-01` 全语义 | **D-B1 用宿主组装纯原生 Schema 模板片段（一个共享的演示配方函数产出 `crud`+`dialog`+`form` Schema）实现，并打标签「原生 Schema 宿主配方（待 C4 `crudSpec` 内聚）」；统计该配方有效代码行数作为 C4 降本基线**。D-B2 切到纯 `pro-resource` `crudSpec` 配置 | **立即可做**（D-B1 原生 Schema 层） |
| 列表与表格 | `/list-cards` | T1 `basic-list`/`card-list`/`list/search`（articles/projects/applications） | 顶部搜索框 + `tabs` 切换「文章 / 项目 / 应用」三类内容，`cards` 卡片网格（`card` 封面/标签/操作）与 `basic-list` 列表视图切换（用 `visibleOn` 切 `cards`/`table` 显隐），支持收藏/状态动作 | 原生 `cards`/`card`/`tabs`/`input` + mock 接口；验证非表格列表形态 | **立即可做** |
| 列表与表格 | `/tree-master` | T2 `vxe-table/tree`/`fixed` 与 `dept`、T4 部门-用户管理 | 左树右表主从联动：左侧部门 `tree`（显式 mock `source`），点击节点把 `deptId` 写入右侧 `crud` 查询并重置到第 1 页刷新；右侧表格含树形子行展开或固定列横向滚动（`fixed` 列属性以底座 `Table` 实际字段为准）与面包屑当前部门提示 | 原生 `tree` + `crud`（显式 Schema 事件动作串联）；G-B 后再对照 `pro-page layout: 'tree-table'` `tree` 自动接线（C6） | **立即可做** |
| **详情与结果**（新增分组） | `/detail-basic` | T1 `profile/basic` | 单据详情：状态徽标（`status`/`badge`）+ 流程进度 `steps` + 分组描述列表（`property` 两组）+ 明细行 `table`（汇总行数值）+ 页头返回与「审核/打印」操作 | `pro-page layout: 'detail'` 或原生 `property` 组装；验证详情信息层级 | **立即可做** |
| 详情与结果 | `/detail-advanced` | T1 `profile/advanced`、T3 公司详情关联 Tab、Vben `detail/:id` | 从列表点「详情」携带业务键（如 `?orderNo=V-2026-000001` 或路由 `:id` 参数，按 `app` 参数路由规则配置 `/detail-advanced/:orderNo` 且不出现在菜单）进入：顶部单据摘要 + `tabs` 三个标签「基本信息（`property`）/ 操作日志（`timeline` 拉取审批与修改记录接口）/ 关联明细（行级 `crud` 按 `orderNo` 过滤）」；切换 Tab 懒加载对应 `service`/`crud` 数据 | 原生 `tabs`/`property`/`timeline`/`service` + 参数路由；验证详情深链、参数传递与 Tab 按需加载 | **立即可做** |
| 详情与结果 | `/result-flow` | T1 `result/success`、`result/fail`（与现有 `/states` 互补保留） | 操作结果演示：模拟「提交批量导入任务」→ 展示成功结果页（含任务号、`property` 摘要、「查看详情」「继续导入」按钮）与失败结果页（失败原因列表 + 「重新提交」回填上次输入重试，失败草稿不丢） | `pro-page layout: 'result'` / 原生 `page` + `form` + `alert`；验证结果页引导闭环 | **立即可做** |
| **权限与系统**（扩展现有菜单组） | `/access-lab` | T2 `access/page-control`、`access/button-control`、T1 `access: 'canAdmin'` | 页面内嵌「身份模拟器」（切角色 `admin`/`manager`/`viewer`、切权限码勾选、切当前用户 `userId`）：下方实时渲染一组业务按钮与操作列，展示三种判权并排对照：① 全局角色判权；② 权限码判权；③ **行级数据判权 `accessExpr`**（例如 `ownerId == currentUserId` 的行才允许「编辑」，其他行只显示「查看」或禁用「编辑」并给原因提示） | **D-B1 用数据域共享变量 + 原生 `visibleOn`/`disabledOn` 表达式直接实现**（证明 `vamis` 表达式引擎完全支持行级判权）；G-C 后再加一栏「`ProAccess` 声明式写法对照」验证一份规则生成相同结果 | **立即可做**（纯数据域表达式层） |
| 权限与系统 | `/menu-visibility`（含新增隐藏路由 `/restricted-demo`、`/detail-param/:id` 类参数路由） | T2 `menu-visible-403`（`authority: ['no-body']`）、`hide-menu-children`、`hideInMenu` 与 T3 `meta.hide` | 页面内放「菜单显隐矩阵」按钮组，交互切换并实时说明四种状态的菜单表现与直达表现：A 菜单可见且可访问；B **菜单可见但进入 403**（演示项 `/restricted-demo` 对 `viewer` 保持 `visible` 但页内/守卫渲染 403）；C 菜单隐藏但知道 URL 可访问（参数详情页 `/detail-param/:id`）；D 隐藏子级但父级可见（`children` 菜单项 `visible: false` 不影响 URL 直达）；并链接现有 `/reports` 说明其「菜单隐藏 + 页内 403」策略与 B 策略的差异 | D-B1 用 `pages` 显式 `visible`/`visibleOn` 与页内 403 Schema 实现并明确标注「策略对照演示」；G-C 后补 `projectAdminMenuTree` 与 `ProAccess.onDeny` 四态自动投影验证 | **立即可做** |
| 权限与系统 | `/system/dict`（+ 字典项维护弹窗或子路由 `/dict-items?type=...`） | T2 `system/dict` 与 `dict/data/:code`、T4 字典管理 | **字典同源闭环实证**：左侧/上方字典类型列表（如订单状态、优先级、客户等级），右侧维护选中字典类型的字典项（标签 `label`、值 `value`、排序、启停状态，支持新增/编辑/停用）；保存写 mock 后，页面内提供「去业务表单/列表验证」联动区：下方直接放一个引用该字典的 `select`（`source`）与一个显示该字典映射的 `crud` 列，**保存字典后无需手动刷新浏览器，下拉选项与列表标签同步更新** | D-B1 在原生 Schema + mock 层显式调缓存失效（`env.invalidateApiCache` 或 `source` URL 带字典版本号 `?v=${dictVersion}` 使 URL 插值变化自动重拉）验证底座同源刷新可行性；G-B 后验证 C4 `dict` 一处声明驱动四视图 | **立即可做** |
| 权限与系统 | `/system/role-menu` | T4 角色管理（菜单树授权）与 `system/menu` | 左侧角色列表，右侧该角色的菜单/按钮权限 `tree`（支持父子联动勾选与半选，字段以底座 `tree` 实际多选属性为准），保存后写 mock 角色权限表，页内「以该角色视角预览」区域立即按新权限刷新菜单树预览；角色编辑弹窗表单字段配置权限 | 原生 `tree` + `form` + 显式 mock 接口；验证树形权限编辑交互与动态权限生效 | **立即可做** |
| **扩展与专属视图**（新增分组） | `/blocks-lab`（**C10 扩展实证页**） | T2 `examples/form/custom`、T3 定制业务视图与 Administration 定制 | 放两个内置组件做不好的业务组件，均在演示宿主内用 `defineVamisBlock` 定义并通过 `<VamisRoot :renderers>` 局部注入（**不改 `vamis`/`vamis-pro` 源码、不进全局注册表**）：① `demo-threshold-matrix`（多维阈值矩阵编辑 Block：`useBlockValue` 绑表单 `thresholds` 字段、`useBlockEvents` 派 `change`、内置校验错误态展示 `error`，配外部按钮 `{ actionType: 'setValue', target: ... }` 或 Block 专有 `resetThresholds` 动作重置）；② `demo-pipeline-board`（**销售管道看板 Block**，对标 Refine `Sales Pipeline`/`Scrumboard`：三列阶段卡片，支持卡片跨列拖拽（HTML5 Drag & Drop 原生事件）——**落库前先调显式 mock 更新接口，成功才改卡片列（悲观写），接口失败/权限不足 403 时卡片回到原列并显示错误提示**） | **验证 C10 完整闭环**：`pro-admin` 菜单挂载含局部 Block 的页面、Block 放进原生 `form` 与 `WRITE-01` 提交白名单、Block `onEvent` 事件链与外部 `target` 动作、局部 `:renderers` 多实例隔离与卸载零残留 | **立即可做**（C10 底座已交付，有 `extension-blocks-ui.test.ts` 实证） |
| 扩展与专属视图 | `/calendar` | T3 Refine `Calendar` | 日程日历视图：已注册的 `calendar` type（`extras/display.ts:27`）绑定 mock 日程数据展示周/月视图事件，点击某天或某事件在侧栏显示当日事项列表与详情，支持新增日程（悲观写成功后重拉日历 `source`/`api`） | 原生 `calendar` type（B0 探针核实 `calendar` 的 `source`/事件/视图字段后写显式 Schema，不猜字段名） | **立即可做（含字段探针）** |
| 认证增强（扩展登录体系） | `/register` 与 `/register-result`（无壳或轻壳页） | T1 `/user/register`、`/user/register-result`（`layout: false` 组） | 注册表单（账号、密码强度校验、确认密码 `equals` 类校验规则以底座实际校验名为准、手机号与验证码倒计时——验证码倒计时用原生按钮 `disabledOn` + 数据域表达式或底座支持机制，禁私造泄漏 interval）提交 mock → 成功跳注册结果页（显示账号与「返回登录」按钮） | 原生 `form`/`page` + 显式 mock 接口 | **立即可做** |
| 认证增强 | `/pro/demo/login` 与登录过期对照（参数控制） | T1 登录多模式、T2 `login-expired`、Vben `loginExpiredMode: 'page' \| 'modal'` | 在 `/pro/demo/login` 已有 `loginLayout` 基础上提供显式模式切换链接（账号密码 / 手机验证码 / 企业 SSO 入口）与外观（center/split/background）切换；新增「登录过期处理对照」演示（在演示控制条 `demo-mock-controls` 中提供开关，让一次业务请求返回 401）：模式 A 跳登录页（现有行为）；模式 B 弹出原生 `dialog` 登录框重新认证，**成功后原页面不刷新、表单草稿不丢、失败的原请求按用户确认手动重试（不自动重放写请求）** | 模式 A 用现有内聚行为；模式 B 由宿主 `env.fetcher` 包装 + `hooks`/`env` 拦截 401 弹 `dialog` 实现，标注「宿主 JS 策略（验证底座拦截与无刷新重认证可行性，内聚与否见下方候选缺口 G-Pref）」 | **立即可做**（弹窗续登可行性验证） |

补充候选共性缺口登记（由对标验证驱动，非拍脑袋加特性）：
- **`loginExpiredMode`（`'page' | 'modal'`）**：来自 T2 Vben `app.loginExpiredMode` 官方偏好（[`doc.vben.pro` 常用功能](https://doc.vben.pro/guide/in-depth/features.html) 实证：`401` 时 `'page'` 跳登录页或 `'modal'` 弹窗登录）与 T1/T3 会话过期处理。在 D-B1 用宿主 `env.fetcher` 包装实测「弹窗续登不丢草稿且不自动重放非幂等写请求」可行后，作为 **C5 偏好域的可选内聚项**评估（若内聚，放 `pro-admin` 会话策略配置而非 `Form` 内）。D-B1 不提前标 `vamis-pro` 已内聚。
- **`chart`/`calendar` 及表单/树/列字段探针核对**：纳入对应批次前的轻量探针（已登记于 §6.2 表内，与 P-11/P-12 同批机制执行）——P-13（`chart` 折线/柱/饼配置结构与点击事件参数）、P-14（`calendar` 数据源/视图/事件字段与 375px 显示）、P-15（`Form` 校验失败滚动定位、`tree` 父子勾选字段、`Table` 固定列字段支持矩阵），确保对标页代码只写真实核实的字段。

### 9.5 三线可行性验证模型与量化判定标准

对标演示站要回答「`vamis-pro` 和 `vamis` 是否可行」，必须把**底座能做什么**和**Pro 包替宿主省了什么**拆开测，否则会把宿主工程师写的几百行组装代码误算成 Pro 框架的功劳。

#### 线 A：`vamis` 底座原生 Schema 独立可行性（验证 `vamis`）

- **做法**：从每个 D-B1 对标页面中提取「核心页面 Schema」（即 `pro-admin` 内层 `app.pages[].schema` 对应的纯业务页面 Schema），在测试中**不调用 `registerProRenderers`、不 import `vamis-pro`**（自定义 Block 场景仅注入该 Block 的 `renderer` 到 `:renderers`），直接以原生 `app` 或 `page` 为根 Schema，分别在 **Vue `VamisRoot`** 和 **JS SDK `vamis.embed`** 双入口挂载，执行同一套关键业务交互断言。
- **PASS 判据**：除纯壳配置能力（外壳菜单样式、会话壳内聚、`schemaUrl` 壳级下发）外的所有业务对标场景，纯原生 Schema 在双入口下 **100% 渲染并完成核心业务闭环**，写操作全部满足 `WRITE-01`；`/crud-general` 等复杂页在独立 `VamisRoot`（套原生 `type: 'app'` 壳）下同样可独立路由访问。
- **产出结论**：直接回答「`vamis` 原生组件与 Schema 语义能否独立承载竞品 Pro 的页面族」。任何在纯原生 Schema 下无法完成的交互必须登记为 **`vamis` 底座缺口**（区分 Amis 原生已有→走轨道 A 修底座，还是超出 Amis 的行业需求→走 Block 扩展），绝不用 Pro 胶水掩盖底座缺口。

#### 线 B：`vamis-pro` 内聚价值与降本验证（验证 `vamis-pro`）

- **三组对照指标（对同一业务场景量测）**：
  1. **声明紧凑度**：业务方需要编写的 Schema 节点数 / JSON 序列化字节数（对比手写原生 Schema 配方）。
  2. **宿主组装胶水代码量**：页面专属的宿主 TS 组装代码**有效行数**（统计脚本忽略空行与单行注释，只统计该页面对应的演示配方/组装模块，不把通用 `mock` 网关行数算进去；用固定脚本统计保证不同批次口径一致）。
  3. **使用者需要理解的专有概念数**：宿主开发者需要掌握的 Pro 专有输入字段个数（例如 `pro-resource` 内聚后只需写 `crudSpec.fields` + `actions`，而不需要理解 `submitSucc` 事件 payload 结构、`target` 命名约定、`filterTogglable` 与 `form.data` 映射细节）。
- **分阶段验证与建议硬性目标**：
  - **D-B1（当前 `vamis-pro` 能力基线）**：如实记录哪些场景今天已经只需 `pro-*` 声明（壳 `pro-admin`、登录 `pro-login`、基础页外框 `pro-page`、订单只读+审核 `pro-resource`），哪些场景今天仍需写原生 Schema/宿主组装（通用 CRUD 五动作、字段元数据四视图同源、`ProAccess` 规则投影、包内偏好持久化与进度条/转场）。D-B1 的产出是一份**诚实的当前内聚覆盖率与胶水基线报告**。
  - **D-B2（`crudSpec` 落地后）**：`/crud-general` 等通用 CRUD 页改为纯 `crudSpec` 配置，要求宿主组装胶水代码有效行数相比 D-B1 原生组装基线**下降 ≥60%**；写操作 `WRITE-01` 双入口全矩阵继续通过；编译出的纯 Schema 仍能脱离 Pro 渲染器挂载。
  - **D-B3（`ProAccess` 落地后）**：权限菜单/当前页/按钮三处判权收敛为一份 `access` 规则声明，权限变更复核当前路由不再需要宿主手写 `watch` 与缓存清理代码；与 Vben `menu-visible-403`/`button-control` 对标交互 100% 对齐。
  - **D-B4（包内偏好与动效落地后）**：外观偏好持久化与进度条/菜单转场由 `pro-admin` 内聚接管，演示站专属 `demo-style-designer.ts` 中重复持久化代码下线；偏好恢复、跨实例 `namespace` 隔离、转场时长与可访问性指标全过。
- **证伪处理**：若某批落地后声明式配置并未减少理解成本（例如 `crudSpec` 字段配置比直接写原生 `form.body` 还难懂），必须据实调整契约（简化字段映射、允许直接透传原生 `Schema` 片段）甚至缩减该抽象，而不是为了让指标好看把复杂度藏进运行时。

#### 线 C：宿主自定义 Block / 扩展兜底可行性（验证 C10 与通用扩展点）

- **做法**：`/blocks-lab` 与行业专属场景全程只在 `playground` 宿主侧编写 Vue Block 组件并通过 `:renderers` 局部注入（不修改 `packages/vamis/src`、`packages/vamis-pro/src` 为演示开小灶）。
- **PASS 判据**：① Block 作为表单项参与 `Form` 校验、提交 `api.data` 白名单与只读/禁用/静态态；② Block 派发的 `change` 等事件可驱动页面其他原生组件联动（`onEvent` → `setValue`/`reload`）；③ 外部按钮通过 `target`/`componentId` 调用 Block 专有动作；④ `demo-pipeline-board` 看板严格悲观写（接口失败回滚卡片并提示）；⑤ 局部 `:renderers` 注入的两个不同实例互不污染，卸载后全局 `resolveRenderer` 查询为 `null`；⑥ 含 Block 的 Schema JSON 往返序列化后重新挂载行为不变（证明 Block 参数与动作未夹带函数）。

#### 每页「可行性自检卡」与 `/pro` 宣传页透明联动

- 每个 `/pro/demo/*` 业务页底部放一个默认折叠的原生 `collapse`（或 `fieldset`）面板「本页对标与可行性说明」，内容包含：
  - 对标竞品页面及链接（如 T2 `/demos/access/menu-visible-403`）；
  - 承载方式标签（四选一：`pro-* 内聚` / `原生 Schema（vamis）` / `自定义 Block（宿主扩展）` / `宿主配方组装（待 C 项内聚）`）；
  - 已实测通过的交互清单（与本页测试断言一一对应）；
  - 当前仍未内聚、需要宿主胶水或等待批次的地方（链接到本文档对应小节）。
- `/pro` 落地页（`ProLandingView.vue`）的 `#pro-features` 能力矩阵与 `#pro-scenarios` 场景卡升级：
  - 每张能力卡/场景卡提供「**在线验证**」按钮直接跳对应 `/pro/demo/...` 深链，并提供「**查看对标源码/说明**」入口指向接入指南或本页自检卡；
  - 卡片角标按 `PRO_CAPABILITY_MANIFEST` 与实测内聚状态区分（例如「已内聚」「原生能力」「宿主扩展示范」「规划中」），**`planned` 项即使演示页已用宿主胶水提前演示了相似交互，卡片标签仍显示「规划内聚中（当前为宿主组装演示）」**，彻底消除宣传与实现状态的落差。

### 9.6 模拟网关与工程约束

- **统一走 `/api/pro-mock/` 双通道**：所有新增页面的列表、详情、字典、角色权限、看板、日历、日程 mock 数据都放进 `playground/src/pro/server/` 由 `handler.ts` 按路径分发，自动同时支持 Vite dev 中间件（`mock/plugin.ts`）与浏览器 `installMockFetch`（GitHub Pages 线上无后端可跑）。演示页与测试里禁止绕过网关直接 `fetch` 外部 URL 或用组件内硬编码数组冒充远程接口（本地纯 UI 联动数组除外，但涉及增删改查持久化语义的必须走 mock 接口以真实验证请求/失败/重试行为）。
- **Mock 写语义与 `WRITE-01` 对齐**：新增通用资源写端点沿用 `createOrderCenterMock` 已验证的模式——纯内存、确定性初始种子（提供 `reset` 或随 `resetProMock()` 一并复原）、支持 `version` 版本号冲突（409/业务冲突码）、按 `role`/权限上下文强制 403 校验、可控故障场景（`writeFail500`、`writeBusinessError`、`writeNetworkError`、`delayMs` 延时），请求日志只记录脱敏白名单字段。
- **词包与 i18n 纪律**：新增演示界面文案（菜单名、页标题、自检卡标签、Mock 提示语）进 `playground/src/pro/locales/`（`zh-CN` 与 `en-US` 键集同步，由 `register-pro-locales.ts` 注册），业务字段 `label` 使用词包 key 走 `ProDemo.*`/`Pro.*` 命名空间，切语言时列表枚举 `value` 与表单草稿不重置；示例业务名称继续用 Vamis 品牌与虚构数据（`mock-brand.test.ts` 守卫自动覆盖 `playground/src` 新文件）。
- **样式纪律**：页面局部排版用 Tailwind 工具类与 token 变量（`var(--primary)`、`var(--card)`、`var(--border)` 等），不在演示组件里散落硬编码品牌 hex；自定义 Block 的视觉同样用 token CSS 变量（宿主 Block 样式可放 `playground/src/pro/` 局部样式表，遵守样式规范）。

### 9.7 分批实施路线（D-B1 → D-B4）与旧回归保护

| 批次 | 前置条件 | 交付范围 | 核心验收标准 |
|---|---|---|---|
| **D-B1：现有能力全量对标与三线初测** | **无需等待 G-A~G-D 任何未实现 Pro 特性**，用户确认本批示例页改造即可开工 | 落地 §9.4 全部「立即可做」场景、扩展 `/api/pro-mock/` 同构 mock、每页自检卡与 `/pro` 矩阵「在线验证」链接、执行 P-13/P-14 字段探针、跑线 A/B/C 三线测试并产出首份实测可行性报告 | ① **旧测试保护**：现有 `pro-demo-*.test.ts`（8 个文件）与 `pro-mock-channels.test.ts` 通过——保留 `/dashboard`（含 `.pro-demo-page-dashboard`、「演示数据」「趋势」文案）、`/orders`、`/reports`（`viewer` 时 `visible === false` 与直达 403）、`/profile`、`/settings` 长文本压力点、`/states` 三态、`/403`、`/404`、`/500` 及首登改密路由；`pages.every(p => Boolean(p.schema) \|\| Array.isArray(p.children))` 与 `test-fixtures/` 引用路径保持兼容（`mock-externalization.test.ts`/`template-externalization.test.ts` 两个路径守卫文件位置不动）。若 `/dashboard` 换成 `chart` 后个别非核心选择器断言需调整，同步更新测试且原语义断言只增不减。② **新增对标测试套件** `packages/vamis-sdk/__tests__/pro-demo-benchmark-ui.test.ts`（必要时拆为 2 个文件避免单测超时）：对每个新页测**真实交互与请求**而非仅断言 DOM 存在，覆盖表单分步/主从/失败保留与错误滚动定位、通用 CRUD 五动作 `WRITE-01` 矩阵（连点单飞、取消 0 请求、500/业务码失败保留输入、成功定点刷新、版本冲突提示、主键非 `id` 场景）、左树右表点选重置页码、详情参数路由深链刷新与 Tab 数据按需加载、行级 `accessExpr` 不同 `ownerId` 行按钮状态不同、`menu-visibility` 四种显隐组合、字典保存后同页/跨页下拉与列表标签同步且旧缓存失效、`/blocks-lab` Block 表单绑定/`target` 动作/看板失败回滚与局部渲染器卸载零残留、注册与过期弹窗续登草稿不丢。③ **线 A 原生独立套件**：对 Line A 声明的原生核心页，纯原生 Schema（不注册 Pro 渲染器）在 `VamisRoot` 与 `vamis.embed` 双入口跑同一交互断言函数。④ **基线数据落盘**：用固定脚本统计 D-B1 各页组装有效代码行数，连同发现的底座缺口（回轨道 A）与 Pro 内聚缺口（映射 C1–C10 编号）写成实测结论（回填本节或 `docs/reports/` 报告，未实测通过的不写通过）。⑤ **门禁与视觉**：`pnpm typecheck` 0、相关包测试全绿、`mock-brand`/i18n/style/`spec-layout`/`version:check`/`git diff --check` 全过；真实 Chromium 1440px 桌面与 375px 移动、浅色与深色逐页截图目检，0 `pageerror`（只改演示站不改底座默认皮肤/共享 token，无需跑 Amis `compare`；若探针修复了底座组件原生缺口则按轨道 A 对对应 type 跑 `compare`） |
| **D-B2：通用 CRUD 与字典声明内聚复测** | G-A + G-B 获用户授权并验收完成（涉及 Pro-02 处按执行计划确认授权） | `/crud-general` 与高级列表页改为 `crudSpec` 声明、字典页与业务字段改 `dict` 同源声明、`pro-page` 详情/`tree-table` 用 `fields` 自动接线对照 | ① 宿主组装胶水有效代码行数相比 D-B1 基线下降 ≥60%，页面自检卡标签切为「`pro-resource` `crudSpec` 内聚」；② `WRITE-01` 双入口矩阵全过、字典跨视图同步与缓存精确失效测试通过；③ 线 A 原生 Schema 独立运行测试**继续 100% 通过**（证明 `crudSpec` 编译产物不依赖 Pro 运行时） |
| **D-B3：权限与菜单投影内聚复测** | G-C 获用户授权并验收完成 | `/access-lab`、`/menu-visibility`、`/system/role-menu` 提供 `ProAccess` 三来源模式声明版对照，权限变更实时复核当前页 | ① 不刷新页面切权限后当前路由立即切换正常/403/`fallback`，在途旧权限请求被中止且缓存分区 `permissionRevision` 更新；② 菜单四态与 `accessExpr` 行级判权由一份规则驱动，宿主权限胶水 `watch` 代码清零；③ `router.addRoute` 0 调用、401/403 分离测试通过 |
| **D-B4：外观偏好、进度条与转场内聚收口** | G-D 获用户授权并验收完成（涉及 Pro-04 的项仍单独授权） | 偏好抽屉切包内 `createProPreferencesForm` + 持久化 store；全站开启 `progressBar`（默认 2px）与 `motion` 菜单转场；登录过期策略按 D-B1 验证结论决定是否内聚 | ① 偏好保存/刷新恢复/多 `namespace` 隔离/损坏回退全过，演示站专属持久化重复代码删除；② 全流程菜单遍历巡检中进度条不卡死、不叠双条、普通 CRUD 翻页不触发进度条，侧栏转场文字不折行、收起子菜单 Tab 不可达；③ `/pro` 宣传页矩阵标签全部更新为与 `PRO_CAPABILITY_MANIFEST` 及实测一致的最终状态 |

**可行性决策门（什么时候能下什么结论）**：
- **D-B1 完成后**即可给出第一手实证结论：① `vamis` 底座原生组件/Schema 能否独立承载 T1–T4 的主流页面与交互（线 A 通过率与底座缺口清单）；② 现有 `vamis-pro` 四个 `pro-*` 类型在壳、登录、基础页外框上的内聚价值与明确的未内聚边界；③ C10 Block + `env` 扩展能否在不改框架源码的前提下兜住看板/行业矩阵等专属场景。
- **D-B2 ~ D-B4 全部完成后**才能对「`vamis-pro` 声明式配置能否系统性地替代手写原生 Schema 组装」下最终结论。
- 在此之前，文档与宣传页统一保持「按批次验证、已内聚与宿主演示严格分开」的口径，不提前宣称「`vamis-pro` 已达竞品 Pro 完整可行性」。
---

### 9.8 D-B1～D-B4 实测记录与三线可行性验证结论（2026-12-29 实测回填）

> 实测汇总报告全文见 [Vamis Pro 业界共性能力与示例对标验证实测报告](../reports/2026-12-29-vamis-pro-commonality-benchmark-report.md)；以下为本节要求的基线数字、三线判定与证据索引。

#### D-B1 实测结论（现有能力基线 + 三线初测）

- **旧回归保护**：全部既有 `pro-demo-*` 测试、`pro-order-*`、`pro-landing-page-ui.test.ts`、`pro-mock-channels.test.ts`、外置分层守卫 `mock-externalization.test.ts`/`template-externalization.test.ts`、core `mock-brand.test.ts` 全绿（旧测试文件未修改；原 URL、`/dashboard` `.pro-demo-page-dashboard` 与「演示数据/趋势/`GROSS_REVENUE`」、viewer `/reports` 隐藏与直达 403、`pages` 结构、`nested` 分组与 icon 断言全保持）。新增演示配方测试 `pro-demo-benchmark-recipes-ui.test.ts` **20/20** 通过。
- **Mock 与双通道**：新增 `/api/pro-mock/benchmark/*` 资源/字典/角色/部门树/日程/看板/注册/验证码/表单提交/请求脱敏日志与单次 `mockScenario` 故障端点，统一挂 `handler.ts` 与 `resetProMock()`；生产静态构建 `installMockFetch` 通道实测外部网络请求 **0**、`pageerror` **0**。
- **线 A（`vamis` 原生独立可行性）**：30 个内层 `type: 'page'` 纯原生 Schema 页面提取后在 `VamisRoot` 与 `vamis.embed` 双入口跑同一交互断言函数全部通过（`pro-demo-benchmark-line-a-ui.test.ts` **6/6**），全程未注册 `pro-*` 渲染器；通用 CRUD 闭环、树表联动、行级判权、表单校验提交与原生 `app` 壳路由切换在双入口均成功。结论：**`vamis` 原生组件与 Schema 可独立承载竞品主流页面族**；仅壳配置规范化（`LoginPageConfig`/`PageLayoutConfig` 参数对象）与 `pro-*` 输入编译需要 Pro 层或预编译。
- **线 B（D-B1 内聚基线）**：D-B1 时 `crudSpec`、`ProAccess`、包内偏好持久化、进度条/转场尚未内聚，`/crud-general` 原生手写 builder 胶水有效行数为 **175**（固定脚本 `scripts/pro-benchmark-loc.mjs` 口径），作为 D-B2 降本对照基线。
- **线 C（C10 扩展兜底）**：`demo-threshold-matrix` 与 `demo-pipeline-board` 仅宿主 Vue Block + 局部 `:renderers`/`embed renderers` 注入，`pro-demo-benchmark-blocks-ui.test.ts` **4/4** 通过全部六条 PASS 判据（表单绑定/校验/白名单、事件联动、外部 `target` 动作、看板悲观写失败原列回滚与错误展示、多实例隔离与卸载零全局残留、JSON 往返重挂一致）。结论：**C10 扩展通道在不改框架源码前提下可兜住行业矩阵与看板专属场景**。

#### D-B2 实测结论（CRUD 与字典声明内聚复测）

- 新增并列声明内聚对照页（保留原生基线页 `/crud-general` 与 `/tree-master` 供并排对比与线 A 基线复用）：`/crud-declarative`、`/dict-declarative`、`/detail-declarative`、`/tree-table-declarative`，自检卡标签均为 **`pro-* 内聚`** 且写明内聚范围；`pro-demo-benchmark-crudspec-ui.test.ts` **15/15** 通过。
- **胶水有效行数降本实测**（测试内实跑 `scripts/pro-benchmark-loc.mjs`）：`/crud-general` 原生 175 行 → `/crud-declarative` `buildCrudDeclarativePage` **17 行**（**降 90.29%**，硬指标 ≥60% 通过）；核心 `crudSpec` 配置对比为 175 → **33 行**（降 **81.14%**）。左树右表整页对比 72 → **42 行**（降 **41.67%**，如实记录未达 60%）。专有概念从约 10+ 个底座组装机制点收敛到约 8 个声明键。
- `crudSpec` 上 `WRITE-01` 全矩阵在演示壳内实测通过（取消 0 写、连点单发 1 次、409 冲突与 500/业务错保留弹窗草稿且单次错误 toast、成功定点 reload 不污染列表 query、删除/批量删确认前 0 请求且精确命中选中 `ids`、敏感字段不进筛选 DOM 与任何请求 URL）；`dict` 四处同源且切语言 label 变英文、`value` 不变、未提交草稿保留；`compileResourceCrud` 纯产物脱离 `pro-*` 渲染器双入口独立挂载继续通过；线 A 套件继续 **6/6 通过**。

#### D-B3 实测结论（权限与菜单投影内聚复测）

- `/access-lab`、`/menu-visibility`、`/system/role-menu` 增加纯原生 Schema 声明对照区（`compileNodeAccessInSchema`/`compileAccessExpr`/`projectAdminMenuTree` 生成，与原模拟器数据域联动），自检卡保留原文本并追加 `【D-B3 增量补充】` 说明。
- 整壳声明复测 `pro-demo-benchmark-access-pro-ui.test.ts` **8/8** 通过（用真实演示壳 Schema 注入 `access` 声明经 `provideProAdminHost({ onAccessContext })` 驱动）：切权限不刷新页面当前路由立即切正常/403/恢复、在途请求 `abort`、`permissionRevision` 缓存分区更新；四态 `onDeny` 与行级 `accessExpr` 一份 `rules` 驱动；宿主权限 `watch` 胶水为 0；`addRoute` **0** 次、401 跳登录与 403 留壳分离、`frontend`/`backend`/`mixed` 三模式断言全过。
- 边界说明：线上演示站默认外层壳未强制开启 `access`（避免干扰访客默认浏览），页内规则投影对照区线上可见；整壳 `access` 内聚行为由上述测试与 G-C `pro-access-ui.test.ts` 证明。

#### D-B4 实测结论（偏好持久化与动效内聚收口）

- 演示站 `demo-style-designer.ts` 已改为调用包内 `createProPreferencesStore`（沿用原存储键 `vamis-pro-appearance` 与样式键白名单），删除本地持久化读写函数；`demo-style-designer.ts` 内不再出现 `localStorage` 直接读写。
- 演示站 `pro-admin` 开启 `progressBar: true`（默认 **2px**）与 `motion`（默认 280ms 单时间轴）并开启包内 `preferences` 入口抽屉（顶栏「偏好设置」），`persistKeys` 显式包含 `progressBar`/`motion`/`menuStyle`；包内偏好 store 键 `vamis-pro-demo-prefs:pro:prefs` 与样式设计器键互不覆盖。
- 偏好保存/刷新恢复/多 namespace 隔离/损坏回退测试全过；浏览器实测保存偏好为同步本地写不触发顶部进度条自我闪烁（稳定后 `idle`）；侧栏文字不折行、收起子菜单 `inert` 且键盘 Tab 30 次 0 误入；`/pro` 宣传页角标与 `PRO_CAPABILITY_MANIFEST` 及实测内聚状态一致（`planned` 项仍明确标规划中/规划内聚中，`data-cap-badge` 不变）。

#### Chromium 生产环境综合验收摘要

- 巡检规模：74 条页面检查记录（去重约 34 个核心 URL），桌面 1440 浅色 **31/31**、移动 375 **31/31**、深色代表 **4/4**、英文 **2/2** 通过；`pageerror` **0**、`console.error` **0**、外部网络请求 **0**、375 文档横向溢出页数 **0**。
- C9 浏览器测量全过：进度条 2px/`var(--primary)` 解析色/`pointer-events: none` 与 `elementFromPoint` 底层命中、单条计数 ≤1 与延迟壳刷新保留旧 DOM 收束归零、普通 CRUD 筛选翻页不触发进度条；侧栏 `240→64px` 单调宽度帧采样、`is-expanding` 文字延迟淡入、`nowrap`、跨断点 `is-without-motion`、`prefers-reduced-motion` 归零；收起子菜单 `inert` + 30 次真实 Tab 0 误入 + 过渡后卸载内层；`indicator` 3px 指示条与持久化刷新恢复。
- 浏览器目检驱动的 5 项回归修复均已在重跑 `pnpm build` 后实测关闭：弹窗内下拉遮挡（z-index 1400 与真实点击选中）、局部深色 Dialog/下拉白底与文字对比度（15.08 与 17.26 对比度、文字清晰可读）、偏好初值与多余 toast、深色图表白块与刻度裁切（画布透明、`25,000` 完整）、树表缩放丢数据（三尺寸稳定 6 行 0 占位）。
