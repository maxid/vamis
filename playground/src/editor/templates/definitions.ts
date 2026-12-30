import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  instantiateSchemaTemplate,
  TEMPLATE_API_VERSION,
  TEMPLATE_KIND,
  type UiTemplate,
} from '@maxid-open/vamis-core'
import {
  compileLoginPage,
  compilePageLayout,
  compileResourceCrud,
  createAdminApp,
  type PageLayoutConfig,
} from '@maxid-open/vamis-pro'

export interface TemplateMaterialDefinition {
  id: string
  name: string
  description: string
  group: '空白模板' | '页面模板' | '业务模板' | '应用壳模板'
  template: UiTemplate
  params?: Record<string, unknown>
}

function wrapTemplate(
  name: string,
  title: string,
  category: string,
  schema: SchemaObject,
  params?: Record<string, unknown>,
  bindings?: Array<{ from: string; to: string; transform: 'literal' }>,
): UiTemplate {
  return {
    apiVersion: TEMPLATE_API_VERSION,
    kind: TEMPLATE_KIND,
    metadata: { name, version: '1.0.0', title, category, tags: [category] },
    spec: {
      params: params || { type: 'object', properties: {} },
      ...(bindings?.length ? { bindings } : {}),
      schema,
    },
  }
}

const MOCK_SAVE_URL = '/api/mock2/form/saveForm'
const MOCK_LIST_URL = '/api/mock2/sample'

function sampleCrud(name: string, overrides: Record<string, unknown> = {}): SchemaObject {
  return {
    type: 'crud',
    name,
    api: MOCK_LIST_URL,
    syncLocation: false,
    perPage: 5,
    filter: {
      title: false,
      mode: 'inline',
      body: [{ type: 'input-text', name: 'keywords', label: '关键字', placeholder: '按引擎或浏览器筛选' }],
    },
    columns: [
      { name: 'id', label: 'ID' },
      { name: 'engine', label: '渲染引擎' },
      { name: 'browser', label: '浏览器' },
      { name: 'grade', label: '等级' },
    ],
    ...overrides,
  }
}

