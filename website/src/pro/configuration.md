# Pro 配置说明与目录边界

本篇说明两层配置的用法与边界：**运行时纯 JSON 壳配置 `type: 'pro-admin'`**（由接口下发、`pro-admin` 直接消费，涵盖登录策略、信封、异步菜单/转场、权限、进度条、动效、偏好等壳能力）与**生成期编译器 `createAdminApp`**（在服务端/构建期生成 `app` 或页面 Schema）。同时说明 `vamis-pro` 包源码与文档站示例、Mock 后端的目录边界。

## 1. 后台骨架 createAdminApp

对外主入口是一份配置对象：

```ts
createAdminApp({
  brandName: '订单中心',
  mode: 'admin',
  layout: 'side',
  logo: '/logo.svg',
  collapsibleSidebar: true,
  pages: [
    { label: '登录', url: '/login', schema: { mode: 'sms', api: '/api/auth/sms-login', sendCode: { api: '/api/auth/sms/send' } } },
    { label: '工作台', url: '/dashboard', schema: { layout: 'dashboard', metrics: [{ type: 'tpl', tpl: '待审核 3' }] } },
  ],
})
```

- `mode: 'admin'`（默认）输出 `type: 'app'`、`viewport: true`，默认 `layout: 'side'`。`layout` 还可选 `top`、`mix`。
- `mode: 'embed'` 只接受一个内嵌页，直接返回该页 Schema，不输出应用外壳。
- 页面没有 `type` 时，登录页按 `layout: 'login'`（或带 `panel` / `body` / `mode: 'password' | 'sms' | 'sso' | 'verify'`）编译，其余按 `layout` 编译。页面外框包括 `page`、`list`、`form`、`detail`、`dashboard`、`split`、`tree-table`、`wizard`、`settings`、`profile`、`login`、`result`、`exception`。
- 登录布局只管外观壳：`panel` / `body` 插槽传入用户自己的表单 Schema 即可决定字段、接口与交互（推荐，`mode` 与插槽不能同写）；未传插槽时的 `mode` 只是预置认证面板兼容入口。登录页由编译器标成 `bare: true`、`visible: false`。未写 `isDefaultPage` 时补一页隐藏 404。
- `pages` 不能为空。站内路径可含 `:id`。重复或非法路径抛 `INVALID_ROUTE` / `DUPLICATE_ROUTE`。
- 应用级样式写在 `appearance`：`theme`、`dark`、`density`、`chromeRadius`、`brandColor`。省略 `brandColor` 时沿用当前主题包默认品牌色。布局、品牌落点、面包屑落点、侧栏深色、页脚显隐、侧栏下部区显隐、侧栏宽度、顶栏高度和折叠仍用顶层字段。文档站顶栏与 `/pro/demo` 共用 `vamis-theme` / `vamis-density` / `vamis-theme-pack`：改一边的主题包、浅深色或密度，另一边立刻跟上。布局、壳圆角和自定义品牌色仍只存在演示配置里。`brandPlacement` 默认 `header`。`breadcrumbPlacement` 默认 `main`。`asideDark` 默认 `false`。`showFooter` 默认隐藏页脚。`showAsideFooter` 默认隐藏侧栏下部功能区。`pageChrome` 页面外壳模板见下节 §1.1，`schemaViewer` 当前页 Schema 查看器见 §1.2。壳布局与页面外观扩展字段（S1–S4：`contentWidth`/`contentMaxWidth`、`showHeader`/`showMenu`/`menuHeader`/`fixedHeader`、`appearance.colorWeak`/`grayMode`，以及页面级 `tabs`/`fixedHeader`/`footer`/`cardVariant`/`cardGutter`/`cardHeaderBordered`/`cardHoverable`）的完整取值与默认值见 [样式设计规范](/pro/style-design)。
- 槽位 `header`、`asideHeader`、`asideBefore`、`asideAfter` 原样进入 App Schema。`asideFooter` 和 `footer` 由对应显隐开关决定是否写入。`brandPlacement` 默认 `header`，Logo 与系统名在顶栏。写成 `aside` 时，侧栏和混合布局把 Logo 与系统名放到独立的侧栏品牌区，桌面侧栏铺满壳高度，顶栏、主区和页脚只占右侧。`asideHeader` 是菜单上方的功能区，和工作区切换放在一起，不进品牌区。`showFooter` 只有 `true` 时才输出 `footer`。`showAsideFooter` 只有 `true` 时才输出 `asideFooter`。`breadcrumbPlacement: header` 时面包屑进顶栏，桌面折叠钮改挂顶栏，用传统菜单折叠图标分隔品牌区和面包屑。`asideDark: true` 时只让侧栏走深色，整页深色开关保持独立。默认仍用侧栏边缘圆形折叠按钮。
- 旧签名 `createAdminApp(brandName, pages)` 继续按 v1 校验静态路径，不启用整屏壳。

更多 `schemaApi`、参数路由见 [App 多页应用](/components/app)。起步代码见[接入指南](/pro/getting-started)。

### 1.1 默认页面分块外壳（pageChrome）

页面分块布局与样式由 **`vamis` 原生积木 + `vamis-pro` 默认模板与包级皮肤**提供，不需要宿主在自定义 CSS 里覆盖 `page` / `crud` 内部结构：

- **模板侧**：`compilePageLayout`（全部布局，含 `profile`/`result`/`exception`）、`compileResourceCrud`、`compileResourcePage` / `compileResourceConfig`（`ResourcePageConfig.pageChrome`）与 `createAdminApp`（`AdminStyleConfig.pageChrome`）默认按 `blocks` 输出普通原生 Schema（`page` / `panel` / `form` / `crud` / `grid`），在节点 `className` 上挂 `vamis-pro-page` / `vamis-pro-crud` / `vamis-pro-admin` 结构类（保留业务自定义类名，幂等不重复）。
- **运行端侧**：`pro-admin` 在输出内部 `app` Schema 前统一调用同一套 `applyProAdminPagesChrome` + `applyProAdminShellChrome`；`pro-page` / `pro-resource` 运行端与纯函数 `compileProPageNode` / `compileProResourceNode` / `compileProNode` 使用完全相同的编译函数，所以紧凑 JSON 直跑与预展开结果一致。`pageChrome` 只作为编译期输入，**不会残留在输出 Schema 字段里**；`bare: true` 路由与登录页不注入页面外壳类。
- **皮肤侧**：模板分块皮肤只维护在 `packages/vamis-pro/styles.css`（Vue 引 `@maxid-open/vamis-pro/styles.css`；SDK 引预编译 `pro.css`，二者同源）。皮肤只消费 `vamis-pro-*` 包结构类和 token（`--card` / `--background` / `--border` / `--radius`），深色与样式设计器换肤自动跟随，**不改全局 `vamis-ui` `.vamis-page`**，不带这些 Pro 类的普通 `type: 'page'` 仍是原来的样子。

| `pageChrome` 取值 | 注入的模板类 | 页面结构表现 | 适用场景 |
| --- | --- | --- | --- |
| `'blocks'`（默认） | `vamis-pro-page`、`vamis-pro-crud`（布局槽内 CRUD），壳为 `vamis-pro-admin` | 灰画布 + 透明页头（面包屑 + 标题/副标题/工具栏）+ 独立白卡积木块；CRUD 上方是单行筛选白卡、下方是「工具栏 + 表格 + 分页」合并白卡，块间距 16px | 对标 Ant Design Pro 分块风格的企业后台默认外观 |
| `'flat'` | `vamis-pro-page--flat`（不挂 `vamis-pro-crud`） | 灰画布上的一张连续白纸 `page`，保留页头底部分隔线与原生 `body` 内边距 | 想要连续整页白底、不分卡的页面 |
| `false` | 不注入任何 Pro 外壳类（只保留业务 `className`） | 纯原生 `type: 'page'` / `type: 'crud'` 结构与 `vamis-ui` 原生默认皮肤 | 完全自主接管页面外壳或严格只要原生结构时 |

`pageChrome` 可写在以下位置（就近声明优先于壳级默认）：`pro-admin` / `AdminStyleConfig`、`pro-page` / `PageLayoutConfig`、`pro-resource` / `ResourcePageConfig`、`ProCrudSpec.pageChrome`。`ProCrudSpec.pageChrome` 已同步进入 `validateProCrudSpec` 预检与 `PRO_CRUD_SPEC_JSON_SCHEMA`（非法值预检报错、编译抛 `INVALID_RESOURCE_SPEC: pageChrome`）。

![pageChrome 三种外壳对比与默认模板渲染链路](/diagrams/vamis-pro-page-chrome.svg)

默认 `'blocks'` 外壳下，工作台各排卡片（4 张指标卡、同排 3 张图表卡、底部趋势与排行两卡）**同一行自动等高**；订单查询页的筛选区与表格区是分开的两张白卡：

![默认 blocks 外壳工作台实拍：独立白卡分块与同行卡片等高](/pro-docs/dashboard-blocks.webp)

![订单查询默认 blocks 外壳实拍：上方筛选白卡与下方表格白卡分离](/pro-docs/orders-blocks.webp)

裸表单（`wrapWithPanel: false`）无 `fieldset` 时整体一张白卡；含 `fieldset` 分组（或页面直接放独立 `fieldset`）时各分组独立成白卡，组标题自动去默认色条：

![基础表单默认 blocks 外壳实拍：fieldset 分组各自独立成白卡](/pro-docs/form-blocks.webp)

