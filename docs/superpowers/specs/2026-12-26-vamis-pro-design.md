# Vamis Pro 企业后台应用设计规范

- 日期：2026-12-26（2026-12-27 补企业应用契约）
- 状态：**Pro-01 已完成，企业应用契约 §8 / 执行计划 §9.7 已按实测验收**。生成与运行分离，公开发布、通用增删改、多页签仍需另行立项。逐项证据见[执行计划 §9.7](../plans/2026-12-26-vamis-pro-execution-plan.md)。
- 适用范围：后台应用的布局、业务模式、模板、生成与交接。面向宿主开发者、可视化编辑器和 AI 三种使用方式。
- 依据：[AI 驱动的应用前端生成与协同编辑 §4–5](2026-12-26-vamis-ai-frontend-authoring-design.md)、[组件契约单一真源](2026-12-25-vamis-component-contract-single-source.md)、[App](../../design/component/functional/app.md)、[样式规范](2026-11-15-vamis-style-standard.md)。
- 实现：[私有工作区模块](../../../packages/vamis-pro/README.md)。
- 阅读约定：§3 是 Pro-00 的 v1 基线，§7.1 记录 Pro-01 验收，§8 是新工程的接入契约。旧签名保留用于迁移；阶段验收不等于全部企业能力已交付。
- 设计器落地状态（2026-12-30）：§6.2「Pro = 模板 + 能力，组件结构层次零特殊处理」及统一运行时外观已按 [影响评估与实施计划](../plans/2026-12-30-vamis-pro-designer-architecture-plan.md) P0–P3 执行完毕并通过干净全量 `pnpm test` 与 Chromium 双态 E2E 验收（精确计数与证据见计划 §6）；§6.1 仅为已被取代的初版历史记录（首轮代码从未 commit，已移除/还原）。
- 关联专项设计（已定稿并批准实施）：[通用动作流编排与数据变换扩展设计规范](2026-12-26-vamis-generic-flow-and-crypto-design.md)（包含通用原语规范与标注为「资料性示例」的企业认证消费方式；实施完成前以组件现状文档记载为准）。
- 通用性边界衔接（2026-12-28）：Vamis Pro 保持后端无关，只通过扩展点（`env`、`hooks`、`wrapFetcher`、`override`/`wrap`/`types`、`provideProExtensions`、`provideProAdminHost` 等）与业务系统打通，不加特定后端信封、字段或接口路径定制。产品个性化作者态信封经消费方注册的 `EnvelopeCodec` 支持；与 Schema 模板、低频辅助设计器的衔接及与 Amis 水标双轨验收见 [Vamis 通用扩展点与架构完善设计规范](2026-12-28-vamis-extension-architecture-design.md)。本文 §8.1「作者入口 `createAdminApp` 与 `pro-admin` 运行时入口」分工保留为 Pro 既有契约，扩展工具链按上述新规范边界组合调用。
- 业界共性演进规划与实施衔接（2026-12-29，实施中已落地主体批次）：[Vamis Pro 业界共性能力提取与演进设计规划](2026-12-29-vamis-pro-industry-commonality-design.md)（跨流派提取 C1–C10 共性域与 C9 进度条/菜单转场、C10 Block 扩展规则）及 [实施计划](../plans/2026-12-29-vamis-pro-commonality-and-benchmark-plan.md)。G-A～G-D、E-1 与示例对标 D-B1～D-B4 已实施并实测验收（证据见规划 §7.8/§9.8 与 `docs/reports/2026-12-29-vamis-pro-commonality-benchmark-report.md`）；E-2（Pro-03/Pro-04）未获单独授权未启动、保持 `planned` 与未勾，`private: true` 不变。

## 1. 目标与取舍

参考 Ant Design Pro 的应用组织方式：给团队一个能运行的业务起点，统一导航、列表、表单、详情和异常处理。核心验收是同一套后台能否由开发者搭建、由 Editor 继续编辑、由 AI 提出局部修改，并在不安装 Pro 和模型服务的环境中运行。

已有 App 负责导航、路由、远程页面和面包屑，CRUD、Form、Table、Drawer 负责数据和交互。重复实现 `ProTable`、`ProForm` 或路由器，会多出一套运行时、属性说明、翻译和 Editor 适配。Pro 只约束这些能力如何组合。

- 只需要一个嵌入页时，直接交付 `page`，不强制套侧栏或接管宿主路由。
- 多页独立应用生成 `app.pages`，复用现有 App；已有 Vue 管理框架可只消费生成的页面，菜单、认证与路由仍归宿主。
- 不引入 React、Ant Design 依赖、第二个数据仓库或专用 Schema 解释器。不提供账号系统、权限服务、后端代码生成或业务接口代理。

## 2. 模块职责与依赖

`packages/vamis-pro` 是生成期的私有 TypeScript 工作区包。源码只能从 core 导入类型，无 Vue 挂载、全局注册、网络请求或样式副作用。SDK 只在集成测试中引用它。

- `layouts/admin`：从有序页面构造普通 App。负责目录结构与路由检查，不负责保存浏览器历史。
- `patterns/resource-management`：把业务意图和宿主明确批准的资源绑定展开为页面。输入不得携带可执行脚本、接口覆盖或任意组件配置。
- `templates/orders`：组合布局和模式，提供业务字段、文案及场景。第二个业务不得通过 `if (resource === 'Order')` 在模式层增加分支。
- `vamis-ui` 继续承担视觉原语、主题 token 和默认皮肤；`vamis` 负责渲染器和组件契约；core 负责数据域、公式、事件和请求。渲染器缺能力时在所属模块修复，再更新可用能力。

生成调用是纯计算。相同的模板版本、模式版本、资源修订、语言和配置必须产生语义相同的 JSON；不得依赖随机 ID、当前时间或环境探测。实例之间不得共享可变默认配置。交付前按 JSON 序列化再重新挂载，防止意外依赖函数或内存对象。

**后续模板层收敛方向（§9.6.1 源码外移已完成，§9.6.2 预置模板续项推进中；不改写上文 Pro-01 已实现事实）**：在保持运行端零依赖 Pro 包的前提下，`vamis-pro` 后续收敛为**通用预置 Schema 模板库**（纯 JSON/纯数据模板资产 + 纯函数参数组装），交付通用 App 骨架模板、多套统一外观登录页骨架、通用多步骤状态面板骨架、Profile/账户页与异常结果页等。模板只通过参数接收业务接口 URL、字段映射、跳转目标与词包，不内置特定后端协议、平台域名或厂商分支。按 §11.1 定稿，原 Pro-01 阶段的 `templates/orders.ts`、`templates/order-center.ts` 具体订单示例配方已迁至文档站示例目录 `playground/src/examples/pro/`，`src/mock/order-center.ts` 模拟网关已迁至 `playground/src/mock/pro/order-center.ts`，测试统一经 `vamis-pro/test-fixtures/` 夹具入口引用；`src/index.ts` 已移除 Mock 与具体订单模板导出（通用预置模板随 §9.6.2 加入导出与[执行计划](../plans/2026-12-26-vamis-pro-execution-plan.md) §9.4 衔接）。通用模板与模式层同样遵守「第二个不同后端/认证协议不得通过 `if (protocol === ...)`、`if (vendor === ...)` 增加定制分支」的红线。

### 2.1 可行性评估的取舍

对照 2026-12-26《基于 App 组件实现类 Ant Design Pro 后台 UI 库的可行性评估》与主线 `dc97f20c`。评估稿用于识别风险，以下决策以仓库实现为依据，不依赖临时文件。App 的 Amis 兼容进度不能当作企业后台的完成度。

- **采纳**：独立部署和已有宿主嵌入分开设计；表格、表单走模式编译；先补路由、离开保护和请求协议，再引入多页签；外部分发单独验收 CSS 和依赖。
- **调整（Pro-01 当时口径）**：后台外壳、认证与缓存是宿主能力，不是 `vamis-pro` 的运行时依赖。通用的 App 缺口在原模块修，业务特有的标题栏、偏好设置、会话策略留在参考应用。先用两个应用验证复用，再评估可选宿主适配包。
- **不采纳**：不覆盖 `app`，不注册 `pro-layout` / `pro-app`，不要求生成物依赖专用 Vue 组件。不得用完整 URL 直接作页签键，也不能将所有 `{code: 200}` 响应自动判为成功。理由和替代规则见 §4.5、§5.1。
- **2026-12-27 修订**：企业应用的作者入口、铺满视口的默认外壳、分路登录、HTTP 代理约定和 SDK 操作绑定由 vamis-pro 收成一份配置契约，见 §8。App 渲染器仍负责壳的实现；序列化后的普通 Schema 仍可脱离 Pro 包运行。Pro-01 把壳和会话留在参考宿主，只说明当时切片已验收，不代表企业应用已经齐备。

### 2.2 两种交付方式，只有一个导航所有者

**独立运行**：交付 `app.pages` 和业务词包，`VamisRoot` 或 `vamis.embed` 挂载。App 管理 `#/…`，按现有路径规则生成菜单、面包屑和正文；全屏高度与滚动容器由示范宿主提供。宿主传入 `env`、资源绑定和身份上下文，不再挂第二个路由器。一个浏览器窗口只允许一个实例写全局 hash。

**已有 Vue 后台**：宿主路由器管理 URL、登录、菜单、页签与离开确认。消费 `compileResourcePage` 的单页结果，或将 `app.pages` 中的页面挂在宿主路由出口；不用隐藏 App 菜单来假装嵌入。宿主显式传路由上下文并设置 `env.parseLocation: false`，不得让嵌入页改写全局地址。预览和同屏多实例默认采用不写浏览器历史的内存导航。

两种入口复用相同的业务页面、字段名、操作名与响应协议。交付物必须声明需要宿主提供的能力；普通 Schema 可独立渲染，不意味着鉴权、会话续期和页签缓存也能靠 JSON 实现。缺少必要能力时阻止相应功能启用，不悄悄退回第二套路由或直接发请求。

## 3. 首个可执行切片：订单查询与详情

**当前实现**对应 AI 规范 `resource-management` v1 的只读子集。以下是模式请求，不是传给 `embed` 的 Schema：

```yaml
pattern: resource-management
version: 1
resource: Order
list:
  columns: [orderNo, amount, status]
  filters: [orderNo]
detail: { presentation: drawer, source: currentRow }
```

1. 宿主指定已批准的站内 GET 路径、业务字段及显示名。骨架只接受由字母、数字、下划线或连字符组成的绝对路径段；不接受主机名、查询串、模板、路径参数或相对跳转。鉴权、域名及响应适配归宿主 `env`。路径格式检查不能替代授权。
2. `compileResourcePage` 将有序列映射为 CRUD 列，文本筛选映射为 `input-text`。列表由 CRUD 请求，采用原有 `page`、`perPage` 与同名筛选字段，返回 `data.items` 和 `data.total`。不发明默认接口，不在生成期间取数。
3. 详情使用操作列的 `button → drawer → property`，只读当前行已经声明的列，不展示整条响应或猜测详情接口。金额和状态按宿主返回值展示；没有金额单位、枚举映射契约时不自行换算或改写业务值。
4. `createAdminApp` 按输入顺序生成 `pages[].{label,url,schema}`。首个普通页为首页；`isDefaultPage` 在现有 App 表示 404。当前仅支持非空、唯一路径的静态菜单；参数页、菜单分组和外链先用现有 App 能力，不由本骨架生成。
5. `createOrderApp` 将查询页放在 `/orders`。默认把词包 key 写进展示字段。宿主加载语言资源文件并 `registerLocalePack` 后，运行时按当前 locale 做 key 匹配。业务词包只改显示文案，字段名、请求参数、路由和动作标识保持一致。宿主设置运行时 `env.locale` / `props.locale` 即可切换已挂载页面的展示文案，不必按语言重新生成。宿主字面量保持原样。Pro-02 的完整资源契约与业务词包编译仍未立项。

`ProCompileError` 含稳定 `code` 和输入 `path`。空应用、非法路由、重复路由分别为 `EMPTY_APP`、`INVALID_ROUTE`、`DUPLICATE_ROUTE`；不支持的模式版本或属性为 `UNSUPPORTED_PATTERN`；资源不匹配、未绑定操作（含权限或写路径未按白名单绑定）为 `UNBOUND_RESOURCE`、`UNBOUND_OPERATION`；字段列表无效或引用未知字段为 `INVALID_FIELDS`、`UNKNOWN_FIELD`。整次编译失败时不交付部分结果。v1 输入白名单新增可选 `actions`（元素仅允许 `operation`、`placement` 键，`placement` 仅 `row`，版本号仍为 `1`，其他版本仍抛 `UNSUPPORTED_PATTERN`）：当前仅放行 `operation: 'approve'`，且必须由宿主 `binding.operations.approve` 显式批准绑定；未绑定该操作、缺权限或权限不在 `allowedPermissions`、写方法非 `post/put/patch`、路径含主机名/query/fragment/`${}` 或未绑定占位参数时均抛 `UNBOUND_OPERATION`，输入携带 `api`/`onClick` 等覆盖键抛 `UNSUPPORTED_PATTERN`，绝不静默忽略或生成可点击的假按钮；未声明 `actions` 的只读调用输出保持不变。

这些检查面向类型化调用，并非通用不可信 JSON 校验器。模板、词包、资源绑定与传入布局的页面必须来自可信宿主。接入外部 AI 输入前须实现第 6 节的完整校验。

## 4. 后台体验规范（目标）

### 4.1 布局与导航

