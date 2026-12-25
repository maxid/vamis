# 基于 App 组件实现类 Ant Design Pro 后台 UI 库的可行性评估

> 日期：2026-12-26
> 状态：可行性评估 / 草案（未立项，非主线任务承诺）
> 评估对象：Vamis `type: 'app'`（App 多页应用渲染器）及其上下游内核、渲染器、样式与编辑器生态
> 路径约定：未特别说明的文件路径均相对本仓库根目录；`../amis/...` 指本地同级 Amis 6.13.0 参照仓。
> 进度口径：组件百分比引用 `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` 与 `CONTEXT.md`（2026-12-25 复核口径），「已注册 ≠ 语义完成」。

---

## 1. 一页结论

**可行，但不建议“直接在现有 `App.vue` 上堆功能长成 Ant Design Pro”。**

更合理的路线是：

- **保留 `app` 对 Amis 的兼容定位**，复用它的路由/页面树纯函数和 `schemaApi` 能力；
- **另建独立的 Pro 层包**（如 `@maxid-open/vamis-pro`）承载 ProLayout、多页签、权限、统一请求层与主题设置；
- **ProTable 和 ProForm 优先做成“Schema 编译器 / 预设”**，编译成 Amis 原生 `crud` / `form` schema，而不是重写运行时。

分目标场景的可行性判断：

| 目标场景 | 可行性 | 说明 |
|---|---|---|
| 纯 JSON / JS SDK 交付完整后台（无宿主路由，`vamis.embed` 一挂即用） | **高** | App 自带的 hash 路由、`api` 拉菜单、`schemaApi` 拉页面正好匹配该场景，补齐外壳和基建即可 |
| 作为 Vue 3 组件库嵌入已有后台工程（宿主已有 vue-router、登录、权限） | **中高** | 若把 App 的路由中心硬塞进去会与宿主 `vue-router` 冲突；应以 Vue 组件壳 + 新 `pro-*` 渲染器 type 为主，路由交给宿主 |

核心判断依据：

- **Amis 的 `crud` 和 `form` 本身就是低代码世界的 ProTable 和 ProForm。** ProTable 的“搜索表单 + 工具栏 + 列设置 + 分页 + 批量操作 + 行内编辑”，在 Amis 里本来就是声明式 `crud` schema。
- 真正难的是**布局外壳、路由协议一致性、权限与认证体系、多页签缓存、统一请求层和工程分发成熟度**。
- 当前 `App.vue` 距离“生产级后台宿主”还有不少代码级硬伤（见第 4 节）；npm 产物构建与 Tailwind 内容扫描也存在独立发包阻塞（见第 5 节）。

---

## 2. Ant Design Pro 能力拆解

Ant Design Pro 实际上是两层东西的合体：

1. **`@ant-design/pro-components` 组件层**：ProLayout、PageContainer、ProTable、ProForm、ProField 等。
2. **Umi Max 工程与运行时层**：路由与菜单生成、`access.ts` 权限模型、`request` 拦截器（token / 401 / 错误码）、多页签与页面缓存、国际化、主题设置、脚手架与代码生成。

映射到 Vamis 时，必须区分“组件层糖衣”和“运行时工程能力”：前者大半已被 Amis Schema 声明式能力覆盖，后者才是本评估的主要工作量与风险所在。

---

## 3. 能力对照：Vamis 现有家底 vs Pro 需求