**同行卡片等高规则**：在 `.vamis-pro-page` 下，原生 `grid`（`[data-vamis-grid]`）在未显式指定 `valign` 时交叉轴为 `stretch` 并带 `16px` 行距（`row-gap: 16px`），列与列内直接卡片（`panel` / 独立 `table` / `property`）沿 flex 拉伸链撑满同一行高度；因此内容行数不同的两张卡片也会底边齐平，且换行后的下一行同样保持 16px 间距。

**用户 / Agent 扩展原语**（全部从 `@maxid-open/vamis-pro` 包根导出，纯函数不改入参）：

- 外壳装饰与校验：`applyProPageChrome(page, chrome)`、`applyProCrudChrome(crud, chrome)`、`applyProAdminShellChrome(app, chrome)`、`applyProAdminPagesChrome(pages, chrome)`、`normalizeProPageChrome(value, path?)`。
- 积木组合：`createProBlockCard(body, title?)` 把任意 Schema 节点/数组包成一张原生 `type: 'panel'` 卡片（省略 `title` 即无标题白卡），可直接放进 `page.body`；生成的卡片会被 `.vamis-pro-page` 皮肤统一识别。
- 横向工具条原语：`vamis-pro-toolbar`（常量 `PRO_TOOLBAR_CLASS`）——给 `container` 配 `wrapperBody: false` 和 `className: 'vamis-pro-toolbar'`（可与业务类并列），即得到带白底、圆角、16px 底距且内部表单项去底距的横排工具条，内部按钮、开关、说明文本横向排布。
- 结构类常量：`PRO_ADMIN_SHELL_CLASS`、`PRO_PAGE_BLOCK_CLASS`、`PRO_PAGE_FLAT_CLASS`、`PRO_CRUD_BLOCK_CLASS`、`PRO_TOOLBAR_CLASS` 与可选值常量 `PRO_PAGE_CHROME_MODES`（`['blocks', 'flat']`）。
- 页面修饰辅助（S4）：`proPageModifierClasses(options)` 由 `{ fixedHeader, cardVariant, cardGutter, cardHeaderBordered, cardHoverable }` 计算修饰类名；正常使用时直接传 `PageLayoutConfig` 或 `pro-page` 对应字段即可，无需手拼类名。等宽数字原语为 `className: 'vamis-pro-numeric'`（表格单元格已默认带 `tabular-nums`）。

### 1.2 当前页 Schema 查看器（schemaViewer）

`pro-admin` 内聚的页面 Schema 查看能力，**生产接入默认关闭**（不传或 `false` 时 0 入口、0 抽屉 DOM，行为零漂移）；需要给用户或 Agent 现场查看/复制页面 Schema 时显式开启。文档站两个 Pro 示例站（[全站示例](/pro/demo) 与 [异步菜单与场景转场示例](/pro/scene-demo)）均已默认开启 `schemaViewer: true`。

```json
{
  "type": "pro-admin",
  "schemaUrl": "/api/bootstrap",
  "schemaViewer": true
}
```

| `schemaViewer` 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `enabled` | `true`（传对象时）；传 `false` 或不传整个字段为关闭 | 总开关；关闭时即使有入口动作也不打开抽屉 |
| `entry` | `'header'` | `'header'`：非 `bare` 业务页在顶栏工具区末尾追加「查看 Schema」按钮，`bare` 无壳页（登录/注册等）在右下角显示浮动「查看 Schema」胶囊；`'none'`：不自动添加任何入口，仅响应 `proViewSchema` 动作 |
| `entryLabel` | `'Pro.schemaViewer.entry'`（中文「查看 Schema」，随词包翻译） | 入口按钮自定义文案或词包 key |

- **取的是实际正在渲染的当前页 Schema**：内层原生 `app`（`App.vue`）通过纯 JS 运行时回调 `env.onAppCurrentPageChange`（`RendererEnv` 字段，不进 JSON Schema）向 `pro-admin` 上报当前页快照（路径、路由配置 path、label、params、query、`bare`/`notFound`、`loading`/`error`、`schemaApi` 与实际传给页面渲染器的 `activeSchema`）。因此**内联 `schema` 页、`schemaApi` 异步拉取页、`menuApi` 按需页、`menuTransition` 场景转场子页、首登改密页与 404 兜底页**都能看到真实生效的 Schema，而不只是静态路由配置。快照在源头和壳侧均做值相等去重，不会形成「上报 → 父壳重渲染 → 再上报」循环。卸载时上报 `null` 并清理全部 Teleport DOM。
- **抽屉能力**：
  - **范围切换**：`当前页`（默认，当前页面 Schema）/ `应用壳`（`pro-admin` 编译后交给 `app` 的原生 `type: 'app'` Schema，含 `pages` 与壳配置；`schemaViewer` 自身已作为运行时配置剥离，不会残留在输出中）。
  - **格式切换**：`YAML` / `JSON` 双 Tab，包内自带只读语法高亮（行号、横向滚动时行号吸左固定；不依赖 Monaco / Worker 或额外 `sdk.css`，纯 `pro.css` 即可完整显示；配色全用 token，深色随壳 `.dark` 自动切换）。展示文本直接用文本节点渲染（天然防 XSS），**不经过 `filterTpl`**，Schema 里的 `${username}` / `is-active` 表达式原样保留、不会被提前求值。词法切分纯函数 `tokenizeSchemaSource` 可从包根导入（逐行无损：拼接 token 文本等于原行）。
  - **来源与参数信息**：顶栏显示当前内部路径徽标（抽屉开着时切路由会实时跟随当前页），信息条显示路由标题、`内联 Schema` 或 `schemaApi: <接口地址>` 以及非空路由参数。
  - **复制与下载**：一键复制当前格式全文（复制成功短暂显示「已复制」反馈），或下载为 `<路径>.yaml` / `<路径>.json` 文件。
  - **关闭方式**：右上角 `×`、`Esc` 或点击遮罩关闭；关闭后 `bare` 页浮动入口自动恢复。
- **纯 JSON 动作打开（适合放进业务按钮或自定义 `header`）**：常量 `PRO_VIEW_SCHEMA_ACTION`（值 `'proViewSchema'`，从包根与 `./renderers` 均可导入）。支持 `args` 指定 `format`（`'yaml' | 'json'`）与 `scope`（`'page' | 'shell'`），省略则沿用上次的格式与范围；`entry: 'none'` 时也能用：

```json
{
  "type": "button",
  "label": "查看源码",
  "actionType": "proViewSchema",
  "args": { "format": "json", "scope": "page" }
}
```

- **配置下发位置**：`schemaViewer` 可写在内层挂载的 `pro-admin` 节点上，也可由 `schemaUrl` 返回的远端 JSON 下发（内层显式配置优先）。包根同时导出纯函数 `normalizeProSchemaViewerConfig`、数据安全清洗 `toJsonSafeValue` 与类型 `ProSchemaViewerConfig`。

![当前页 Schema 查看器实拍：工作台当前页 YAML 高亮、路径徽标与范围/格式/复制/下载工具栏](/pro-docs/schema-viewer-page.webp)

## 2. 资源管理页

页面没有 `type` 且 `mode` 为 `resource` 时，默认外框是 `list`。列、筛选、接口或 `operation` 写在同一份页面配置里：

```ts
import { createAdminApp } from '@maxid-open/vamis-pro'

const appSchema = createAdminApp({
  brandName: '订单示例',
  pages: [
    {
      label: '订单中心',
      url: '/orders',
      schema: {
        mode: 'resource',
        resource: 'orders',
        title: '订单中心',
        fields: { orderNo: '订单号', status: '状态', amount: '金额' },
        list: { columns: ['orderNo', 'status', 'amount'], filters: ['orderNo', 'status'], url: '/api/pro-mock/orders' },
        detail: { presentation: 'drawer' },
        actions: [{ operation: 'approve', placement: 'row' }],
        operations: {
          approve: {
            method: 'post',
            url: '/api/pro-mock/orders/{id}/approve',
            permission: 'order.approve',
            permissionFlag: 'canApproveOrder',
            when: { field: 'status', from: ['pending'] },
            versionField: 'version',
            confirm: {
              title: '审核确认',
              confirmText: '确认通过',
              cancelText: '取消',
              notice: '后端将重新校验权限与单据状态',
            },
          },
        },
        labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询', approve: '审核' },
      },
    },
  ],
})
```

配置要点：

- `list.columns` / `list.filters` 里的字段必须存在于 `fields`，否则抛 `UNKNOWN_FIELD`。省略 `fields` 时只按列与筛选键补标签。
- 列表接口写 `list.url`，或只写 `list.operation`。同一处不能同时带 URL 和操作名。
- 审核操作（v1 仅放行 `approve`）的 URL 支持 `{param}` 路径参数，默认把 `id` 映射到行主键（可用 `primaryKey` 改）。`permission` 若声明了 `allowedPermissions` 白名单则必须在白名单内；`permissionFlag` 只是前端展示投影，后端仍需独立鉴权。
- `detail.presentation` 支持 `'drawer'`（抽屉，默认）或 `'dialog'`（弹框），`source` 固定为 `'currentRow'`（可省略）；详情弹层与审核写均输出标准 `page` + `crud` Schema（默认带 §1.1 的 `blocks` 外壳类 `vamis-pro-page` / `vamis-pro-crud`，也可用 `pageChrome` 覆盖），运行端只用 `VamisRoot` 或 `embed` 引入 `styles.css` / `pro.css` 即可渲染。
- `compileResourcePage` 仍从包根导出，供旧调用使用；新工程不要把它当作接入主入口。
- 若需要更完整的**增删改查 + 字典 + 字段权限 + 批量操作**元数据编译，推荐用包根新导出的 `compileResourceCrud(spec)`（`ProCrudSpec`），见下文 §7「元数据 CRUD、字典与 E-1 预编译模板」。