- 默认后台布局包括品牌、分组侧栏、顶栏、面包屑、标题与内容区，并铺满视口：顶栏左侧品牌，右侧工具与用户区；侧栏在顶栏下方，折叠控件落在侧栏与内容区交界；内容区占满剩余视口。工作台、数据看板、登录页按需选择不同外框，嵌入时不能重复渲染宿主导航。对象入口的 `createAdminApp` 已按这份默认壳输出 `viewport`；旧两参数调用仍不启用整屏。演示站 1440px 铺满、375px 改抽屉，已按执行计划 §9.7 实测。常用外壳与页面外框的清单见 §8.6。
- 菜单选中、面包屑、深链接和浏览器前进后退共享一份路由事实。详情页可不进菜单，但直接访问仍要检查权限。403、404、加载失败与空数据必须可区分。
- 侧栏折叠、多页签、页面缓存、全局搜索、通知与用户中心为可选能力。缓存键至少区分应用、用户、路由和业务主键；退出登录或切换租户清除缓存。未保存编辑离开前需确认。

### 4.2 页面与交互

- 页面标题区放主操作；查询区放筛选、查询与重置；批量操作仅在有选择时出现。低频行操作收进更多菜单，危险操作与常用操作分离。
- 快速查看优先抽屉；长流程、可分享链接的详情使用独立路由。关闭详情回到原触发点，保留查询和页码。编辑失败保留输入；成功后只刷新相关列表。
- 复用现有密度、间距、颜色、图标和焦点样式。桌面检查 1440px，窄屏检查 375px；窄屏侧栏改为可收起导航，筛选可折叠，表格横向滚动限制在容器内。浅色、深色、键盘、长英文和 RTL 分别验收，状态不能只靠颜色表达。
- 每个业务模式必须有加载、空结果、请求失败、无权和重试场景。未绑定的写操作不得以“成功”通知代替后端结果。

### 4.3 模式与模板边界

首批扩展顺序：资源列表与详情、创建和编辑、审批、主从表、左树右表、分步表单、仪表盘、设置与结果页。仅当两个不同资源能复用相同交互且有独立验收用例时，才抽成通用模式。具体订单状态、审核权限名和金额单位留在资源契约或业务模板中。

订单中心是首个参考应用。系统管理、运维管理、数据分析是候选模板，不创建占位模块。模板必须有隔离数据、可替换的资源绑定、可运行的导出结果和回归用例。

**文档站交付与 Mock 归属（已批准第 3 组，路由入口已落地、内容推进中）**：文档站设独立的 PRO 宣传页与 PRO 全站示例入口（导航与路由位于 `playground` 宿主，正文指南位于 `website/src`），作为预置 Schema 模板、路由加载业务 Schema 与接口集成能力的统一对外窗口。全站示例配套的演示 Mock、角色权限模拟与故障注入**全部由文档站工程提供**（纳入 `playground/src/mock/` 现有开发中间件与生产静态 fetch 拦截双通道），**不放进 `@maxid-open/vamis-pro` 的 `src` 或包导出**，也不让 Pro 包反向依赖 `playground`。`vamis-pro` 自身收敛为通用预置模板/纯函数组装层，具体订单业务与演示数据归文档站示例与测试夹具。验收与 checklist 见[执行计划 §9.4](../plans/2026-12-26-vamis-pro-execution-plan.md)。 **当前落地进度（§9.4 已全部完成 19/19，覆盖 §9.4.1～§9.4.5 全部五小节；Pro-01 及已批准三组后续扩展计划 §9.5/§9.6/§9.4 均已完成）**：`playground/src/router.ts` 已注册 `/pro`（`ProLandingView.vue`）与 `/pro/demo`、`/pro/demo/:path(.*)*`（`ProDemoView.vue`），顶部 `App.vue` 已加「Pro」导航并用 `navClass('/pro')` 前缀高亮，`static-pages.ts` 已收录两个入口静态页；当前两视图为可挂载的入口骨架，宣传正文与 CTA/能力矩阵（§9.4.2）、内部 `app` 与宿主位置接口及完整业务页（§9.4.1 第 3 项 / §9.4.3）、指南侧已交付 `website/src/pro/` 4 篇说明文档（接入指南/配置说明/企业协议接入/认证模板与密码保护）、`website/nav.mjs` 的 `proNav` 与 `proGroups`（`/docs/pro/*` 由 `DocView` 渲染并显示 Pro 侧栏，链接经 `playgroundHref` 指向 `/docs/pro/*`，而 `/pro` 与 `/pro/demo` 保持原路径不加前缀），`/pro` 宣传页 CTA 可一键跳到接入指南与 `/pro/demo`（§9.4.1 第 2 项完成）；完整宣传 Hero/能力矩阵（§9.4.2）、`ProDemoView.vue` 已挂载 `App` 外壳并通过 `env.location`（共享可变快照）、`env.watchRouteChange`（`route.fullPath` watch 同步并通知回调）与 `env.updateLocation`（`router.push`/`replace` 到 `/pro/demo/...`）接入宿主 `vue-router` 子路径深链（非 hash 模式，不写全局 `#/`、无第二窗口 hash 路由；§9.4.1 第 3 项完成，4 个初始内嵌页为占位内容）；完整宣传 Hero/能力矩阵（§9.4.2）、全站示例业务页面/登录/角色交互（§9.4.3）§9.4.4 文档站配套 Mock 也已落地（Mock 代码全部位于 `playground/src/mock/pro/`，由文档站提供且 `vamis-pro/src` 不含 Mock 也不反向依赖 `playground`）：`playground/src/mock/handler.ts` 在 `handleMockExtras` 之前对 `/api/pro-mock/` 前缀前置分发到 `handleProMock({ method, pathname, query, body })`，新增 `MockRaw`（独立 `raw-response.ts`）使 Vite dev 中间件（`mock/plugin.ts`）与生产 `installMockFetch`（`install.ts`）都能返回真实 HTTP 401/403/404/405/500 状态码与 `text/html`；支持多页订单筛选/分页、admin/viewer 权限差异与审核乐观锁冲突、角色菜单、`setDelay` 控制与延时查询参数、业务失败/500 HTML/401/403/409 场景、脱敏日志，未命中直接 404/405 不 fallthrough 到 `extras.ts`，原 `/api/mock2/*` 行为不变。剩余：完整宣传 Hero/能力矩阵（§9.4.2）、全站示例第 1 项完整业务页已接入 `/api/pro-mock/` 并实测通过：工作台（指标卡与趋势占位标注演示数据）、订单中心（分页、orderNo/status 筛选、详情抽屉、弹窗 `Order.approve` 审核写与提交成功后自动重拉）、管理报表（按角色 `visible` 控制菜单显隐 + `initApi` 后端权限投影控制 `canViewAdminReport` 展示或 403 提示）、个人中心（`createProfilePageTemplate` 资料回填/保存与修改密码）、403/404/500（`createExceptionPageTemplate`）及 `/states` 三态演示（慢速 `.is-loading`、合法空「暂无数据」、请求失败 `data-crud-load-error`）。企业后台外壳与登录闭环主体已按用户参考图落地：外壳补齐内联 SVG LOGO 与系统名、`collapsibleSidebar: true`、分组图标菜单、`header` 右侧工具栏（公告弹窗与用户下拉：用户中心/系统配置/清理缓存/退出登录）及系统配置页；登录页选定 **`App` `pages[].bare` 无壳页方式**（内部 `url: /login`、`bare: true`、`visible: false`，宿主路径 `/pro/demo/login`，不带后台侧栏/顶栏，理由：直接复用已验收的无壳路由契约，使登录与后台共享同一 `App` 路由、Scope 与 `env` 宿主接口，无需在宿主层再写一套视图切换），登录态由宿主 `ProDemoView` 以 `sessionStorage` 存演示 token/角色/昵称（不存密码），经 `apiResponseInterceptors` 捕获成功响应写会话、`watch` 会话跳回 `redirect` 深链，退出经 `invoke` handler 清会话回 `/login`。账号密码、短信验证码（246810）、**2FA 两步验证（复用 `createMultiStepPanelTemplate` 两步骨架，第一步写外层账号 Scope、第二步提交 `/api/pro-mock/auth/2fa/login` 演示口令 `888888`）**、社交/SSO URL 跳转按钮与 `slider-verify` 滑块验证演示区均已接入并实测通过，「登录 → 进入后台 → 退出清会话回登录页」闭环已完整验收，**§9.4.3 第 2 项已勾选 `[x]`**。**§9.4.3 第 3 项角色与故障注入控制条已勾选 `[x]`**：登录后页面上方显示演示控制条（`data-pro-demo-control-bar`），admin/viewer 切换调 `setEnvCacheIdentity` 并绑定共享 `demoEnv.cacheScope`，触发 S2 缓存 epoch 递增、在途请求中止与 `App` 两阶段卸载清理，同步 `sessionStorage` 角色、URL `role` 参数与菜单/权限投影（viewer 离开 `/reports` 回工作台），不残留前一角色菜单或页面；延时（`/control/delay`）、故障注入（`/control/scenario`）与「重置演示数据」（`/control/reset` + 缓存失效触发列表重拉恢复）均实测通过。**§9.4.3 第 4 项外壳与可访问性已勾选 `[x]`（§9.4.3 小节 4/4 完成）**：显式开启 `collapsibleSidebar: true`，实测桌面折叠切换 `is-folded` 与 `aria-expanded`（4rem 图标列 CSS）、375px 视口下移动抽屉打开自动聚焦首个菜单项、Esc 或点击遮罩关闭后焦点回归触发按钮、点击菜单项跳转后抽屉关闭；菜单与折叠按钮均为原生 button 可 Tab 聚焦且带 `aria-label` 和 `var(--primary)` focus-visible 环，ProDemo 全部使用主题 token 无硬编码色类，长英文/URL 容器采用 `break-all` 与 `minmax(0,1fr)` 防横向撑破。**§9.4.2 宣传页第 1～4 项已勾选**：`ProLandingView.vue` 已升级为专属营销布局（Hero 价值定位 + 打开全站示例/接入指南/查看设计规范三 CTA、6 项核心能力矩阵卡与「`vamis-pro` → 纯 JSON → `VamisRoot`/`vamis.embed` 运行端零 Pro 依赖」架构边界静态块、`createProtocolFetcher` 含 `headers`/`refreshSession`/`messages` 与 `app`/`schemaApi` 快速接入片段（同源工厂经实调与 typecheck 验证）、直接消费 `PRO_CAPABILITY_MANIFEST` 的 23 项「已支持/规划中」徽章与 `private` 未发 npm 声明）。**§9.4.2 第 5 项与 §9.4.5 全 3 项亦已完成验收**：真实 Chromium（Playwright）在 ①Vite dev 中间件与 ②生产构建（Vite JS API `build` 须显式 `process.env.NODE_ENV='production'` 使 `import.meta.env.PROD` 为真从而启用 `installMockFetch`）+ 纯静态 HTTP 服务两种模式下各跑通全旅程 12 步（宣传页 CTA → 无壳登录页（可内部滚动到底部 2FA 控件）→ admin 登录工作台 → 订单筛选/翻页/详情抽屉/弹窗审核写 → 管理报表 admin 数据与 viewer 403/控制条切角色收敛 → Profile 回填与改密成功反馈 → 下拉退出清会话回无壳登录页），全程外部网络请求 0、`console.error` 0、`pageerror` 0；宣传页在 1440px 与 375px、浅/深色与中文/英文下截图排版完整可读（Hero 标题对比度浅色 17.26、深色 15.08，375px 横向 `scrollWidth === innerWidth` 零溢出，Tab 可聚焦 CTA），验收报告与截图存于 `/tmp/vamis-pro-chromium-report.json` 与 `/tmp/vamis-pro-shots-*/`。修复了 `App.vue` 外层 `overflow-hidden` 导致宣传页与示例根容器需自带 `overflow-y-auto` 内部滚动的布局细节，并同步 `PRO_CAPABILITY_MANIFEST` 将 `docs-pro-landing-demo` 翻为 `supported`。

### 4.4 导航协议与离开确认

**Pro-01a 后当前状态（2026-12-26）**：下述四项硬冲突已在通用层收口——`App.vue` 解析 `#/path?query` 内的 query 并注入 `{ params, query }` 两个独立域（外层 `location.search` 不并入 hash query）；App 页内的 [CRUD.vue](../../../packages/vamis/src/renderers/CRUD.vue) 通过注入的 `AppRouteOwner` 桥接读写白名单 `page`/`perPage`/声明筛选键（不再自写外层 `location.search`，`vamis-pro` 模板也显式输出 `syncLocation: false`），[Tabs.vue](../../../packages/vamis/src/renderers/Tabs.vue) 在 App 路由下忽略 `hash` 同步与全局监听；[默认 env](../../../packages/vamis-core/src/env.ts) 的 `blockRouting` 同时包装非新窗口 `jumpTo` 和 `updateLocation`（共享 `route-guard.ts` 状态与 `confirmEnvRouteGuard` 去重），App 先确认再提交 `loc`，外部 `popstate`/`hashchange` 去重并在取消时按 `history.state` 栈位 `history.go` 回退不新增历史；宿主传入 `env.location`/`env.watchRouteChange` + `env.updateLocation` 后 App 不读写全局 hash。尚未落地的协议细则：多列表独立分页键、滚动位置恢复、多来源脏页签统一一次确认（见 [App 设计](../../design/component/functional/app.md) §1 第 9–10 条）。

**落地前现状（Pro-01a 前，留存作背景）**：[App.vue](../../../packages/vamis/src/renderers/layout/App.vue) 读写 hash 时去掉 `?` 后的内容，只向页面注入 `params`；[CRUD.vue](../../../packages/vamis/src/renderers/CRUD.vue) 的 `syncLocation` 读写外层 `location.search`，只处理 `page/perPage`；[Tabs.vue](../../../packages/vamis/src/renderers/Tabs.vue) 的 `hash` 会写 `#key`。三者不能同时拥有地址栏。[默认 env](../../../packages/vamis-core/src/env.ts) 在宿主未覆盖 `blockRouting` 时只包装非新窗口的 `jumpTo`；App 调 `updateLocation` 后直接更新 `loc`，并不等待确认。