| Pro 模块 | Vamis 家底 | 复用度 | 主要缺口 |
|---|---|---|---|
| **ProTable** | `table` **95%**、`crud` **80%**、`table2` **86%** | **高** | `crud` 缺 `autoGenerateFilter`、列拖拽排序、列头 `searchable`/`filterable`（`CONTEXT.md:917`）；`itemActions` 悬浮行操作未接（`CONTEXT.md:912`）；CRUD 手写单元格未复用 Table 的架构债（`CONTEXT.md:916`，`packages/vamis/src/renderers/CRUD.vue` 已约 80KB） |
| **ProForm** | `form` **95%**、`dialog` **100%**、`drawer` **95%**、`wizard` 已有 | **高** | `visibleOn`/`requiredOn`/`disabledOn`、`source`、`validateApi`、`autoFill`、`affixFooter` 已接；缺 ProForm 自适应栅格依赖的 `mode: flex` + `colSize`（`CONTEXT.md:911`，现有 `columnCount` 可覆盖部分场景） |
| **PageContainer** | `page` **100%（已完成）** | **高** | `title`/`subTitle`/`toolbar`/`aside`/`asideResizor` 已有；缺带返回、tags、extra、ghost 模式、吸底 footer 的统一 Pro 页头预设，薄封装即可 |
| **ProLayout** | `app` **85%**（TODO 优先级 **P2 第 154 名**）；`nav` **95%** | **中（纯函数高、外壳低）** | 现有 App 壳只是卡片式双栏 grid；菜单没用 `Nav`，缺折叠、徽标、手风琴、移动端抽屉、全屏独立滚动（详见第 4 节） |
| **多页签 / KeepAlive** | `tabs` **100%**，有 `mountOnEnter`/`unmountOnExit` 和 `v-show` 保活（`packages/vamis/src/renderers/Tabs.vue:72,73,843`） | **中低** | App 切路由强制销毁页面；多页签与路由/params/query 的双向同步、关闭策略、Scope 销毁清理都需新建 |
| **Access 权限 / 认证** | 组件级 `visibleOn`/`hiddenOn`/`disabledOn`（`packages/vamis-core/src/SchemaRenderer.vue` 已消费） | **低（需自建）** | 无权限模型、无路由守卫、无 401/403/登录跳转约定；App 菜单不评估 `visibleOn` |
| **主题 / 设置** | 多套色阶 token、`.dark`、`[data-density="compact"]`（`packages/vamis-ui/src/styles.css:1026`）、`registerTheme`、`chromeRadius` | **高** | 默认视觉是 **shadcn-vue / cxd 转写风**，不是 Ant Design 像素风；`themeCss` 全局管道仍有已知余项（`CONTEXT.md:900`） |
| **可视化编辑器搭 App** | 编辑器整体 **80%** | **低** | `packages/vamis-editor/src` 内没有 `'app'` 专用插件（113 项物料无多页路由树/页面切换编排），只有通用回退属性面板（`packages/vamis-editor/src/builtins.ts` 的 `panelFor`） |

---

## 4. 现有 `App.vue` 深度体检

`App.vue`（`packages/vamis/src/renderers/layout/App.vue`）85% 的进度指“对齐 Amis 6.13 `app` 的主路径契约”，离生产级 ProLayout 还有明显距离。

### 4.1 外壳与菜单简化，欠 Amis 原版壳能力

对比 Amis 原版：`App.tsx` 用 `Layout` + `AsideNav`，具备 `folded` 侧栏折叠、`offScreen` 移动端抽屉、`brandBar` / `headerBar` 分离、`badge` 徽标模板、`document.title` 同步（见 `../amis/packages/amis/src/renderers/App.tsx:339-373`、`../amis/packages/amis-core/src/store/app.ts:71-77,197`）。

Vamis 当前实现：

- **根节点是带边框圆角的卡片**：`w-full ... rounded-lg border`（`App.vue:469`），不是全屏 `h-screen` 独立滚动后台壳。
- **侧栏写死两列 grid**：`lg:grid-cols-[13rem_minmax(0,1fr)]`（`App.vue:478`），窄屏直接把菜单平铺在内容上方，没有折叠和抽屉。
- **菜单是拍平列表**：用 `appFlat` 把树拍平成 `<p>` 分组标题 + `<button>` 列表（`App.vue:481-501`、`packages/vamis-core/src/utils/app.ts:148-160`），没有子菜单展开/收起、父级高亮、徽标、手风琴。
- **菜单可见性只看静态布尔**：`appRoutes` 只判断 `page.visible === false`（`app.ts:68,97`），没有像 Amis `AppStore` 那样调用 `isVisible(item, data)` 评估 `visibleOn`，也没透传 `badge`/`className`（对比 `../amis/packages/amis-core/src/store/app.ts:26,44-48`）。

**可复用的好消息**：`nav` 组件本身已到 95%（支持 `collapsed`、`searchable`、`itemBadge`、inline 模式等，`packages/vamis/src/renderers/Nav.vue`）。但它的 `links`/`to`/`target` 数据模型和 `navIsCurrentUrl`（`packages/vamis-core/src/utils/nav.ts:148`）是按 pathname/query 设计的，接 App 的 `#/path` 需要一层适配（映射 `to`、受控选中、拦截 `click` 事件阻止 `env.jumpTo` 默认跳转），不能直接拼 schema。

### 4.2 六个代码级硬伤（做后台前必须先解决）