## 3. 源码与示例目录边界（已落地）

当前文档站 Pro 交付状态：`/pro` 宣传页、`/pro/demo` 全站示例（含独立外观无壳登录页、生产级同源 RBAC 菜单权限、角色与故障注入控制条、业务页与双通道 Mock）、`/pro/scene-demo` 异步菜单与场景转场示例均已落地。两个整站示例均开启了 §1.2 的 `schemaViewer`（业务页顶栏「查看 Schema」、登录页右下角浮动入口，支持查看当前页 / 应用壳 Schema）。文档站两个示例都通过开发环境中间件与生产静态 `installMockFetch` 两种模式下的真实 Chromium 验收（外部网络请求 0、无未捕获页面错误）。

- `packages/vamis-pro/src/` 只保留通用编译器、纯函数策略与预置模板：`layouts/`（`admin.ts`、`admin-menu.ts`、`login.ts`、`page.ts`、`page-chrome.ts` 默认页面外壳纯函数与类常量）、`patterns/`（`resource-management.ts`）、`presets/`（登录、多步、资料/异常、CRUD/详情/偏好/描述/指标卡模板）、`resource/`（`compile-crud.ts`、`dict.ts`、`fields.ts`、`overrides.ts`、`validate-pro.ts`）、`access/`（`rule.ts`、`expression.ts`）、`preferences/`（`prefs.ts`）、`transition/`（`menu-transition.ts`）、`renderers/`（`pro-admin.ts`（含 `schemaViewer` 查看抽屉）、`pro-login.ts`、`pro-page.ts`、`pro-resource.ts`、扩展上下文与 schema-meta）、`schema-viewer.ts`（`schemaViewer` 纯配置归一、`toJsonSafeValue` 数据清洗与 `tokenizeSchemaSource` 轻量高亮词法）、`runtime.ts`、`path-prefix.ts`、`must-change-password.ts`、`remember-account.ts`、`envelope.ts`、`shell-actions.ts`（`proLogout` / `proViewSchema` 壳动作常量）、`progress-config.ts`、`progress-controller.ts`、`capabilities.ts`、`locale.ts`、`locales/`、`error.ts`。包根**不导出 Mock，也不内置任何特定后端的业务模板**。Pro 默认模板的分块与同行等高皮肤归包内 `packages/vamis-pro/styles.css`（不在 `playground/src/style.css` 写页面/CRUD 外壳覆盖，文档站该文件仅保留指标条等业务局部样式）。
- **运行端与生成器入口分离**：浏览器运行端从 `@maxid-open/vamis-pro/renderers` 导入 `registerProRenderers` 等渲染器与上下文 API；纯 JSON 生成器、编译器与纯函数策略从包根 `@maxid-open/vamis-pro` 导入；独立会话运行时组装 `createAdminRuntime`、偏好存储工厂 `createProPreferencesStore` 与字典缓存失效工具 `invalidateDictCache` 从 `@maxid-open/vamis-pro/runtime` 导入。
- **订单业务示例配方**位于文档站 `playground/src/examples/pro/`，模拟数据与后端业务 Schema 集中在文档站 Pro 专属后端目录 `playground/src/pro/server/`。前端目录 `playground/src/pro/` 除宿主挂载、演示控制与样式设计器等测试台 UI 外不 import `server/` 任何文件（由隔离守卫测试锁定）。

### 3.0 全站示例 `/pro/demo`（生产级菜单权限同源）

[全站示例](/pro/demo)前端只通过 `<VamisRoot>` 挂载一个 `type: 'pro-admin'` 节点（`playground/src/pro/schema.ts` 的 `buildProDemoAdminSchema`）+ `basePath: '/pro/demo'`，并通过 `provideProAdminHost({ onSessionContext })` 只读获取会话上下文、`provideProExtensions({ hooks: { transformSchema } })` 把本地样式设计器外观叠加到接口下发的配置上。壳配置关键点：

- `schemaUrl: '/api/pro-mock/bootstrap?role=...&loginLayout=...'` 下发远端菜单/页面/插槽 JSON；`access` 配 `{ accessMode: 'frontend', subjectApi: '/api/pro-mock/auth/subject?role=...', onDeny: 'hide' }`；`progressBar: true`；`motion: { sidebar: true, submenu: true, flyout: true, page: 'fade', durationMs: 280 }`；`preferences` 开启并持久化白名单偏好（`namespace: 'vamis-pro-demo-prefs'`）；`schemaViewer: true` 开启 §1.2 当前页 Schema 查看器；内置 `basePath: '/pro/demo'` 子路径深链（非 hash 模式、不污染全局 `#/`），支持 `/pro/demo/dashboard`、`/pro/demo/orders`、`/pro/demo/reports`、`/pro/demo/profile`、`/pro/demo/states` 等刷新直达。未登记路径显示 404，地址保持原样。
- **菜单权限与左侧导航同源，不再用演示假树**：
  - 权限目录树直接由左侧导航**同一份 `pages`** 在后端投影生成（`playground/src/pro/server/menu-rbac.ts` 的 `menuCatalogTree` / `annotatePagesWithMenuAccess`）：同层级、同中文标题、**同菜单图标**（`icon` 同步下发/投影并应用 `iconMap` 解析与目录/页面回退图标），权限 `value` 直接取该节点的菜单权限码（页面 `menu:/路径`，分组 `menu:group:...`）。
  - 角色-菜单授权持久在 Mock 后端的角色授权表（`admin` 系统管理员 / `manager` 部门主管 / `viewer` 访客角色），保存时后端自动补全父目录闭包（`expandWithParentDirs`）并递增 `permissionRevision`（`roleMenuVersion`）。
  - `/bootstrap` 下发的 `pages` 经 `annotatePagesWithMenuAccess` 给非登录节点标注 `access: { codes: [权限码] }`；`pro-admin` 内聚 `ProAccess` 用 `subjectApi` 拉到的当前角色 `codes` 统一判权：无权限菜单 `visible: false` 隐藏，**非分组叶子路由直接输入 URL 访问时内容同样被替换为 403 禁止访问页**；`/admin-report` 接口后端也同时按 `menu:/reports` 权限码鉴权，前端显隐与后端接口权限一致。
  - 「菜单权限」页保存角色授权后，`onEvent.submitSucc` 动作链执行壳内聚动作 `proReloadMenus`，原地重拉左侧菜单与 `subjectApi` 权限主体（并失效相关接口缓存分区），无需刷新浏览器即可看到新权限生效；页面还提供「以所选角色预览左侧导航」一键切换会话角色体验真实效果。
- **业务页面**：统一由 `vamis-pro` 默认 `blocks` 模板外壳渲染（灰底透明页头、独立白卡分块、列表页筛选卡与表格卡分离、同行卡片自动等高，皮肤来自包内 `styles.css` 而非宿主覆盖 CSS）；工作台（指标卡与趋势占位标注演示数据）、订单中心（分页、`orderNo`/`status` 筛选、行详情抽屉、弹窗审核写）、管理报表（权限码 `menu:/reports` 控制菜单与页面/接口访问）、个人中心（资料回填编辑与修改密码）、403/404/500 异常页与 `/states` 加载/合法空/请求失败三态演示。外壳支持品牌落点（`header`/`aside`）、面包屑落点、深色侧栏（`asideDark`）、侧栏收缩（桌面 64px 图标栏 + 浮层子菜单；375px 移动抽屉聚焦/Esc/遮罩/跳转自动收起）、侧栏下部功能区与页脚开关；「样式设计」右侧抽屉与顶栏主题/深浅色/密度 API 共用 `vamis-theme` 命名空间存储。语言切换按钮未登录时在登录页右上角、登录后在后台顶栏，切语言只改 `locale` 与本地化文本，不重建会话。
- **演示控制条**：登录后页顶浮层默认收起，点顶部提示、移到顶部或从账号菜单点「演示控制」展开：可切换 `admin`/`manager`/`viewer` 角色（同步更新会话角色、`?role=` query、权限主体与缓存分区）、设置接口延时、注入业务失败/500 HTML/401/403/版本冲突故障、打开「样式设计」抽屉、一键「重置演示数据」（重置订单、延时、故障与角色授权及首登状态）与「返回产品页」。登录页同样可用页顶提示切换 `split`/`center`/`background` 外观（`loginLayout` 查询参数）。

### 3.1 登录页与登录/登出闭环（已落地）