**位置契约**：由导航所有者提供读取、订阅、请求跳转和注销能力。一次已提交的位置包含稳定的路由 ID、实际路径、已解码 `params`、按页面声明解析的 `query` 和历史条目标识。匹配模板与实际路径分开，菜单、高亮、面包屑和页面参数只能读取同一份已提交位置。不能用 DOM 选择器或当前 URL 猜测宿主模式。现有 `updateLocation(...): void` 是写入通知，不能把它的返回值当作守卫结果。

1. **解析**：独立模式从 `#/orders?status=pending&page=2` 取查询，外层 `?lang=en` 属于宿主，不并入订单筛选。嵌入模式使用宿主已解析的位置。`params` 与 `query` 分域，后者不能覆盖主键、身份、权限或请求地址。只同步白名单字段，不在地址中保存草稿或敏感值。
2. **同步**：列表以规范化后的 `page`、`perPage` 和允许的筛选项为准；非法页码回退 1，每页条数限于声明的选项。首次进入先还原再请求，筛选变化回到第 1 页并 `replace`，进入详情用 `push`，返回恢复原筛选、页码和滚动位置。多列表按稳定列表 ID 分区。接入前禁用 CRUD 自写 `syncLocation` 与内层 Tabs 的 `hash`，不得把查询拼到宿主 URL 前半段。
3. **匹配**：沿用 [app.ts](../../../packages/vamis-core/src/utils/app.ts) 的静态段和必填 `:param`。编译时拒绝冲突模板、悬空引用和重定向环；通配、可选段未验证前不生成。祖先面包屑逐段回填并编码参数，缺参时只展示文本。`redirect` 替换地址，`rewrite` 保留地址，均检查最终目标权限。隐藏菜单不是禁止访问。
4. **提交**：先解析目标并检查访问权，再收集即将离开的表单和页签阻塞项，合并为一次确认。允许后才提交历史和本地位置、切换高亮、发起目标请求；取消则 URL、当前页、焦点、草稿和请求次数均不变。确认期间只允许一个在途导航，后续点击不得启动第二次提交。不能仅给 `updateLocation` 套异步确认而让 `loc` 先变。
5. **回退与销毁**：宿主路由走其原生守卫；独立模式处理已改变地址的 `popstate/hashchange` 时，按历史条目标识去重，取消后恢复上一条已提交位置且不再触发确认或新增历史。浏览器整页卸载用原生 `beforeunload`，新窗口不离开当前页，不提示。卸载注销订阅和阻塞器。强制登出、权限撤销优先于草稿提示，不允许通过取消确认保留无权内容。

### 4.5 分开管理远程 Schema、页面实例和业务数据

**Pro-01a 后当前状态（2026-12-26）**：`App.vue` 的远程 Schema 缓存键已改为「路由 key + 实际 `params` 序列化」并按每次请求的 `serial` 丢弃迟到响应和迟到错误提示；页面实例键含实际 `params`，`/orders/1`→`/orders/2` 会重挂实例并重拉 Schema，而列表翻页（只改 query）不重挂也不重拉布局；新增 `refreshSchema`/`reloadSchema`（`defineExpose` / scoped 实例 / `doAction`）专门重取当前 Schema，App `reload` 保持只重拉顶层菜单 `api`。当前页顶层 `definitions` 已由 `AppPageDefinitionsScope` 就近覆盖并回退根定义。**`ACL-01` 身份缓存分区与失效已在 Pro-01b S2 落地**（数字 `apiCache` 按应用实例+用户/租户/权限修订分区与 `epoch` 校验、失败/迟到不缓存；`invalidateEnvCache`/`setEnvCacheIdentity` 先失效/中止/清缓存再清 App Schema、远端菜单与根域草稿并两阶段重挂页面；新菜单移除当前页自动选首个有权页）。多页签实例复用与语言/`replaceText` 维度的 Schema 缓存细分仍按后续阶段执行。

**落地前现状（Pro-01a 前，留存作背景）**：[App.vue](../../../packages/vamis/src/renderers/layout/App.vue) 的 `schemaStore` 按 `route.path` 查找，用未展开的 `schemaApi` 配置判断复用；页面实例键为路由键加 Schema 版本。不同路由来回切换会重建；同一 `/orders/:id` 从 `1` 切到 `2` 却可能沿用旧实例和远程 Schema。App `reload` 重拉顶层菜单，不等于刷新当前页。

- **隔离边界**：应用实例、租户、用户和权限修订共同确定缓存分区。登出、切换租户或撤权时先使旧请求失效，再清空相关页签、数据、Schema 和草稿。缓存键只包含非敏感标识，不包含认证凭据。
- **远程 Schema**：在分区内使用页面 ID、实际路径参数、声明影响结构的 query、资源/模板修订和有效请求标识。受语言、移动端或宿主替换词影响的处理结果也要区分环境，或只缓存原始 Schema 后重新处理。列表翻页不重取布局。页面级 `definitions` 就近优先，缺项才回退到根；切页不能污染兄弟页。当前 [VamisRoot](../../../packages/vamis-core/src/VamisRoot.vue) 提供根定义，App 当前页边界已由 `AppPageDefinitionsScope` 提供「本页优先、根回退」就近上下文（Pro-01a 已验证）；非 App 边界的局部覆盖仍禁止依赖。
- **页签与实例**：默认只保留当前页；显式启用后，页签按路由 ID、主键参数和声明参与身份的 query 区分。`/orders/1` 与 `/orders/2` 产生两个详情页签，`/orders?page=1` 与 `?page=2` 更新同一个列表。Schema 修订改变时先处理脏数据，再重建实例，不新增同名页签。
- **业务数据**：只刷新所属列表或详情，不清空菜单和其他页。当前 [requestApi](../../../packages/vamis-core/src/utils/api.ts) 的数字 `cache` 是模块级缓存，键只含方法、URL 和数据，命中时不会再调用 `env.fetcher`。在具备身份隔离与失效能力前，受保护的菜单、远程 Schema 与业务接口不得启用该缓存。
- **刷新与竞态**：区分刷新菜单、重新获取当前 Schema、重新加载业务数据三个意图，不改变已有 App `reload` 的含义。切页、刷新或关闭时撤销可取消的请求；不可取消时按分区、目标键和请求序号丢弃迟到结果，包括错误提示。失败可重试，不把失败结果当成功缓存。新菜单移除当前页时撤销访问并选择首个有权页面，无可用页时展示无权状态。

### 4.6 多页签生命周期与外壳

首版先做单页切换和列表状态恢复。需要并行编辑时再启用多页签，不能仅靠 `v-show` 隐藏页面：[ScopedContext](../../../packages/vamis-core/src/scoped.ts) 的子上下文共享注册表，同一业务的多个页签可能包含相同 `componentId`。

- 激活时恢复筛选和焦点；停用时暂停轮询、键盘响应及非必要监听。动作先定位页签实例，再查页内组件；隐藏页不能响应当前页的 `reload`。跨页通知按资源标记失效，待激活再刷新。
- 关闭当前页签激活最近使用的可访问页，最后一个关闭后回首页。批量关闭先收集全部脏页，一次确认，取消则一个也不关。关页释放 Scope、Pinia 节点、注册项、浮层和事件订阅。
- 参考应用默认最多驻留 10 个页面实例。超限优先淘汰最久未访问的非活动干净实例，页签可保留可重建的查询快照；无可淘汰对象时提示先保存或关闭，禁止静默丢弃脏页。未通过隔离测试不得开启保活。
- 独立外壳桌面侧栏可折叠，内容与导航独立滚动；移动端以抽屉替代侧栏，关闭后焦点回到触发按钮。父级高亮、徽标、页签与 `document.title` 由已提交位置和应用词包派生。若复用 Nav，先适配 `to` 与选中态，点击只提交一次导航；嵌入页不改宿主标题。

## 5. 写操作、权限与国际化（`Order.approve` 审核写已落地，通用创建/编辑与多操作归 Pro-02）

订单审核作为第一项写操作（**01c 已实现**）：宿主 `ResourceBinding` 的 `operations.approve`（`ResourceApproveBinding`）声明 HTTP 写方法（`post`/`put`/`patch`，订单中心用 `post`）、`{param}` 占位站内路径模板与 `pathParams` 行字段绑定（默认 `{id}` 映射 `primaryKey`）、权限标识 `permission: 'order.approve'`（须在 `allowedPermissions` 内）与宿主展示权限字段 `permissionFlag`（如 `canApproveOrder`）、行状态门禁 `when`（如 `{ field: 'status', from: ['pending'] }`）、并发版本字段 `versionField`（如 `version`）、可选审核原因字段 `reasonField`（禁止占用主键/`orderNo`/状态字段/版本字段）和 `confirm`（标题、确认/取消文案与后端复核提示 `notice`），以及 `labels.approve` 按钮文案。

模式 `actions: [{ operation: 'approve' }]` 只生成普通 Schema：操作列按钮 `visibleOn`（状态原值匹配且 `permissionFlag` 为真）+ `actionType: 'dialog'`，弹层内为 `form`（`wrapWithPanel: false`、`mode: 'normal'`）+ 底部 `cancel`/`confirm` 按钮。主键由 URL 路径参数从当前行映射（表单 `data` 显式钉住行字段，不取页面同名 `id`），请求 body 只含 `api.data` 声明的 `versionField` 与 `reasonField` 白名单（`id`/`orderNo`/`status` 不进写 body，`status` 仅由后端审核动作改变）；`status` 列与可编辑列不设 `quickEdit`。入口显隐仅作展示投影，确认弹层 `notice` 与文档明确后端必须重新校验身份、`order.approve` 权限和业务状态；菜单过滤、路由拦截、按钮可见性均不能授权。

`WRITE-01` 运行时语义：`Form` 提交有同步单飞 `submitInFlight` 守卫且弹层在途 `loading` 禁用底部按钮（连点只发 1 次 POST）；取消不发请求并保留筛选、页码与行状态；失败（业务码/500 HTML/403）保留行原状态与表单输入、弹层不关闭、单次错误通知、不刷新列表清空输入；成功只刷新目标列表：审核表单不设 `Form.reload`，改由 `onEvent.submitSucc` 发不带 `data` 的标准 `reload` 动作（`target` 为 CRUD 编译期 `name`），`extra` 为 `undefined` 因而不污染 `store.query` 也不重置页码，不改 `Form.reload`/`target` 传 `store.data` 与 `CRUD.reload(extra)` 合并任意查询参数的通用契约（不重拉 App 菜单或整页）；`CRUD` 重拉后仅当返回为空且当前页超出 `total` 对应的最大页码时直接收敛到最大页码（最多补拉一次，不逐页循环）。超时/网络中断写结果未知时不自动重放，先查状态再人工重试；并发版本冲突返回非零业务码（约定冲突文案含重新加载提示），保留输入。`status` 筛选在声明 `enums` 时生成为 `select`（`options` label 取 `enumLabels` 词包、`value` 为原值，`selectFirst` 不开启，未知枚举由 `Select` 回显原值并标记 `is-invalid`）。业务展示文案默认写入词包 key；宿主注册语言包后切 `env.locale` 即可热切已挂载文案。通用创建/编辑表单和多资源写操作仍归 Pro-02 后续设计。

组件自带文案走组件契约和运行时词包；“订单号”“审核原因”等走应用词包。业务枚举使用原值提交、按语言显示。切换语言不重建资源、不重置表单、不得把翻译后的值写回 Schema 字段名。缺词给出定位与回退，宿主覆盖优先。

### 5.1 宿主请求与访问协议

**现状**：[defaultFetcher / normalizePayload](../../../packages/vamis-core/src/utils/api.ts) 的普通 JSON 分支没有先检查 HTTP 成功状态，解析失败可回退为 `{}`；顶层 `code` 不参与业务成功判断。原生 `fetch` 默认可携带同源凭据，但这不等价于已经提供企业认证协议。不能依赖默认行为判断登录是否有效。

宿主通过现有 `env.fetcher` 注入适配，不在生成模块中读取登录态或执行请求。模板不写 token、脚本式 `adaptor` 或固定域名。按以下顺序处理：

1. **请求前**：根据宿主确认的操作、目标服务和当前身份检查访问权。认证状态未知时不挂载受保护页面、不请求其 `schemaApi` 或业务数据。菜单仅投影可见项，参数页和隐藏页仍通过守卫；已知但无权显示 403，未匹配显示 404。表达式只消费展示所需的权限结果，不作为授权依据。
2. **传输**：先检查 HTTP 状态，再按声明的内容类型解析。401 由宿主统一处理，同一会话并发只触发一次续期；仅对明确可重放的读取操作重试一次。续期失败清理会话并只跳转一次。403 不续期；超时、非预期 HTML、空体和格式错误进入错误态，不能转成空列表。仅契约明确允许无内容的操作可接受 204。
3. **业务协议**：默认使用 Vamis `{status: 0, data}`；使用 `{code, msg, data}` 的服务必须显式声明成功码及字段映射，按服务区分数字与字符串。校验 `items` 是数组、`total` 是非负整数后才返回成功。失败保留错误类别、可展示信息和请求标识；认证提示由宿主负责，业务错误只展示一次。
4. **写入**：保存或审核只发送声明的可写字段，主键来自当前资源，必要时携带并发版本。网络中断且结果未知时先查状态，不能自动重放；冲突时保留输入并提示重新加载。审核后当前页变空且还有上一页时回退一页，筛选不变。

### 5.2 字段到列表、表单和详情的映射

目标是一个字段定义服务多个视图，而不是让模型为每种视图重复推断。资源声明类型、读写范围、枚举原值、单位和可用操作；模式只选择展示顺序、筛选方式及操作位置。其中 `status` 枚举 `select` 筛选与 `actions` 中的 `approve` 已作为 v1 白名单扩展落地（见上 §5）；其余通用读写范围、创建/编辑表单与金额/日期写回约束仍属后续阶段升级约束，未默认扩展到全部 v1 输入。