#### 硬伤 1：每次切页强制重建，无跨页状态保留

- `activePageKey` 拼的是路由 `key` 与 schema 版本（`App.vue:402,522`）。切到别的菜单再回来，Vue 组件直接销毁重建——表单未提交草稿、表格滚动位置、非 URL 化的页码全部丢失。
- 同一路由只改 `:param`（如 `/user/1` → `/user/2`）时 `activePageKey` **不变**（`key` 是 pattern `/user/:id`），页面内部组件若不响应 `extra-data` 变化就可能拿到旧数据。

#### 硬伤 2：`schemaApi` 按 pattern 缓存，参数变了不重拉，`reload()` 也不刷页面缓存

- `schemaStore` 的 key 和 watcher 都用 `route.path`（`App.vue:321,375-379`）。`/user/1` 切到 `/user/2` 不会重新请求 `schemaApi`。
- `reloadApp()`（`App.vue:78-111`）只重拉顶层 `api` 菜单，不清 `schemaStore`，导致“刷新当前页”动作刷不了远程 schema 页面。

#### 硬伤 3：hash 路由丢弃 query 参数

- `readLocation()` 直接 `hash.slice(1).split('?')[0]`（`App.vue:118`），`#/order/list?status=1` 的 `status=1` 被丢掉。
- 注入页面的 `pageExtraData` 只有 `{ params }`（`App.vue:401`）。后台系统常用的“详情页带回 query 参数”“筛选条件写进 hash query 分享链接”目前走不通。
- `env.parseLocation` 只在根初始化吃一次 `location.search`（`packages/vamis-core/src/types.ts` 字段注释），路由切换不更新。

#### 硬伤 4：脏表单离开拦截在 App 菜单切换下被绕过

- `env.ts` 的默认 `blockRouting` 只包装了 `env.jumpTo`，**漏包装了 `env.updateLocation`**（`packages/vamis-core/src/env.ts:119-149`，尽管注释写着两者都拦）。
- `App.vue` 切菜单走的是 `env.updateLocation(hash, replace)`（`App.vue:220`）。
- 结果：Form 开了 `promptPageLeave` 并注册了 `blockRouting`（`packages/vamis/src/renderers/Form.vue:1113`），用户点 App 侧栏直接切走**不弹未保存确认**。这是接多页签/后台壳时的 P0 缺陷。

#### 硬伤 5：`CRUD syncLocation` 与 App hash 路由错位

- `CRUD.vue` 的 `syncLocation` 读写的是 `window.location.search`（`packages/vamis/src/renderers/CRUD.vue:603-626`）。
- 套在 `#/path` 路由下会变成 `/index.html?page=2#/crud` 这种双 query 结构，且 `replaceState` 不派发任何事件，App 的 `loc` 也不感知它。
- 多页签下每个 CRUD 的 `page/perPage` 还会互相覆盖。

#### 硬伤 6：路由细节与生态接口缺口

- `appMatchPath` 只支持等长 `:param` 段，不支持通配符 `*`、可选参数（`app.ts:163-185`）。
- 面包屑祖先链接直接输出 `item.path`，没有像 Amis `replaceUrlParams` 那样替换 `:param`（`app.ts:228,232` 对比 `../amis/packages/amis-core/src/store/app.ts:169`）；若父级 path 含参数，点面包屑会跳到字面量 `/:id`。
- `link` 非 http 时调 `env.jumpTo` 默认走 `window.location.assign` 整页刷新，http 外链硬编码新窗口，忽略 `target`/`linkTarget`（`App.vue:243-246`）。
- `RendererEnv` **没有** Amis 的 `env.isCurrentUrl` / `env.watchRouteChange`（`packages/vamis-core/src/types.ts`）。App 直接监听全局 `window` 的 `hashchange`/`popstate`（`App.vue:440-441`）且写死了文档预览选择器 `.doc-play__preview`（`App.vue:123`）。嵌入 vue-router history 模式工程时缺乏干净的路由抽象。
- 页面级 `definitions` 不会被 App 注入：`VamisRoot` 只在根 provide 一次根 schema 的 `definitions`（`packages/vamis-core/src/VamisRoot.vue:189-195`），缺少 Amis `App.tsx:304-309` 的“页面级 definitions 优先”逻辑。

### 4.3 认证与接口协议适配（架构支持良好，默认实现不够用）