- **方式**：登录布局标成 `bare: true`、`visible: false`，表单由服务端 `playground/src/pro/server/login-schema.ts` 组装并经 `/api/pro-mock/bootstrap` 下发：密码页用 `panel` 插槽传入 `createCredentialForm` 生成的表单（`form.data` **默认预填 `username: 'admin'`、`password: 'demo-admin-pwd'` 并预勾协议 `agreement: true`**），同时在标题说明区提供「演示账号：admin | viewer」`setValue` 分段按钮可切换填入不同账号，可直接点登录也可改填 `viewer` / `demo-viewer-pwd`；其余登录页用 `mode` 预置面板。登录页 `rememberAccount` 按账号字段白名单（`username`/`phone`）写 `localStorage`，绝不存密码、不查 DOM。
- **首次登录改密**：密码登录支持 `admin` 和 `viewer` 两个账号，Mock 库里 `firstLoginDone` **初始对两者都为 `false`**——任一账号首次登录（且请求未带已完成的客户端标记）都返回 `firstLogin: true`，`pro-admin` 内置 `mustChangePassword`（`field: 'firstLogin'`、`url: '/first-password'`）自动进入 `/pro/demo/first-password` 并写入 `sessionStorage` 待改密标记（硬刷新仍拦截，改密完成前直达其它后台 URL 也会被守卫拦回改密页）。在改密页提交（调 `POST /api/pro-mock/auth/first-password`，按 `account` 或会话标记记录对应账号已完成）成功后清除标记并跳回原目标或工作台；此后该账号登录返回 `firstLogin: false` 直达后台；「重置演示数据」会把 `admin` 和 `viewer` 两个账号的首登状态一并重置。
- **演示账号**：密码登录仅支持 `admin` / `demo-admin-pwd` 或 `viewer` / `demo-viewer-pwd`（其他用户名返回业务码 `4001`）；`manager`（部门主管）不是密码登录账号，通过登录后演示控制条切角色或「角色菜单权限」页的「以所选角色预览左侧导航」体验其菜单视角。短信页 `/login/sms` 任意手机号 + 验证码 `246810`；二次验证页 `/login/verify` 先输账号再输动态口令 `888888`（滑块只挡该页提交）；SSO 页只做站内跳转，不连外部身份服务。
- **闭环规则**：未登录访问后台子页自动跳 `/pro/demo/login?redirect=...`；登录成功跳回安全的 `redirect` 原目标（默认 `/pro/demo/dashboard`）；会话只存 `sessionStorage`（token、角色、昵称，不存密码），刷新自动恢复；点击右上角用户名 →「退出登录」调用会话 `logout()`（触发 `/api/pro-mock/auth/logout` 后端登出并清理本地会话）返回登录页，登录表单仍保持预填。

### 3.2 异步菜单与场景转场示例（`/pro/scene-demo`）

[`/pro/scene-demo`](/pro/scene-demo) 演示「低码平台管理菜单与页面 Schema」的三段式异步加载模型，前端 `SceneDemoView.vue` 只写壳字段、`apiEnvelope`、`menuApi`/`menuOptions`/`menuTransition`、`header` 返回入口与账号下拉以及登录 `body` 插槽，**不内联任何业务页面 Schema**：

- 外层 `pro-admin` 配 `basePath: '/pro/scene-demo'`、`schemaUrl: '/api/pro-mock/scene/shell'`、`logoutUrl: '/api/pro-mock/scene/auth/logout'`、`progressBar`（开启）、`motion`（`page: 'fade'`），以及 `apiEnvelope: { codeField: 'code', successCode: 2000000, successField: 'success', msgField: 'message', dataField: 'data' }`。
- 登录页 `body` 在 `createCredentialForm` 表单（预填 `admin` / `demo-admin-pwd`）下方提供「返回文档站」「返回宣传站」链接按钮；顶栏 `header` 也常驻这两个返回按钮（普通页面与菜单转场页面均可见）。返回按钮统一走宿主 `actionHandlers`（`sceneBackToDocs` → 外层 `router.push('/')`、`sceneBackToLanding` → 外层 `router.push('/pro')`），不经过内层 `basePath` 拼接，不会跳成 `/pro/scene-demo/pro` 这类内层 404 路由。
- 顶栏 `header` 另放 `dropdown-button` 提供三角色切换预览（宿主 `sceneSwitchPreviewRole` actionHandler 调 `/scene/auth/issue-role` 换新 token 后 `session.update`，`pro-admin` 监听到 token 变化自动重拉 `menuApi`）和「退出登录」按钮（`actionType: 'proLogout'`，调 `/scene/auth/logout` 并清会话回登录页）。
- 菜单、转场与页面 Schema 接口契约详见[异步菜单与场景转场](/pro/menu-transition)。

## 4. 壳级加载进度条、动效与菜单样式（progressBar / motion / menuStyle）

### 4.1 `progressBar`：壳顶部加载进度条

`pro-admin` 默认 `progressBar: false`（关闭）。设为 `true` 或配置对象开启：

| 字段 | 默认值 / 约束 | 说明 |
| --- | --- | --- |
| `enabled` | `false`（写 `progressBar: true` 时为 `true`） | 是否启用 |
| `height` | `2`（整数，`1`–`4`） | 进度条像素高度，超出范围抛 `ProCompileError('INVALID_SHELL_CONFIG', path)` |
| `showSpinner` | `false` | 是否在进度条右端显示加载小圆环 |
| `delayMs` | `120`（`>= 0`） | 普通任务延迟多少毫秒后才显示进度条（防快请求闪一下） |
| `minVisibleMs` | `200`（`>= 0`） | 一旦显示的最短停留毫秒数，避免一闪而过 |
| `scope` | `'shell'` 或 `'viewport'`，默认 `'shell'` | `'shell'` 定位在壳容器顶部；`'viewport'` 固定在浏览器视口顶部 |
| `includeApiUrls` | `[]` | 额外纳入进度条的业务接口 URL 前缀列表（默认空，业务接口不追踪） |

**追踪范围（壳级加载才亮条，CRUD 操作不闪条）**：

- 自动追踪：壳 `schemaUrl` 远端配置拉取、`menuApi` 菜单拉取、`access.subjectApi` 权限主体拉取、`App` 路由页面 Schema（`schemaApi`）加载、内联 `pages` 前端路径切换（`route-nav`，纯 URL query 变化如翻页/筛选不触发）、`beforeRouteChange` 守卫钩子执行期任务。路由导航任务使用 `immediate: true` 跳过 `delayMs` 立即显示，仍遵守 `minVisibleMs`。
- 业务 `CRUD` 翻页/筛选/提交、表单保存等普通接口**默认完全不触发**顶部进度条——`wrapFetcherWithProgress` 只包装 `includeApiUrls` 显式匹配到的接口前缀，避免每次点查询顶部都闪。
- 实现内聚在壳内：纯 TS 状态机 `createProProgressController`（`idle` / `active` / `finishing`，`PROGRESS_FINISH_DURATION_MS = 200`）+ 壳内普通 `div` + CSS `@keyframes`，颜色取 `var(--primary)`，不引入第三方进度条 npm 包、不往 `document.body` 塞全局节点或 `!important` 样式。`pro-admin` 开启自己的进度条时会关掉内层 `app.progressBar`，避免双层条叠放。
- JS 控制：组件内 `useProProgress()` 或宿主 `provideProAdminHost({ onProgressContext })` 拿到 `{ start(), doneAll() }`（`start()` 返回幂等 `done` 释放函数，可手动把宿主自定义的壳级加载任务接入进度条）。包根导出 `normalizeProProgressBar`、`createProProgressController`、`PROGRESS_FINISH_DURATION_MS` 与类型 `ProgressBarConfig`、`ProProgressState` 等。

### 4.2 `motion` 与 `menuStyle`：侧栏/菜单转场与激活样式

`motion` **默认开启**（`motion: false` 全部关闭并恢复瞬时切换），`motion: true` 或对象开启：

| 字段 | 默认值 / 约束 | 说明 |
| --- | --- | --- |
| `sidebar` | `true` | 侧栏宽度/折叠过渡 |
| `submenu` | 跟随 `sidebar` | 侧栏内联子菜单展开/收起过渡 |
| `flyout` | 跟随 `sidebar` | 收缩态浮动子菜单过渡 |
| `page` | `false`（可选 `true` / `false` / `'fade'` / `'fade-slide'`） | 主区页面切换过渡方式 |
| `durationMs` | `280`（整数 `100`–`500`） | 统一时长 CSS 变量，所有布局动画共用一个时间轴 |
| `collapseWidth` | `64`（整数 `48`–`96`） | 桌面侧栏折叠后的图标栏宽度（px） |

单时间轴原则：展开侧栏时文字延迟约 `0.35 × duration` 淡入防止折行抖动，收起时文字立即隐藏（`opacity: 0`）避免挤压换行；桌面 `aside` 折叠时 `padding-inline` 同步过渡到 0 使图标中心对齐；移动抽屉位移独立走固定平滑时长不被桌面折叠规则覆盖。`menuStyle` 可选 `'solid'`（默认，实底激活块）或 `'indicator'`（左侧 3px 激活指示条）。包根导出 `normalizeProMotion`、`normalizeProMenuStyle`。

## 5. 用户偏好设置（`preferences`）

