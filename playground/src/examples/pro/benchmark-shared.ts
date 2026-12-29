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

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`

export const BENCHMARK_ICONS = {
  form: svg('<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h4"/>'),
  step: svg('<circle cx="5" cy="12" r="3"/><circle cx="19" cy="12" r="3"/><path d="M8 12h8"/>'),
  table: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  cards: svg('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>'),
  tree: svg('<rect x="9" y="3" width="6" height="5"/><rect x="3" y="16" width="6" height="5"/><rect x="15" y="16" width="6" height="5"/><path d="M12 8v4M6 16v-4h12v4"/>'),
  detail: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h6M9 15h6"/>'),
  result: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'),
  access: svg('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 018 0v4"/>'),
  dict: svg('<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/>'),
  role: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 3l5 3-5 3"/>'),
  block: svg('<rect x="3" y="3" width="8" height="8"/><rect x="13" y="13" width="8" height="8"/><path d="M15 3h6v6M3 15v6h6"/>'),
  calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  workbench: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>'),
  register: svg('<path d="M12 5v14M5 12h14"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>'),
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
