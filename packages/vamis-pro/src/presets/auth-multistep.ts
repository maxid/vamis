import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  IDENT_RE,
  assertPlainJson,
  assertSafeUrl,
  clonePanelSchema,
  fail,
  nonEmptyText,
  optionalString,
  requireObject,
  singleQuoted,
} from './shared'

export interface MultiStepPanelItem {
  /** 状态字段取值（在各步骤中必须唯一）。 */
  value: string
  /** 子面板插槽 Schema 片段（纯 JSON，深拷贝）。 */
  panel: SchemaObject
  /** 可选附加显隐表达式：与「状态键等于本步取值」以 && 组合。 */
  visibleOn?: string
}

export interface MultiStepPanelOptions {
  steps: readonly MultiStepPanelItem[]
  /** 外层 page Scope 内存 data 中保存当前步骤的字段名（默认 'flowStep'）。 */
  stateField?: string
  /** 外层 page 组件 name，供子面板内部动作用 target 精准写回外层 Scope（默认 'multiStepHost'）。 */
  hostName?: string
  /** 初始步骤取值，须属于 steps[].value（缺省取第一步）。 */
  initialStep?: string
  /** 额外预置到外层 Scope 内存 data 的纯 JSON 初始数据（同名 stateField 始终以 initialStep 为准）。 */
  initialData?: Record<string, unknown>
}

export interface StepTransitionOptions {
  stateField: string
  step: string
  /** 外层多步骤容器组件 name（默认 'multiStepHost'），对应 MultiStepPanelOptions.hostName。 */
  target?: string
}

export interface PasswordChangeLogoutOptions {
  logoutUrl: string
  loginUrl: string
  logoutMethod?: 'post' | 'get'
  /** 可选登出请求体字段映射（纯 JSON 深拷贝）；不传则发送空请求体。 */
  logoutData?: Record<string, unknown>
  /** 登出接口失败时是否仍继续跳转登录页（默认 true，适用于改密后旧会话已被服务端清理的场景）。 */
  continueOnLogoutError?: boolean
}

const CONTROL_RE = /[\x00-\x1f\x7f]/

/** 通用多步骤状态面板骨架：外层 Scope 内存状态键（可配）+ 各步骤子面板 visibleOn 组合。 */
export function createMultiStepPanelTemplate(options: MultiStepPanelOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  if (!Array.isArray(raw.steps) || raw.steps.length === 0) fail('steps')

  const stateField = raw.stateField === undefined ? 'flowStep' : raw.stateField
  if (typeof stateField !== 'string' || !IDENT_RE.test(stateField)) fail('stateField')

  const hostName = raw.hostName === undefined ? 'multiStepHost' : raw.hostName
  if (typeof hostName !== 'string' || !IDENT_RE.test(hostName)) fail('hostName')

  const seenValues = new Set<string>()
  const wrappers: SchemaObject[] = []
  for (let i = 0; i < raw.steps.length; i++) {
    const item = requireObject(raw.steps[i], `steps[${i}]`)
    const value = item.value
    if (typeof value !== 'string' || !nonEmptyText(value) || CONTROL_RE.test(value)) {
      fail(`steps[${i}].value`)
    }
    if (seenValues.has(value)) fail(`steps[${i}].value`)
    seenValues.add(value)

    const panelSchema = clonePanelSchema(item.panel, `steps[${i}].panel`)
    const extraVisible = optionalString(item.visibleOn, `steps[${i}].visibleOn`)
    if (extraVisible !== undefined && !nonEmptyText(extraVisible)) fail(`steps[${i}].visibleOn`)

    const baseExpr = `${stateField} === ${singleQuoted(value)}`
    wrappers.push({
      type: 'container',
      name: `${hostName}Step${i}`,
      className: 'vamis-multi-step-panel__step',
      visibleOn: extraVisible !== undefined ? `${baseExpr} && (${extraVisible})` : baseExpr,
      body: [panelSchema],
    })
  }

  let initialStep: string
  if (raw.initialStep === undefined) {
    initialStep = (raw.steps[0] as MultiStepPanelItem).value
  } else if (typeof raw.initialStep === 'string' && seenValues.has(raw.initialStep)) {
    initialStep = raw.initialStep
  } else {
    fail('initialStep')
  }

  let seedData: Record<string, unknown> = {}
  if (raw.initialData !== undefined) {
    const dataObj = requireObject(raw.initialData, 'initialData')
    assertPlainJson(dataObj, 'initialData')
    seedData = JSON.parse(JSON.stringify(dataObj)) as Record<string, unknown>
  }

  return {
    type: 'page',
    name: hostName,
    className: 'vamis-multi-step-panel',
    bodyClassName: 'p-0',
    data: { ...seedData, [stateField]: initialStep },
    body: wrappers,
  }
}

/** 生成跨子面板/表单写外层多步骤容器 Scope 的步骤切换动作（target 指向外层容器 name）。 */
export function createStepTransitionAction(options: StepTransitionOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  if (typeof raw.stateField !== 'string' || !IDENT_RE.test(raw.stateField)) fail('stateField')
  if (typeof raw.step !== 'string' || !nonEmptyText(raw.step) || CONTROL_RE.test(raw.step)) fail('step')
  const target = raw.target === undefined ? 'multiStepHost' : raw.target
  if (typeof target !== 'string' || !IDENT_RE.test(target)) fail('target')
  return {
    actionType: 'setValue',
    target,
    args: { value: { [raw.stateField]: raw.step } },
  }
}

/** 「改密成功登出重登」参数化动作序列：先调用登出接口，再跳转登录 URL；可放入 onEvent.submitSucc.actions。 */
export function createPasswordChangeLogoutSequence(options: PasswordChangeLogoutOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  const logoutUrl = assertSafeUrl(raw.logoutUrl, 'logoutUrl')
  const loginUrl = assertSafeUrl(raw.loginUrl, 'loginUrl')
  const method = raw.logoutMethod === undefined ? 'post' : raw.logoutMethod
  if (method !== 'post' && method !== 'get') fail('logoutMethod')

  if (raw.continueOnLogoutError !== undefined && typeof raw.continueOnLogoutError !== 'boolean') {
    fail('continueOnLogoutError')
  }
  const tolerateLogoutError = raw.continueOnLogoutError !== false

  let logoutBody: Record<string, unknown> | undefined
  if (raw.logoutData !== undefined) {
    const dataObj = requireObject(raw.logoutData, 'logoutData')
    assertPlainJson(dataObj, 'logoutData')
    logoutBody = JSON.parse(JSON.stringify(dataObj)) as Record<string, unknown>
  }

  return {
    actionType: 'sequence',
    stopOnError: true,
    children: [
      {
        actionType: 'ajax',
        api: {
          method,
          url: logoutUrl,
          ...(logoutBody !== undefined ? { data: logoutBody } : {}),
        },
        ...(tolerateLogoutError ? { ignoreError: true } : {}),
      },
      {
        actionType: 'url',
        url: loginUrl,
      },
    ],
  }
}
