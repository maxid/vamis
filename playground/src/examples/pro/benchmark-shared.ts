/**
 * Pro 对标演示纯 Schema 配方共享工具（纯 JSON、无函数、无运行时依赖）。
 * 菜单与页面由服务端 `bootstrap-schema.ts` 组装后下发。
 */

export type SchemaRec = Record<string, unknown>

export const BENCHMARK_COMPETITOR_URLS = {
  antProForms: 'https://preview.pro.ant.design/form/basic-form',
  antProSteps: 'https://preview.pro.ant.design/form/step-form',
  antProAdvanced: 'https://preview.pro.ant.design/form/advanced-form',
  antProTable: 'https://preview.pro.ant.design/list/table-list',
  antProCardList: 'https://preview.pro.ant.design/list/card-list',
  antProDetail: 'https://preview.pro.ant.design/profile/advanced',
  antProResult: 'https://preview.pro.ant.design/result/success',
  antProDashboard: 'https://preview.pro.ant.design/dashboard/analysis',
  antProDict: 'https://preview.pro.ant.design/system/dict',
  vben: 'https://ant.vben.pro/',
  vbenDoc: 'https://doc.vben.pro/guide/introduction/quick-start.html',
  vbenGithub: 'https://github.com/vbenjs/vue-vben-admin',
  refineCrm: 'https://example.crm.refine.dev/',
  refineDoc: 'https://refine.dev/docs/',
  refineGithub: 'https://github.com/refinedev/refine',
  ruoyiDoc: 'https://doc.ruoyi.vip/',
  ruoyiLive: 'http://vue.ruoyi.vip',
  antProGithub: 'https://github.com/ant-design/ant-design-pro',
} as const

export const SELF_CHECK_MODES = {
  pro: 'pro-* 内聚',
  native: '原生 Schema（vamis）',
  block: '自定义 Block（宿主扩展）',
  recipe: '宿主配方组装（待 C 项内聚）',
} as const

export const BENCHMARK_ICONS = {
  form: 'fa fa-edit',
  step: 'fa fa-tasks',
  table: 'fa fa-table',
  list: 'fa fa-list',
  cards: 'fa fa-th-large',
  tree: 'fa fa-sitemap',
  detail: 'fa fa-file-alt',
  result: 'fa fa-check-circle',
  access: 'fa fa-lock',
  dict: 'fa fa-book',
  role: 'fa fa-user-shield',
  block: 'fa fa-cubes',
  calendar: 'fa fa-calendar',
  chart: 'fa fa-chart-bar',
  workbench: 'fa fa-columns',
  register: 'fa fa-plus-circle',
  shield: 'fa fa-shield-alt',
} as const

export interface SelfCheckCardOptions {
  competitorName: string
  competitorUrl: string
  mode: string
  verified: string
  gaps: string
}

export function buildBenchmarkSelfCheckCard(opts: SelfCheckCardOptions): SchemaRec {
  return {
    type: 'container',
    className: 'pro-benchmark-self-check w-full min-w-0',
    body: [
      {
        type: 'collapse',
        title: 'ProDemo.selfCheck.title',
        collapsed: true,
        collapsable: true,
        body: [
          {
            type: 'property',
            mode: 'table',
            column: 1,
            items: [
              { label: 'ProDemo.selfCheck.competitor', content: opts.competitorName, span: 1 },
              { label: 'ProDemo.selfCheck.mode', content: opts.mode, span: 1 },
              { label: 'ProDemo.selfCheck.verified', content: opts.verified, span: 1 },
              { label: 'ProDemo.selfCheck.gaps', content: opts.gaps, span: 1 },
            ],
          },
          {
            type: 'link',
            className: 'pro-benchmark-competitor-link',
            href: opts.competitorUrl,
            body: 'ProDemo.selfCheck.openSite',
            blank: true,
          },
        ],
      },
    ],
  }
}

export function buildBenchmarkPage(titleKey: string, body: unknown[], extra: SchemaRec = {}): SchemaRec {
  return {
    type: 'page',
    title: titleKey,
    className: `pro-benchmark-page ${String(extra.className || '')}`.trim(),
    ...extra,
    body,
  }
}

export interface WriteDialogOptions {
  label: string
  dialogTitle: string
  url: string
  method?: string
  apiData?: SchemaRec
  fields: SchemaRec[]
  formData?: SchemaRec
  initApi?: string
  reloadTarget?: string | string[]
  confirmLabel?: string
  buttonExtra?: SchemaRec
  formExtra?: SchemaRec
  dialogExtra?: SchemaRec
}

/** WRITE-01 标准弹窗写骨架：取消 0 请求、单飞由 Form 内建保证、失败保留输入、成功按 target reload 且不写 Form.reload。 */
export function buildWriteDialogButton(opts: WriteDialogOptions): SchemaRec {
  const form: SchemaRec = {
    type: 'form',
    mode: 'normal',
    wrapWithPanel: false,
    api: {
      method: opts.method || 'post',
      url: opts.url,
      dataType: 'json',
      ...(opts.apiData ? { data: opts.apiData } : {}),
    },
    ...(opts.formData ? { data: opts.formData } : {}),
    ...(opts.initApi ? { initApi: { method: 'get', url: opts.initApi } } : {}),
    ...(opts.reloadTarget
      ? {
          onEvent: {
            submitSucc: {
              actions: (Array.isArray(opts.reloadTarget) ? opts.reloadTarget : [opts.reloadTarget]).map((target) => ({
                actionType: 'reload',
                target,
              })),
            },
          },
        }
      : {}),
    ...(opts.formExtra || {}),
    body: opts.fields,
  }
  return {
    type: 'button',
    actionType: 'dialog',
    label: opts.label,
    level: 'primary',
    size: 'sm',
    ...(opts.buttonExtra || {}),
    dialog: {
      title: opts.dialogTitle,
      ...(opts.dialogExtra || {}),
      body: form,
      actions: [
        { type: 'button', actionType: 'cancel', label: 'ProDemo.action.cancel' },
        { type: 'button', actionType: 'confirm', primary: true, level: 'primary', label: opts.confirmLabel || 'ProDemo.action.save' },
      ],
    },
  }
}

export function buildJumpButton(label: string, url: string, extra: SchemaRec = {}): SchemaRec {
  return {
    type: 'button',
    label,
    actionType: 'url',
    url,
    ...extra,
  }
}

export function buildFieldSelect(name: string, label: string, options: Array<{ label: string; value: string }>, extra: SchemaRec = {}): SchemaRec {
  return {
    type: 'select',
    name,
    label,
    options,
    ...extra,
  }
}