/** 12 种页面布局的初始积木配置（纯数据，编译输出为普通 Schema）。 */
export function createProPagePresetConfig(layout = 'page'): PageLayoutConfig {
  switch (layout) {
    case 'list':
      return {
        layout: 'list',
        title: '资源列表',
        query: {
          type: 'form',
          title: false,
          mode: 'inline',
          body: [{ type: 'input-text', name: 'engine', label: '渲染引擎' }],
        },
        body: sampleCrud('presetListCrud'),
      } as PageLayoutConfig
    case 'form':
      return {
        layout: 'form',
        title: '表单页面',
        groups: [
          {
            title: '基础信息',
            body: [
              { type: 'input-text', name: 'name', label: '名称', required: true },
              { type: 'select', name: 'grade', label: '等级', options: [{ label: 'A', value: 'A' }, { label: 'B', value: 'B' }] },
            ],
          },
          { title: '补充说明', body: [{ type: 'textarea', name: 'remark', label: '备注' }] },
        ],
      } as PageLayoutConfig
    case 'detail':
      return {
        layout: 'detail',
        title: '详情页面',
        items: [
          { label: '资源编号', content: { type: 'tpl', tpl: 'DEV-001' } },
          { label: '渲染引擎', content: { type: 'tpl', tpl: 'Presto' } },
          { label: '当前状态', content: { type: 'tpl', tpl: '运行中', className: 'text-success' } },
        ],
        related: [{ type: 'panel', title: '关联记录', body: [{ type: 'tpl', tpl: '可替换为列表或图表积木' }] }],
      } as PageLayoutConfig
    case 'dashboard':
      return {
        layout: 'dashboard',
        title: '运营概览',
        metrics: [
          { title: '今日新增', body: [{ type: 'tpl', tpl: '128', className: 'text-2xl font-semibold' }] },
          { title: '在线率', body: [{ type: 'tpl', tpl: '99.2%', className: 'text-2xl font-semibold' }] },
          { title: '告警数', body: [{ type: 'tpl', tpl: '3', className: 'text-2xl font-semibold' }] },
          { title: '平均响应', body: [{ type: 'tpl', tpl: '42ms', className: 'text-2xl font-semibold' }] },
        ],
        charts: [{ type: 'panel', title: '趋势区', body: [{ type: 'tpl', tpl: '可拖入原生 chart 图表替换此面板内容' }] }],
      } as PageLayoutConfig
    case 'split':
      return {
        layout: 'split',
        title: '左右分栏',
        left: { type: 'panel', title: '左侧列表', body: [{ type: 'input-tree', label: false, options: [{ label: '分组 A', value: 'a' }, { label: '分组 B', value: 'b' }] }] },
        right: { type: 'panel', title: '右侧详情', body: [{ type: 'tpl', tpl: '详情内容积木' }] },
      } as PageLayoutConfig
    case 'tree-table':
      return {
        layout: 'tree-table',
        title: '左树右表',
        tree: { type: 'input-tree', label: false, options: [{ label: '总部', value: '1', children: [{ label: '研发部', value: '11' }] }] },
        table: sampleCrud('treeTableCrud'),
      } as PageLayoutConfig
    case 'wizard':
      return {
        layout: 'wizard',
        title: '分步向导',
        steps: [
          { title: '第一步', body: [{ type: 'input-text', name: 'appName', label: '应用名称' }] },
          { title: '第二步', body: [{ type: 'input-text', name: 'owner', label: '负责人' }] },
        ],
      } as PageLayoutConfig
    case 'settings':
      return {
        layout: 'settings',
        title: '系统设置',
        aside: [{ type: 'nav', links: [{ label: '基础设置' }, { label: '安全设置' }] }],
        body: {
          type: 'form',
          title: false,
          api: MOCK_SAVE_URL,
          body: [{ type: 'input-text', name: 'siteName', label: '站点名称', value: 'Vamis' }],
        },
      } as PageLayoutConfig
    case 'profile':
      return {
        layout: 'profile',
        profile: { url: MOCK_SAVE_URL },
        password: { url: MOCK_SAVE_URL },
      } as PageLayoutConfig
    case 'result':
      return { layout: 'result', kind: 'success', title: '提交成功', description: '您的操作已完成。' } as PageLayoutConfig
    case 'exception':
      return { layout: 'exception', kind: '404', title: '页面不存在', homeUrl: '/', homeLabel: '返回首页' } as PageLayoutConfig
    case 'page':
    default:
      return {
        layout: 'page',
        title: '业务页面',
        description: '标准页面骨架：标题、说明、工具栏与内容区',
        toolbar: [{ type: 'button', label: '主操作', level: 'primary' }],
        body: [
          {
            type: 'form',
            title: false,
            api: MOCK_SAVE_URL,
            body: [
              { type: 'input-text', name: 'name', label: '名称', required: true },
              { type: 'input-text', name: 'owner', label: '负责人' },
            ],
          },
        ],
      } as PageLayoutConfig
  }
}

const LAYOUT_NAMES: Array<[string, string]> = [
  ['page', '通用页面'],
  ['list', '列表页'],
  ['form', '表单页（分组）'],
  ['detail', '详情页'],
  ['dashboard', '仪表盘骨架'],
  ['split', '左右分栏'],
  ['tree-table', '左树右表'],
  ['wizard', '分步向导'],
  ['settings', '设置页'],
  ['profile', '个人中心'],
  ['result', '结果页'],
  ['exception', '异常页'],
]

function defaultAdminRoutes() {
  return [
    {
      label: '工作台',
      url: '/dashboard',
      schema: {
        type: 'page',
        title: '工作台',
        body: [sampleCrud('shellDashboardCrud')],
      } as SchemaObject,
    },
    {
      label: '数据列表',
      url: '/list',
      schema: { type: 'page', title: '数据列表', body: [sampleCrud('shellListCrud')] } as SchemaObject,
    },
  ]
}

