import type { RendererSchema } from '@maxid-open/vamis-core'

/**
 * Pro 四个内置 Schema Type 的同置能力自述元数据（纯数据模块：只允许 `import type`，零运行时 import、零注册副作用）。
 * 口径对齐组件契约单一来源规范：
 * - 只声明运行端真实消费的 **JSON 可下发** 字段；函数型扩展（hooks / override / wrap / wrapFetcher / pickSchema 等）
 *   归 JS 扩展 API（`registerProRenderers` / `provideProExtensions`），不写成 JSON 属性假配置；
 * - `name` / `description` / `properties` 经 `registerRenderer({ schema })` 统一进入 core `TYPE_CATALOGS` 与
 *   Schema 智能感知，不另维护第二份运行时/编辑器清单。
 */

export interface ProRendererTypeMeta {
  name: string
  description: string
  schema: RendererSchema
}

const PAGE_CHROME_PROPERTY = {
  title: '页面外壳模板',
  description: "页面分块模板外壳：'blocks'（默认，灰画布透明页头 + 独立白卡积木块、CRUD 筛选卡与表格卡分离）| 'flat'（整页白纸）| false（纯原生不加 Pro 外壳类）",
}

const ADMIN_SHELL_PROPERTIES: RendererSchema['properties'] = {
  brandName: { title: '品牌名称', description: '后台品牌名（字符串字面量或词包 key）' },
  logo: { title: '品牌 Logo', description: '顶栏/侧栏品牌区 Logo 图片地址' },
  layout: {
    title: '壳布局',
    description: '后台整体布局方式',
    detail: "可选 'side'（侧栏）| 'top'（顶栏）| 'mix'（混合），默认 'side'",
  },
  brandPlacement: {
    title: '品牌落点',
    description: 'Logo 与品牌名位置',
    detail: "可选 'header'（顶栏，默认）| 'aside'（侧栏品牌区）",
  },
  breadcrumbPlacement: {
    title: '面包屑落点',
    description: '面包屑展示位置',
    detail: "可选 'main'（内容区，默认）| 'header'（顶栏）",
  },
  mode: { title: '壳模式', description: "可选 'admin'（整屏多页后台，默认）| 'embed'（单页嵌入，仅取首个页面）" },
  collapsibleSidebar: { title: '可折叠侧栏', description: '是否允许折叠侧栏，默认 true' },
  sidebarFolded: { title: '侧栏默认折叠', description: '侧栏初始是否收起为图标列' },
  showBreadcrumb: { title: '显示面包屑', description: '是否展示面包屑导航，默认 true' },
  asideDark: { title: '侧栏单独深色', description: '侧栏使用深色配色而不切换整页深色' },
  sidebarWidth: { title: '侧栏宽度', description: '侧栏展开宽度像素值（160–480）' },
  headerHeight: { title: '顶栏高度', description: '顶栏高度像素值（48–96）' },
  appearance: { title: '外观配置', description: '主题包 theme、dark 深色、brandColor 品牌色、density 密度、chromeRadius 壳圆角、colorWeak 色弱辅助、grayMode 灰色模式' },
  contentWidth: { title: '内容区宽度', description: "可选 'fluid'（默认自适应）| 'fixed'（居中限宽）" },
  contentMaxWidth: { title: '内容区最大宽度', description: 'contentWidth 为 fixed 时的最大像素宽度（960–1920，默认 1200）' },
  showHeader: { title: '显示顶栏', description: '是否显示应用顶栏，默认 true' },
  showMenu: { title: '显示导航菜单', description: '是否显示侧栏/导航菜单，默认 true' },
  menuHeader: { title: '显示品牌区', description: '是否显示顶栏/侧栏菜单头中的品牌 Logo 与名称，默认 true' },
  fixedHeader: { title: '顶栏吸顶', description: '壳顶栏是否在文档流滚动时吸顶，默认 false' },
  pageChrome: PAGE_CHROME_PROPERTY,
}