`preferences` 在 `pro-admin` **默认关闭**。设为 `true` 或对象开启后，默认在顶栏工具区追加「偏好设置」入口按钮，点击打开右侧偏好抽屉（外观/布局/动效等表单项由 `createProPreferencesForm` 生成），点保存才写入持久化存储并触发 `hooks.onPreferencesChange`。

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `enabled` | `true`（传对象时）；`preferences: false` / 不传为关闭 | 总开关 |
| `namespace` | `'vamis-pro'`（有 `basePath` 时 `'vamis-pro<basePath>'`） | 存储命名空间 |
| `storageKey` | 由 `namespace` 派生默认键 | 自定义 `localStorage` 键名 |
| `persistKeys` | `DEFAULT_PRO_PERSIST_KEYS` | 允许持久化的偏好键白名单：`theme`、`dark`、`density`、`chromeRadius`、`brandColor`、`layout`、`brandPlacement`、`breadcrumbPlacement`、`asideDark`、`sidebarFolded`（也可按需把 `progressBar`、`motion`、`menuStyle` 等加进白名单，如 `/pro/demo`） |
| `defaults` | `{}`（经 `mergeProPreferences` 合并） | 默认偏好值 |
| `extensionFields` | `[]` | 业务自定义偏好表单项（`{ name, label, type, options?, min?, max?, step?, required?, placeholder?, validations? }`） |
| `entry` | `'header'` | `'header'` 自动在顶栏放入口；`'none'` 不自动放（改用壳动作自己放按钮） |
| `entryLabel` | `'Pro.preferences.entry'` | 入口按钮文案（支持词包 key） |
| `withC9` | 按 `createProPreferencesForm` 默认 | 表单是否包含进度条/动效开关项 |
| `applyToDocument` | `false` | `false` 时主题/深浅色/品牌色只作用在当前壳根节点（壳内弹层用壳内局部 portal 跟随深色）；`true` 时写到 `document.documentElement` 全局生效 |
| `storage` | `localStorage` | **仅 JS 可传**的自定义存储适配器（`getItem`/`setItem`/`removeItem`），不能写进 JSON |

壳内同时注册了三个动作处理函数（在 `pro-admin` 子树内可用 `actionType` 调用）：`proPreferencesOpen`（打开抽屉）、`proPreferencesSave`（保存当前表单）、`proPreferencesDiscard`（放弃修改关闭）。`entry: 'none'` 时可自己放一个 `{ "type": "button", "label": "偏好设置", "actionType": "proPreferencesOpen" }`。

持久化安全约束：写入存储前只挑选 `persistKeys` 白名单字段，并递归剔除键名匹配 `/token|password|secret/i` 的敏感字段与函数/`undefined`/`Symbol` 等非纯 JSON 值。

包根纯函数导出：`DEFAULT_PRO_PERSIST_KEYS`、`mergeProPreferences`、`pickPersistablePreferences`、`toThemeChrome`（偏好转 `ThemeChrome`）、`createProPreferencesForm`（偏好表单 Schema）；存储工厂 `createProPreferencesStore` 从 `@maxid-open/vamis-pro/runtime` 导出。

## 6. 访问控制（`access` / `ProAccess`）

`pro-admin` 的 `access` 字段开启内聚权限模型（不配 `access` 时不做权限投影，`accessMode` 缺省 `'frontend'`）。权限模型分层、规则表达式与 `accessExpr` 安全限制、`crudSpec` 权限输入差异、以及「菜单权限管理」功能完整搭建闭环见专题指南[权限管理与访问控制](/pro/access-control)：

### 6.1 壳级 `access` 配置（`ProAccessConfig`）

| 字段 | 类型 / 默认值 | 说明 |
| --- | --- | --- |
| `accessMode` | `'frontend' \| 'backend' \| 'mixed'`，默认 `'frontend'` | 见 §6.2 三种模式语义 |
| `subject` | `ProAccessSubject` | 静态权限主体（`{ roles: string[], codes: string[], userId?, permissionRevision?, attrs? }`），纯 JSON 可写；运行时变化也会自动同步 |
| `subjectApi` | `string \| Record<string, unknown>` | 权限主体接口（如 `/api/auth/subject`）。强制 `cache: 0` 经 `requestApi` 请求，返回的 `data`（或直接主体对象）需含 `roles`/`codes` 等字段；配置后**主体未加载完成前不渲染菜单**，避免越权菜单闪现 |
| `rules` | `Record<string, ProAccessRule>` | 命名规则表，节点写 `access: 'order.approve'` 时若命中 `rules` 同名键就引用该规则；规则形如 `{ codes?: string[] \| { all?, any? }, roles?: ..., mode?: 'all' \| 'any', accessExpr?: string }` |
| `onDeny` | `'hide' \| 'disable' \| 'forbidden' \| 'fallback'`，路由默认 `'hide'` | 路由/菜单默认拒绝策略（注意菜单不支持 `disable`，配了会抛 `ProCompileError('INVALID_ACCESS_RULE', ...)`，见 §6.3） |
| `onRouteUnlisted` | `'forbidden' \| 'allow'`，默认 `'forbidden'` | 仅 `accessMode: 'backend'` 生效：后端未下发该路由时，是否把 `App` 默认兜底路由（`isDefaultPage`）内容替换为 403 页；设 `'allow'` 保留原兜底行为 |
| `fallback` | `SchemaObject` | `onDeny: 'fallback'` 时默认替换显示的兜底 Schema（路由节点自身的 `fallback` 字段优先于它） |

`subjectApi` 返回主体的 `permissionRevision` 若缺省，`pro-admin` 会按主体内容指纹自动维护递增版本；每次应用主体时会把 `{ accessSubject }` 注入 Vue 数据链 Scope（穿透内部 `page`/`form`/`crud` 的 `parentScope.resolved()`），让按钮/字段的 `visibleOn` / `disabledOn` 公式直接引用 `accessSubject.codes` 等变量实时重算，并通过 `setEnvCacheIdentity(childEnv, { userId, permissionRevision })` 切换接口缓存分区、中止旧身份在途请求，防止串角色缓存数据。

### 6.2 三种 `accessMode`

| 模式 | 菜单来源与判权逻辑 |
| --- | --- |
| `frontend`（默认） | 菜单来自内联 `pages` 或 `menuApi`（或 `schemaUrl` 下发的 `pages`）；`pro-admin` 在本地用 `subject`/`subjectApi` 对每个非公开路由节点的 `access` / `accessExpr` 求值，按 `onDeny` 投影显隐与页面内容（适合后端只给「权限码集合 `subjectApi`」、前端按码判权的架构） |
| `backend` | 菜单直接以后端 `schemaUrl` 下发的 `pages` 为准（后端已裁好菜单，本地不逐个判 `access`）；额外通过 `onRouteUnlisted` 把未下发路由的兜底页替换为 403，拦截手动拼 URL 直达。本地内联 `pages` 里未被后端覆盖的登录页（`bare`/登录类型）会自动补齐 |
| `mixed` | 合并内联 `pages` 与远端 `schemaUrl` 的 `pages`（`mergeMixedAdminPages` 按路径与分组顺序匹配合并，本地节点的 `access`/`onDeny` 优先保留）；非公开路由**同时满足「在后端 `pages` URL 集合内」且「本地 `access` 规则通过」才放行**，任一不满足按 `onDeny` 处理 |

登录页、`bare: true`、`isDefaultPage: true`（404）等公开节点不做权限裁剪（`backend` 模式例外处理兜底页见上表）。

### 6.3 节点级字段与 `onDeny` 行为

- **路由 `pages[]` 节点**可写：`access`（`ProAccessRule` 对象、`rules` 命名键字符串，或直接写 `accessExpr` 表达式字符串——字符串先查 `rules` 键，查不到就当 `accessExpr` 处理，并经 `assertSafeAccessExpr` 安全字符校验）、`accessExpr`（单独写表达式）、`onDeny` 或 `accessOnDeny`（覆盖默认值）、`fallback`（`onDeny: 'fallback'` 时该路由的兜底 Schema）。这些权限字段在编译进内层 `app.pages` 前会被剥掉，内层只收到原生 `visible` 与替换后的 `schema`。
- **页面内部 Schema 节点**（`pages[].schema` 里的按钮、表单项、列容器等）：`pro-admin` 自动调用 `compileNodeAccessInSchema(schema, { rules, defaultOnDeny: 'hide' })`，把节点上的 `access` / `accessExpr` / `accessOnDeny`（内部节点用 `accessOnDeny`，不读 `onDeny`）深度编译成底座原生 `visibleOn` / `disabledOn` / 互斥兄弟节点（只遍历 Schema 子节点槽位，不会把业务 `data` 对象里的同名字段误当权限字段；内部节点上 `forbidden` 也映射为 `disabledOn` 禁用而非 403 页，四态对照表见[权限管理与访问控制](/pro/access-control) §5.2）。

`onDeny` 各取值在**路由/菜单**上的表现：

| `onDeny` | 侧栏菜单表现 | 非分组叶子路由直达表现 |
| --- | --- | --- |
| `'hide'`（默认） | `visible: false` 从菜单隐藏 | 路由内容替换为 403 禁止访问页（删 `schemaApi`） |
| `'forbidden'` | 菜单保留可见（若原本未隐藏） | 点击或直达均显示 403 禁止访问页 |
| `'fallback'` | 菜单保留可见 | 页面替换为节点 `fallback` → `access.fallback` → 内置默认提示页 |
| `'disable'` | **不支持**：抛 `ProCompileError('INVALID_ACCESS_RULE', ...)`，请改用 `'forbidden'` 或 `'hide'`（`disable` 只用于按钮/表单项等页面内部节点） | 同左 |

> 安全边界：前端 `ProAccess` 负责菜单显隐、页面内容与交互收敛，**不能替代后端鉴权**。业务接口和页面 Schema 下发接口必须在后端独立校验权限（如 `/pro/scene-demo` 的 `/page-schema` 对未授权页面编码返回业务码 `40301`，`/pro/demo` 的 `/admin-report` 校验 `menu:/reports` 权限码）。