- `defaultFetcher`（`packages/vamis-core/src/utils/api.ts:690-728`）不默认带 `Authorization`/`credentials`，不检查 HTTP 非 2xx 状态码，401 返回 HTML/空体时容易被吞成 `{}`。
- `normalizePayload`（`api.ts:334-369`）只认 `status` / `errorCode` / `errno` / `error`，**不认国内后端常见的 `{ code: 200, msg, data }` 中的 `code`**。
- **缓解成本很低**：`env.fetcher` 是干净的单点替换入口，`requestApi` 统一走它。Pro 库只需提供一个标准 `createProFetcher({ baseURL, tokenProvider, onUnauthorized, codeMap })` 就能集中解决 token 注入、`code`→`status` 协议转换、401 刷新队列与跳登录、403/500 统一提示，无需改内核，也不污染每个 schema 节点的 `adaptor`（字符串 `adaptor` 还受 `env.trusted` 安全门限制，`api.ts:68`）。

---

## 5. 工程化与分发阻塞（独立做 UI 库前必须解决）

如果目标是做成别人能 `pnpm install` 的 UI 库，而不只是仓库内部的一套 schema 模板，下面两点比 UI 本身更先卡脖子。

### 5.1 npm 包尚未构建产物化

- `@maxid-open/vamis`、`vamis-core`、`vamis-ui` 的 `main`/`exports` 全部直接指向 `./src/index.ts`（TypeScript + `.vue` 源码），见各包 `package.json`。
- `CONTEXT.md:895` 明确写明：“除 `@maxid-open/vamis-sdk` 外的 `src/*.ts` 入口缺口仍是发布阻塞”。
- 外部 Pro 包若 import 这些源码，等于把 Vue SFC 编译、TS 编译、重依赖（`monaco-editor`、`echarts`、`exceljs` 都是 `packages/vamis/package.json` 的 `dependencies`）都转嫁给消费方。
- **要求**：Pro 包必须走预编译（Vite library mode 产出 ESM + `.d.ts`），并推动底座包补库构建与 `exports`、按需加载边界和 peerDependencies 收敛。

### 5.2 Tailwind CSS 在 `node_modules` 下会丢扫描样式

- `@maxid-open/vamis-ui/styles.css` 导出的是源码 `src/styles.css`（`packages/vamis-ui/package.json`），首行是 `@import "tailwindcss";`（`packages/vamis-ui/src/styles.css:1`），且整个 `vamis-ui` **没有 `@source` 声明**。
- 指向 `vamis`/`vamis-core`/`vamis-ui` 的 `@source` 只写在 SDK 专用入口 `packages/vamis-sdk/src/style.css:3-6`。
- Tailwind v4 默认内容扫描跳过 `node_modules`。消费方如果只 `import '@maxid-open/vamis-ui/styles.css'`，`App.vue` 模板里的 `lg:grid-cols-[13rem_minmax(0,1fr)]` 等工具类**不会被生成 CSS**。目前只有预编译好的 `sdk.css` 是完整的。
- **要求**：独立 Pro 库发布时，必须随包发布**预编译好的完整 CSS**（或在入口 CSS 里正确声明 `@source` 并约束消费方 Tailwind 版本，但预编译 CSS 更稳）。

---

## 6. 推荐目标架构（符合仓库架构红线）

仓库 `AGENTS.md` 明确规定：**“Schema 字段名与 Amis 语义不改写；扩展只加新字段或新 IR `kind`”**。因此不要把 ProLayout 私有语义硬塞进 `type: 'app'` 去和 Amis 抢字段。

建议分三层建设：

### L0：底座层小修（回馈 Vamis 主线，不破坏 Amis 兼容）

1. 给 `RendererEnv` 补 `isCurrentUrl`（可复用 `nav.ts` 的 `navIsCurrentUrl` 逻辑）与统一的位置订阅/路由适配抽象（Hash / History / 宿主 vue-router 三种 adapter），让路由渲染器不再直接摸 `window.location`。
2. 修 `env.ts`：`blockRouting` 同时包装 `updateLocation`。
3. 修 `app.ts` 与 `App.vue`：
   - 菜单可见性改用 `isVisible(item, data)`（支持 `visibleOn`），透传 `badge`；
   - 面包屑 `replaceUrlParams`；
   - 修 `schemaApi` 按实际 path + params 做缓存键，`reload` 支持刷新当前页 schema 缓存；
   - 补页面级 `definitions` 注入；
   - 把 App 自带壳欠 Amis 的 `folded` / `offScreen` / `AsideNav` 能力补在主线 `app` 里（这本来就是 `app` 到 100% 该做的），**Pro 层只继承/复用，不重复造**。