export const PRO_RENDERER_META: Record<string, ProRendererTypeMeta> = {
  'pro-admin': {
    name: 'Pro 后台应用壳',
    description: '企业后台应用壳：内聚会话、登录守卫、路由桥与 Bearer 请求，pages 内嵌 pro-login / pro-page / 原生 Schema',
    schema: {
      category: 'Pro 企业后台',
      slots: ['header', 'asideHeader', 'asideBefore', 'asideAfter', 'asideFooter', 'footer'],
      properties: {
        ...ADMIN_SHELL_PROPERTIES,
        schemaUrl: { title: 'Schema 接口地址', description: '从接口拉取后台配置 JSON（与内联 pages 组合，接口下发内容覆盖同名字段）' },
        pages: { title: '路由页面列表', description: '菜单与路由数组；每项含 label/url 与 schema（或 schemaApi）或 children' },
        header: { title: '顶栏右侧插槽', description: '顶栏操作区 Schema 或 Schema 数组（搜索、语言切换、用户菜单等）' },
        asideHeader: { title: '侧栏顶部插槽', description: '侧栏菜单上方插槽 Schema' },
        asideBefore: { title: '侧栏菜单前插槽', description: '侧栏菜单项之前渲染的插槽 Schema' },
        asideAfter: { title: '侧栏菜单后插槽', description: '侧栏菜单项之后渲染的插槽 Schema' },
        showFooter: { title: '显示页脚', description: '为 true 时渲染 footer 插槽到壳页脚区' },
        footer: { title: '页脚插槽', description: '壳底部页脚 Schema' },
        showAsideFooter: { title: '显示侧栏下部区', description: '为 true 时渲染 asideFooter 插槽到侧栏底部' },
        asideFooter: { title: '侧栏下部插槽', description: '侧栏下部功能区 Schema' },
        home: { title: '登录后默认落地页', description: "登录成功且无 redirect 参数时的跳转地址，默认 '/dashboard'" },
        loginRoutes: { title: '登录路由列表', description: "登录页路由数组（默认从 pages 中 pro-login 推导，缺省 ['/login']）" },
        loginEndpoints: { title: '登录接口白名单', description: '只有这些接口成功响应才建立会话（默认从登录页 api 推导）' },
        basePath: {
          title: '应用路径前缀',
          description: '应用挂载子路径前缀（如 /admin）：自动为内部 App 路由剥/补前缀，同时作为会话安全跳转白名单前缀与存储命名空间',
        },
        mustChangePassword: {
          title: '首登强制改密',
          description: 'true 或 { field, url, endpoints, storageKey, persist, strict }：登录响应布尔字段驱动强制改密守卫，改密接口成功后自动清除标记并跳回原目标',
          detail: "field 默认 'mustChangePassword'（支持点路径），url 默认 '/change-password'；判定可经 JS hooks.mustChangePassword 覆盖",
        },
        rememberAccount: {
          title: '记住账号（壳级默认）',
          description: 'true 或 { fields, checkbox, storageKey, autoCheckbox, storage }：开启后子级登录页默认按字段记忆回填，绝不存密码；可被单个 pro-login 的同名配置覆盖',
        },
        logoutUrl: { title: '登出接口地址', description: "退出登录时调用的 POST 接口地址（失败也清本地会话并回登录路由）；纯 JSON 退出按钮可配 actionType: 'proLogout' 内聚触发" },
        storageKey: { title: '会话存储键名', description: 'sessionStorage 中保存会话的键名' },
        registerLocales: { title: '自动注册 Pro 词包', description: '默认 true：自动注册内置 proLocalePack（不覆盖宿主预置翻译）' },
        access: {
          title: '访问控制配置',
          description: 'ProAccess 多来源权限配置：accessMode（frontend/backend/mixed）、subject 或 subjectApi、rules 命名规则表、onDeny 与 onRouteUnlisted',
        },
        progressBar: {
          title: '壳顶部加载进度条',
          description: 'boolean 或 { enabled, height (1–4px 整数), showSpinner, delayMs, minVisibleMs, scope (shell/viewport), includeApiUrls }；pro-admin 默认 false',
        },
        motion: {
          title: '壳导航与侧栏转场',
          description: "boolean 或 { sidebar, submenu, flyout, page, durationMs (100–500), collapseWidth (48–96) }；pro-admin 默认开启，false 关闭",
        },
        menuStyle: {
          title: '侧栏菜单激活样式',
          description: "'solid'（默认实底）或 'indicator'（左侧 3px 指示条）",
        },
        preferences: {
          title: '用户偏好设置',
          description: "true 或 { enabled, namespace, storageKey, persistKeys, defaults, extensionFields, entryLabel, applyToDocument }；开启后在顶栏工具区提供偏好入口并持久化白名单偏好",
        },
        schemaViewer: {
          title: '当前页 Schema 查看器',
          description: "boolean 或 { enabled, entry: 'header' | 'none', entryLabel }；默认 false。开启后顶栏工具区提供「查看 Schema」入口（bare 无壳页如登录页提供右下角浮动入口），也可用 actionType: 'proViewSchema' 打开，抽屉内支持当前页/应用壳切换、YAML/JSON 双格式高亮、复制与下载",
        },
        menuApi: {
          title: '异步菜单接口',
          description: '业务菜单数据接口（纯 JSON ApiObject 或字符串），接口只下发菜单元数据而不内联全部页面 Schema；与 menuOptions / menuTransition 配合按需加载页面',
        },
        menuOptions: {
          title: '异步菜单解析配置',
          description: "{ format: 'pages' | 'tree', dataPath, pageSchemaApi, labelField, urlField, visibleField, childrenField, metaField, iconField, iconMap }：业务菜单树到内层 app.pages 的映射与页面 schemaApi 模板；图标支持类名/URL/内联 SVG 透传及 iconMap 枚举映射",
        },
        menuTransition: {
          title: '菜单转场模式',
          description: "boolean 或 { condition (默认 extend.type == '3'), buttonCondition, titleExpr, backMode ('root' | 'parent'), backLabel, pageSchemaApi, iconField, iconMap, showContextTitle, showBreadcrumbHome }：业务菜单满足条件进入专属子菜单转场，pro-admin 内聚",
        },
        apiEnvelope: {
          title: '接口响应信封映射',
          description: 'ApiEnvelopeConfig：{ codeField, successCode, successField, successValue, msgField, dataField }；壳请求经协议层、宿主 fetcher 请求经 requestApi 按通用字段映射解包，后端无需改信封格式',
        },
      },
    },
  },
  'pro-login': {
    name: 'Pro 登录页',
    description: '企业登录外观壳与认证面板插槽：支持 panel / body 自定义表单或 mode 预置，可独立挂载或置于 pro-admin 路由',
    schema: {
      category: 'Pro 企业后台',
      slots: ['panel', 'body'],
      properties: {
        layout: { title: '登录布局标识', description: "兼容标识，写 'login' 时同样合法" },
        variant: {
          title: '登录外观',
          description: '外层登录壳视觉变体（只改外观，不改面板字段）',
          detail: "可选 'center'（居中卡片）| 'split'（左右分栏）| 'background'（全屏背景）",
        },
        panel: { title: '自定义面板 Schema', description: '单个表单/面板 Schema，完全由用户决定字段与提交接口（与 body、mode 互斥）' },
        body: { title: '自定义面板节点组', description: 'Schema 数组作为认证面板内容（与 panel、mode 互斥）' },
        mode: {
          title: '预置认证模式',
          description: '未传 panel/body 时使用的预置表单类型（与插槽互斥）',
          detail: "可选 'password' | 'sms' | 'sso' | 'verify'",
        },
        api: { title: '登录提交接口', description: "预置模式提交接口地址（mode 为 password/sms/verify 时消费）" },
        operation: { title: '登录提交操作名', description: '使用 env.operations 分发时的操作名（与 api 二选一）' },
        sendCode: { title: '短信发码配置', description: "mode='sms' 时的发码接口配置 { api, countDownVar }" },
        links: { title: 'SSO 跳转列表', description: "mode='sso' 时的跳转按钮数组 [{ label, url, icon }]" },
        navigation: { title: '登录方式导航', description: '指向其它登录路由的链接按钮数组 [{ label, url }]' },
        labels: { title: '表单文案标签', description: '账号、密码、验证码、提交按钮等文案标签（字面量或词包 key）' },
        fields: { title: '字段外观配置', description: 'username / phone / password / smsCode 的 placeholder、hideLabel 等' },
        fieldMapping: { title: '提交字段映射', description: '表单内部字段名到接口字段名的映射' },
        formFieldNames: { title: '内部字段名', description: '表单内部使用的账号/密码/手机号/验证码字段名' },
        agreement: { title: '协议勾选配置', description: '是否显示与必填、协议文案 label' },
        remember: { title: '记住账号勾选外观', description: '是否显示记住账号勾选框、字段名 name、defaultChecked 与文案 label（纯展示）' },
        rememberAccount: {
          title: '记住账号持久化',
          description: 'true 或 { fields, checkbox, storageKey, autoCheckbox, storage }：按数据链回填已存账号并在登录成功时保存勾选状态；只存账号字段不存密码，存储适配器与 onRememberAccountChange 钩子走 JS 扩展 API',
        },
        forgot: { title: '忘记密码配置', description: '忘记密码入口与链接配置' },
        slider: { title: '滑块验证配置', description: '提交前滑块挑战/验证接口 challengeApi、verifyApi 与 valueField' },
        logo: { title: '登录 Logo', description: '登录壳品牌区 Logo 图片地址' },
        title: { title: '登录卡片标题', description: '右侧认证卡片标题（字面量或词包 key）' },
        description: { title: '登录卡片副标题', description: '认证卡片副标题说明' },
        brandTitle: { title: '品牌区标题', description: '左侧品牌区主标题（字面量或词包 key）' },
        brandDescription: { title: '品牌区说明', description: '左侧品牌区说明文案' },
        systemName: { title: '系统名称', description: '分栏左上角系统名称，缺省回退 brandTitle / title' },
        splitRatio: { title: '分栏左占比', description: '左右分栏时左侧占比（整数 20–80，默认 50）' },
        brandPosition: { title: '品牌内容位置', description: "可选 'top-start' | 'center'" },
        brandStyle: { title: '品牌区视觉', description: "可选 'plain' | 'accent'（主色底）" },
        brandClassName: { title: '品牌区自定义类', description: '追加到品牌区的 className' },
        brandFeatures: { title: '品牌特性列表', description: '品牌区特性条目 [{ title, description, mark }]' },
        brandFooter: { title: '品牌区页脚', description: '品牌区底部文案' },
        cardChrome: { title: '卡片边框样式', description: "可选 'card'（带边框卡片）| 'plain'（无边框）" },
        home: { title: '独立登录后跳转页', description: "独立挂载 pro-login 时登录成功默认落地页（默认 '/dashboard'）" },
        loginRoutes: { title: '独立登录路由', description: '独立挂载 pro-login 时识别为登录页的路由数组' },
        loginEndpoints: { title: '独立登录接口', description: '独立挂载 pro-login 时捕获建会话的接口白名单' },
        basePath: { title: '应用路径前缀', description: '独立挂载时会话安全跳转前缀' },
        logoutUrl: { title: '登出接口地址', description: '独立挂载时退出登录调用的 POST 接口（失败也清本地会话）' },
        storageKey: { title: '会话存储键名', description: '独立挂载时 sessionStorage 会话键名' },
      },
    },
  },
  'pro-page': {
    name: 'Pro 页面模板',
    description: '常用页面布局模板：page / list / form / detail / dashboard / split / wizard / profile / result / exception 等',
    schema: {
      category: 'Pro 企业后台',
      slots: ['body', 'query', 'toolbar', 'pagination', 'groups', 'metrics', 'charts', 'left', 'right', 'tree', 'table', 'steps', 'aside', 'related'],
      properties: {
        layout: {
          title: '页面布局',
          description: '页面外框布局模板',
          detail: 'page | list | form | detail | dashboard | split | tree-table | wizard | settings | profile | result | exception',
        },
        mode: { title: '资源模式标识', description: "传 'resource' 时按资源配置编译" },
        title: { title: '页面标题', description: '页面标题（字面量或词包 key）' },
        description: { title: '页面描述', description: '页面副标题/描述说明' },
        data: { title: '页面初始数据', description: '页面数据域初始键值对象' },
        toolbar: { title: '工具栏 Schema', description: '页面工具栏区域 Schema 或数组' },
        body: { title: '主体内容', description: '页面主体 Schema / Schema 数组（layout 为 page/form/list 等时消费）' },
        query: { title: '查询表单 Schema', description: 'layout=list 时作为 CRUD 筛选表单或前置查询区' },
        pagination: { title: '分页区 Schema', description: 'layout=list 时分页/底部工具区 Schema' },
        groups: { title: '表单分组', description: 'layout=form 时字段分组 [{ title, body }]，与 body 互斥' },
        actions: { title: '操作按钮数组', description: 'form / result 布局底部的动作按钮 Schema 数组' },
        items: { title: '详情条目', description: 'layout=detail 时键值项 [{ label, content, span }]' },
        related: { title: '关联区块', description: 'layout=detail 时详情下方的关联内容 Schema' },
        back: { title: '返回按钮 Schema', description: 'layout=detail 时自定义返回按钮节点' },
        metrics: { title: '指标卡列表', description: 'layout=dashboard 时顶部指标卡 Schema 数组（必填非空）' },
        charts: { title: '图表区内容', description: 'layout=dashboard 时指标卡下方的图表/容器 Schema' },
        left: { title: '左栏内容', description: 'layout=split 时左侧 4 栅格内容 Schema' },
        right: { title: '右栏内容', description: 'layout=split 时右侧 8 栅格内容 Schema' },
        tree: { title: '树区内容', description: 'layout=tree-table 时左侧 3 栅格树 Schema；也接受结构化树配置 { source 或 options, field, labelField?, valueField?, target? }（field 默认 deptId，点击节点 reload 右侧 CRUD 并回第 1 页）' },
        fields: { title: '字段元数据列表', description: 'ProResourceField[]：layout=detail 且未传 items 时自动生成 property items；layout=form 且未传 body/groups 时自动生成表单项' },
        dicts: { title: '字段字典声明', description: '字段 dict 引用的字典表 Record<string, ProDictSpec>（静态 options 或远程 source/api）' },
        crudSpec: { title: 'CRUD 规格声明', description: 'layout=tree-table 未传 table 或 layout=list 未传 body 时用于生成右侧/主体原生 CRUD 的 ProCrudSpec' },
        table: { title: '表区内容', description: 'layout=tree-table 时右侧 9 栅格表格 Schema' },
        steps: { title: '向导步骤', description: 'layout=wizard 时步骤数组 [{ title, body }]' },
        aside: { title: '侧栏内容', description: 'layout=settings 时左侧 3 栅格设置导航 Schema' },
        profile: { title: '资料表单配置', description: 'layout=profile 时资料回显与保存接口/字段配置' },
        password: { title: '改密表单配置', description: 'layout=profile 时修改密码接口配置' },
        kind: { title: '结果/异常类型', description: 'layout=result 或 exception 时的状态码/结果种类（如 403/404/500/success/error）' },
        homeUrl: { title: '回首页地址', description: '异常页返回首页按钮目标地址' },
        homeLabel: { title: '回首页文案', description: '异常页返回首页按钮文案' },
        backLabel: { title: '返回文案', description: '异常/结果页返回按钮文案' },
        showBack: { title: '显示返回按钮', description: '是否显示返回上一页按钮' },
        pageChrome: PAGE_CHROME_PROPERTY,
        tabs: { title: '页头页签', description: 'layout=page 时把主体改为原生 tabs 页签内容（[{ title, body }]），与 body 互斥' },
        fixedHeader: { title: '页头吸顶', description: '页面内页头滚动时吸顶，默认 false' },
        footer: { title: '页脚工具条', description: '页面底部右排操作区 Schema 或数组（渲染为 vamis-pro-page-footer 容器）' },
        cardVariant: { title: '分块卡片边框', description: "可选 'outlined'（默认有边框）| 'borderless'（去边框保留轻阴影）" },
        cardGutter: { title: '分块间距档位', description: "可选 'md'（16px，默认）| 'lg'（20px）| 'xl'（24px）" },
        cardHeaderBordered: { title: '卡片标题分割线', description: '分块卡片标题下显示 1px 分割线，默认 false' },
        cardHoverable: { title: '卡片悬浮浮起', description: '分块卡片鼠标悬浮时阴影浮起过渡，默认 false' },
        className: { title: '自定义根类名', description: '追加到编译后页面根节点的 className' },
      },
    },
  },
  'pro-resource': {
    name: 'Pro 资源管理页',
    description: '资源管理列表模板：支持 mode: resource 直连配置或 pattern + binding 权限绑定声明',
    schema: {
      category: 'Pro 企业后台',
      slots: [],
      properties: {
        mode: { title: '资源模式标识', description: "默认 'resource'，走 mode: resource 资源配置编译" },
        layout: { title: '资源布局', description: "默认 'list'（资源管理列表布局）" },
        pattern: { title: '模式标识', description: "传 'resource-management' 时走 pattern + binding 声明式编译" },
        version: { title: '模式版本', description: 'pattern 模式声明版本，当前为 1' },
        binding: { title: '资源绑定配置', description: 'pattern 模式下宿主批准的资源字段、列表接口与审核权限绑定（必填）' },
        resource: { title: '资源标识', description: '资源名称（如 Order / Device）' },
        title: { title: '资源页标题', description: '资源管理页标题（字面量或词包 key）' },
        fields: { title: '字段标签白名单', description: '可读字段名到显示标签的映射；省略时按列名与筛选键' },
        list: { title: '列表配置', description: '列表列 columns、筛选 filters、url / operation 与 method' },
        detail: { title: '详情展示配置', description: "详情弹层配置 { presentation?: 'dialog' | 'drawer', source?: 'currentRow' }（默认抽屉，支持弹框或抽屉交互）" },
        actions: { title: '行操作声明', description: "声明启用的操作（如 [{ operation: 'approve', placement: 'row' }]）" },
        operations: { title: '写操作绑定', description: '资源写操作接口绑定（如 approve 地址与权限配置）' },
        labels: { title: '操作文案标签', description: 'operation / detail / close / search / approve 等文案覆盖' },
        primaryKey: { title: '主键字段名', description: "行主键字段名，默认 'id'" },
        enums: { title: '枚举值声明', description: '字段枚举原值白名单（如 { status: [pending, approved] }）' },
        enumLabels: { title: '枚举词包标签', description: '枚举原值到各语言词包标签的映射' },
        allowedPermissions: { title: '允许权限白名单', description: '宿主放行的权限标识白名单，审核 permission 必须在其中' },
        pageChrome: PAGE_CHROME_PROPERTY,
        className: { title: '自定义根类名', description: '追加到编译后页面根节点的 className' },
        crudSpec: {
          title: '元数据 CRUD 声明',
          description: "ProCrudSpec（resource、fields、actions.list 必填；可选 dicts、create/update/remove/batchRemove、search、view、refresh、presentation（详情/新建/编辑默认 'dialog' 弹框或 'drawer' 抽屉，detail.presentation 与 actions.*.presentation 可单独覆盖）、detail、persistColumnsKey 等）；与旧 pattern/binding/list/fields/mode 等列表定义键互斥（同传抛 ProCompileError），crudSpec.resource 缺省可回退顶层 resource",
        },
      },
    },
  },
}