包根纯函数与工具导出：`compileAccessExpr` / `buildAccessExpr`（规则转 `ARRAYINCLUDES(accessSubject.codes, ...)` 公式字符串）、`evaluateAccess` / `evaluateAccessDetail`（JS 侧求值）、`projectAccessOnNode`（单节点投影）、`compileNodeAccessInSchema`（子树编译）、`assertAccessToken` / `assertSafeAccessExpr`（安全校验），以及菜单投影辅助 `projectAdminMenuTree`、`mergeMixedAdminPages`、`collectAdminPageUrls`。运行时上下文用 `useProAccess()`（`/renderers` 导出）读取 `{ subject, ready, setSubject, refresh }`。

## 7. 元数据 CRUD、字典与 E-1 预编译模板

以下编译器与模板全部从 `@maxid-open/vamis-pro` **包根**导出（纯 JSON 进、纯 Schema JSON 出，不依赖 Vue，可在服务端或构建期执行）：

### 7.1 `compileResourceCrud(spec)`（`ProCrudSpec`）

相比 §2 的 `mode: 'resource'` 简版，`compileResourceCrud` 面向完整的列表/表单/详情元数据驱动场景：

| `ProCrudSpec` 字段 | 说明 |
| --- | --- |
| `resource` / `name` / `label` / `primaryField` | 资源名（必填）；CRUD 实例 `name`（缺省由 `resource` 派生如 `ordersCrud`，同页多实例可用 `options.idPrefix` 前缀区分，不用随机数）；显示名；主键字段默认 `'id'` |
| `fields` | `ProResourceField[]`（必填）：每项 `{ name, label?, type?, options?, dict?, filterable?, sensitive?, required?, validations?, validationErrors?, requiredOn?, disabledOn?, visibleOn?, hiddenOn?, static?, placeholder?, editable?, formProps?, columnProps?, display?, views?, colSpan?, access?, accessOnDeny? }`；`sensitive: true` 字段强制不进 URL query 同步白名单 |
| `actions` | `ProCrudActions`：`list`（`ProApiBinding` 必填）、`read` / `detail`、`create` / `update` / `remove` / `batchRemove`（别名 `bulkRemove`）/ `batchUpdate`（类型均已声明；当前 `batchUpdate` 仅做形状与接口绑定预检，尚未生成批量编辑按钮 UI）、`extra`（额外自定义按钮 Schema 数组） |
| `dicts` | `Record<string, ProDictSpec>` 命名字典表，字段通过 `dict: 'statusDict'` 引用 |
| `presentation` / `detail` | 详情与新建/编辑表单的默认承载方式 `'dialog'`（默认，弹框）或 `'drawer'`（抽屉）；`detail` 详情开关（`true`/`false`）与 `{ label?, presentation? }`，其中 `presentation` 缺省继承顶层 `presentation`，也可单独指定 `'dialog'` 或 `'drawer'` |
| `versionField` / `concurrency` | 乐观锁版本字段（写动作自动带版本参数） |
| `columnsTogglable` / `filterTogglable` / `filterDefaultVisible` / `persistColumnsKey` | 列显隐开关（映射原生列配置）、筛选区开关/默认展开、列显隐本地持久化键（映射原生 `persistKey`） |
| `syncLocation` / `view` / `search` | URL query 同步（`view.syncLocation` 优先，顶层 `syncLocation` 兜底，默认 `true`；在 `app` 壳内由 `AppRouteOwner` 按字段白名单同步）、视图模式 `{ mode?: 'table' \| 'list' \| 'cards', pageSize? }`、搜索配置 |
| `refresh` | 轮询刷新 `{ mode: 'manual' \| 'interval' \| 'event', intervalMs?, silent?, stopWhenModalOpen? }`（映射底座 CRUD 轮询能力，弹窗打开时可暂停） |
| `toolbar` / `headerToolbar` / `unsavedGuard` | 工具栏槽位自定义项（字符串预置位或 Schema 节点）与表单未保存离开提醒 |
| `pageChrome` | CRUD 块外壳模板：`'blocks'`（默认，筛选卡与表格卡分离为独立白卡、CRUD 挂 `vamis-pro-crud` 类）｜`'flat'` 或 `false`（不挂 CRUD 块类，纯原生 CRUD 结构）；同步受 `validateProCrudSpec` 与 `PRO_CRUD_SPEC_JSON_SCHEMA` 约束 |

`ProResourceActionBinding` 在 `ProApiBinding`（`url` 与 `operation` 二选一，平铺或 `{ api: { ... } }` 嵌套均可，不能同给或同缺）基础上支持：`enabled`（`false` 关闭该动作）、`label` / `confirmText` / `confirmTitle`、`presentation`（`create`/`update` 的 TS 类型为 `ProOverlayPresentation`，即 `'dialog'`（默认）或 `'drawer'`；纯 JS 绕过类型传 `'page'`/`'inline'` 时运行时仍抛 `UNSUPPORTED_PATTERN`）、`afterSuccess`（`'stay'` / `'back'` / `'detail'`）与 `afterSuccessUrl`、`versionField`、`dataFields`（提交字段白名单）、`access` / `accessOnDeny`（`'hide'` 或 `'disable'`）以及 `visibleOn` / `disabledOn`。`batchRemove` 默认请求体为 `{ ids: '$ids' }`（原生批量主键），也可通过 `data` 自定义映射。

详情弹层方式的取值优先级（高到低）：`actions.read.presentation`（启用时）> `actions.detail.presentation` > `detail.presentation` > 顶层 `presentation` > `'dialog'`。详情与写表单的 `presentation` 只接受 `'dialog'` 或 `'drawer'`，传入其它值、`enabled` 非布尔或 `label` 为空串都会抛 `INVALID_RESOURCE_SPEC` 并精确指向对应的 `presentation` / `enabled` / `label` 路径，不会静默回退；抽屉表单在 `submitSucc` 时自动追加 `closeDrawer` 并定点 `reload` 列表，弹框表单沿用原生提交成功后自动关闭。

配套包根导出：

- `compileProApiBinding(binding, path, defaultMethod)`：把 `url` 或 `operation` 绑定归一成标准 `ApiObject`。
- `compileProDict(dict)` / `dictOptionsToMap`：`ProDictSpec` 支持静态 `options` 或远端 `source` / `api`（`source` 与 `api` 互斥、`options` 与二者互斥，三选一必填），远端字典支持 `labelField`（默认 `'label'`）/ `valueField`（默认 `'value'`）与 `cacheKey`；编译返回 `{ kind: 'static' | 'remote', ... }`。字典接口缓存精确失效用 `@maxid-open/vamis-pro/runtime` 导出的 `invalidateDictCache(env, target, dicts?)`——内部只调 `env.invalidateApiCache` 按 `urlPrefix` 或 `operation` 精准清除对应字典缓存（`target` 可直接传字典键名、`/url` 前缀或 `{ operation }`），不清空其它缓存分区。
- `compileProFields(fields, mode, options)`：把同一组 `ProResourceField` 按 `'filter' | 'search' | 'form' | 'create' | 'edit' | 'list' | 'column'` 等视角编译成对应 Schema 控件数组。
- `compileProDescriptions(fields 或 options)` 与 `compileProStatFilterCards(options)`：分别编译详情描述列表与可点击筛选的指标卡区 Schema。
- `validateProBindings(schema, options)`：静态预检 Schema 中的组件 `type` 是否在内置已注册 type 集合内（`options.knownTypes` / `options.customTypes` 追加白名单），返回 `{ path, type, level, message }` 形式的 `ProBindingDiagnostic[]` 诊断列表（未命中项 `level: 'error'`，不抛异常，适合构建期 CI 拦截未知组件 `type`）。
- `mapSchemaNodes(schema, predicate, updater)` 与 `withResourceActionOverrides(schema, overrides)`：纯数据局部覆写助手（深拷贝不改原对象，做原型键与危险数据校验）。
- `validateProCrudSpec(spec, options?)` 与 `PRO_CRUD_SPEC_JSON_SCHEMA`：编译前一次性收集输入侧诊断（`path` 为输入侧 RFC 6901 JSON Pointer，根 `''`，含 `field.type` 词表、`presentation`、布尔/枚举与 `pageChrome` 校验；未知键与重复字段名给 `warning`）与 Draft 2020-12 严格 JSON Schema 常量（可直接交 Ajv 或模型 Structured Output）。
- `compileProNode(node)` / `compileProPageNode` / `compileProResourceNode` / `compileProLoginNode`：与运行端 `pro-*` 渲染器同一实现的纯函数整节点展开器（详见[接入指南](/pro/getting-started)与 `packages/vamis-pro/README.md`）。
- 页面外壳纯函数 `applyProPageChrome` / `applyProCrudChrome` / `createProBlockCard` 等：见 §1.1「用户 / Agent 扩展原语」。

### 7.2 E-1 预编译 `vamis.template/v1` 模板

包根内置三份深冻结的 `UiTemplate` 纯数据模板（`apiVersion: 'vamis.template/v1'`、`kind: 'UiTemplate'`，可在低码平台资产库或构建期直接注册复用）：

