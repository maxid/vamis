import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('Wizard')

export const WIZARD_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Wizard.runtime.prev': '上一步',
    'Wizard.runtime.next': '下一步',
    'Wizard.runtime.nextSave': '保存并下一步',
    'Wizard.runtime.finish': '完成',
    'Wizard.runtime.step': '步骤 {{index}}',
    'Wizard.runtime.validateFailed': '请先完成当前步骤的校验',
    'Wizard.runtime.saveFailed': '保存失败',
    'Wizard.runtime.submitFailed': '提交失败',
    'Wizard.runtime.initFailed': '初始化失败',
  },
  'en-US': {
    'Wizard.runtime.prev': 'Previous',
    'Wizard.runtime.next': 'Next',
    'Wizard.runtime.nextSave': 'Save and next',
    'Wizard.runtime.finish': 'Finish',
    'Wizard.runtime.step': 'Step {{index}}',
    'Wizard.runtime.validateFailed': 'Please complete the current step validation first',
    'Wizard.runtime.saveFailed': 'Save failed',
    'Wizard.runtime.submitFailed': 'Submit failed',
    'Wizard.runtime.initFailed': 'Initialization failed',
  },
}

const EVENT_LOCALE: Record<string, { zh: string; en: string; zhDesc: string; enDesc: string }> = {
  inited: {
    zh: '初始化完成',
    en: 'Initialized',
    zhDesc: 'initApi 完成（成功或失败）后派发；data.responseData/responseStatus/responseMsg 为响应信息，响应 step 可决定当前步骤',
    enDesc: 'Dispatched after initApi finishes (success or failure); data.responseData/responseStatus/responseMsg hold the response and a returned step can set the current step',
  },
  stepChange: {
    zh: '步骤切换',
    en: 'Step change',
    zhDesc: '切换步骤前派发；data.step 为目标步骤（从 1 计）；preventDefault 阻止切换',
    enDesc: 'Dispatched before switching steps; data.step is the target step (1-based); preventDefault blocks switching',
  },
  change: {
    zh: '数据变化',
    en: 'Data change',
    zhDesc: '当前步骤表单值回流前派发；data 为合并后的数据域；preventDefault 阻止回流',
    enDesc: 'Dispatched before current step form values flow back; data is the merged data domain; preventDefault blocks the update',
  },
  stepSubmitSucc: {
    zh: '分步提交成功',
    en: 'Step submit succeeded',
    zhDesc: '当前步骤 step.api 成功后派发',
    enDesc: 'Dispatched after the current step.api succeeds',
  },
  stepSubmitFail: {
    zh: '分步提交失败',
    en: 'Step submit failed',
    zhDesc: '当前步骤 step.api 失败时派发；data.error 为错误响应或异常',
    enDesc: 'Dispatched when the current step.api fails; data.error is the error response or exception',
  },
  finished: {
    zh: '完成前',
    en: 'Before finish',
    zhDesc: '最终提交前派发；data 为合并后的数据域；preventDefault 阻止提交',
    enDesc: 'Dispatched before the final submit; data is the merged data domain; preventDefault blocks submitting',
  },
  submitSucc: {
    zh: '提交成功',
    en: 'Submit succeeded',
    zhDesc: '最终 api 成功后派发；data.result 为接口返回数据',
    enDesc: 'Dispatched after the final api succeeds; data.result is the API response data',
  },
  submitFail: {
    zh: '提交失败',
    en: 'Submit failed',
    zhDesc: '最终 api 失败时派发；data.error 为错误响应或异常',
    enDesc: 'Dispatched when the final api fails; data.error is the error response or exception',
  },
}

const EVENT_DATA_LOCALE: Record<string, { zh: string; en: string }> = {
  data: { zh: '事件数据', en: 'Event data' },
  responseData: { zh: '响应数据', en: 'Response data' },
  responseStatus: { zh: '响应状态', en: 'Response status' },
  responseMsg: { zh: '响应消息', en: 'Response message' },
  step: { zh: '目标步骤', en: 'Target step' },
  error: { zh: '错误信息', en: 'Error message' },
  result: { zh: '接口返回数据', en: 'API result data' },
}

const ACTION_LOCALE: Record<string, { zh: string; en: string; zhDesc: string; enDesc: string }> = {
  next: { zh: '下一步', en: 'Next step', zhDesc: '校验当前步骤并进入下一步（等价于 step-submit）', enDesc: 'Validate the current step and go to the next step (same as step-submit)' },
  prev: { zh: '上一步', en: 'Previous step', zhDesc: '返回上一步（需满足跳转条件）', enDesc: 'Go back to the previous step (when jumpable)' },
  'goto-step': { zh: '跳转步骤', en: 'Go to step', zhDesc: '跳到指定步骤（args.step / data.step，从 1 计）', enDesc: 'Jump to the given step (args.step / data.step, 1-based)' },
  'step-submit': { zh: '提交当前步骤', en: 'Submit step', zhDesc: '校验当前步骤并执行 step.api，成功后进入下一步', enDesc: 'Validate the current step and run step.api, then advance on success' },
  submit: { zh: '提交表单', en: 'Submit', zhDesc: '执行最终提交（finished → api → submitSucc/submitFail）', enDesc: 'Run the final submit (finished → api → submitSucc/submitFail)' },
  reset: { zh: '重置当前步骤', en: 'Reset step', zhDesc: '重置当前步骤表单字段', enDesc: 'Reset the current step form fields' },
  reload: { zh: '重新加载', en: 'Reload', zhDesc: '第一步骤重新执行 initApi；其余步骤仅返回当前数据', enDesc: 'Run initApi again on step 1; other steps only return current data' },
  setValue: { zh: '更新数据', en: 'Set value', zhDesc: '把 args.value / value 合并写入数据域并同步当前步骤表单（dataMergeMode: override 覆盖）', enDesc: 'Merge args.value / value into the data domain and current step form (dataMergeMode: override replaces)' },
}

function eventLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(EVENT_LOCALE)) {
    zh[`Wizard.event.${name}`] = value.zh
    en[`Wizard.event.${name}`] = value.en
    zh[`Wizard.event.${name}.description`] = value.zhDesc
    en[`Wizard.event.${name}.description`] = value.enDesc
  }
  for (const [name, value] of Object.entries(EVENT_DATA_LOCALE)) {
    zh[`Wizard.event.data.${name}`] = value.zh
    en[`Wizard.event.data.${name}`] = value.en
  }
  return { zh, en }
}

function actionLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(ACTION_LOCALE)) {
    zh[`Wizard.action.${name}`] = value.zh
    en[`Wizard.action.${name}`] = value.en
    zh[`Wizard.action.${name}.description`] = value.zhDesc
    en[`Wizard.action.${name}.description`] = value.enDesc
  }
  return { zh, en }
}

export const WIZARD_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    ...WIZARD_RUNTIME_LOCALES['zh-CN'],
    ...eventLocaleEntries().zh,
    ...actionLocaleEntries().zh,
    'Wizard.group.basic': '基本',
    'Wizard.group.init': '初始化',
    'Wizard.group.steps': '步骤设置',
    'Wizard.group.navigation': '按钮与完成',
    'Wizard.group.style': '类名与布局',
    'Wizard.property.steps': '步骤设置',
    'Wizard.property.steps.description': '步骤数组：每步含 title/body/actions/api/initApi/mode/jumpableOn 等',
    'Wizard.property.mode': '展示模式',
    'Wizard.property.mode.option.horizontal': '水平',
    'Wizard.property.mode.option.vertical': '垂直',
    'Wizard.property.startStep': '起始步骤',
    'Wizard.property.startStep.description': '从 1 计的数字或表达式；initApi 返回 step 时以响应为准',
    'Wizard.property.initApi': '初始化接口',
    'Wizard.property.initApi.description': '初始化数据并可返回 step 指定当前步骤（字符串或 API 配置）',
    'Wizard.property.initFetch': '是否初始拉取',
    'Wizard.property.initFetchOn': '拉取表达式',
    'Wizard.property.api': '完成接口',
    'Wizard.property.api.description': '最终步骤提交接口，默认 POST（字符串或 API 配置）',
    'Wizard.property.target': '完成后目标',
    'Wizard.property.redirect': '完成后跳转',
    'Wizard.property.reload': '完成后刷新',
    'Wizard.property.name': '表单名称',
    'Wizard.property.wrapWithPanel': '使用 Panel 包裹',
    'Wizard.property.actionPrevLabel': '上一步按钮文案',
    'Wizard.property.actionNextLabel': '下一步按钮文案',
    'Wizard.property.actionNextSaveLabel': '保存并下一步按钮文案',
    'Wizard.property.actionFinishLabel': '完成按钮文案',
    'Wizard.property.actionClassName': '操作按钮类名',
    'Wizard.property.stepsClassName': '步骤条 CSS 类名',
    'Wizard.property.stepClassName': '步骤项 CSS 类名',
    'Wizard.property.bodyClassName': '主体区域 CSS 类名',
    'Wizard.property.footerClassName': '底栏 CSS 类名',
  },
  'en-US': {
    ...hostPair.en,
    ...WIZARD_RUNTIME_LOCALES['en-US'],
    ...eventLocaleEntries().en,
    ...actionLocaleEntries().en,
    'Wizard.group.basic': 'Basic',
    'Wizard.group.init': 'Initialization',
    'Wizard.group.steps': 'Steps',
    'Wizard.group.navigation': 'Buttons and finish',
    'Wizard.group.style': 'Classes and layout',
    'Wizard.property.steps': 'Steps',
    'Wizard.property.steps.description': 'Step array: each step holds title/body/actions/api/initApi/mode/jumpableOn etc.',
    'Wizard.property.mode': 'Display mode',
    'Wizard.property.mode.option.horizontal': 'Horizontal',
    'Wizard.property.mode.option.vertical': 'Vertical',
    'Wizard.property.startStep': 'Start step',
    'Wizard.property.startStep.description': '1-based number or expression; a step returned by initApi wins',
    'Wizard.property.initApi': 'Initialization API',
    'Wizard.property.initApi.description': 'Initializes data and may return step to set the current step (string or API config)',
    'Wizard.property.initFetch': 'Fetch on init',
    'Wizard.property.initFetchOn': 'Fetch expression',
    'Wizard.property.api': 'Finish API',
    'Wizard.property.api.description': 'Final submit API, POST by default (string or API config)',
    'Wizard.property.target': 'Finish target',
    'Wizard.property.redirect': 'Redirect after finish',
    'Wizard.property.reload': 'Reload after finish',
    'Wizard.property.name': 'Form name',
    'Wizard.property.wrapWithPanel': 'Wrap with Panel',
    'Wizard.property.actionPrevLabel': 'Previous button text',
    'Wizard.property.actionNextLabel': 'Next button text',
    'Wizard.property.actionNextSaveLabel': 'Save and next button text',
    'Wizard.property.actionFinishLabel': 'Finish button text',
    'Wizard.property.actionClassName': 'Action button class name',
    'Wizard.property.stepsClassName': 'Steps bar CSS class',
    'Wizard.property.stepClassName': 'Step item CSS class',
    'Wizard.property.bodyClassName': 'Body region CSS class',
    'Wizard.property.footerClassName': 'Footer CSS class',
  },
}