- `orderNo`：文本列、文本筛选、只读详情。只有资源声明可编辑才进入编辑输入；显示在详情里不代表允许提交。
- `status`：列表用枚举标签，筛选用 `select`，查询与提交仍为 `pending` 等原值。未知枚举显示原值并提示，不能自动选中首项。`approve` 是操作，不允许用普通字段编辑绕开状态转换。
- `amount`：明确币种、单位、精度后才格式化；写回转换由资源绑定负责。日期区间需规定时区、起止边界及请求字段名，不能从本地显示格式反推 API。
- 筛选、展示、编辑分别按白名单生成；隐藏列不是删除字段权限。创建和编辑共享 `form` 规则，短表单置于抽屉或弹框，分步流程才选 `wizard`。服务端字段错误定位到相应输入，首次失败聚焦错误项。

只生成目标版本已经验证的能力。列拖拽、自动筛选、自适应表单栅格等增强未验证时，允许经用户确认改用显式筛选和基础布局；权限、校验、必填字段及操作语义不得降级。模板不得依赖尚未完成的 CRUD / Table 重构。

### 5.3 多步骤认证与企业登录模板（已定稿并完成实施与模板级验收，消费通用原语）

多步骤登录、短信二次校验、两阶段认证（2FA）、首次登录强制改初始密码、多端登录冲突确认等场景，本质是**「多次 API 调用 + 用户交互分支 + 步骤间数据传递」的通用流程组合**，不应做成绑定特定后端字段名或换票次数的私有登录状态机。本规范约定模板层的消费契约如下（通用动作与请求机制本身见[通用扩展设计规范](2026-12-26-vamis-generic-flow-and-crypto-design.md)，此处只规定模板如何组合它们）：

1. **登录页独立于后台壳**：登录、找回密码、单点登录回调等页面默认采用无侧栏预置页面（首期由通用 `App` 的 `pages[].bare` 无壳路由属性承载，App 仍单一持有路由与守卫；`bare` 属 §9.5 通用实现项），业务后台页由 `app.pages` 或路由 `schemaApi` 加载；登录页内复用多套统一外观骨架（居中卡片 / 左右分栏 / 背景式）共享同一个可插拔「认证方式面板区」子树参数，保证换外观不改认证逻辑。
2. **参数化填充，不写死接口与字段**：预置模板的参数只接收普通 JSON 值（外观变体 key、各步骤接口 URL 模板、请求字段名映射、词包文案、可选跳转白名单映射、可选子面板 Schema 片段）。参数填充器深拷贝纯模板对象并做 URL/路径安全校验后返回普通 Schema JSON，不输出函数、不含随机 ID/时间戳。
3. **跨交互断点的状态放内存数据域**：跨「用户点击 → 弹窗确认/输入 → 再次提交」的状态（如上一步票据、脱敏提示信息、当前步骤阶段值）写入外层容器 Scope 内存数据域，不拼 URL query、不落 `localStorage`；子步骤通过 `visibleOn`/`hiddenOn` 或弹层显隐组合。同一动作链内部连续无交互 API 的传值用通用 `outputVar`。
4. **密码与国密保护的接入点是通用扩展点而非模板逻辑**：模板本身不写死 SM2/RSA 或信封格式，只保留标准 `api` 字段映射；由宿主在通用请求拦截器（每次请求在拷贝上现加密，不污染输入框原值）或 `invoke` 动作注册的命名处理函数中组合纯算法积木完成加密。具体外部项目（如某统一身份门户协议）只作为消费示例和双协议测试夹具（见新规范 §10 资料性示例），其字段名与接口路径不进入模板常量。

**已落地能力现状（§9.6.2 首批骨架与账号短信面板）**：`packages/vamis-pro/src/presets/auth-login.ts` 已落地并由根入口导出两个纯函数组装器（逐项 checklist 与后续进度仍以[执行计划 §9.6](../plans/2026-12-26-vamis-pro-execution-plan.md) 为准）：
- `createLoginShellTemplate(options)`：`variant` 支持 `'center'`（居中卡片）/`'split'`（左右分栏）/`'background'`（全屏背景），三种外观只在根容器 class 与外层布局 `bodyClassName` 等上不同（统一用 `bg-background`/`bg-card`/`bg-muted`/`text-foreground`/`text-card-foreground` 等 token 语义类，深浅色可读、无硬编码色值）；内部「认证方式面板区」固定为 `name: 'authPanelSlot'` 容器的 `body[0]`，支持 `panel`（任意调用方纯 JSON 单面板 Schema）与 `panelOptions`（模板内置账号短信双面板参数）二选一，外观变化不改认证逻辑。可选 `title`/`description`/`brandTitle`/`brandDescription` 文案。
- `createCredentialSmsPanelTemplate(options)`：参数只收普通 JSON 值——`urls`（`password`/`sms`/`sendCode`，允许 `/` 单斜杠站内路径（含 `{param}` 或 `${expr}` 占位）与 `http(s)://` 绝对地址，拒绝空串/首尾空白/`javascript:`/`data:`/协议相对 `//`/URL 内嵌账号密码/控制字符，非法参数统一抛 `ProCompileError('INVALID_FIELDS', path)`）、`fieldMapping`（提交 `api.data` 目标字段名白名单映射）、`formFieldNames`（表单内部 `name`）、`labels`（模式切换、字段、发码、提交与协议词包）、`agreement`（`show`/`required`/`label`/`targetField`；开启时用 `required` + `validations.equals: true` 同时拦截未勾与勾后取消，声明 `targetField` 才进 `api.data`）、`modeStateField`/`initialMode`（外层 `page` Scope 内存 `data` 状态键与初始模式，切换按钮 `actionType: 'setValue'` 改写该 Scope，两个独立 `form` 用 `visibleOn` 分支显隐卸载，隐藏分支的 `required` 不干扰当前分支，不写 URL query 或 `localStorage`）、`countDownVar`（支持点路径；发码按钮 `actionType: 'ajax'` 的 `countDown` 生成对应 `'${...}'` 插值，`ajax` 成功把响应 `data` 秒数键回写后按钮按该变量启动倒计时，发码失败不进入倒计时）与可选 `countDownTpl`、`passwordMethod`/`smsMethod`/`sendCodeMethod`。
- `createMultiStepPanelTemplate(options)`（已落地）：外层 `type: 'page'` 的 Scope 内存 `data` 持有当前步骤状态键 `stateField`（默认 `'flowStep'`，键名可参数化）与可选 `initialData` 初始内存上下文（`[stateField]` 始终以步骤初值为准，不覆盖状态键），根 `name` 为 `hostName`（默认 `'multiStepHost'`）；每个 `steps[]` 项编译为一个子 `container`（`name: '<hostName>Step<index>'`，无 `id` 随机值），`visibleOn` 为 `<stateField> === '<value>'`（值经单引号转义）并在传入 `visibleOn` 附加表达式时以 `&& (...)` 组合，`body` 为深拷贝的 `panel` 子树。`initialStep` 缺省取第一步，显式传入须属于声明的步骤取值；重复步骤值、空步骤数组或非法状态键均抛 `ProCompileError('INVALID_FIELDS', path)`。切换步骤可由子面板事件/按钮写内存 Scope（外层内按钮直接 `setValue`），嵌套子表单内部跨层切步应指定外层目标：`createStepTransitionAction({ stateField, step, target: hostName })` 生成 `{ actionType: 'setValue', target, args: { value: { [stateField]: step } } }`（运行时经外层 `page` 注册的 `pageApi.setData` 合并进 Page Scope，隐藏分支表单随之卸载，`required` 不跨分支串扰，不写 URL query/`localStorage`）。可承载 2FA 二次验证、首次改初始密码、补充确认等步骤组合（具体业务流程由消费方步骤子 Schema 与动作链决定）。
- `createPasswordChangeLogoutSequence(options)`（已落地）：生成可放入 `onEvent.submitSucc.actions` 的 `sequence` 动作片段（`stopOnError: true`），串行执行①登出 `ajax`（`logoutUrl`、`logoutMethod` 默认 `'post'`、可选 `logoutData` 纯 JSON 请求体映射）→②`actionType: 'url'` 跳转 `loginUrl`。`continueOnLogoutError` 默认 `true`（改密后旧会话可能已被服务端失效）：登出子动作带 `ignoreError: true`，登出返回业务失败时仍继续跳登录且不弹 error toast；显式设 `false` 时登出失败短路后续跳转并由 `sequence` 单次错误通知收口。`logoutUrl`/`loginUrl` 复用同一套 URL 安全校验，跳转不携带表单明文口令。口令字段的加密仍走宿主请求拦截器或 `invoke` handler。
- 上述模板组装函数均为纯计算、相同参数输出一致 JSON、深拷贝不共享可变引用、不含函数/随机 ID/时间戳；`JSON.stringify` → `JSON.parse` 后可直接作为 `App` 的 `pages: [{ url: '/login', bare: true, visible: false, schema }]` 无壳页，或脱离本包在 `VamisRoot` 与 `vamis.embed` 直接挂载运行（均已由 SDK 双入口测试验收）。密码加密仍按第 4 条由宿主请求拦截器或 `invoke` handler 组合算法积木完成。
- `createSocialSsoButtonFragment(items, options?)`（已落地）：接收 `{ label, icon?, url }[]`（URL 经安全校验、`label`/`icon` 非空校验；`options` 可选 `level`/`block`），深拷贝生成 `{ type: 'button', actionType: 'url', label, url, ... }` 标准按钮跳转动作节点列表（可直接作为 `page`/`container` 的 `body` 数组使用），不内置任何厂商域名常量、不内嵌第三方授权页框架（无 iframe），点击由运行时 `jumpTo` 跳到参数传入的授权/入口地址。传空数组返回空列表。
- `createProfilePageTemplate(options)`（已落地）：组合「资料表单 + 修改密码表单」的 `page` Schema。资料表单 `profile` 参数含 `url`、`initUrl`（可选 GET 回显接口，按表单内部 `name` 回填）、`method`（`post`/`put`）、`fields`（`name`/`label`/`inputType`（`input-text`/`input-email`/`input-password`/`textarea`）/`required`/`disabled`/`placeholder` 描述数组，未传时给通用默认字段）、`fieldMapping`（内部 `name` → 保存 `api.data` 目标键，未列字段不进提交白名单）与 `labels`（`title`/`submit`）。密码表单 `password` 参数含 `url`/`method`、`fieldNames`（三个 `input-password` 的内部字段名，互不重复）、`fieldMapping`（目标请求键映射）、`labels`（标题、三字段与提交按钮词包，三字段本地 `required` 校验）与可选 `onSuccessRelogin`（传入即复用 `createPasswordChangeLogoutSequence` 挂到 `onEvent.submitSucc.actions`）。接口响应加密同样由宿主拦截器/handler 负责。
- `createExceptionPageTemplate(options)` 与 `createResultTemplate(options)`（已落地）：异常模板 `kind` 限定 `'403'|'404'|'500'`，内置通用可覆写标题/描述词包，`homeUrl`（安全校验）生成 `url` 回首页按钮、`showBack !== false` 时生成 `goBack` 返回按钮；结果模板 `kind` 为 `'success'|'error'|'warning'|'info'`，标题使用 `text-success`/`text-destructive`/`text-warning`/`text-primary` 全 token 语义色类（无硬编码色值）并配文字标题（非纯颜色提示），支持 `title`/`description` 覆写与 `actions: [{ label, url, primary? }]` URL 跳转按钮白名单。两类页面均为普通 `page` Schema，既可放后台普通 `App` 页面，也可放 `bare` 路由。
- **全模板纯函数与脱离 Pro 双入口重挂总契约（已验收，§9.6.2 达 5/5）**：包根从 `./presets/` 导出的全部 9 个值导出函数（`createLoginShellTemplate`、`createCredentialSmsPanelTemplate`、`createMultiStepPanelTemplate`、`createStepTransitionAction`、`createPasswordChangeLogoutSequence`、`createSocialSsoButtonFragment`、`createProfilePageTemplate`、`createExceptionPageTemplate`、`createResultTemplate`）经跨全部导出的自动完备性契约测试统一验收：纯计算（冻结入参下同参输出序列化逐字节一致、深篡改单次输出不影响后续调用）、纯 JSON（无函数/`undefined` 键/非纯对象原型、JSON 往返恒等）、深拷贝（两次输出之间以及输出与入参之间的可变对象引用交集均为 0）、无随机 ID/脚本编译源，且各页面/面板产出（动作与数组片段嵌入标准事件/容器后）经 `JSON.stringify` → `JSON.parse` 后脱离 `@maxid-open/vamis-pro` 在 `VamisRoot` 与 `vamis.embed` 双入口直接挂载运行正常、零未知类型占位（证据：`preset-purity-contract.test.ts` 53 项、`preset-runtime-only-ui.test.ts` 11 项）。动作/数组片段消费方式：步骤切换动作可展开到按钮节点或放入事件 `actions`，登出重登序列放入事件 `actions`，社交按钮数组直接作为容器 `body`。
- **双异构多 API 模拟后端驱动参数化模板多步骤集成（已验收，§9.6.3 第 1 项已勾）**：两套协议字段、成功码类型与取值、接口步骤数均不同的模拟后端——A 参考 `frontend-passport` 多 API 风格（信封 `{ code: 'OK', msg, data }` 字符串成功码，请求字段 `userAcct`/`userSecret`/`flowKey`/`formKey`/`token`，预检后按布尔 `needSms` 分支或直接进「`token/issue` 换 token 并滚动新 `formKey` → `session/form` 建会话」两次连续 API，含首次改密、登出与互踢接口），B 异构风格（信封 `{ errNo: 1000, msgInfo, body }` 数字成功码，请求字段 `mobileAccount`/`secretCode`/`challengeId`/`otpDigits`，字符串枚举 `flowMode` 分支，单步 `session-mint` 直接签发会话而省去换 token 步骤，含过期改密、登出与撤销端接口），宿主统一通过 `createProtocolFetcher` 声明各自成功码与字段路径。两套后端只更换测试侧参数对象与事件动作配置，驱动**同一批未改动的预置模板函数**（`createLoginShellTemplate`、`createCredentialSmsPanelTemplate`、`createMultiStepPanelTemplate`、`createStepTransitionAction`、`createPasswordChangeLogoutSequence`）在 `VamisRoot` 与 `vamis.embed` 双入口实测通过：A 侧跑通「预检 → 分支短信（预检票据跨交互写外层 Scope 内存键 → 短信步骤表单 `hidden` 字段默认 `canAccessSuperData` 继承入表单数据域，发码按钮按响应 `countDown` 秒数键进入倒计时）→ 换 token（`outputVar` 把滚动新 `formKey`/`token` 串入建会话）→ 建会话 → `firstFlag` 首次改密 → 改密后登出重登」、`「直接进入 → 完成态」`、预检业务失败码中断后续 0 调用、以及多端确认子集开启时的确认放行/取消终止与关闭子集时 0 确认且不生成对应步骤面板；B 侧跑通 2FA 面板切换（发码响应滚动新 `challengeId` 合并进表单后供校验提交使用）、DIRECT 分支跳过 2FA 直达一步建会话并在返回过期标识时进入改密后登出重登、数字业务失败码短路。消费方 `features` 子集开关（`secondStep`/`passwordChange`/`deviceConfirm`）直接决定 `steps` 数组挂载项与分支节点是否生成，`direct` 默认分支 `expression` 同步只取未开启分支之外的互补条件，保证逻辑闭合。Mock 与协议配置全部位于测试侧，模板源码零协议词。
- **组合用法经验（已实测）**：跨步骤把外层 Scope 内存值带入后续新挂载的 `scope: 'self'` 表单时，不要把 `form.data` 写成同键名 `${同名键}`（`SchemaRenderer` 会把未求值字符串预置进表单 `childScope` 遮蔽外层 Scope 形成自遮蔽）；应通过表单 `hidden` 字段（`{ type: 'hidden', name }`）依赖 `canAccessSuperData` 默认把父 Scope 同名值拷入表单 `store.data`，再由 `api.data` 显式映射目标键提交。
- **密码敏感保护模板级集成验收（已验收，§9.6.3 第 2 项已勾）**：模板本身不含任何算法或加密函数（Schema JSON 无 `sm2`/`rsa`/`encrypt` 字样），分别通过两种方式接入 RSA（Web Crypto `RSA-OAEP`，私钥设为 `extractable:false` 不可导出）与 SM2（`@maxid-open/vamis-crypto` `sm2Encrypt`/`sm2Decrypt`，`C1C3C2` + base64）：① 方式 B 实例请求拦截器在请求拷贝上加密 `api.data` 目标 `password` 字段——后端私钥解密精确还原原口令，业务失败后不改值重试与修改输入后重试均产生不同新密文且只解出最新原文（不二次加密、不沿用旧口令），输入框与表单 `store.data` 原值不被密文污染；② 方式 A 实例级 `actionHandlers` 注册纯算法 `invoke` handler——由 `initApi` 预检把 SM2 公钥与 `flowNonce` 动态写入外层 Scope 内存数据域，动作链 `invoke`（`input` 映射当前输入与 nonce）`outputVar` 输出信封取 `.value` 密文再交 `ajax` 发出，`nonce::口令` 参与加密并由后端校验防重放参数与解密原文；③ 防冲突归属——同实例同时配置 A 链与 B 拦截器时，B 拦截器按宿主 `skipUrls` 跳过 A 已处理接口，两条链后端解一次均精确还原各自口令；④ 诊断与调试日志无明文——按 §9.5 默认脱敏口径，`env.onDiagnostic` 中 `password` 字段值为 `[已脱敏]`，`onDiagnostic` 与 `console.debug`/`console.log`/`console.warn`/`console.error` 全部输出均不含原始口令明文（本项验收同时发现并修复了 `run.ts` 两处动作调试 `console.debug` 原先未走脱敏的缺口，现已默认走 `sanitizeDebugValue` 并由 `rawDiagnosticDetail === true` 控制原文开关）。证据：`password-protection-integration.test.ts`（9 项双入口）、core `action-debug-sanitize.test.ts`（2 项）。
- **执行清单全部勾选完成（§9.6 达 12/12）**：第 1 组 §9.5（19/19）与本组 §9.6（12/12）现已全部完成并勾选，满足第 3 组 §9.4 的硬前置。下方「已支持/规划中」清单与可执行常量 `packages/vamis-pro/src/capabilities.ts` 的 `PRO_CAPABILITY_MANIFEST` 同步维护，并由契约测试 `capability-manifest.test.ts` 锁定包导出真实性、包私有状态与 plan 勾选进度的一致性。对应勾写、门禁与 `CONTEXT.md` 回写见[执行计划 §9.6.3 与 §10](../plans/2026-12-26-vamis-pro-execution-plan.md)。