export const TEMPLATE_MATERIAL_DEFINITIONS: TemplateMaterialDefinition[] = [
  // ---------- 空白模板（非模板业务起点） ----------
  {
    id: 'blank-page',
    name: '空白页',
    description: '无标题占位与预设骨架的干净页面，适合从零自由拼装积木',
    group: '空白模板',
    template: wrapTemplate('blank-page', '空白页', '空白模板', { type: 'page', title: false, body: [] }),
  },
  {
    id: 'blank-container',
    name: '空白容器',
    description: '纯净 container 容器积木，适合嵌入已有壳或自由拼装分区',
    group: '空白模板',
    template: wrapTemplate('blank-container', '空白容器', '空白模板', { type: 'container', body: [] }),
  },
  {
    id: 'blank-cockpit',
    name: '空白驾驶舱画布',
    description: '全屏无侧栏/面包屑的大屏画布（含主题 CSS 变量与栅格起点），支持 setAppearance 动态换肤',
    group: '空白模板',
    template: wrapTemplate(
      'blank-cockpit',
      '空白驾驶舱画布',
      '空白模板',
      {
        type: 'container',
        title: false,
        className: 'vamis-blank-cockpit',
        style: { minHeight: '620px', padding: '16px', background: '#0f172a' },
        cssVars: { '--colors-brand-5': '#38bdf8' },
        body: [
          {
            type: 'grid',
            columns: [
              { md: 6, xs: 12, body: [] },
              { md: 6, xs: 12, body: [] },
            ],
          },
        ],
      },
      {
        type: 'object',
        properties: {
          background: { type: 'string', title: '大屏底色', default: '#0f172a' },
        },
      },
      [{ from: 'background', to: '/style/background', transform: 'literal' }],
    ),
  },
  {
    id: 'blank-app-shell',
    name: '空白积木壳（拼装式）',
    description: '由普通积木拼成的壳（顶栏 + 侧栏 nav 菜单 + 内容容器），每块壳积木都可替换',
    group: '空白模板',
    template: wrapTemplate('blank-app-shell', '空白积木壳', '空白模板', {
      type: 'container',
      body: [
        {
          type: 'flex',
          className: 'items-center justify-between border-b px-4 py-2 mb-3',
          items: [
            { type: 'tpl', tpl: '自定义应用壳', className: 'font-semibold text-base' },
            { type: 'button', label: '顶栏操作', level: 'default' },
          ],
        },
        {
          type: 'grid',
          columns: [
            { md: 3, xs: 12, body: { type: 'nav', stacked: true, links: [{ label: '菜单 A', to: '#a' }, { label: '菜单 B', to: '#b' }] } },
            { md: 9, xs: 12, body: { type: 'container', body: [] } },
          ],
        },
      ],
    }),
  },
  {
    id: 'blank-workspace',
    name: '空白工作区（自定义积木）',
    description: '工具栏 + 工作区容器 + 侧栏位的空白工作区，用于拼装流程画布等自定义 Block',
    group: '空白模板',
    template: wrapTemplate('blank-workspace', '空白工作区', '空白模板', {
      type: 'page',
      title: false,
      body: [
        { type: 'button-toolbar', buttons: [{ type: 'button', label: '主操作', level: 'primary' }] },
        {
          type: 'grid',
          columns: [
            { md: 9, xs: 12, body: { type: 'container', body: [] } },
            { md: 3, xs: 12, body: { type: 'container', body: [] } },
          ],
        },
      ],
    }),
  },

  // ---------- Pro 页面模板（纯函数编译产物 = 普通 Schema） ----------
  ...LAYOUT_NAMES.map(([layout, label]): TemplateMaterialDefinition => ({
    id: `pro-layout-${layout}`,
    name: `Pro ${label}`,
    description: `pro-page 编译器（layout: ${layout}）实例化的普通原生 Schema，所有内部积木均可自由替换`,
    group: '页面模板',
    template: wrapTemplate(`pro-layout-${layout}`, `Pro ${label}`, '页面模板', compilePageLayout(createProPagePresetConfig(layout))),
  })),

  // ---------- 业务模板（ProCrudSpec / 登录纯函数实例化为普通 Schema） ----------
  {
    id: 'pro-crud-standard',
    name: 'CRUD 业务列表（ProCrudSpec 实例化）',
    description: '由 ProCrudSpec 编译器展开的普通原生 CRUD（筛选、列、新增/编辑弹窗全是可编辑积木）',
    group: '业务模板',
    template: wrapTemplate('pro-crud-standard', 'CRUD 业务列表', '业务模板', compileResourceCrud({
      resource: 'device',
      label: '设备资源',
      primaryField: 'id',
      presentation: 'dialog',
      syncLocation: false,
      fields: [
        { name: 'engine', label: '渲染引擎', type: 'input-text', filterable: true, required: true },
        { name: 'browser', label: '浏览器', type: 'input-text', filterable: true },
        {
          name: 'grade',
          label: '等级',
          type: 'select',
          options: [{ label: 'A', value: 'A' }, { label: 'B', value: 'B' }, { label: 'C', value: 'C' }],
        },
      ],
      actions: {
        list: { url: MOCK_LIST_URL, method: 'get' },
        create: { url: MOCK_SAVE_URL, method: 'post' },
        update: { url: MOCK_SAVE_URL, method: 'post' },
        detail: { enabled: true, presentation: 'dialog' },
      },
    })),
  },
  ...([
    ['center', '居中卡片'],
    ['split', '左右分栏'],
    ['background', '全屏背景'],
  ] as const).map(([variant, label]): TemplateMaterialDefinition => ({
    id: `login-shell-${variant}`,
    name: `登录外观壳 · ${label}`,
    description: `compileLoginPage 实例化的普通登录外观 Schema（${variant}），内部表单项与按钮均为普通积木`,
    group: '业务模板',
    template: wrapTemplate(`login-shell-${variant}`, `登录外观壳 ${label}`, '业务模板', compileLoginPage({
      layout: 'login',
      mode: 'password',
      api: '/api/auth/login',
      variant,
      title: '欢迎登录',
      brandTitle: 'Vamis',
      brandDescription: '模板实例化后的普通登录页积木树',
    })),
  })),

  // ---------- 应用壳模板（多排布，不只一种 admin layout） ----------
  ...([
    ['side', '侧栏壳模板（app 积木）'],
    ['top', '顶栏壳模板（app 积木）'],
    ['mix', '混合壳模板（app 积木）'],
  ] as const).map(([layout, label]): TemplateMaterialDefinition => ({
    id: `shell-app-${layout}`,
    name: `${label} · ${layout}`,
    description: `createAdminApp 纯函数生成的原生 app 壳 Schema（layout: ${layout}），不使用 pro-admin 黑盒类型`,
    group: '应用壳模板',
    template: wrapTemplate(`shell-app-${layout}`, `应用壳 ${layout}`, '应用壳模板', createAdminApp({
      brandName: '企业应用',
      layout,
      pages: defaultAdminRoutes(),
      header: [{ type: 'button', label: '主题切换', actionType: 'setAppearance', args: { dark: true } }],
    } as never)),
  })),
]

export function instantiateTemplateDefinition(def: TemplateMaterialDefinition, params?: Record<string, unknown>): SchemaObject {
  const result = instantiateSchemaTemplate(def.template, params)
  if (!result.ok) {
    throw new Error(`模板 ${def.id} 实例化失败: ${result.code} ${result.jsonPointer} ${result.message}`)
  }
  return result.schema
}