| 常量 | `metadata.name` | 用途 |
| --- | --- | --- |
| `PRO_CRUD_RESOURCE_TEMPLATE` | `vamis-pro.preset.crud-resource` | 通用 CRUD 资源页（`listUrl`/`createUrl` 必填，`crudName`/`pageTitle`/`createButtonLabel`/`titleColumnLabel`/`perPage` 可配） |
| `PRO_DETAIL_TEMPLATE` | `vamis-pro.preset.detail-basic` | 基础详情页骨架；详情接口 URL 为可选参数，省略时不硬造接口而进入 `pendingBindings` 返回骨架 |
| `PRO_PREFERENCES_FORM_TEMPLATE` | `vamis-pro.preset.preferences-form` | 偏好设置表单页骨架 |

模板实例化用 `@maxid-open/vamis-core` 导出的统一函数 `instantiateSchemaTemplate(template, params, options?)`（不是 Pro 专有函数）：

- 先经 `validateTemplate` 校验模板结构与 `params` JSON Schema（含必填、正则 `pattern`、URL 安全协议校验如拒绝 `javascript:`），失败返回 `{ ok: false, code, jsonPointer, message, diagnostics }`。
- 成功返回 `{ ok: true, schema, sourceMap, requirements, pendingBindings }`：`schema` 是可直接挂载的 `SchemaObject`（可继续过 `JSON.stringify`/`parse` 纯 JSON 下发），`pendingBindings` 列出未传 URL 参数而留待宿主补绑的槽位。

```ts
import { instantiateSchemaTemplate } from '@maxid-open/vamis-core'
import { PRO_CRUD_RESOURCE_TEMPLATE, compileResourceCrud } from '@maxid-open/vamis-pro'

// 方式一：元数据字段 + 动作绑定编译 CRUD
export function buildOrderCrudPage() {
  return compileResourceCrud({
    resource: 'orders',
    label: '订单中心',
    presentation: 'drawer', // 详情与新建/编辑默认都用抽屉交互
    detail: { enabled: true, presentation: 'dialog' }, // 详情单独指定为弹框；编辑未单独指定则继承抽屉
    fields: [
      { name: 'orderNo', label: '订单号', filterable: true },
      { name: 'status', label: '状态', filterable: true, options: [{ label: '待处理', value: 'pending' }, { label: '已完成', value: 'done' }] },
    ],
    actions: {
      list: { url: '/api/orders', method: 'get' },
      create: { url: '/api/orders', method: 'post', presentation: 'dialog' }, // 新建单独指定为弹框
      update: { url: '/api/orders/${id}', method: 'put' }, // 编辑继承顶层 presentation='drawer'
    },
  })
}

// 方式二：实例化 vamis.template/v1 预编译模板
export function buildOrderCrudFromTemplate() {
  const res = instantiateSchemaTemplate(PRO_CRUD_RESOURCE_TEMPLATE, {
    listUrl: '/api/orders',
    createUrl: '/api/orders',
    pageTitle: '订单中心',
  })
  if (!res.ok) throw new Error(`${res.code}: ${res.message}`)
  return res.schema
}
```

## 8. 文档站双通道 Mock（已落地 `/api/pro-mock/`）

全站示例配套 Mock 全部由文档站工程的 Pro 后端目录 `playground/src/pro/server/` 提供（**不进入 `vamis-pro` 包**）。`playground/src/mock/handler.ts` 对 `/api/pro-mock/` 前缀前置分发到 `handleProMock({ method, pathname, query, body, headers })`（并透传请求头供 scene 接口解析 Bearer 角色），因此开发环境 Vite 中间件与生产静态站的 `installMockFetch` 命中同一份处理器，纯静态部署（如 GitHub Pages）无需后端即可返回数据：

- **壳与权限主体端点**：
  - `GET /api/pro-mock/bootstrap?role=admin|manager|viewer&loginLayout=split|center|background`：返回 `{ status: 0, data: { schema } }`，`schema` 为纯 JSON 壳配置（含 `pages`、登录页、首登改密页、顶栏与侧栏插槽，且 `pages` 已由 `annotatePagesWithMenuAccess` 标注 `access.codes`）。
  - `GET /api/pro-mock/auth/subject?role=...`：返回 `ProAccess` 权限主体 `{ roles, roleLabel, codes, permissionRevision }`（放在标准信封 `data` 内），供 `access.subjectApi` 消费。
- **同源菜单权限 RBAC 端点**（挂在 `/api/pro-mock/benchmark/` 路由组内）：
  - `GET /api/pro-mock/benchmark/menu-tree`：从左侧导航同一份 `pages` 投影的权限分配树（含节点 `icon`、`value` 权限码、`label` 中文标题与层级）。
  - `GET /api/pro-mock/benchmark/role-menus?targetRole=...`：指定角色当前已授权的菜单码与最小勾选集合。
  - `GET /api/pro-mock/benchmark/roles`：三个角色（`admin`/`manager`/`viewer`）及各自当前勾选菜单码列表。
  - `POST /api/pro-mock/benchmark/roles/{role}/menus`：保存角色菜单授权，请求体 `{ menuIds: string[] }`（非数组返回业务码 `4006`），后端补全父目录闭包并递增权限版本。
- **场景转场示例端点**（`/api/pro-mock/scene/*`，统一非标准信封 `{ code: 2000000, message, success: true, data }`，业务失败 HTTP 200 + 非成功 `code` + `success: false`）：
  - `GET /scene/shell`：壳外观配置（不含 `header` 用户区，避免覆盖宿主内联 `header`）。
  - `POST /scene/auth/login`（`admin`/`demo-admin-pwd`、`manager`/`demo-manager-pwd`、`viewer`/`demo-viewer-pwd`）、`POST /scene/auth/logout`（记录带 Bearer 的登出请求）、`POST /scene/auth/issue-role`（演示角色切换签发 token）。
  - `POST /scene/menu/tree`：按当前 Bearer 角色授权过滤后的业务菜单树（含 `extend.type` `'0'` 目录 / `'1'` 菜单 / `'2'` 按钮 / `'3'` 转场容器）。
  - `GET|POST /scene/page-schema?code=${key}`：按页面编码下发页面 Schema，同时校验当前角色授权（未授权返回业务码 `40301`，不存在返回 `40404`）。
  - `/scene/projects`、`/scene/device-overview`、`/scene/devices` 业务数据接口，以及 `/scene/permission/menu-tree`、`/scene/permission/role-menus`、`POST /scene/permission/roles/{role}/menus` 权限管理接口（保存后 `grantVersion` 递增）。
- **订单与业务网关**：`GET /api/pro-mock/orders`（分页与 `orderNo`/`status` 筛选）、`POST /api/pro-mock/orders/{id}/approve`（`version` 乐观锁审核，viewer 或无权限角色 HTTP 403，版本/状态冲突返回业务冲突码）、`GET /api/pro-mock/menu?role=...`、`GET /api/pro-mock/admin-report?role=...`（同时校验 `menu:/reports` 权限码）、`POST /api/pro-mock/auth/login`、`POST /api/pro-mock/auth/first-password`、`POST /api/pro-mock/auth/logout`、`GET /api/pro-mock/auth/profile`、`POST /api/pro-mock/auth/password` 以及 `/benchmark/*` 对标业务端点。
- **演示控制与故障注入**：`POST /api/pro-mock/control/delay`（`{ delayMs }` 或单次 `?delayMs=200`）、`POST /api/pro-mock/control/scenario`（`businessError`/`fail500`/`unauthorized401`/`forbidden403`/`writeConflict` 等）、`POST /api/pro-mock/control/reset`（重置订单、场景、延时、日志、角色授权与 Mock 侧首登状态）、`GET /api/pro-mock/control/requests`（脱敏请求日志）。
- **隔离保证**：`/api/pro-mock/` 下未注册的端点直接返回 HTTP 404（方法不符 405，scene 业务未定义按 scene 信封返回），不会落入通用示例 Mock 兜底；原有 `/api/mock2/*` 等组件示例请求完全不受影响。请求日志仅记录白名单参数，不记录密码或令牌值。

## 9. 可视化设计器（vamis-editor）中的 Pro 设计与组件扩充

文档站 `/editor` 采用**结构零特殊**与**标准组件注册**模型：**作者态 Schema 树 = 画布组件树 = 大纲树**。设计态 Schema 只包含 Vamis 组件类型（原生组件与经 Vamis 注册机制注册的生产级组件），不包含 `pro-admin` / `pro-page` / `pro-login` / `pro-resource` 黑盒父节点，也不需要 `designMode` 旗标。Pro 在编辑器里以「模板 + 能力」方式进入，组件扩充则以 Vamis 标准组件注册机制进入。

包边界与职责划分：

- 开源包 `@maxid-open/vamis-editor` 不反向依赖私有包 `@maxid-open/vamis-pro`。编辑器只提供通用内建支持：模板物料插件（任何 `UiTemplate` 实例化为普通 Schema 后上架）与**已注册组件内建接管**（`RegisteredComponentsPlugin` 等通用能力）；不再提供也不推荐任何按 Block 类型逐个注册编辑器插件的旁路桥（`createBlockEditorPlugins` 已移除）。
- `vamis-pro` 保留两类纯消费方式：运行端直接消费紧凑 JSON 的 `pro-*` 渲染器（宿主调用 `registerProRenderers()`），以及供模板/宿主调用的纯编译函数与纯 TS 运行时能力（`compilePageLayout`、`compileResourceCrud`、`compileLoginPage`、`createAdminApp`、`createAdminRuntime` 等）。设计器侧模板生成不依赖 `registerProRenderers()`。
- 宿主模板物料与示例在 `playground/src/editor/templates/` 与 `playground/src/editor/samples.ts`，由 `playground/src/views/EditorView.vue` 只传模板物料插件给 `<VamisEditor>` 即可；业务组件自己在组件库侧完成 Vamis 标准注册。