#### 5.3.1 宣传口径「已支持/规划中」清单（单一真源与 §9.4 衔接规则）

- **页面必须直接消费同一清单**：§9.4 的 `/pro` 宣传页核心能力矩阵与「已支持/规划中」标签须直接导入并渲染 `PRO_CAPABILITY_MANIFEST`（或按项 `id` 严格查表映射标签文案），不得在页面中另写一套与清单冲突的手写状态。状态显示文案固定映射：`supported` →「已支持」， `planned` →「规划中」。
- **第 315 行衔接闭环说明（解死锁两步法）**：因第 315 行「衔接时宣传文案严格按清单标注」与 §9.4 硬前置「§9.6 全勾才启动」存在先后约束，推进顺序定稿为两步：① 先在本节定稿上述可执行清单、同步契约测试、全量门禁与本 plan / `CONTEXT.md` 回写，勾选第 315 行使 §9.6 达 12/12 放行 §9.4；② 随后第 3 组 §9.4 实施 `/pro` 与 `/pro/demo` 时直接消费该常量，在 §9.4 自动化测试与 Chromium 验收中逐条断言页面实际渲染的状态标签与 `PRO_CAPABILITY_MANIFEST` 一致，并在 §9.4 全部交付时把 `docs-pro-landing-demo` 项的 `status` 更新为 `'supported'`（契约测试已内置与 §9.4 是否全勾的双向断言，漏改即测试失败），最终在 §9.4 收尾提交内闭环兑现衔接承诺。
- **安全与诚实边界（不属于二态状态项）**：前端字段加密不替代 HTTPS（HSTS）或网关国密 TLCP 传输通道；防重放 nonce/一次性票据必须由服务端强制校验；解密私钥只允许存在于服务端，严禁放入前端 Schema、页面包或本地存储。下方标注「规划中」的能力在页面不得暗示已可开箱使用；全页不得上调任何组件 Amis 对齐百分比或暗示 Amis 双站像素已核。

<!-- PRO_CAPABILITY_TABLE_START -->

| ID | 能力 | 状态 | 说明 |
| --- | --- | --- | --- |
| `pro-source-boundary` | vamis-pro 通用模板层收敛 | 已支持 | 保留通用布局与资源模式编译器；订单配方与 Mock 已移至文档站示例和测试夹具，包根不导出 Mock |
| `schema-api-app-routing` | App 多页路由与按需 schemaApi 加载 | 已支持 | 支持参数与查询分域、远程 Schema 分键缓存与迟到丢弃及 bare 无壳页，路由与离开守卫由 App 单一持有 |
| `runtime-only-mount` | VamisRoot / vamis.embed 统一 Schema 挂载 | 已支持 | 全部预置模板经 JSON 序列化后均为纯 Schema，可在两种入口直接挂载运行；业务 Schema 统一经 Vamis 渲染链解析 |
| `pro-schema-types` | Pro Schema Type 渲染器与扩展 API | 已支持 | registerProRenderers 注册 pro-admin / pro-login / pro-page / pro-resource 四个 type，schemaUrl 直接下发纯 JSON，会话与路由守卫内聚在 pro-admin；支持 override / wrap / types、hooks、wrapFetcher、provideProExtensions、useProSession 与 provideProAdminHost |
| `pro-account-policies` | 登录与路由内置策略（改密/记住账号/子路径） | 已支持 | pro-admin / pro-login 内聚 basePath 内外路径换算、mustChangePassword 首登强制改密守卫与 rememberAccount 记住账号（只存账号字段不存密码、不查 DOM），并提供 hooks.mustChangePassword、rememberAccount 存储适配器与 onSessionContext 等 JS 扩展点 |
| `sdk-pro-renderers-bundle` | SDK pro.css 与 pro-renderers.js 纯 HTML 接入 | 已支持 | 纯 HTML 引入 pro.css + sdk.js + pro-renderers.js 即可挂载 pro-admin 拉取接口 Schema，共享 sdk.js 同源 Vue 与运行时注册表，无需打包器或 import map |
| `login-shell-variants` | 三外观统一登录骨架 | 已支持 | 居中卡片、左右分栏、全屏背景仅外层容器与 token 样式类不同，共享认证面板插槽子树 |
| `credential-sms-panel` | 参数化账号密码与短信登录面板 | 已支持 | 接口 URL、字段映射、内部字段名、词包、协议勾选开关、发码 URL 与动态倒计时变量全部来自参数 |
| `multistep-state-panel` | 多步骤内存状态面板骨架与跨层切步 | 已支持 | 状态键名、宿主名、初始步骤参数化，visibleOn 组合子面板插槽，可承载二次验证、首登改密与补充确认 |
| `pwd-change-relogin-seq` | 改密成功登出重登动作序列片段 | 已支持 | 串行调用登出接口后跳转登录 URL，登出失败容错开关可配，URL 经安全校验 |
| `social-sso-buttons` | 社交与 SSO 跳转按钮片段 | 已支持 | 按 label、icon、url 参数生成标准按钮跳转动作节点，不硬编码厂商域名、不内嵌外部授权页 |
| `profile-password-template` | 个人中心资料与修改密码模板 | 已支持 | 资料回显与保存字段白名单映射、词包参数化，改密可挂接登出重登序列 |
| `exception-result-templates` | 403/404/500 异常页与结果页模板 | 已支持 | 三种异常状态码与四种结果状态齐全，文案可覆写，全 token 语义色类配明确文字标题 |
| `action-flow-primitives` | 动作流编排原语 sequence / invoke / outputVar | 已支持 | 串行与条件分支组合、三态结局与单次失败收口、实例级命名 handler 调用且不做字符串代码编译 |
| `api-interceptors` | 实例与全局请求响应拦截器 | 已支持 | 在请求拷贝与声明阶段执行，支持 URL 规范化与注销函数，供宿主实现字段保护或协议适配 |
| `protocol-fetcher-api-01` | 企业协议请求适配 API-01 | 已支持 | createProtocolFetcher 支持自定义成功码类型与字段路径、请求头、单飞续期与 HTTP 和内容类型错误分类 |
| `identity-cache-isolation-acl-01` | 身份缓存分区与失效隔离 ACL-01 | 已支持 | 按应用实例与身份维度分区缓存，切角色或租户时清理缓存与页面数据，迟到响应不覆盖新身份 |
| `permission-projection-approve` | 权限投影与订单审核写 Order.approve | 已支持 | 菜单与按钮显隐投影配合后端鉴权、版本乐观锁与失败保留输入；通用增删改写未开放 |
| `slider-verify-item` | 通用滑块行为验证值表单项 | 已支持 | 自研 slider-verify 挑战与验证走标准请求管线、键盘可达与值字段提取；不含第三方厂商滑块脚本 |
| `gm-crypto-primitives` | SM2 / SM3 / SM4 与随机数算法积木 | 已支持 | 独立纯函数包提供国密算法积木与标准向量对拍，不进入核心包运行时依赖 |
| `password-protection-integration` | 密码保护宿主接入与防二次加密 | 已支持 | 通过请求拦截器或 invoke 命名 handler 组合非对称与国密加密，重试加密最新原文且不二次加密 |
| `diagnostic-default-sanitize` | 诊断与调试日志默认脱敏 | 已支持 | 诊断回调、报告通道与动作调试控制台输出默认脱敏密码、密钥与常见 PII，支持动态注册敏感键 |
| `oauth2-vendor-sdk-builtins` | 包内内置 OAuth2/OIDC 协议客户端与第三方厂商 SDK | 规划中 | 当前提供跳转按钮片段、多 API 动作链与自研滑块；未内置授权码换证专用客户端或第三方厂商脚本 |
| `docs-pro-landing-demo` | 文档站 PRO 宣传页与全站示例 | 已支持 | 文档站已交付 /pro 宣传页、/pro/demo 全站示例与 /api/pro-mock/ 双通道 Mock 分发，并通过 dev 与生产纯静态双模式 Chromium 全旅程验收 |
| `npm-public-publish` | 公开 npm 发布与仓库外独立安装 | 规划中 | 相关包当前为私有工作区包，公开发布与外部工程离线安装验收属 Pro-04 范围 |
| `pro-02-03-04-roadmap` | Pro-02 模式扩展、Pro-03 多页签协同与 Pro-04 AI 发布评估 | 规划中 | 包含通用资源增删改写、多业务资源契约、多页签保活与协同编辑、AI 生成交接，均未立项未启动 |
| `admin-app-config-entry` | createAdminApp 单一配置入口 | 已支持 | createAdminApp 接收一份配置对象；页面用 mode 选择登录方式或资源页。旧两参数调用仍可用，但不启用整屏壳 |
| `admin-viewport-shell` | 铺满视口的默认后台壳 | 已支持 | 对象入口输出 logo、顶栏、分组菜单、可折叠侧栏、无壳登录页与 404，并铺满视口。旧两参数调用不启用这套壳 |
| `login-route-modes` | 分路登录入口 | 已支持 | 密码、短信、SSO、二次验证各走独立路由。variant 只决定外观，滑块只挡当前入口 |
| `sdk-operation-models` | SDK 操作名与模型绑定 | 已支持 | 页面写 operation，由 env.operations 分发。同一次请求不能同时带 url。列名仍由页面声明，模型驱动字段属后续资源契约 |
| `http-vite-proxy` | HTTP 相对路径与开发代理 | 已支持 | 手写接口继续用相对路径。接入文档给出与 schema 同前缀的 Vite server.proxy。运行时不引入 Vite |
| `admin-session-bootstrap` | 会话闭环与可复制起步工程 | 已支持 | createAppSession 负责登录写会话、未登录回跳、401 只回登录一次和退出清缓存。起步说明含 Pinia、样式与 mount |
| `enterprise-style-designer` | 企业样式设计器 | 已支持 | 演示站从顶栏打开右侧抽屉，编辑主题包、品牌色、深浅色、密度、圆角、壳布局、品牌落点、页脚显隐和侧栏下部区显隐，写回白名单配置并持久化。组件级 themeCss 仍走编辑器 |
| `common-layout-presets` | 常用布局封装 | 已支持 | 应用 layout 支持 side、top、mix；页面 layout 支持列表、表单、详情、工作台、登录等外框。编译结果仍是普通 Schema |

