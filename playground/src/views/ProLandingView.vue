<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { PRO_CAPABILITY_MANIFEST } from '@maxid-open/vamis-pro'
import { APP_SCHEMA_API_SNIPPET, PROTOCOL_FETCHER_SNIPPET } from '../pro/quickstart-snippets'
import { THEME_BRAND_COLOR } from '../pro/appearance'
import dashboardShowcase from '../assets/pro-dashboard-showcase.webp'
import ordersShowcase from '../assets/pro-orders-showcase.webp'
import loginShowcase from '../assets/pro-login-showcase.webp'

const SPEC_URL = 'https://github.com/maxid/vamis/tree/dev/docs/superpowers/specs/2026-12-26-vamis-pro-design.md'

type TourId = 'dashboard' | 'orders' | 'login'

const lang = ref<'zh' | 'en'>(
  typeof document !== 'undefined' && (document.documentElement.lang || '').toLowerCase().startsWith('en') ? 'en' : 'zh',
)
const activeTour = ref<TourId>('dashboard')

function toggleLang() {
  lang.value = lang.value === 'zh' ? 'en' : 'zh'
}

function selectTour(id: TourId) {
  activeTour.value = id
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const totalCapCount = PRO_CAPABILITY_MANIFEST.length
const supportedCount = computed(() => PRO_CAPABILITY_MANIFEST.filter((item) => item.status === 'supported').length)
const plannedCount = computed(() => PRO_CAPABILITY_MANIFEST.filter((item) => item.status === 'planned').length)

const heroGlowStyle = {
  background:
    'radial-gradient(ellipse 60% 55% at 82% 18%, color-mix(in srgb, var(--primary) 14%, transparent), transparent 70%), radial-gradient(ellipse 45% 40% at 8% 8%, color-mix(in srgb, var(--primary) 8%, transparent), transparent 70%)',
}

const COPY = {
  zh: {
    navBadge: '免费开源',
    navTour: '产品实景',
    navFeatures: '核心能力',
    navScenarios: '业务场景',
    navDevtools: '开发者专区',
    navDemo: '在线演示',
    badge: 'Vamis Pro · 免费开源企业级解决方案',
    heroTitleA: '让企业后台的交付，',
    heroTitleB: '快人一步。',
    heroLead:
      'Vamis Pro 将企业认证门户、后台外壳与常用业务页面封装为开箱即用的模板，编译为纯 JSON Schema 后交给标准运行时直接渲染——免费开源、可私有化部署，少写重复代码，多聚焦业务本身。',
    ctaDemo: '立即体验全站 Demo',
    ctaGuide: '查看接入指南',
    ctaSpec: '设计规范',
    trustItems: ['免费开源 · 支持私有化部署', '运行端零 Pro 包依赖', '纯 JSON 可入库可下发', 'TypeScript 类型完备'],
    browserPath: '/pro/demo/dashboard',
    designerTitle: '企业样式设计器',
    designerSub: '6 套主题包 · 品牌色与布局在线定制',
    metrics: [
      { value: '3 种', label: '应用壳布局', sub: 'side / top / mix' },
      { value: '12 种', label: '页面外框模板', sub: '列表 / 表单 / 详情 / 工作台…' },
      { value: '4 路', label: '独立登录入口', sub: '密码 / 短信 / SSO / 二次验证' },
      { value: `${supportedCount.value} 项`, label: '能力已交付', sub: `共 ${totalCapCount} 项清单能力透明可查` },
    ],
    tourEyebrow: '产品实景',
    tourTitle: '不是设计稿，而是可直接操作的产品',
    tourDesc: '以下界面全部取自在线演示站的真实渲染结果。切换场景了解亮点，或进入演示亲手操作完整流程。',
    tourAction: '在线体验此场景',
    featuresEyebrow: '核心能力',
    matrixTitle: '为企业落地而生的核心能力',
    matrixSub: '从登录门户到权限安全，从后端协议对接到在线换肤，把企业后台最耗时的通用部分一次做足。',
    scenariosEyebrow: '业务场景',
    scenariosTitle: '一套技术底座，适配多类业务形态',
    scenariosSub: '无论是从零搭建新系统，还是给存量系统渐进升级，都能找到合适的切入方式。',
    ctaBannerTitle: '现在就开始搭建你的下一个企业应用',
    ctaBannerDesc: '先在全站演示中体验登录、权限、审批与样式定制的完整闭环，或直接阅读接入指南把第一页跑起来。',
    devEyebrow: '开发者专区',
    devTitle: '架构透明、接入直接、进度不画饼',
    devDesc: '给技术评估者的定心丸：看清生成侧与运行侧边界，核对真实可调用的接入代码，逐项查阅已交付与规划中的能力。',
    archTitle: '生成与运行解耦：交付纯 JSON，而非运行时黑盒',
    archArrow: '组装器深拷贝输出 → 纯 JSON 序列化 → 标准运行时按 Schema 渲染',
    archSteps: [
      { step: '01 · 组装侧', body: '构建 / 组装侧：@maxid-open/vamis-pro（预置模板 + 纯函数参数组装）' },
      { step: '02 · 交付物', body: '纯 JSON Schema（可序列化、可存库、可经接口远程下发）' },
      { step: '03 · 运行侧', body: '标准 Vamis 运行时用 VamisRoot 直接挂载，无需安装 Pro 包' },
      { step: '04 · 嵌入侧', body: 'vamis.embed 嵌入存量 HTML 系统，运行端零 vamis-pro 依赖' },
    ],
    quickTitle: '快速接入（当前版本真实 API）',
    quickSub: '以下片段与测试夹具同源，直接对应 createProtocolFetcher 与 pages[].schemaApi 的真实用法。',
    protocolFile: 'protocol-fetcher.ts · 企业协议适配',
    schemaFile: 'app-schema.ts · 应用壳与按需加载',
    capTitle: '完整能力交付清单（单一真源渲染）',
    supportedLabel: '项已支持',
    plannedLabel: '项规划中',
    npmNote:
      'Vamis 与 Vamis Pro 源码在 GitHub 免费开源，可直接拉取源码构建并私有化部署；但 @maxid-open/vamis-pro 当前仍为 private 内部工作区包，尚未公开发布到 npm（公开 npm 安装属路线规划中的 Pro-04 验收项）。以下标签由包根 PRO_CAPABILITY_MANIFEST 单一真源渲染；其中 OAuth2/OIDC 内置协议客户端、通用资源契约扩展与多页签协同明确处于规划中。',
    footerTagline: 'Vamis Pro · 免费开源企业级解决方案',
    footerNote: '基于 Vamis 标准运行时构建 · Schema 即页面',
    langBtn: 'English',
  },
  en: {
    navBadge: 'Open Source',
    navTour: 'Product Tour',
    navFeatures: 'Capabilities',
    navScenarios: 'Use Cases',
    navDevtools: 'Developers',
    navDemo: 'Live Demo',
    badge: 'Vamis Pro · Free & Open Source Enterprise Solution',
    heroTitleA: 'Ship enterprise apps,',
    heroTitleB: 'faster than ever.',
    heroLead:
      'Vamis Pro packages enterprise auth portals and admin shells as ready-to-use templates that compile to plain JSON Schema. Free, open source and self-hostable on the standard Vamis runtime with zero Pro dependency — ship business value, not boilerplate.',
    ctaDemo: 'Try the Live Demo',
    ctaGuide: 'Integration Guide',
    ctaSpec: 'Design Spec',
    trustItems: ['Free & open source · Self-hostable', 'Zero Pro dependency at runtime', 'Portable plain JSON schemas', 'Fully typed in TypeScript'],
    browserPath: '/pro/demo/dashboard',
    designerTitle: 'Style Designer',
    designerSub: '6 theme packs · Custom brand & layout',
    metrics: [
      { value: '3', label: 'App shell layouts', sub: 'side / top / mix' },
      { value: '12', label: 'Page layout frames', sub: 'list / form / detail / wizard…' },
      { value: '4', label: 'Dedicated auth routes', sub: 'password / SMS / SSO / 2FA' },
      { value: `${supportedCount.value}`, label: 'Capabilities shipped', sub: `out of ${totalCapCount} tracked items` },
    ],
    tourEyebrow: 'Product Tour',
    tourTitle: 'Real product screens, not mockups',
    tourDesc: 'Every screenshot below is rendered by the live demo application. Switch scenarios to explore highlights or try them hands-on.',
    tourAction: 'Explore this scenario',
    featuresEyebrow: 'Capabilities',
    matrixTitle: 'Built for real enterprise delivery',
    matrixSub: 'From auth portals to permission isolation, protocol adaptation and live theming — the hard parts of admin apps are already solved.',
    scenariosEyebrow: 'Use Cases',
    scenariosTitle: 'One foundation, multiple business shapes',
    scenariosSub: 'Whether greenfield or incremental modernization of an existing system, start where it hurts least.',
    ctaBannerTitle: 'Ready to build your next enterprise app?',
    ctaBannerDesc: 'Experience the full loop of auth, permissions, approvals and live theming in the demo, or follow the guide to ship your first page.',
    devEyebrow: 'For Developers',
    devTitle: 'Transparent architecture, real APIs, honest roadmap',
    devDesc: 'For technical evaluators: inspect the build/runtime boundary, review production-ready integration snippets, and verify the exact capability status.',
    archTitle: 'Decoupled authoring & runtime: plain JSON, no black box',
    archArrow: 'Pure-function builders → serializable plain JSON → standard Vamis runtime',
    archSteps: [
      { step: '01 · Authoring', body: 'Build time: @maxid-open/vamis-pro (preset templates + pure param builders)' },
      { step: '02 · Artifact', body: 'Plain JSON Schema (serializable, storable, deliverable via API)' },
      { step: '03 · Runtime', body: 'Standard Vamis runtime mounts via VamisRoot — no Pro package needed' },
      { step: '04 · Embed', body: 'vamis.embed mounts into legacy HTML pages with zero vamis-pro dependency' },
    ],
    quickTitle: 'Quick Start (real APIs in current version)',
    quickSub: 'These snippets mirror our test fixtures and use createProtocolFetcher and pages[].schemaApi directly.',
    protocolFile: 'protocol-fetcher.ts · Protocol adapter',
    schemaFile: 'app-schema.ts · App shell & schemaApi',
    capTitle: 'Full capability manifest (single source of truth)',
    supportedLabel: 'supported',
    plannedLabel: 'planned',
    npmNote:
      'Vamis and Vamis Pro source code is free and open source on GitHub and can be self-hosted. However, the @maxid-open/vamis-pro package itself is currently a private workspace package and is NOT published to public npm yet (planned under Pro-04). Badges below come straight from PRO_CAPABILITY_MANIFEST; built-in OAuth2/OIDC protocol clients, generic resource contracts and multi-tab collaboration remain planned.',
    footerTagline: 'Vamis Pro · Free & Open Source Enterprise Solution',
    footerNote: 'Powered by the standard Vamis runtime',
    langBtn: '中文',
  },
}

const t = computed(() => COPY[lang.value])

const themeSwatches = computed(() => [
  { key: 'cxd', label: lang.value === 'zh' ? '云舍蓝' : 'Cloud Blue', color: THEME_BRAND_COLOR.cxd },
  { key: 'antd', label: lang.value === 'zh' ? '经典蓝' : 'Classic Blue', color: THEME_BRAND_COLOR.antd },
  { key: 'ang', label: lang.value === 'zh' ? '典雅紫' : 'Violet', color: THEME_BRAND_COLOR.ang },
  { key: 'green', label: lang.value === 'zh' ? '翡翠绿' : 'Emerald', color: THEME_BRAND_COLOR.green },
  { key: 'amber', label: lang.value === 'zh' ? '琥珀橙' : 'Amber', color: THEME_BRAND_COLOR.amber },
  { key: 'gold', label: lang.value === 'zh' ? '流金' : 'Gold', color: THEME_BRAND_COLOR.gold },
])

const tourItems = computed(() => {
  const isZh = lang.value === 'zh'
  return [
    {
      id: 'dashboard' as TourId,
      image: dashboardShowcase,
      tag: isZh ? '数据概览' : 'Overview',
      title: isZh ? '运营工作台' : 'Operations Dashboard',
      shortDesc: isZh ? '分块白卡、同行等高、趋势与排行一屏掌握' : 'Block cards with equal-height rows, trends and rankings',
      desc: isZh
        ? '默认 pageChrome 分块模板外壳（灰底透明页头 + 独立白卡积木）配合指标卡、迷你趋势线、柱状图与客户排行，同行卡片自动等高对齐，开箱即是管理层看得懂的经营驾驶舱。'
        : 'Default pageChrome block shell (gray canvas with ghost header and native white-card blocks) combines metric cards, sparklines, bar charts and rankings with auto equal-height rows.',
      points: isZh
        ? ['指标卡与迷你趋势线开箱即用、同排等高', '同行图表白卡与底部趋势/排行分块自动底边对齐', '默认分块样式来自 vamis-pro 模板与包级皮肤']
        : ['Metric cards with sparklines and equal-height rows', 'Row-aligned chart, bar and ranking white cards', 'Default block styles from vamis-pro templates and package skin'],
      link: '/pro/demo/dashboard',
    },
    {
      id: 'orders' as TourId,
      image: ordersShowcase,
      tag: isZh ? '审批闭环' : 'Approval',
      title: isZh ? '订单审批协作' : 'Order Approval Flow',
      shortDesc: isZh ? '筛选、详情与审核写全流程打通' : 'Filter, inspect and approve end-to-end',
      desc: isZh
        ? '内置订单中心业务示例采用默认分块列表外壳：筛选独立成白卡、表格与工具栏在下方另一张白卡，打通分页、详情抽屉与弹窗审核写，写操作带并发校验。'
        : 'Order center uses the default block list shell (separate filter and table white cards), connecting pagination, detail drawers and modal approvals with concurrency checks.',
      points: isZh
        ? ['筛选白卡与表格白卡分离，块间距 16px', '按角色权限投影审核按钮，未授权不展示', '服务端独立鉴权与乐观锁 version 校验']
        : ['Separate filter and table cards with 16px block gap', 'Role-projected approve buttons hidden when unauthorized', 'Server-side re-authorization with optimistic locking'],
      link: '/pro/demo/orders',
    },
    {
      id: 'login' as TourId,
      image: loginShowcase,
      tag: isZh ? '认证门户' : 'Identity',
      title: isZh ? '统一登录门户' : 'Unified Auth Portal',
      shortDesc: isZh ? '多方式认证与企业品牌门面' : 'Multi-method auth with enterprise branding',
      desc: isZh
        ? '左右分栏、居中卡片、全屏背景三种外观自由切换，密码、短信、SSO 与二次验证各自独立路由，左栏品牌区自动跟随企业主题色。'
        : 'Switch between split, centered card and full-background shells. Password, SMS, SSO and 2FA each get a dedicated route with brand-aware panels.',
      points: isZh
        ? ['3 种登录外观骨架共享同一认证面板插槽', '4 路独立登录入口与会话回跳守卫闭环', '滑块行为验证、国密积木与密码保护接入']
        : ['3 login shells sharing one auth panel slot', '4 dedicated auth routes with session redirect guards', 'Slider verification, SM crypto building blocks'],
      link: '/pro/demo/login',
    },
  ]
})

const currentTour = computed(() => tourItems.value.find((item) => item.id === activeTour.value) ?? tourItems.value[0]!)

const matrixCards = computed(() => {
  const isZh = lang.value === 'zh'
  return [
    {
      title: isZh ? '开箱即用的认证门户' : 'Ready-Made Auth Portal',
      desc: isZh
        ? '3 种登录外观、账号短信双面板、多步骤二次验证、首次改密、个人中心与 403/404/500 异常结果页全部预置，深拷贝输出互不污染。'
        : 'Three login shells, credential/SMS panels, multi-step 2FA, forced password change, profile and error pages — deep-cloned and ready to ship.',
      tags: isZh ? ['3 种登录外观', '多步骤 2FA', '异常结果页'] : ['3 login shells', 'Multi-step 2FA', 'Error & result pages'],
      icon: ['M7 11V7a5 5 0 0 1 10 0v4', 'M5 11h14v10H5z', 'M12 15v2'],
      originBadge: 'pro-* 内聚',
      verifyKey: 'auth-portal',
      verifyTo: '/pro/demo/login',
      benchmarkTo: '/pro/demo/login',
    },
    {
      title: isZh ? '多页应用壳与按需加载' : 'Multi-Page Shell & Lazy Loading',
      desc: isZh
        ? '一份配置生成铺满视口的整屏后台（菜单、折叠侧栏、面包屑齐全），业务页通过 schemaApi 按路由远程拉取，默认 pageChrome 分块外壳开箱即用且可切 flat / 纯原生。'
        : 'One config builds a full-viewport admin shell with menus, collapsible sidebar and breadcrumbs. Pages load via schemaApi with a default pageChrome block shell (switchable to flat or plain).',
      tags: ['createAdminApp', 'schemaApi', isZh ? '分路登录' : 'Route modes'],
      icon: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
      originBadge: 'pro-* 内聚',
      verifyKey: 'app-shell',
      verifyTo: '/pro/demo/dashboard',
      benchmarkTo: '/pro/demo/menu-visibility',
    },
    {
      title: isZh ? '无缝对接既有后端协议' : 'Fit Your Existing Backend Protocol',
      desc: isZh
        ? '不必为前端推翻后端协议：createProtocolFetcher 适配自定义成功码与信封映射，401 自动 refreshSession 续期，错误文案按 messages 多语言下发。'
        : 'No backend rewrite required. createProtocolFetcher adapts custom success codes and envelope fields, handles 401 refreshSession retries, and localizes messages.',
      tags: [isZh ? '协议适配' : 'Protocol adapter', 'API-01', 'refreshSession'],
      icon: ['M4 17l6-5-6-5', 'M12 19h8'],
      originBadge: '原生能力',
      verifyKey: 'protocol-adapter',
      verifyTo: '/pro/demo/form-basic',
      benchmarkTo: '/pro/demo/form-basic',
    },
    {
      title: isZh ? '企业级权限与安全防线' : 'Enterprise-Grade Security & ACL',
      desc: isZh
        ? '菜单与按钮按权限投影显隐，后端独立鉴权兜底；身份缓存按用户分区隔离防串号，配合滑块验证、SM2/SM3/SM4 国密积木与日志默认脱敏。'
        : 'Project menu and button visibility by permission while the server enforces authorization. Identity-scoped cache isolation prevents cross-user leaks, backed by slider checks and SM crypto.',
      tags: [isZh ? '权限隔离' : 'Permission ACL', 'ACL-01', 'SM2/3/4'],
      icon: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
      originBadge: 'pro-* 内聚',
      verifyKey: 'security-acl',
      verifyTo: '/pro/demo/access-lab',
      benchmarkTo: '/pro/demo/menu-visibility',
    },
    {
      title: isZh ? '企业样式在线定制' : 'Live Enterprise Theming',
      desc: isZh
        ? '内置企业样式设计器，主题包、品牌色、深浅色、密度、圆角、壳布局与侧栏宽度实时预览并持久化，轻松贴合企业 VI 规范。'
        : 'Built-in style designer for theme packs, brand color, light/dark mode, density, radius and shell layout — live preview with persistent config.',
      tags: [isZh ? '6 套主题包' : '6 theme packs', isZh ? '样式设计器' : 'Style designer', isZh ? '深浅双模' : 'Dark mode'],
      icon: ['M21 4h-7', 'M10 4H3', 'M21 12h-9', 'M8 12H3', 'M21 20h-5', 'M12 20H3', 'M14 2v4', 'M8 10v4', 'M16 18v4'],
      originBadge: '宿主扩展示范',
      verifyKey: 'style-designer',
      verifyTo: '/pro/demo/settings',
      benchmarkTo: '/pro/demo/settings',
    },
    {
      title: isZh ? '一次生成，随处运行' : 'Generate Once, Run Anywhere',
      desc: isZh
        ? '所有模板编译为可序列化的纯 JSON Schema，在 Vue 中用 VamisRoot、在任意存量页面用 vamis.embed 即可挂载运行，运行端零 Pro 依赖。'
        : 'Every template compiles to serializable plain JSON Schema. Mount with VamisRoot in Vue apps or vamis.embed in legacy HTML — zero Pro runtime dependency.',
      tags: ['VamisRoot', 'vamis.embed', isZh ? '纯 JSON' : 'Plain JSON'],
      icon: ['M12 2l9 5-9 5-9-5 9-5z', 'M3 12l9 5 9-5', 'M3 17l9 5 9-5'],
      originBadge: '原生能力',
      verifyKey: 'runtime-mount',
      verifyTo: '/pro/demo/blocks-lab',
      benchmarkTo: '/pro/demo/crud-general',
    },
  ]
})

const scenarios = computed(() => {
  const isZh = lang.value === 'zh'
  return [
    {
      tag: isZh ? '企业内部数字化' : 'Internal Digitalization',
      title: isZh ? '企业运营与管理中台' : 'Operations & Admin Console',
      audience: isZh ? '适合团队：信息化部门 / 业务支撑团队' : 'For IT & business platform teams',
      points: isZh
        ? ['快速交付客户、工单、配置类管理后台', '统一导航、登录门户与个人中心体验', '纯 JSON 页面可入库存储、按租户下发']
        : ['Ship customer, ticket and settings consoles fast', 'Consistent navigation, auth and profile UX', 'Store plain JSON pages and deliver per tenant'],
      link: '/pro/demo',
      cta: isZh ? '查看完整后台演示' : 'Explore full admin demo',
      originBadge: '已内聚',
      verifyTo: '/pro/demo/dashboard',
    },
    {
      tag: isZh ? '流程与风控协作' : 'Workflow & Governance',
      title: isZh ? '多角色审批与协作系统' : 'Multi-Role Approval Systems',
      audience: isZh ? '适合团队：财务 / 供应链 / 运营审核团队' : 'For finance, supply chain & ops review teams',
      points: isZh
        ? ['管理员与访客看到不同菜单与报表权限', '审核按钮按权限投影，写操作弹窗确认', '服务端二次鉴权与乐观锁防并发覆盖']
        : ['Distinct menus and reports per role', 'Permission-projected buttons with confirm modals', 'Server re-authorization and optimistic locking'],
      link: '/pro/demo/orders',
      cta: isZh ? '体验订单审核流程' : 'Try order approval flow',
      originBadge: '宿主扩展示范',
      verifyTo: '/pro/demo/access-lab',
    },
    {
      tag: isZh ? '存量系统现代化' : 'Legacy Modernization',
      title: isZh ? '渐进式嵌入既有系统' : 'Incremental System Integration',
      audience: isZh ? '适合团队：传统单体 / 多技术栈研发团队' : 'For monolith & polyglot engineering teams',
      points: isZh
        ? ['不重写旧系统，新模块以 vamis.embed 嵌入', '保留后端既有接口协议与登录态体系', '按需 schemaApi 下发页面，前后端解耦演进']
        : ['Embed new modules via vamis.embed without rewrites', 'Keep existing backend envelopes and session model', 'Decouple delivery with on-demand schemaApi pages'],
      link: '/docs/pro/getting-started',
      cta: isZh ? '阅读嵌入接入指南' : 'Read integration guide',
      originBadge: '原生能力',
      verifyTo: '/pro/demo/crud-general',
    },
  ]
})

const benchmarkLabLinks = [
  { key: 'crud-general', label: '通用 CRUD 标尺', to: '/pro/demo/crud-general' },
  { key: 'access-lab', label: '权限实验室', to: '/pro/demo/access-lab' },
  { key: 'menu-visibility', label: '菜单四态', to: '/pro/demo/menu-visibility' },
  { key: 'system-dict', label: '字典同源', to: '/pro/demo/system/dict' },
  { key: 'blocks-lab', label: 'Block 扩展', to: '/pro/demo/blocks-lab' },
  { key: 'form-validation', label: '表单校验', to: '/pro/demo/form-validation' },
]

function capabilityOrigin(item: { id: string; status: 'supported' | 'planned'; presetExports?: readonly string[] }) {
  if (item.status === 'planned') {
    if (item.id === 'pro-02-03-04-roadmap') {
      return {
        originBadge: '规划内聚中（当前为宿主组装演示）',
        verifyTo: '/pro/demo/crud-general',
      }
    }
    return { originBadge: '规划中（未内聚）', verifyTo: '' }
  }
  return {
    originBadge: item.presetExports?.length || item.id.startsWith('pro-') ? 'pro-* 内聚' : '原生能力',
    verifyTo: '',
  }
}
</script>

<template>
  <section data-pro-landing class="w-full min-w-0 overflow-y-visible bg-background text-foreground">
    <!-- 页内吸顶营销导航：与登录左侧 accent 品牌区同一套主题自适应品牌底与几何叠层 -->
    <div class="pro-brand-topbar">
      <div class="pro-brand-topbar__inner mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div class="flex min-w-0 items-center gap-2.5">
          <span class="relative mr-2 inline-flex shrink-0">
            <svg class="size-8" viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" rx="14" fill="#ffffff" />
              <rect x="4" y="4" width="56" height="56" rx="8" style="fill: var(--primary)" />
              <g transform="translate(4 4) scale(0.875)" fill="#ffffff">
                <path d="M6 16H18L30 38L36 27L46 34L38 52H22Z" />
                <path d="M39 23L45 12H57L49 30Z" />
              </g>
            </svg>
            <span
              data-pro-logo-badge
              class="pro-gold-badge pointer-events-none absolute -right-2 -top-2 rounded-full px-1 text-[8.5px] font-extrabold leading-[1.35] tracking-wide"
            ><span class="relative z-[1]">PRO</span></span>
          </span>
          <span class="pro-brand-topbar__title text-base font-bold tracking-tight">Vamis Pro</span>
          <span class="pro-brand-topbar__pill hidden rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-block">
            {{ t.navBadge }}
          </span>
        </div>

        <nav class="hidden items-center gap-1 text-sm lg:flex" aria-label="Product sections">
          <button type="button" class="pro-brand-topbar__nav-btn rounded-md px-3 py-1.5" @click="scrollToSection('pro-showcase')">{{ t.navTour }}</button>
          <button type="button" class="pro-brand-topbar__nav-btn rounded-md px-3 py-1.5" @click="scrollToSection('pro-features')">{{ t.navFeatures }}</button>
          <button type="button" class="pro-brand-topbar__nav-btn rounded-md px-3 py-1.5" @click="scrollToSection('pro-scenarios')">{{ t.navScenarios }}</button>
          <button type="button" class="pro-brand-topbar__nav-btn rounded-md px-3 py-1.5" @click="scrollToSection('pro-developers')">{{ t.navDevtools }}</button>
        </nav>

        <div class="flex items-center gap-2">
          <a
            href="https://github.com/maxid/vamis"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub 开源仓库"
            class="pro-brand-topbar__ghost-btn hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium sm:inline-flex"
          >
            <svg class="size-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
            </svg>
            <span>GitHub</span>
          </a>
          <button
            type="button"
            data-pro-lang-toggle
            class="pro-brand-topbar__ghost-btn rounded-md border px-2.5 py-1.5 text-xs font-medium"
            @click="toggleLang"
          >{{ t.langBtn }}</button>
          <RouterLink
            to="/pro/demo"
            class="pro-brand-topbar__cta rounded-md px-3 py-1.5 text-xs font-semibold"
          >{{ t.navDemo }}</RouterLink>
        </div>
      </div>
    </div>

    <!-- Hero：价值主张 + 真实产品窗口 -->
    <div data-pro-hero :style="heroGlowStyle" class="relative overflow-hidden">
      <div class="mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-20 lg:pt-16">
        <div class="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div class="min-w-0 lg:col-span-5">
            <span class="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <span class="size-1.5 rounded-full bg-primary" aria-hidden="true"></span>
              {{ t.badge }}
            </span>
            <h2 class="mt-5 break-words text-[1.75rem] font-bold leading-tight tracking-tight sm:text-4xl xl:text-[2.75rem] xl:leading-[1.15]">
              <span class="block">{{ t.heroTitleA }}</span>
              <span class="block text-primary">{{ t.heroTitleB }}</span>
            </h2>
            <p class="mt-5 break-words text-base leading-relaxed text-muted-foreground sm:text-lg">{{ t.heroLead }}</p>

            <div class="mt-8 flex flex-wrap items-center gap-3">
              <RouterLink
                to="/pro/demo"
                data-pro-cta-demo
                data-pro-demo-cta
                class="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {{ t.ctaDemo }}
                <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </RouterLink>
              <RouterLink
                to="/pro/scene-demo"
                data-pro-scene-demo-cta
                class="inline-flex items-center gap-2 rounded-lg border bg-card px-5 py-3 text-sm font-semibold text-foreground shadow-sm transition hover:bg-accent"
              >{{ lang === 'zh' ? '低码菜单转场演示' : 'Low-Code Menu Scene Demo' }}</RouterLink>
              <RouterLink
                to="/editor"
                data-pro-editor-cta
                class="inline-flex items-center rounded-lg border bg-card px-5 py-3 text-sm font-semibold text-foreground shadow-sm transition hover:bg-accent"
              >{{ lang === 'zh' ? '在设计器中拼装' : 'Build in Designer' }}</RouterLink>
              <RouterLink
                to="/docs/pro/getting-started"
                data-pro-guide-cta
                class="inline-flex items-center rounded-lg border bg-card px-5 py-3 text-sm font-semibold text-foreground shadow-sm transition hover:bg-accent"
              >{{ t.ctaGuide }}</RouterLink>
              <a
                :href="SPEC_URL"
                target="_blank"
                rel="noopener noreferrer"
                data-pro-cta-spec
                class="inline-flex items-center gap-1 rounded-lg px-2.5 py-3 text-sm font-medium text-muted-foreground transition hover:text-foreground"
              >
                {{ t.ctaSpec }}
                <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M7 17L17 7M7 7h10v10" />
                </svg>
              </a>
            </div>

            <ul class="mt-6 grid max-w-md grid-cols-1 gap-x-4 gap-y-2 text-xs text-muted-foreground min-[400px]:grid-cols-2">
              <li v-for="item in t.trustItems" :key="item" class="flex items-center gap-1.5">
                <svg class="size-3.5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                {{ item }}
              </li>
            </ul>
          </div>

          <div class="relative isolate min-w-0 lg:col-span-7">
            <div class="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] bg-primary/10 blur-3xl" aria-hidden="true"></div>
            <div class="overflow-hidden rounded-xl border bg-card shadow-2xl">
              <div class="flex items-center gap-3 border-b bg-muted/60 px-4 py-2.5">
                <div class="flex items-center gap-1.5" aria-hidden="true">
                  <span class="size-2.5 rounded-full bg-muted-foreground/25"></span>
                  <span class="size-2.5 rounded-full bg-muted-foreground/25"></span>
                  <span class="size-2.5 rounded-full bg-muted-foreground/25"></span>
                </div>
                <div class="mx-auto flex min-w-0 max-w-xs flex-1 items-center justify-center gap-1.5 rounded-md bg-background px-3 py-1 text-[11px] font-medium text-muted-foreground">
                  <svg class="size-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                  <span class="truncate font-mono">{{ t.browserPath }}</span>
                </div>
                <span class="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">LIVE</span>
              </div>
              <img
                :src="dashboardShowcase"
                :alt="lang === 'zh' ? 'Vamis Pro 企业控制台工作台实景' : 'Vamis Pro admin dashboard screenshot'"
                class="block aspect-[1440/880] w-full object-cover"
                width="1440"
                height="880"
              />
            </div>

            <!-- 浮动样式设计器亮点卡 -->
            <div class="absolute -bottom-5 -left-5 hidden w-64 rounded-xl border bg-card/95 p-4 shadow-xl backdrop-blur sm:block lg:-left-8">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold text-foreground">{{ t.designerTitle }}</p>
                <span class="size-2 rounded-full bg-primary" aria-hidden="true"></span>
              </div>
              <p class="mt-1 text-[11px] text-muted-foreground">{{ t.designerSub }}</p>
              <div class="mt-3 flex items-center justify-between gap-1.5">
                <span
                  v-for="swatch in themeSwatches"
                  :key="swatch.key"
                  :title="swatch.label"
                  class="size-6 rounded-full border-2 border-card shadow-sm ring-1 ring-border transition hover:scale-110"
                  :style="{ backgroundColor: swatch.color }"
                ></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 可信指标条 -->
    <div class="border-y bg-muted/30">
      <div class="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div v-for="m in t.metrics" :key="m.label" class="min-w-0">
          <p class="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{{ m.value }}</p>
          <p class="mt-1 text-sm font-semibold text-foreground">{{ m.label }}</p>
          <p class="mt-0.5 break-words text-xs text-muted-foreground">{{ m.sub }}</p>
        </div>
      </div>
    </div>

    <!-- 产品实景：场景切换 -->
    <section id="pro-showcase" class="scroll-mt-20 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div class="max-w-2xl">
        <p class="text-xs font-semibold uppercase tracking-widest text-primary">{{ t.tourEyebrow }}</p>
        <h3 class="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{{ t.tourTitle }}</h3>
        <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{{ t.tourDesc }}</p>
      </div>

      <div class="mt-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div class="space-y-3 lg:col-span-4" role="tablist" aria-label="Product scenarios">
          <button
            v-for="item in tourItems"
            :key="item.id"
            type="button"
            role="tab"
            :aria-selected="activeTour === item.id"
            class="w-full rounded-xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            :class="activeTour === item.id ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20' : 'bg-card hover:bg-accent/60'"
            @click="selectTour(item.id)"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-foreground">{{ item.title }}</span>
              <span
                class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                :class="activeTour === item.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'"
              >{{ item.tag }}</span>
            </div>
            <p class="mt-1.5 text-xs text-muted-foreground">{{ item.shortDesc }}</p>
          </button>

          <div class="rounded-xl border bg-muted/30 p-4">
            <p class="text-xs leading-relaxed text-muted-foreground">{{ currentTour.desc }}</p>
            <ul class="mt-3 space-y-2 text-xs text-foreground">
              <li v-for="pt in currentTour.points" :key="pt" class="flex items-start gap-2">
                <svg class="mt-0.5 size-3.5 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                <span>{{ pt }}</span>
              </li>
            </ul>
            <RouterLink :to="currentTour.link" class="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
              {{ t.tourAction }}
              <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </RouterLink>
          </div>
        </div>

        <div class="min-w-0 lg:col-span-8">
          <div class="overflow-hidden rounded-xl border bg-card shadow-xl">
            <div class="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5">
              <span class="size-2 rounded-full bg-muted-foreground/25" aria-hidden="true"></span>
              <span class="text-xs font-medium text-muted-foreground">{{ currentTour.title }}</span>
            </div>
            <img
              :key="currentTour.id"
              :src="currentTour.image"
              :alt="currentTour.title"
              class="block aspect-[1440/880] w-full object-cover"
              width="1440"
              height="880"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- 核心价值能力矩阵 -->
    <section id="pro-features" data-pro-matrix class="scroll-mt-20 border-t bg-muted/20">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div class="max-w-2xl">
          <p class="text-xs font-semibold uppercase tracking-widest text-primary">{{ t.featuresEyebrow }}</p>
          <h3 class="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{{ t.matrixTitle }}</h3>
          <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{{ t.matrixSub }}</p>
        </div>

        <div class="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <article
            v-for="card in matrixCards"
            :key="card.title"
            data-pro-matrix-card
            class="flex min-w-0 flex-col rounded-xl border bg-card p-6 text-card-foreground transition hover:border-primary/40 hover:shadow-md"
          >
            <div class="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path v-for="d in card.icon" :key="d" :d="d" />
              </svg>
            </div>
            <h4 class="break-words text-base font-semibold">{{ card.title }}</h4>
            <p class="mt-2 flex-1 break-words text-sm leading-relaxed text-muted-foreground">{{ card.desc }}</p>
            <div class="mt-4 flex flex-wrap gap-1.5">
              <span
                v-for="tag in card.tags"
                :key="tag"
                class="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
              >{{ tag }}</span>
            </div>
            <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t pt-3 text-xs">
              <span
                :data-pro-origin-badge="card.originBadge"
                class="rounded-full border border-border bg-muted px-2.5 py-0.5 font-medium text-muted-foreground"
              >{{ card.originBadge }}</span>
              <RouterLink
                :to="card.verifyTo"
                :data-pro-verify-link="card.verifyKey"
                class="font-semibold text-primary hover:underline"
              >在线验证</RouterLink>
              <RouterLink
                :to="card.benchmarkTo"
                :data-pro-benchmark-note="card.verifyKey"
                class="text-muted-foreground hover:text-foreground hover:underline"
              >对标说明</RouterLink>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 业务场景方案 -->
    <section id="pro-scenarios" class="scroll-mt-20 border-t">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div class="max-w-2xl">
          <p class="text-xs font-semibold uppercase tracking-widest text-primary">{{ t.scenariosEyebrow }}</p>
          <h3 class="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{{ t.scenariosTitle }}</h3>
          <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{{ t.scenariosSub }}</p>
        </div>

        <div class="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          <article
            v-for="sc in scenarios"
            :key="sc.title"
            class="flex min-w-0 flex-col rounded-xl border bg-card p-6 text-card-foreground shadow-sm transition hover:shadow-md"
          >
            <div class="flex flex-wrap items-center gap-2 self-start">
              <span class="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">{{ sc.tag }}</span>
              <span
                :data-scenario-origin-badge="sc.originBadge"
                class="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >{{ sc.originBadge }}</span>
            </div>
            <h4 class="mt-4 text-lg font-semibold tracking-tight">{{ sc.title }}</h4>
            <p class="mt-1 text-xs text-muted-foreground">{{ sc.audience }}</p>
            <ul class="mt-5 flex-1 space-y-2.5 text-sm text-muted-foreground">
              <li v-for="pt in sc.points" :key="pt" class="flex items-start gap-2">
                <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"></span>
                <span>{{ pt }}</span>
              </li>
            </ul>
            <div class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4">
              <RouterLink :to="sc.link" class="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                {{ sc.cta }}
                <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </RouterLink>
              <RouterLink
                :to="sc.verifyTo"
                data-pro-scenario-verify
                class="text-xs font-semibold text-primary hover:underline"
              >在线验证</RouterLink>
            </div>
          </article>
        </div>

        <div data-pro-benchmark-lab class="mt-8 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-base font-semibold text-foreground">{{ lang === 'zh' ? '竞品对标验证台' : 'Benchmark Verification Labs' }}</h4>
            <span class="text-xs text-muted-foreground">{{ lang === 'zh' ? '直达真实对标场景，逐项在线复核' : 'Jump straight into real benchmark scenarios' }}</span>
          </div>
          <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <RouterLink
              v-for="item in benchmarkLabLinks"
              :key="item.key"
              :to="item.to"
              :data-pro-benchmark-link="item.key"
              class="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-accent/50"
            >
              <span>{{ item.label }}</span>
              <span class="text-xs font-semibold text-primary">{{ lang === 'zh' ? '在线验证' : 'Try live' }}</span>
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- 品牌转化横幅 -->
    <div class="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <div class="relative overflow-hidden rounded-2xl bg-primary px-6 py-10 text-primary-foreground shadow-xl sm:px-10 sm:py-12">
        <div class="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full border border-primary-foreground/15" aria-hidden="true"></div>
        <div class="pointer-events-none absolute -bottom-24 -right-4 size-56 rounded-full bg-primary-foreground/10" aria-hidden="true"></div>
        <div class="relative flex flex-wrap items-center justify-between gap-6">
          <div class="min-w-0 max-w-2xl">
            <h3 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ t.ctaBannerTitle }}</h3>
            <p class="mt-3 text-sm leading-relaxed text-primary-foreground/85 sm:text-base">{{ t.ctaBannerDesc }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <RouterLink
              to="/pro/demo"
              class="inline-flex items-center rounded-lg bg-background px-5 py-3 text-sm font-semibold text-foreground shadow transition hover:opacity-90"
            >{{ t.ctaDemo }}</RouterLink>
            <RouterLink
              to="/docs/pro/getting-started"
              class="inline-flex items-center rounded-lg border border-primary-foreground/40 px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-foreground/10"
            >{{ t.ctaGuide }}</RouterLink>
          </div>
        </div>
      </div>
    </div>

    <!-- 开发者专区：架构、代码与诚实能力清单 -->
    <section id="pro-developers" class="scroll-mt-20 border-t bg-muted/30">
      <div class="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
        <div class="max-w-3xl">
          <p class="text-xs font-semibold uppercase tracking-widest text-primary">{{ t.devEyebrow }}</p>
          <h3 class="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{{ t.devTitle }}</h3>
          <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{{ t.devDesc }}</p>
        </div>

        <!-- 架构边界流水线 -->
        <div data-pro-arch class="space-y-5 rounded-xl border bg-card p-5 text-card-foreground sm:p-6">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-base font-semibold">{{ t.archTitle }}</h4>
            <span class="text-xs text-muted-foreground">{{ t.archArrow }}</span>
          </div>
          <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div
              v-for="step in t.archSteps"
              :key="step.step"
              class="min-w-0 rounded-lg border bg-muted/40 p-4"
            >
              <p class="font-mono text-xs font-semibold text-primary">{{ step.step }}</p>
              <p class="mt-2 break-words text-xs leading-relaxed text-foreground">{{ step.body }}</p>
            </div>
          </div>
          <p class="sr-only">{{ lang === 'zh' ? '生成普通纯 JSON Schema，使用 VamisRoot 或 vamis.embed 运行，无需安装 vamis-pro' : 'Plain JSON runtime via VamisRoot or vamis.embed without vamis-pro' }}</p>
        </div>

        <!-- 快速接入代码 -->
        <div data-pro-quickstart class="space-y-4">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <h4 class="text-base font-semibold">{{ t.quickTitle }}</h4>
            <p class="text-xs text-muted-foreground">{{ t.quickSub }}</p>
          </div>
          <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div class="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
              <div class="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5 text-xs font-medium text-muted-foreground">
                <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 17l6-5-6-5M12 19h8" />
                </svg>
                <span class="font-mono">{{ t.protocolFile }}</span>
              </div>
              <pre class="max-h-96 min-h-0 flex-1 max-w-full overflow-auto bg-muted p-4 font-mono text-xs leading-relaxed text-foreground"><code>{{ PROTOCOL_FETCHER_SNIPPET }}</code></pre>
            </div>
            <div class="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
              <div class="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5 text-xs font-medium text-muted-foreground">
                <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 17l6-5-6-5M12 19h8" />
                </svg>
                <span class="font-mono">{{ t.schemaFile }}</span>
              </div>
              <pre class="max-h-96 min-h-0 flex-1 max-w-full overflow-auto bg-muted p-4 font-mono text-xs leading-relaxed text-foreground"><code>{{ APP_SCHEMA_API_SNIPPET }}</code></pre>
            </div>
          </div>
        </div>

        <!-- 能力清单折叠面板（默认收起，避免文档墙感） -->
        <div data-pro-capabilities>
          <details class="group rounded-xl border bg-card text-card-foreground">
            <summary class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5 transition hover:bg-accent/40">
              <span class="flex items-center gap-2 text-sm font-semibold">
                <svg class="size-4 text-primary transition group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
                {{ t.capTitle }}
              </span>
              <span class="flex items-center gap-2 text-xs font-medium">
                <span class="rounded-full bg-primary/10 px-2.5 py-1 text-primary">{{ supportedCount }} {{ t.supportedLabel }}</span>
                <span class="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">{{ plannedCount }} {{ t.plannedLabel }}</span>
              </span>
            </summary>
            <div class="space-y-4 border-t p-5">
              <p data-pro-npm-note class="rounded-lg border bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">{{ t.npmNote }}</p>
              <ul class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                <li
                  v-for="item in PRO_CAPABILITY_MANIFEST"
                  :key="item.id"
                  :data-cap-id="item.id"
                  :data-cap-status="item.status"
                  class="flex min-w-0 items-start justify-between gap-3 rounded-lg border bg-background p-3"
                >
                  <div class="min-w-0">
                    <p class="break-words text-xs font-medium text-foreground">{{ item.label }}</p>
                    <p class="mt-1 break-words text-[11px] leading-relaxed text-muted-foreground">{{ item.note }}</p>
                    <div class="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        :data-cap-origin-badge="capabilityOrigin(item).originBadge"
                        class="rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                      >{{ capabilityOrigin(item).originBadge }}</span>
                      <RouterLink
                        v-if="capabilityOrigin(item).verifyTo"
                        :to="capabilityOrigin(item).verifyTo"
                        data-cap-verify-link
                        class="text-[11px] font-semibold text-primary hover:underline"
                      >在线验证</RouterLink>
                    </div>
                  </div>
                  <span
                    data-cap-badge
                    :class="[
                      'shrink-0 rounded px-2 py-0.5 text-[11px] font-medium',
                      item.status === 'supported' ? 'bg-primary text-primary-foreground' : 'border bg-muted text-muted-foreground',
                    ]"
                  >{{ item.status === 'supported' ? '已支持' : '规划中' }}</span>
                </li>
              </ul>
            </div>
          </details>
        </div>
      </div>
    </section>

    <!-- 页脚 -->
    <footer class="border-t bg-background">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:px-8">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="font-semibold text-foreground">{{ t.footerTagline }}</span>
          <span aria-hidden="true">·</span>
          <span>{{ t.footerNote }}</span>
        </div>
        <div class="flex items-center gap-4">
          <RouterLink to="/docs/pro/getting-started" class="hover:text-foreground">{{ t.ctaGuide }}</RouterLink>
          <RouterLink to="/pro/demo" class="hover:text-foreground">{{ t.ctaDemo }}</RouterLink>
          <a :href="SPEC_URL" target="_blank" rel="noopener noreferrer" class="hover:text-foreground">{{ t.ctaSpec }}</a>
        </div>
      </div>
    </footer>
  </section>
</template>