### 9.1 组件不断扩充的正道：通过 Vamis 注册机制注册生产级组件

Vamis 扩充组件库的标准方式是让新组件走 **`registerRenderer` 标准注册机制**，同时登记标准组件契约（`ComponentContract`）与契约词包——组件一旦注册，就是 Vamis 组件目录的一员：运行时（`<VamisRoot>`、`vamis.embed`、SDK）、类型目录与代码补全、Schema 校验、AI 契约与设计器全部同源消费这一份注册信息。

- **内置生产级扩充组件示例：水印 `watermark`**（轨道 B 自有 `type`，分类展示 `display`，在 `packages/vamis/src/renderers/display/Watermark.vue` 实现，于 `packages/vamis/src/extras/display.ts` 随全量注册表调用 `registerRenderer({ type: 'watermark', component: Watermark })` 并 `registerComponentContract(WATERMARK_CONTRACT, { locales })`）：
  - 容器结构：通过 `body` 插槽包裹任意原生或其他已注册子积木（子内容正常文档流渲染），水印覆盖层 `position: absolute`（或 `fullPage` 时 `fixed`）且 `pointer-events: none` 保证下层按钮/表单点击穿透；设计器中插槽里的子组件与画布外原生组件一样可以点选、改属性、拖入与替换。
  - 可编辑属性（全部由标准契约面板渲染）：`content`（支持 `$` 模板变量与换行多行）、`image`（图片水印）、`rotate`、`fontSize`、`color`（留空读取 `--watermark-color` 主题令牌）、`opacity`、`tileWidth`、`tileHeight`、`imageWidth`、`imageHeight`、`zIndex`、`fullPage`。
  - 离屏 Canvas 绘制与降级：图片水印异步加载完成后合成底图；无 `document`、无 2D Canvas context（如 SSR 与轻量测试环境）或 `toDataURL` 受限时安全降级，不抛错、不阻塞子组件。
  - 专有动作：`updateWatermark`（运行时覆盖文字/旋转角/透明度，不改写 Schema）与 `refreshWatermark`（重新读取主题令牌重绘底图），通过标准组件动作机制（`actionType` + `componentId` + `args`）触发：`componentId` 对应目标水印的 `id`（支持 `${}` 表达式，跨数据域全树查找），组件 scoped 注册与内置组件一致（`id` 为 `schema.id`，`name` 优先取 `schema.id`），走标准 `doAction`。
- **宿主扩充自己的生产级组件**：在自己的组件模块初始化时调一次 `registerRenderer`，把 `contract`（标准 `ComponentContract`）与 `contractLocales` 一并传入即可：
  - 一次调用同步完成渲染器注册、运行时契约登记、词包 `registerLocalePack` 与 YAML/JSON 补全目录注册；
  - 契约 `properties` 默认写回节点顶层同名字段；若字段值放在 `props` 参数袋（如 `schema.props.threshold`），在该属性上声明 `bindPath: 'props.threshold'` 即可让设计器面板与校验按此路径读写（`auto` 标量控件类型保持 string/number/boolean）；
  - 契约 `slots` 声明子 Schema 插槽（`key`、`multiple`、`acceptTypes`、`minItems`、`maxItems`）：设计器自动生成插槽投放区（含类型/数量过滤）、把插槽子树索引进大纲与画布路径；`multiple: false` 插槽以单对象存储，支持原位替换子组件，禁止删除/移动把它变成数组；
  - 契约 `events` 自动进入事件编辑器候选；契约 `actions` 既可在组件自身事件面板配置，也会汇总进其他节点（如按钮）的事件动作弹窗（默认分组「组件」，自动携带标准 `componentId` 目标组件字段），可在契约动作上用纯数据 `fields` 声明 `args.*` 参数控件（如 `args.content` 文本、`args.opacity` 数值），弹窗确认后生成 `{ actionType, componentId, args }` 标准动作；运行时按 `componentId`（对应 `schema.id`）跨数据域定位组件 scoped `doAction` 执行，与 Amis / Vamis 的 `componentId` 约定完全一致。

### 9.2 模板分组、物料分组与示例入口

- **物料上架规则**：内建 155 项 `paletteGroups`（轨道 A）仍走原有物料与面板插件，行为完全不变；通过 Vamis 标准注册机制扩充、带契约（或 `RendererSchema` 自述）且未进内建 `paletteGroups` 的组件（如 `watermark` 和宿主新注册的组件）由设计器内建通用层自动上架到「自定义组件」页签的对应分类分组，并自动获得属性/外观/事件三页签面板。只写 `{ type, component }` 的内部渲染控件不会被误上架为物料。
- **模板物料四组**（左侧「自定义组件」页签，`vamis.template/v1` 插入即实例化为普通 Schema）：
  - **空白模板**：空白页、空白容器、空白驾驶舱画布、空白积木壳（顶栏 + `nav` + 内容容器）、空白工作区，支撑工作流、审批、大屏、安防、消防等非模板业务从零组装。
  - **页面模板**：`compilePageLayout` 实例化的 12 种布局，全部是原生 `page`/`panel`/`form`/`grid`/`crud` 积木（默认带 `pageChrome: 'blocks'` 结构类与包级分块/同行等高皮肤；宿主调用纯函数时也可传 `pageChrome: 'flat' | false` 生成其它外壳模板，插入画布后仍是可逐块编辑的普通节点）。
  - **业务模板**：`compileResourceCrud` 展开的 CRUD 与 `compileLoginPage` 三种外观登录页。
  - **应用壳模板**：`createAdminApp` 生成的原生 `app` 壳（`side`/`top`/`mix`），顶栏按钮用 `actionType: 'setAppearance'` 切当前实例外观。
- **示例入口**：打开 `/editor`（默认示例为 `security` 安防管理，同时展示水印容器与插槽内原生组件编辑），顶部下拉或 `?sample=<key>` 支持 `blank`（空白页）、`workflow`（流程审批组装 + 动态水印）、`cockpit`（驾驶舱大屏 + 水印动作与局部换肤）、`security`（安防管理 + 水印）、`shell-blocks`（纯积木拼装壳）、`app-shell`（原生 `app` 壳）。全部示例 Schema 零 `pro-*`、零临时玩具类型。宣传页 `/pro` 的 Hero 区已提供「在设计器中拼装」直达入口。

### 9.3 统一运行时外观配置

运行时外观由 core 的 `RuntimeAppearanceConfig` 统一描述，字段为 `pack`（兼容旧字段 `theme` 主题包名）、`dark`、`density`、`chromeRadius`、`brandColor`、`cssVars`，统一由 `applyRuntimeAppearance(target, config)` 落到指定 DOM 元素并返回精确撤销函数。支持三个层级：

1. **实例级默认外观**：在根 Schema 节点上写 `appearance`（不限于 `app.viewport`，`page`/`container`/Block 根均可），并令根节点处于局部作用域（`appearanceScope: 'local'`，或给 `<VamisRoot appearance-scope="local" :appearance="...">` 显式传入 `appearance`）。局部模式下主题属性、`.dark`、色阶 CSS 变量只写当前实例根元素，浮层容器默认挂到本实例内，不改 `document.documentElement`；`pro-admin` 运行时遇到 `appearanceScope: 'local'` 也走同一 `applyRuntimeAppearance` 局部包裹层，默认（非局部）仍保持原全局同步行为。
2. **运行时动态切换**：三种同源入口——组件 ref 调用 `setAppearance(partial)`（core `VamisRoot` 与 `@maxid-open/vamis` 公开包装入口 `VamisApp` 均已暴露）、宿主/环境调 `env.updateAppearance(partial)`、Schema 内普通按钮写 `actionType: 'setAppearance'` 配 `args`（如 `{ dark: true, pack: 'amber' }` 或 `{ cssVars: { '--colors-brand-5': '#38bdf8' } }`）。动态修改合入当前实例状态，多实例同页互不串扰。
3. **节点级样式覆盖**：单个积木节点上的 `cssVars`（节点内联 CSS 变量）与 `style` / `className`，只作用于该积木及其后代。

局部外观落点分两类：`VamisRoot` 根元素是自己的模板节点，局部外观（`data-theme`/`data-accent`/`.dark`/`data-density`/`data-vamis-radius`/CSS 变量）直接由声明式绑定驱动；`pro-admin` 的局部包裹层（`[data-pro-local-theme]`）用 `applyRuntimeAppearance(el, config)` 配合监听回调 `onCleanup` 先还原上一次写入。不要手动改内层子组件 DOM 的 class——子组件异步重渲染的 `:class` 补丁会把手改类名冲掉。

外观分层 token、主题包/预设组合与覆盖优先级的完整规范见 [样式设计规范](/pro/style-design)（机器可读 token 字典由包根 `listProStyleTokens()` 导出）。

继续阅读：[样式设计规范](/pro/style-design) · [异步菜单与场景转场](/pro/menu-transition) · [企业协议接入](/pro/protocol-integration) · [认证模板与密码保护](/pro/auth-templates) · [全站示例](/pro/demo) · [返回 Pro 宣传页](/pro)