<!-- PRO_CAPABILITY_TABLE_END -->

## 6. Editor 与 AI 交接（§6.2 设计器结构原则已落地验收；AI 交接其余部分待实施）

- 生成入口查询目标构建的组件契约，不维护第二份事件和属性目录。模式显式声明所需组件、字段、动作和适用版本。能力不明、接口缺失、作用域不匹配或权限未确认时返回待绑定项或错误。
- 应用清单沿用 AI 规范 §5.2 的约束，先对齐 LCDP，再决定是否需要新 IR kind。编译前检查页面引用、重复路由、循环依赖、跨页参数、资源修订及业务词包。不得把候选 `UiApplication` 当成现有运行时 API。
- 普通 Schema 是生成后的编辑资产。来源映射、模式版本、生成基线、稳定节点身份另存，不污染兼容字段。升级时比较旧基线、人工当前值和新候选；冲突交给用户选择，禁止整页覆盖。一次接受对应一次撤销。
- 接入 AI 前先校验结构、字段白名单和权限策略，再用隔离数据挂载并回放验收场景。模型只能选择声明过的模式和业务操作；不直接提交请求、不执行任意脚本、不自动写回生产。

**交接样例**：为订单列表增加状态筛选时，先确认 `Order.list` 接受 `status`、字段具有枚举和查询权限，再生成筛选节点、对应业务词条和查询映射。来源记录应能从生成节点定位到 `list.filters` 和 `Order.status`。用户已手改金额列宽时保留该修改；用户也改了同一筛选节点时展示冲突。接受后撤销一次应同时恢复 Schema、词包和绑定，不改其他页面。多页拖拽编排不作为首个参考应用的前置条件。

### 6.1 可视化设计器初版宿主侧适配记录（2026-12-30 初版，已被 §6.2 新原则取代）

本节与上文平台级 `UiApplication` / IR / 三方冲突合并交接边界分开：上文平台级协同与 AI 交接仍属未授权的 Pro-03 / Pro-04 范围，`PRO_CAPABILITY_MANIFEST` 中 `pro-02-03-04-roadmap` 保持 `planned`、`vamis-pro` 保持 `private: true`。本节记录已交付的 `vamis-editor` 设计支持及其包归属：

- **包边界**：`@maxid-open/vamis-editor`（公开开源包）不依赖 `@maxid-open/vamis-pro`（私有包），只提供通用扩展机制——`extraChildCollections`（`EditorManagerConfig` 与 `PluginInterface` 两级，统一驱动 `refreshNodes` 节点索引、预览克隆体 `__editorPath` 标注、占位注入、预览节点 ID 与大纲树）及 `RendererEnv.designMode`。Pro 专属插件、物料模板与示例作为消费方适配器放在宿主侧 `playground/src/editor/pro/`，由 `/editor`（`playground/src/views/EditorView.vue`）挂载 `registerProRenderers()` 并传入 `:plugins` 与 `:extra-child-collections`。
- **路线 A（模板物料 → 普通 Schema）**：物料架「自定义组件」页签的 `Pro 页面模板`（12 种 `pro-page` `layout`）与 `Pro 业务模板`（`ProCrudSpec` CRUD 与三外观登录页）在插入画布前调用纯函数 `compileProPageNode` / `compileProResourceNode` / `compileProLoginNode` 编译为普通原生 Schema。进入设计器深改与落库的真源是普通 Schema，内部组件 100% 走原生面板与拖拽，运行端零 Pro 包依赖。
- **路线 B（原生 `pro-*` 参数与插槽编辑）**：`pro-admin` / `pro-page` / `pro-login` / `pro-resource` 原生节点可直接放入画布，专用插件提供结构化属性/外观面板（不依赖 `vamis` 包 `ComponentContract`，避免反向包依赖）。插槽内的原生 Schema 子节点（含 `pro-admin.pages[i].schema` 普通页面内容、`groups[].body`、`steps[].body`、`items[].content` 等）携带指向原 Pro 树的真实 `__editorPath` 与 `$$id`，可直接在画布点选、拖入、改值与撤销重做；非数组单对象插槽（如 `pro-login.panel`）写入保持单对象形态，不受集合 splice 破坏。
- **A ↔ B 单向桥与混合壳**：`pro-page` / `pro-resource` / `pro-login` 支持「展开为普通 Schema（可撤销）」（上下文菜单与节点悬浮工具栏按钮，替换节点并可 `undo`/`redo`）。推荐混合形态为壳保留原生 `pro-admin`（承载会话/路由/`basePath` 等壳能力），`pages[i].schema` 存普通原生 Schema（A）供画布内直接深改；设计态下点击壳菜单只切换壳内内存位置桥，不改浏览器地址，并提供 `pages` 路由项增删、`schemaApi` 与内联 `schema` 互斥切换。
- **设计态隔离契约**：`RendererEnv.designMode = true` 时，Pro 编译入口剥离 `$$id`/`__editor*` 内部键与画布注入的 `__editorPlaceholder` 占位项，编辑器插件在 `beforeUpdate` 维护布局必填槽位与白名单及 `mode`/`panel`/`body` 互斥；`pro-admin` 使用内存位置桥与内存会话 Storage（不读写真实 `sessionStorage`），不跑登录/首登改密跳转守卫，不发起 `schemaUrl`/`menuApi`/`subjectApi` 拉取（仅含远程源时渲染可读壳骨架占位），临时配置不完整时渲染警告 Schema 而非抛错（非设计态仍抛原始编译错误）；外观配合 `appearanceScope: 'local'` 通过 `display: contents` 局部作用域层作用于画布内壳，不写全局 `document.documentElement`。
- **设计器内部键约定**：`vamis-editor` 的 `JSONPipeIn` 只为根节点、带 `type` 的 Schema 节点与已索引集合键下的元素生成 `$$id`，不再向 `appearance`/`dicts`/`options`/`labels`/`style`/`data` 等普通配置袋注入 `$$id`；面板 `panelChangeValue` 保持精确写入值不额外注入 `$$id`，新增节点子树由对应 Pro 插件在 `beforeUpdate` 内局部补齐。


### 6.2 目标架构原则：Pro = 模板 + 能力，组件结构层次零特殊处理（2026-12-30 定稿方向）

> 本节原则由用户在 2026-12-30 明确拍板，**取代 §6.1 中「设计器把原生 `pro-*` 类型作为黑盒父节点编辑 + 专用插槽路径映射」的路线**。§6.1 对应初版代码仍在工作区未 commit，按本节原则列入 P0 收敛；`PRO_CAPABILITY_MANIFEST` 的 `pro-02-03-04-roadmap` 仍保持 `planned`、`vamis-pro` 仍为 `private: true`。

![Vamis Pro「模板 + 能力 + 积木」设计器与运行时统一架构](../../../playground/public/diagrams/vamis-pro-blocks-architecture.svg)

> 站点引用静态 URL 规则同前：`${import.meta.env.BASE_URL}diagrams/vamis-pro-blocks-architecture.svg`（源文件 `playground/public/diagrams/vamis-pro-blocks-architecture.svg`，自包含纯 SVG 矢量图，无 `foreignObject` 与外部资源）。

#### 1. 一句话模型与四条硬原则

- **定位**：`Vamis` 是积木与画布；`vamis-editor` 是业务人员看真实层次、调样式、配事件并替换积木的工作台；`vamis-pro` 只是**预置模板（Templates）+ 可插拔企业能力（Capabilities）**，不是设计器里的特殊结构层。应用不一定用 Pro，也不只有一种 admin layout。
- **结构零特殊（One Tree）**：Schema 树就是画布渲染树，设计器里只有普通 Schema 积木节点（原生组件节点 + 宿主自定义 Block 节点）。作者态 Schema 不以 `pro-admin`/`pro-page`/`pro-login` 等「内部实时重编译、子树对原树不可见」的类型作为结构父节点。`pro-*` 紧凑运行时类型只保留给接口直发、纯运行端展示、不进设计器拆结构的场景。
- **积木皆可置换**：顶栏、侧栏、菜单、面包屑、卡片、图表、表单、按钮乃至工作流画布、视频矩阵、GIS 地图都是积木；每一块都可删除、替换类型、换位、外包容器、改插槽。
- **模板与能力分离**：
  - **模板**只决定初始积木组合，载体为 `vamis.template/v1`（`params` + `slots` + `schema`）或纯函数模板生成器；实例化为普通 Schema 后插入即分叉、普通 Schema 是唯一真源，后续不被重编译覆盖，升级只走 `evaluateTemplateUpdate` 显式 Diff 或手动「从模板重置」。
  - **能力**只提供运行服务与上下文（登录会话、守卫、首登改密、rememberAccount、路由桥、协议映射、权限规则），由 `createAdminRuntime`（`runtime.ts` 纯 TS 零 Vue）、`env` 扩展点、`provideProExtensions` / `provideProAdminHost` 或**显式可见、原样渲染 `body` 子树的能力容器积木**提供；绝不通过偷换内部子树来承载能力。
- **空白优先（Blank First）**：必须提供不预设业务骨架的空白模板，让非模板业务能从零拼装积木。

#### 2. 空白模板集与非模板业务支撑

| 空白模板 | 实例化出的普通 Schema 骨架 | 适用非模板业务 |
|---|---|---|
| `blank-page` | `{ type: 'page', title: false, body: [] }` | 安防/消防自由分区、业务详情页 |
| `blank-container` | `{ type: 'container', body: [] }` | 嵌入宿主已有壳、局部自由组合 |
| `blank-cockpit` | 全屏 `container`（`height: 100%`、`cssVars` 深色变量）+ 可选 `grid` 骨架 | 驾驶舱/数据大屏（无 admin 侧栏与面包屑） |
| `blank-app-shell` | 干净 `app`（`pages: []`）或「顶栏积木 + 侧栏导航积木 + 内容容器积木」普通组合 | 非 admin 风格壳、自定义门户壳 |
| `blank-workspace` | 普通工具栏容器 + 主工作区容器（预留核心 Block 位置）+ 属性抽屉/侧栏位 | 工作流设计器、组态/表单设计器 |

![非模板业务组装：空白模板 + 原生积木 + 自定义 Block](../../../playground/public/diagrams/vamis-pro-non-template-assembly.svg)

非模板业务里的专用画布/组件（流程图、视频矩阵、GIS 点位图）由宿主以 `defineVamisBlock` 封装为自定义 Block，在 Schema 中就是一个普通 `{ type, props, name? }` 节点（宿主构建期静态 import 组件，禁止从 JSON 动态 `import` 路径）；节点联动通过标准 `onEvent` / 动作流（`setValue`/`reload`/`doAction` 调用 Block `actions`）完成。

**关键缺口与通用传动轴**：当前 `BlockContract`（`propsSchema`/`slots`/`events`/`actions`）在 `vamis-editor` 生产代码引用为 0，且 `VamisEditor` 画布 `<VamisRoot>` 未透传 `:renderers` 局部积木表（仅传了 `env`）。落地一根通用桥接器把任意 `BlockContract` 自动转成编辑器物料（默认 `props`）、属性面板（`paramsToFormSchema` 转换 `propsSchema`）、插槽区域（`slots` → `regions` + `acceptTypes`）、事件与动作列表（`events`/`actions`），并给编辑器透传 `:renderers`（同时支持 `env.rendererResolver`），即可让任何宿主业务积木与 Vamis 原生积木同权编辑。

#### 3. 运行时统一外观样式契约

现状 4 条样式入口分散（`ThemeChrome` 管 `pack/dark/density`、`appAppearance` 只认 `app.viewport` 根、 `themeTokens` 仅 `VamisRoot` 合成、`cssVars` 为单节点局部；`themeCss`/`wrapperCustomStyle` 全局管道未收口）。统一为：

- 一个纯数据契约 `RuntimeAppearanceConfig`：`pack`、`theme`（token 包名）、`dark`、`density`、`chromeRadius`、`brandColor`（派生 1–10 色阶）、`cssVars`。
- 一个 core 纯函数执行引擎 `applyRuntimeAppearance(target, config)`：统一写 `data-theme`/`data-accent`/`data-density`/`.dark`/`data-vamis-radius`、`--colors-brand-*` 与 `cssVars`；`themeCss` 等样式块统一做实例级 `<style>` 注入与卸载清理。
- 三层作用域（优先级由低到高）：① 应用实例默认外观（取消 `type === 'app'` 限制，任意根积木 `schema.appearance` 或 `VamisRoot` `appearance` prop 均可配；`appearanceScope: 'local' | 'document'`，默认 `local` 只写当前实例根；`namespace` 隔离偏好持久化键）；② 实例级动态 `setAppearance(partial)` 运行时受控切换；③ 单积木局部 `cssVars`/`className`/`style` 覆写。
- `pro-admin` 收敛为这套统一外观的消费方之一，不再维护私有主题同步实现；设计器画布同样走 `appearanceScope: 'local'`，画布所见即运行时主题。