### L1：独立包 `@maxid-open/vamis-pro`（或独立命名空间）

通过已公开导出的 `registerRenderer`、`SchemaRenderer`、`parseSchemaText`、各 `app*.ts` 纯函数（均在 `packages/vamis/src/index.ts` 和 `@maxid-open/vamis-core` 导出）构建，**不需要 fork Vamis**。

#### 1) ProTable / ProForm 做成 Schema 编译器（纯函数，ROI 最高，最先做）

- `defineProTable({ columns, search, toolbar, request, ... })` → 编译成标准 Amis `crud` schema。
- `columns` 声明借鉴 Pro 的习惯：`valueType`（`text` / `money` / `digit` / `percent` / `date` / `dateRange` / `select` / `tag` / `progress` / `avatar`…）、`hideInTable`、`hideInSearch`、`search: false`、`fieldProps`、`formItemProps`、`request` 映射成列 `type` + `filter` 表单项。
- `defineProForm` → `form`（或 `dialog`/`drawer` + `form`、`wizard` 分步表单）schema。
- 几乎不写复杂运行时交互，纯函数单测覆盖大部分行为，未来容易接进 `vamis-editor` 属性面板或代码生成器。

#### 2) ProLayout / ProPage / ProTabs 做成新渲染器 type（Vue 组件壳）

- 注册新 type，例如 `pro-layout`（别名 `pro-app`）而非强占 `app`。
  - 说明：`registerRenderer` 支持 `Object.assign` 覆盖同 type（`packages/vamis-core/src/factory.ts:75-82`），但覆盖 `app` 要处理默认注册（`packages/vamis/src/extras/layout.ts` 同步注册）、按需注册生成文件与懒加载 chunk 的先后顺序，**新 type 干净得多**。
- 壳用 `@maxid-open/vamis-ui`（shadcn-vue / reka-ui）的 `Sheet`（移动抽屉）、`DropdownMenu`（用户菜单）、`ScrollArea`、`Tooltip` 等原语写 Vue SFC，布局自由度高。
- 菜单可复用 `nav` 纯函数或桥接 `Nav.vue`；内容区用 `SchemaRenderer` 渲染各页面的 `schema` / 远程 `schemaApi`。
- 多页签缓存用 `Tabs` 的保活思路（`v-show` + 按路由 fullPath 缓存页面实例），在 Vue 层管理页签列表、刷新、关闭左侧/右侧、最大缓存数（LRU），并专项压测反复开关页签后 Pinia Scope、事件监听、`scoped` 注册表是否泄漏。

#### 3) Pro 运行时服务层（Vue 侧，不全走表达式）

- **统一 `createProFetcher`**：鉴权、`code`/`status` 协议桥、401 刷新与跳转、错误提示。
- **`Access` 权限**：
  - 提供 `useAccess()` 和 `can(permission)`，把权限集写进根 `data` / `initialData`，让按钮/列的 `visibleOn: "ARRAYINCLUDES(permissions, 'user:delete')"` 直接生效（`visibleOn` 内核已支持）；
  - 菜单侧用后端 `api` 直接返回按权限裁剪后的 `pages`，最稳妥；
  - 路由守卫放在路由 adapter 层，不塞进表达式。
- **主题设置**：外层容器挂 `[data-density]` + `registerTheme` + `.dark` 切换（注意 `VamisRoot` 自身的 `data-density` 绑定自 `ir.metadata.style.density`，用外层包裹容器设置可避免被 Vue 渲染覆盖或优先级冲突）。

### L2：工程模板 / 代码生成（最后做，可选）

- 轻量 `create-vamis-pro` 模板（登录页 + 布局 + mock + 权限示例 + vue-router 适配示例），不复刻 Umi 全套构建链。
- `OpenAPI / JSON Schema → ProTable columns / ProForm fields` 生成脚本——比手工拖拽页面更契合后台系统的批量生产效率。

### 明确非目标（Non-goals）

- 不把 ProLayout 私有字段写进 Amis `app` 导致语义分叉。
- 不重写 CRUD/Form/Table 运行时内核，不为 ProTable 另造一套单元格/表单校验引擎。
- 不复刻 React 生态的 ProField 全家桶或 Umi 约定式构建链。
- 不追求默认像素级 Ant Design 皮肤（坚持 Vamis shadcn token 体系）。
- 首版不做 `vamis-editor` 多页 App 拖拽编排（成本单列，依赖运行契约先稳定）。

