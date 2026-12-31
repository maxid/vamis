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
    className: 'pro-benchmark-self-check w-full min-w-0 mb-4',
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

export type OverlayPresentation = 'dialog' | 'drawer'

/** 详情与编辑弹层方式的默认配置（均可选 'dialog' 弹框或 'drawer' 抽屉，默认均为 'dialog'）。 */
export interface OverlayPresentationOptions {
  detailPresentation?: OverlayPresentation
  editPresentation?: OverlayPresentation
}

export const DEFAULT_OVERLAY_VARS = { detailVar: 'detailOverlay', editVar: 'editOverlay' } as const

export function overlayPresentationData(
  options: OverlayPresentationOptions = {},
  vars: { detailVar?: string; editVar?: string } = {},
): SchemaRec {
  return {
    [vars.detailVar || DEFAULT_OVERLAY_VARS.detailVar]: options.detailPresentation ?? 'dialog',
    [vars.editVar || DEFAULT_OVERLAY_VARS.editVar]: options.editPresentation ?? 'dialog',
  }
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

/**
 * 单模式写操作按钮：`presentation: 'dialog'` 复用 WRITE-01 弹窗骨架，`'drawer'` 输出同构抽屉表单
 * （drawer 底部 submit 按 form name 提交，submitSucc 追加 closeDrawer 后再留在当前页并定点 reload）。
 */
export function buildWriteOverlayButton(
  opts: WriteDialogOptions & { presentation: OverlayPresentation; formName?: string; visibleOn?: string },
): SchemaRec {
  if (opts.presentation === 'dialog') {
    const btn = buildWriteDialogButton(opts)
    if (opts.visibleOn) btn.visibleOn = opts.visibleOn
    return btn
  }
  const formName = opts.formName || 'OverlayWriteForm'
  const reloadTargets = opts.reloadTarget
    ? (Array.isArray(opts.reloadTarget) ? opts.reloadTarget : [opts.reloadTarget])
    : []
  const form: SchemaRec = {
    type: 'form',
    name: formName,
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
    onEvent: {
      submitSucc: {
        actions: [
          ...reloadTargets.map((target) => ({ actionType: 'reload', target })),
          { actionType: 'closeDrawer' },
        ],
      },
    },
    ...(opts.formExtra || {}),
    body: opts.fields,
  }
  return {
    type: 'button',
    actionType: 'drawer',
    label: opts.label,
    level: 'primary',
    size: 'sm',
    ...(opts.buttonExtra || {}),
    ...(opts.visibleOn ? { visibleOn: opts.visibleOn } : {}),
    drawer: {
      title: opts.dialogTitle,
      ...(opts.dialogExtra || {}),
      body: form,
      actions: [
        { type: 'button', actionType: 'cancel', label: 'ProDemo.action.cancel' },
        { type: 'button', actionType: 'submit', target: formName, primary: true, level: 'primary', label: opts.confirmLabel || 'ProDemo.action.save' },
      ],
    },
  }
}

/** 同一写操作输出互斥可见的弹框/抽屉按钮对：由 modeVar（如 editOverlay）在当前数据域驱动切换。 */
export function buildSwitchableWriteButtons(
  opts: WriteDialogOptions & { formName: string; modeVar?: string },
): SchemaRec[] {
  const modeVar = opts.modeVar || DEFAULT_OVERLAY_VARS.editVar
  return [
    buildWriteOverlayButton({ ...opts, presentation: 'dialog', visibleOn: `${modeVar} !== 'drawer'` }),
    buildWriteOverlayButton({ ...opts, presentation: 'drawer', visibleOn: `${modeVar} === 'drawer'` }),
  ]
}

export function buildDetailPropertyItems(fields: ReadonlyArray<{ name: string; label: string }>): SchemaRec[] {
  return fields.map(({ name, label }) => ({ label, content: `\${${name}}` }))
}

function buildDetailOverlayButton(opts: {
  label: string
  items: SchemaRec[]
  column: number
  presentation: OverlayPresentation
  visibleOn: string
  buttonExtra?: SchemaRec
}): SchemaRec {
  const overlay: SchemaRec = {
    title: opts.label,
    body: { type: 'property', mode: 'table', column: opts.column, items: opts.items },
    actions: [{ type: 'button', actionType: 'close', label: 'Pro.resource.close' }],
  }
  return {
    type: 'button',
    actionType: opts.presentation,
    label: opts.label,
    level: 'default',
    size: 'sm',
    ...(opts.buttonExtra || {}),
    visibleOn: opts.visibleOn,
    ...(opts.presentation === 'dialog' ? { dialog: overlay } : { drawer: overlay }),
  }
}

/** 详情按钮对：默认随 detailOverlay 在弹框/抽屉间切换，可由 modeVar 指定其它数据域变量。 */
export function buildSwitchableDetailButtons(opts: {
  label?: string
  items: SchemaRec[]
  column?: number
  modeVar?: string
  buttonExtra?: SchemaRec
}): SchemaRec[] {
  const modeVar = opts.modeVar || DEFAULT_OVERLAY_VARS.detailVar
  const label = opts.label || '详情'
  const column = opts.column ?? 2
  return (['dialog', 'drawer'] as const).map((presentation) =>
    buildDetailOverlayButton({
      label,
      items: opts.items,
      column,
      presentation,
      visibleOn: presentation === 'drawer' ? `${modeVar} === 'drawer'` : `${modeVar} !== 'drawer'`,
      ...(opts.buttonExtra ? { buttonExtra: opts.buttonExtra } : {}),
    }),
  )
}

/**
 * 详情/编辑弹层方式页面切换器（`radios` + `optionType: 'button'` 直接双向绑定页面数据域变量）：
 * - 传 `combinedVar`：详情/编辑联动切同一变量；
 * - 默认：详情（detailVar）与编辑（editVar）两组独立切换。
 */
export function buildOverlayPresentationSwitch(
  opts: { detailVar?: string; editVar?: string; combinedVar?: string } = {},
): SchemaRec {
  const makeGroup = (label: string, name: string, className: string): SchemaRec => ({
    type: 'radios',
    label,
    name,
    mode: 'inline',
    className,
    optionType: 'button',
    inline: true,
    clearable: false,
    options: [
      { label: '弹框', value: 'dialog' },
      { label: '抽屉', value: 'drawer' },
    ],
  })
  return {
    type: 'container',
    wrapperBody: false,
    className: 'overlay-presentation-switch vamis-pro-toolbar',
    body: opts.combinedVar
      ? [makeGroup('详情/编辑交互', opts.combinedVar, 'combined-overlay-radios')]
      : [
          makeGroup('详情交互', opts.detailVar || DEFAULT_OVERLAY_VARS.detailVar, 'detail-overlay-radios'),
          makeGroup('编辑交互', opts.editVar || DEFAULT_OVERLAY_VARS.editVar, 'edit-overlay-radios'),
        ],
  }
}

/** 同一 pro-resource / pro-page 节点按 modeVar 输出 dialog/drawer 两份配置（visibleOn 互斥，任一时刻只挂载一份）。 */
export function buildOverlayModePair(
  modeVar: string,
  makeNode: (presentation: OverlayPresentation) => SchemaRec,
): SchemaRec[] {
  return (['dialog', 'drawer'] as const).map((presentation) => ({
    ...makeNode(presentation),
    visibleOn: presentation === 'drawer' ? `${modeVar} === 'drawer'` : `${modeVar} !== 'drawer'`,
  }))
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