#### 4. 对 2026-12-30 初版工作区代码的收敛原则与实施批次

- **撤掉（结构特殊处理部分）**：4 个原生 `pro-*` 编辑器节点插件（`ProAdminPlugin`/`ProPagePlugin`/`ProLoginPlugin`/`ProResourcePlugin`）及其专用面板/插槽寻址归一逻辑、`proExtraChildCollections` 中针对 `pro-*` 内部键的映射、为黑盒 `pro-admin` 画布特设的守卫跳过/内存位置桥与 `RendererEnv.designMode` 旗标（预览跳转本由宿主画布 `env` 统一约束）。
- **保留转正**：Pro 布局/CRUD/登录的默认参数与纯函数生成能力（收编为标准模板物料）、通用 `extraChildCollections`（供自定义 Block `slots` 插槽索引用）、`appearanceScope: 'local'` 局部外观作用域；`brandScaleVars` 的 SDK `proCore` 桥补齐继续保留（纯运行时合法增量）。
- **实施批次（每步独立过门禁与浏览器实测）**：
  - `P0`：设计器内撤销 4 个 `pro-*` 黑盒节点插件与 `designMode` 特判；`VamisEditor` 支持透传 `:renderers`。
  - `P1`：5 种空白模板物料 + Pro 布局/CRUD/登录/壳全部改为标准模板物料（可选 `params` 参数表单，实例化为普通 Schema 插入）。
  - `P2`：`BlockContract` → 设计器通用桥与 `:renderers` 画布闭环，配 3 个虚构通用示例 Block（工作流画布、驾驶舱地图、安防视频矩阵）在空白模板下拼装与事件联动的端到端测试。
  - `P3`：core 落地 `RuntimeAppearanceConfig` / `applyRuntimeAppearance` / `setAppearance` 与三层作用域，收敛 `pro-admin` 外观并收口 `themeCss`/`wrapperCustomStyle` 实例级管道。


## 7. 分阶段验收

> 执行进度与逐项验收 checklist 真源：[Vamis Pro 执行计划与验收清单](../plans/2026-12-26-vamis-pro-execution-plan.md)。本节定义各阶段目标与口径；具体执行到哪一刀、checklist 勾选与证据在计划文档中维护。
>
> 后续通用能力与认证模板扩展（**已定稿并批准持久自动推进**，不改变上方 Pro-01 已完成状态）：见[通用动作流与数据变换扩展设计规范](2026-12-26-vamis-generic-flow-and-crypto-design.md)与[执行计划 §9.5～§9.6](../plans/2026-12-26-vamis-pro-execution-plan.md)。

1. **Pro-00 骨架（已实现）**：私有模块通过类型和包边界检查；订单模板可序列化，SDK 还原后能按订单号查询、打开第二行详情且不额外请求。设备列表复用同一模式。没有新增 renderer、站点入口或正式发布物。证据：[编译测试](../../../packages/vamis-pro/__tests__/pro.test.ts)、[SDK 订单测试](../../../packages/vamis-sdk/__tests__/pro-order-ui.test.ts)。
2. **Pro-01 参考应用（已完成）**：先验证导航和请求边界，再交付可启动的订单中心、隔离数据与审核写操作。§7.1 `01a`、`01b`、`01c` 审核写与阶段出口（脱离 `@maxid-open/vamis-pro` 与模型服务配置，仅 `VamisRoot` 与仅 `vamis.embed` 重挂序列化 JSON 跑通只读+审核）均已实现并通过验收，证据与清单见[执行计划](../plans/2026-12-26-vamis-pro-execution-plan.md) §8 与[纯运行端验收测试](../../../packages/vamis-sdk/__tests__/pro-order-center-runtime-only.test.ts)；公开 npm 安装验收仍归 Pro-04。
3. **Pro-02 模式复用**：第二个业务接入，验证新增资源不改模式内部；补资源契约、业务词包、版本和写操作测试，对齐 AI-02。
4. **Pro-03 多页与编辑**：应用清单、跨页校验、权限投影、Editor 保真、升级冲突和撤销，对齐 AI-03/04。用 A/B 组件版本夹具验证新增能力可发现、旧页面仍可运行。
5. **Pro-04 AI 与发布评估**：同一业务需求分别从模板、Editor 与 AI 进入，输出可检查、可交接；移除模型服务和 Pro 后仍可独立运行。只有复用边界稳定、消费者构建和版本兼容验证通过，才评估公开发布。

### 7.1 Pro-01 实施顺序与退出条件

**01a 导航与离开保护（core / App / CRUD）**——**已实现并通过验收（2026-12-26）**。已在 [App 路由测试](../../../packages/vamis-sdk/__tests__/app-routing-ui.test.ts) 旁新建 [`app-pro-navigation-ui.test.ts`](../../../packages/vamis-sdk/__tests__/app-pro-navigation-ui.test.ts) 与 [`app-location.test.ts`](../../../packages/vamis-core/__tests__/app-location.test.ts) 先红后绿，保留原有无 hash 首页、隐藏页可路由、重定向和 `_replace=1` 行为（`app-routing-ui.test.ts` 全过）；另用 Playwright Chromium 在随机端口跑通真实浏览器深链与取消回退后的前进/后退（`history.length` 不变、单次确认）。身份分区缓存与 `API-01` 仍归下方 01b，多页签页签守卫归 Pro-03。

- `NAV-01` 从 `/index.html?lang=en#/orders?status=pending&page=2` 打开，首个列表请求携带正确筛选与页码且只发一次。进详情后返回，列表恢复第 2 页；外层 `lang` 不变、不进入请求。宿主路由版本执行相同流程，嵌入实例不另写 hash。
- `NAV-02` 编辑未保存时分别点菜单、面包屑、同窗外链和浏览器后退；取消保持草稿且目标请求为零，确认只切换一次。连续点击、重定向、`popstate` 与 `hashchange` 同时触发不得重复确认。真实浏览器验证撤销回退后仍可继续前进/后退。
- `NAV-03` 从 `/orders/1` 快速跳到 `/orders/2`，延迟第一个远程 Schema 响应，最终只见订单 2。刷新当前 Schema 时请求次数加一，菜单请求不变；仅翻页不重新请求 Schema。含参数祖先链接不得保留字面量 `:id`；不同页同名 `$ref` 不串用。

**01b 隔离数据与只读应用（模板 / 参考宿主）**——**已实现并通过验收（2026-12-26）**：`createOrderCenterApp` 参考模板与 `createOrderCenterMock` 纯内存隔离 Mock 已交付；`API-01`（`createProtocolFetcher` + CRUD 失败非空态）、`ACL-01`（分区缓存与两阶段重置）、App 可选外壳 `collapsibleSidebar`（默认关闭保持原 App DOM，开启后支持桌面侧栏折叠与移动抽屉，Esc/点选关闭焦点回触发按钮）及双语/深浅色/1440 与 375/键盘/双入口在 happy-dom 与生产包真实 Chromium 验收通过。固定至少两页订单和两个不同权限的身份；可控制响应延时与错误，不连接生产。工作台、列表和详情通过 Vue、SDK 两种入口运行；分别验证侧栏折叠、移动抽屉、键盘焦点、双语、深浅色和窄屏。至少保留一份可复现的导出 JSON、请求记录及视口验证结果。

- `API-01` 逐项回放正常列表、空数组、未映射业务码、错误总数、500 HTML、401 空体和 403。只有合法空数组展示空态。两个并发请求遇到 401 最多续期一次，失败只跳登录一次。
- `ACL-01` 无权用户直接打开详情、通过重定向进入或在菜单更新后失权，均不得继续显示旧内容。切换用户后请求相同 URL，不能复用前一身份的响应；旧请求迟到不覆盖新页面。

**01c 审核写操作（业务模板 / 宿主）**——**`Order.approve` 已实现并通过验收（2026-12-26）**：在 01a、01b 之后开放唯一审核写操作 `Order.approve`（通用创建/字段编辑表单不在本刀范围）。`createOrderCenterApp({ enableApprove: true })` 显式开启审核按钮、审核原因确认弹层与 `status` 枚举 `select` 筛选（默认 `enableApprove: false` 的只读模板输出保持兼容不变）；`createOrderCenterMock({ enableApprove: true })` 只绑定 `POST /api/orders/{id}/approve` 并对非 admin 身份强制 403、非 `pending` 状态与 `version` 版本不匹配返回冲突。`WRITE-01` 已在 [`order-write.test.ts`](../../../packages/vamis-pro/__tests__/order-write.test.ts) 与 [`pro-order-center-write-ui.test.ts`](../../../packages/vamis-sdk/__tests__/pro-order-center-write-ui.test.ts)（SDK `vamis.embed` 与 Vue `VamisRoot` 双入口 `it.each` 各 9 项）验证两条不同主键只操作目标行、行主键非页面 `id`、取消零请求、连点一次提交与在途禁用、成功保留筛选与空页回退、失败保留输入与单次通知、超时/网络中断无自动重放、并发冲突保留输入提示重新加载，并在真实 Chromium 生产包 20/20 通过；未声明权限或写操作时编译期抛 `ProCompileError`。

### 7.2 可选多页签与外部分发的独立门槛

- **页签（Pro-03）**：同一模板不同主键共用相同组件 ID，验证只刷新目标实例。循环打开和关闭 50 次，包含切换、批量取消关闭、超限淘汰、撤权及卸载。记录同一起始页面下的 Scope、注册表、Pinia 节点、监听器和轮询数量；关闭后回到基线，迟到请求不回写。不能只凭页面消失或一次内存读数判定通过。
- **构建（Pro-04）**：当前 [Pro](../../../packages/vamis-pro/package.json) 为私有源码入口，[Vamis](../../../packages/vamis/package.json) 和 [UI](../../../packages/vamis-ui/package.json) 也导出源码；[UI 样式](../../../packages/vamis-ui/src/styles.css) 引入 Tailwind，[SDK 入口](../../../packages/vamis-sdk/src/style.css) 另有显式 `@source`。仓库中可见的工具类不能证明安装到 `node_modules` 后仍会生成。这是分发风险，不是已复现的外部故障。
- **独立消费验收**：在仓库外空目录安装实际打包产物，禁用工作区别名和源码扫描。生成模块提供 ESM 和声明文件，纯生成不加载 Vue、CSS 或渲染器。Vue 运行端提供编译后的入口、类型和完整预编译 CSS，不要求消费者配置 Tailwind 扫描；另用空 HTML 只加载 SDK 与 `sdk.css` 挂载同一 JSON。检查桌面双栏、窄屏、图标字体、主题、Vue 单实例、资源 404 和非预期的 Monaco/ECharts 首屏依赖。任一入口未通过，继续私有使用，不承诺公开安装。

## 8. 企业应用契约（2026-12-27）

以可直接启动的后台为验收对象：从无会话访问订单深链，经任一已配置的登录入口回到订单，能切换导航、查询、退出。演示工程与新工程共用编译入口，演示数据、角色切换与故障注入不进生成包。能力状态看[执行计划 §9.7](../plans/2026-12-26-vamis-pro-execution-plan.md)。§9.7 已按新入口实测；旧模板测试不能代替这项验收。

### 8.1 单一入口

作者入口只保留 `createAdminApp`。Vue 的 `createApp` 继续给宿主挂载用，Pro 不另导出同名函数，也不注册 `pro-app` / `pro-layout`。

`createAdminApp` 接收一份 schema 形态配置：`brandName`、`mode`（`admin` 或 `embed`）、`layout`（`side` / `top` / `mix`）、`logo`、`collapsibleSidebar`、`pages`，以及企业样式设计器写回的应用级样式配置。页面用 `schema.mode` 选择业务参数，用 `schema.layout` 选择页面外框；未选中的 mode 或 layout 不要求它的字段。TypeScript 类型描述这些字段，不再把工厂函数签名当作产品 API。

`mode: admin`（默认）输出普通 `app`，显式 `viewport: true` 开启整屏布局；普通 App 未设置该字段时，保留文档与嵌入场景的原始盒模型。`mode: embed` 只接受一个内嵌叶页，直接返回该页 Schema，拒绝多页、分组或远程页，避免静默丢页、接管 URL 或污染宿主主题。两种输出均可 JSON 往返后由 `VamisRoot` 或 `vamis.embed` 挂载。Pinia、宿主 SDK 客户端、会话和 `mount` 留在起步工程，不能出现在 Schema 中。

路由分组用 `label + children`，叶页用 `label + url + (schema | schemaApi)`；地址为应用内绝对路径，参数段 `:id` 只参与匹配，不进菜单。跨组检查重复路径（参数名不同、形状相同也冲突），全树只允许一个 `isDefaultPage`（未命中时的 404）。`visible: false` 只隐藏菜单，不能替代授权检查。旧两参数调用继续按 v1 校验静态路径，不隐式升级成全屏应用。

Pro 应用的作者入口样式是 `@maxid-open/vamis-pro/styles.css`。这份样式引入 `@maxid-open/vamis-ui/styles.css`，再补后台壳自己的规则；渲染器默认皮肤仍只在 `vamis-ui` 维护，Pro 不复制第二份。直接挂普通 Schema、不经过 Pro 起步工程时，仍引入 `@maxid-open/vamis-ui/styles.css` 或 SDK 的 `sdk.css`。`@maxid-open/vamis-pro` 已导出 `./styles.css`，内容是引入 UI 皮肤并补登录壳规则，不复制渲染器皮肤。起步文档引用该入口。§9.7 验收后，对应能力已改为「已支持」。