---

## 7. 分期落地建议与验收标准（按依赖排序，不估日历时间）

| 阶段 | 范围 | 核心验收标准 |
|---|---|---|
| **P0 底座排雷** | 修 `updateLocation` 离开拦截、`schemaApi` 参数缓存键、`reload` 刷当前页、hash query 解析与透传、`visibleOn` 菜单过滤、面包屑参数替换、统一 `fetcher` 协议/401 | 详情页 `/user/:id` 带 query 切换正常重拉；脏表单点菜单/返回/外链均触发确认；`{code:200}` 后端接口零配置接入 |
| **MVP-1 编译器** | `ProTable`/`ProForm` schema 编译器 + `valueType` 映射 + `request` 参数/响应适配 | 纯 YAML/JSON 配出“搜索区（展开收起）+ 工具栏 + 列显隐 + 分页 + 批量操作 + Drawer 新增/编辑 + 行内编辑”；筛选与分页可同步到路由 query |
| **MVP-2 外壳与多页签** | 新 `pro-layout` 渲染器（侧栏折叠、移动抽屉、徽标、面包屑、全屏滚动）+ PageContainer 预设 + 多页签缓存 + `document.title` | 连续开关 50 个页签无内存/Scope 泄漏；刷新当前页、关闭其他页签、浏览器前进后退与页签高亮严格一致 |
| **P1 权限与交付** | 按钮级 `permissions` 数据域注入、403/404/登录页、暗色/紧凑/主题色设置抽屉、**预编译 ESM + d.ts + 预编译 CSS** | 在空目录新 Vue 工程 `pnpm install` 后不改 Tailwind 配置即可完整渲染，无缺样式、无 Monaco/ECharts 非预期打包 |

---

## 8. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| 把 `app` 做成“四不像”：既不完全兼容 Amis `app`，又不如 vue-router 灵活 | 维护成本翻倍、用户认知混乱 | `app` 继续对齐 Amis（Hash/内嵌模式）；Pro 新增 `pro-layout` 并同时提供 Vue 组件入口（包 vue-router）与 Schema type 入口（内嵌路由） |
| 在 Schema 表达式里硬写权限和页签状态机 | 调试困难、编辑器难支持、行为不可预测 | 权限、用户信息、页签缓存放 Vue/Pinia 运行时层，只把布尔结果/权限数组通过数据域暴露给 `visibleOn`/`disabledOn` |
| 盲目对标 Ant Design 视觉像素 | 与项目 shadcn token 方向冲突、返工 | 明确“类似 Ant Design Pro”指信息架构、CRUD/表单开发效率和中后台工程范式；AntD 皮肤若需要单独立项 |
| CRUD/Table 既有缺口卡 ProTable 体验（列拖拽、`autoGenerateFilter`、CRUD 未复用 Table） | 用户预期落差 | 编译器先把主路径映射到已成熟能力，复杂行操作先用列 `buttons`/`action` 组合；列拖拽等增强按仓库规则单列任务、不与 Pro 壳捆绑大改 |
| npm 源码入口与 Tailwind `@source` 缺失导致外部接入“裸样式/编译报错” | UI 库无法独立分发 | 先完成底座库构建（ESM + d.ts + 预编译 CSS）并在空目录 consumer 工程做安装门禁验收 |

---

## 9. 总结

方向成立。Vamis 现有内核（表单 95%、表格 95%、CRUD 80%、Page 100%，以及开放的 `env.fetcher` / `registerRenderer` / `SchemaRenderer`）相比从零写 React ProComponents 省掉了最重的表单、表格与表达式内核。

**成败关键不在 ProTable/ProForm 的 schema 糖衣，而在于先把五件底层工程做扎实：**

1. 路由协议一致性（hash / history / query / `:param` / 宿主路由适配）；
2. 离开拦截（`blockRouting` 对 `updateLocation` 生效）；
3. 多页签生命周期与缓存清理（不泄漏 Scope/监听）；
4. 权限与统一请求层（`fetcher` 协议桥、401/403、`visibleOn` 数据域联动）；
5. npm 与 CSS 产物构建（预编译 ESM + d.ts + 完整预编译 CSS）。

先把这些地基补齐，`App` 及其复用件才能真正成为生产级后台的载体。