显式 `type` 的页面是原生 Schema，保留原本的 `form.mode`、`crud.mode` 等语义；仅在无 `type` 时解释 Pro 的 `mode` 与 `layout`。配置是纯 JSON，错误通过 `ProCompileError.code/path` 指向输入节点，生成结果不共享可变引用。既有模板导出只作兼容，避免打断 v1 订单配方和已有调用方。

### 8.2 页面 mode

- 应用：`mode: admin` 输出铺满视口的后台壳；`mode: embed` 只输出页面，不重复宿主导航。外壳形态由 `layout` 选择，见 §8.6。
- 登录页各自独立：`/login` 用 `mode: password`，`/login/sms` 用 `mode: sms`，`/login/sso` 用 `mode: sso`，`/login/verify` 用 `mode: verify`。`layout: login`，`variant` 只选外观（`center` / `split` / `background`），与登录方式分开。滑块只挡住当前入口的提交。登录页 `bare: true`、`visible: false`。
- 资源页：`mode: resource`。列表、详情和已开启的写操作写在同一份 schema 里。页面外框默认 `layout: list`，详情可用抽屉或 `layout: detail`。通用创建、编辑、删除仍归 Pro-02；在那之前只开放已绑定的操作。

### 8.3 请求：HTTP 与 SDK 只走一条

一次请求只选一种绑定。

**HTTP**：页面写相对路径，例如 `api: '/api/orders'`。`defaultFetcher` 按当前源解析相对 URL，开发时由宿主 `vite.config.ts` 的 `server.proxy` 用同一前缀转发；生产网关沿用该前缀。绝对 URL 不走代理。运行时不引入 Vite。`createProtocolFetcher` 的 `transport` 只替换传输，不改变页面上的路径声明。

**SDK**：SDK 已经封装调用并带有模型实体时，页面写 `operation`，例如 `orders.list`、`auth.login`，列名和表单字段取自该模型。宿主在启动时把 SDK 客户端交给应用；`@maxid-open/vamis-core` 按操作名调用对应方法，把返回的实体收成 `{ status, msg, data }`，并转发 `AbortSignal`。第三方 SDK 不进入 core。写了 `operation` 的请求不再读取 `url`。`SchemaApi` 已把 URL 与操作名做成互斥联合，core 按 `env.operations` 的完整操作名分发，并转发 `AbortSignal`。未登记或混用 `url` 时失败，不退回 HTTP。

模型留在宿主边界。Schema 只选择要展示和提交的字段名，不把 SDK 的类写进页面。`env.operations` 以完整操作名显式登记适配函数，不按点路径反射遍历客户端。未注册操作或混用 `url` 一律失败，不退回网络请求；HTTP 和 operation 共用参数映射、响应归一化与失效取消。

### 8.4 会话与起步工程

起步说明要能直接复制运行，对齐现有 Vamis 快速开始的完整度：依赖、Pinia、`import '@maxid-open/vamis-pro/styles.css'`、`createAdminApp`、`mount`。HTTP 模式附带代理配置；SDK 模式附带操作绑定。

起步工程显式声明允许匿名访问的路由、登录成功接口、默认首页与退出方式。首次挂载前即执行守卫；跳转目标只接受应用内非登录路径，切换登录方式保留原深链。只消费匹配的成功响应并投影必要会话字段，不存表单、密码或动态口令。复用 `createProtocolFetcher` 处理并发 401；退出即使服务端失败也清本地身份、在途请求与缓存。生产身份和权限以后端为准；演示站的角色参数、Mock 控制和文档导航不属于起步工程。

### 8.5 企业样式设计器

Pro 提供企业样式设计器，用来改整套后台的样子，不替代编辑器里按组件改 `themeCss` 的外观面板。

设计器编辑一份应用级样式配置，字段与现有主题机制对齐：

- 主题包：云舍、仿 AntD、ang、翠绿、琥珀、金色，对应现有 `html[data-theme]`
- 浅色 / 深色
- 密度：紧凑 / 舒适，对应 `data-density`
- 品牌色：覆盖 `--primary` 及其色阶别名，组件选择器继续只 `var()`
- 壳圆角：沿用全局 chrome 圆角开关，不给单个页面再加 `rounded`
- 壳布局：`side` / `top` / `mix`，以及品牌落点 `header` / `aside`、面包屑落点 `main` / `header`、侧栏深色、页脚显隐、侧栏下部区显隐、顶栏、侧栏宽度、折叠。预览对象是后台壳、登录页和 §8.6 的页面外框

设计器的产出写回 `createAdminApp` 配置，由编译结果带到 `app` Schema。运行时按这份配置换 token，不另做一套选择器，也不在 Pro 包里复制 `vamis-ui` 的渲染器皮肤。`@maxid-open/vamis-pro/styles.css` 负责引入运行时皮肤并承接壳的默认规则；设计器改的是 token 和壳配置。

`appearance` 只接收 `theme`、`dark`、`density`、`chromeRadius`、`brandColor`，导航布局、品牌落点、面包屑落点、侧栏深色、页脚显隐、侧栏下部区显隐和尺寸仍用顶层字段。设计器可以用表单控件改这些字段，并允许导入、导出同一份 JSON 子集；不写入路由、操作或身份信息。预览用当前实际页面：已登录时是后台壳和业务页，未登录时是登录页。文档站宿主把演示控制做成顶部浮层，默认收起且不占后台高度；页顶常驻提示，点此或移到顶部才展开。演示控制默认左右居中。样式设计是企业后台能力，从顶栏「样式设计」打开右侧抽屉，不放进演示控制条。后台页脚默认隐藏，显示后内容默认左右居中。侧栏下部功能区默认隐藏，打开后才显示用户卡片与退出。1440px、375px 下分别验收；切换主题不能重新提交表单。退出全屏应用时恢复宿主主题，序列化后的 Schema 不依赖设计器。宿主若把应用嵌在非全屏区域，必须把可用高度传到渲染根，`--app-viewport-height: 100%` 才能铺满。

### 8.6 常用布局

Pro 封装常用布局，作者只写 `layout` 和配套参数。不注册 `pro-layout`，不另做一套 Vue 布局组件。`createAdminApp` 把布局编译成现有 `app`、`page`、`flex`、`grid`、`panel`、`container` Schema。序列化后仍由 `VamisRoot` 或 `vamis.embed` 挂载。

应用外壳 `layout`：

- `side`：默认。`brandPlacement` 默认 `header`，品牌在顶栏；写成 `aside` 时品牌进独立的侧栏品牌区，桌面侧栏铺满壳高度，顶栏只占右侧。顶栏放搜索、通知、主题和账号。`asideHeader` 放工作区切换，与品牌区分开。侧栏下部功能区默认隐藏，`showAsideFooter: true` 时才放用户卡片与退出。左侧分组菜单支持带子菜单，默认展开；桌面侧栏收缩后子菜单以右侧浮动层打开。内容区占满剩余视口。`breadcrumbPlacement` 默认 `main`，面包屑在内容区，桌面折叠仍用侧栏圆形按钮；写成 `header` 时面包屑进顶栏，折叠钮改挂顶栏，用传统菜单折叠图标分隔品牌区和面包屑。`asideDark: true` 时侧栏单独走深色。窄屏仍是抽屉。
- `top`：菜单放在顶栏，内容区铺满下方。没有侧栏，品牌留在顶栏。
- `mix`：顶栏放一级菜单，侧栏放当前一级下的子菜单。品牌落点同 `side`。
- 登录、回调、独立结果页不走上述外壳，页面 `bare: true`。`mode: embed` 不输出应用外壳。

页面外框 `schema.layout`：

- `page`：标题、说明、主操作和内容区。
- `list`：查询区、工具栏、表格或卡片列表、分页。
- `form`：分组表单、底栏提交与取消。短表单仍可放进抽屉或弹框。
- `detail`：只读字段、关联列表和返回。
- `dashboard`：指标卡与图表分区。
- `split`：左右分栏，左侧主列表或树，右侧详情。
- `tree-table`：左树右表。
- `wizard`：分步表单。
- `settings`：左侧设置导航，右侧当前设置页。
- `profile`：资料与改密。
- `login`：登录外框，外观由 `variant` 选择。
- `result`：成功、失败、警告、信息。
- `exception`：403、404、500。

`layout` 只决定外框和槽位。列表列、表单字段、接口或 `operation` 仍由页面 `mode` 提供。未写 `layout` 时，后台页默认 `page`，资源页默认 `list`，登录页默认 `login`。

`App` 在显式 `layout` 或 `viewport` 时渲染 `side`、`top`、`mix`；未声明时保持旧壳。Pro 只按配置生成对应 Schema。登录三外观、个人中心、异常页和结果页仍保留函数导出，供旧调用使用；新配置通过页面 `mode` 与 `layout` 进入同一套编译。演示页可以继续提交已有原生 Schema，原生 `type` 优先于 Pro 的 `mode` / `layout`。

### 8.7 对照竞品仍缺、且不在 §9.7 首批的项

下列能力继续按原阶段推进，不塞进企业入口的第一批：

- 通用创建、编辑、删除与批量操作：Pro-02。
- 一个模型同时服务列表、表单、详情的字段契约：Pro-02 在第二个资源验证复用之后再抽。`split`、`tree-table`、`wizard`、`dashboard` 的外框先由 §8.6 提供；模型驱动的列和表单仍随 Pro-02。
- 多页签、页面保活、全局搜索、通知中心：Pro-03。
- 顶栏语言切换：样式设计器先覆盖主题、密度和壳布局；运行中的语言切换仍随现有 i18n 入口，不单开一套 Pro 语言面板。
- OpenAPI 或业务 SDK 生成列和表单：公开分发前的生成能力，归 Pro-04 评估。
- 独立的权限配置面（菜单、路由、按钮共用一份权限结果）：§9.7 先接上会话和受保护页；完整 `access` 配置随 Pro-02 的资源契约一起做。
- OAuth2 / OIDC 换证客户端：保持规划中。§9.7 的 SSO 入口只负责跳转与回调页，不内置厂商 SDK。

### 8.8 通用响应信封映射、异步菜单与菜单转场扩展（2026-12-29 增量）

`pro-admin` 在保持**后端无关**的前提下新增四个纯 JSON 通用配置字段（均不含特定后端固定格式或业务字段名硬编码）：

- `apiEnvelope`（`ApiEnvelopeConfig`）：声明响应信封的字段映射（`codeField`/`successCode`/`successField`/`successValue`/`msgField`/`dataField`）。`pro-admin` 默认协议会话将其合并进 `protocol.defaultService` 由 `createProtocolFetcher` 一次解包输出标准 `{status:0,msg,data}`（显式 `protocol.defaultService` 字段优先）；宿主裸 fetcher 模式下由 `requestApi` 的 `env.apiEnvelope`/`api.envelope` 处理。`vamis-core` 仅提供通用映射机制，默认无配置时仍是 Amis `status:0` 原行为，后端无需为 Vamis 改信封。
- `menuApi` / `menuOptions`：异步菜单接口与菜单元数据映射（`format: 'pages' | 'tree'`、`dataPath`、`pageSchemaApi` 模板）。接口只下发菜单元数据，页面项编译出 `schemaApi` 由内层 `app` 按需异步加载页面 Schema；会话 token 变化自动重拉菜单，本地登录/bare 页始终可编译。菜单图标由后端随菜单元数据下发：支持完整类名（如 `fa fa-cog`、`iconfont icon-xxx`，经底座 `resolveIcon` 落 `<i>`）、含 `.` 的图片 URL（落 `<img>`）与 `<svg>` 内联源码（兼容保留，生产菜单推荐类名或 URL 而非大段 SVG 源码）；`iconField`（支持点路径）指定图标字段，`iconMap` 把业务图标枚举 key（如 `icon-project`）映射为类名或 URL（空串隐藏图标），未命中原样透传，场景头图标同样取编译后映射值。
- `menuTransition`：菜单转场模式。触发条件是可配置的公式表达式 `condition`（默认值 `extend.type == "3"` 仅是可覆盖默认表达式，`extend.type` 属于业务数据字段而非底座契约字段），按钮节点由 `buttonCondition` 过滤；场景标题 `titleExpr`、返回行为 `backMode`（`'root'` 默认 / `'parent'` 弹栈）、返回文案词包 key 均可配。转场状态在 `pro-admin` 内由当前路由派生（刷新/深链自动恢复），内层 `app` 只接收通用 `pages` 投影、`hideInMenu` 通用菜单提升与通用 `asideHeader` 槽。
- 登出配置与 `proLogout` 壳动作：登出由 `logoutUrl`（登出 POST 接口，失败也清本地会话）、`loginRoutes`（登出后回第一个登录路由并与 `basePath` 拼接）、`storageKey` 等会话配置控制，顶栏用户菜单/退出入口本身由通用 `header` 槽以纯 Schema 声明（后端壳接口或宿主配置均可下发）。`pro-admin` 内聚壳动作 `PRO_LOGOUT_ACTION`（`'proLogout'`）：Schema 写 `{ type: 'button', actionType: 'proLogout' }` 即走与 `useProSession().logout()` 相同的内聚登出链路，无需宿主额外写 JS handler；宿主扩展钩子 `hooks.onLogout`、`provideProAdminHost({ logout })` 与 `ProLogin` 的 `panel`/`data` 初值预填保持兼容。

纯函数实现位于 `packages/vamis-pro/src/transition/menu-transition.ts` 与 `src/envelope.ts`，实施与验收记录见[实施计划](../plans/2026-12-29-vamis-pro-menu-transition-and-async-schema-plan.md)。生产级演示见 `/pro/scene-demo`（三段式异步低码菜单/Schema + 转场）与 `/pro/demo` 菜单权限管理（权限树与左侧导航同源、授权真实驱动左侧菜单与 403）。
