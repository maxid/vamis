/**
 * Amis 6.13 CustomStyle 管道（样式皮肤）：
 * - themeCss：编辑器按「control className」给出的样式对象，`setThemeClassName` 生成
 *   `{key}-{id}` 类名，`formatStyle` 把同一对象变成 CSS 注入 `<style id="amis-{id}">`。
 * - wrapperCustomStyle：嵌套 CSS 对象（`root` / 子选择器），生成 `.wrapperCustomStyle-{id}`。
 *
 * 所有渲染器只声明自己的 classNames 映射（与 Amis 各组件一致），不各写皮肤。
 * 纯函数与 DOM 注入都对齐 `amis-core/src/utils/style-helper.ts`；
 * `useCustomStyle` / `CustomStyle.vue` 是 Vue 侧的挂载与清理（对应 Amis `components/CustomStyle.tsx`）。
 */
import {
  computed,
  getCurrentScope,
  inject,
  onScopeDispose,
  toValue,
  watchEffect,
  type ComputedRef,
  type MaybeRefOrGetter,
} from 'vue'
import { filterTpl } from './formula'
import { EnvKey, useData } from './context'
import type { PlainObject, SchemaObject } from './types'

export const valueMap: PlainObject = {
  marginTop: 'margin-top',
  marginRight: 'margin-right',
  marginBottom: 'margin-bottom',
  marginLeft: 'margin-left',
  paddingTop: 'padding-top',
  paddingRight: 'padding-right',
  paddingBottom: 'padding-bottom',
  paddingLeft: 'padding-left',
  'top-border-width': 'border-top-width',
  'right-border-width': 'border-right-width',
  'bottom-border-width': 'border-bottom-width',
  'left-border-width': 'border-left-width',
  'top-border-style': 'border-top-style',
  'right-border-style': 'border-right-style',
  'bottom-border-style': 'border-bottom-style',
  'left-border-style': 'border-left-style',
  'top-border-color': 'border-top-color',
  'right-border-color': 'border-right-color',
  'bottom-border-color': 'border-bottom-color',
  'left-border-color': 'border-left-color',
  fontSize: 'font-size',
  fontWeight: 'font-weight',
  lineHeight: 'line-height',
}

export const inheritValueMap: PlainObject = {
  background: 'bg-color',
  radius: 'border',
}

export interface CustomStyleWeights {
  important?: boolean
  parent?: string
  inner?: string
  pre?: string
  suf?: string
}

export type CustomStyleStatus = 'default' | 'hover' | 'active' | 'focused' | 'disabled'

export interface CustomStyleClassName {
  key: string
  weights?: Partial<Record<CustomStyleStatus, CustomStyleWeights>>
}

export interface ThemeStateWeightsOptions {
  important?: boolean
  defaultImportant?: boolean
  suf?: string
  inner?: string
  focusedSuf?: string
  disabledSuf?: string
  focusedParent?: string
  disabledParent?: string
}

/** 为 5 种 themeCss 状态生成互不碰撞的 weights；STATUS_PSEUDO 已带 :hover，不重复拼接。 */
export function themeStateWeights(
  options: ThemeStateWeightsOptions = {},
): Record<CustomStyleStatus, CustomStyleWeights> {
  const suf = options.suf || ''
  const imp = options.important ?? true
  const defImp = options.defaultImportant ?? options.important ?? false
  const common = (): CustomStyleWeights => ({
    ...(suf ? { suf } : {}),
    ...(options.inner ? { inner: options.inner } : {}),
  })
  return {
    default: { ...common(), ...(defImp ? { important: true } : {}) },
    hover: { ...common(), ...(imp ? { important: true } : {}) },
    active: { ...common(), ...(imp ? { important: true } : {}) },
    focused: {
      ...common(),
      ...(options.focusedParent
        ? { parent: options.focusedParent }
        : { suf: options.focusedSuf ?? `${suf}:focus-within` }),
      ...(imp ? { important: true } : {}),
    },
    disabled: {
      ...common(),
      ...(options.disabledParent
        ? { parent: options.disabledParent }
        : { suf: options.disabledSuf ?? `${suf}.is-disabled` }),
      ...(imp ? { important: true } : {}),
    },
  }
}

export type CustomStyleObject = Record<string, any>

export function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isEmptyObject(value: unknown): boolean {
  if (value == null) return true
  if (typeof value === 'string' || Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.keys(value as object).length === 0
  return true
}

/** 对齐 Amis `isExpression`：至少一个未被反斜杠转义的 `${...}`。 */
export function isStyleExpression(value: unknown): boolean {
  return typeof value === 'string' && /(^|[^\\])\$\{[\s\S]+\}/.test(value)
}

function kebabCase(input: string): string {
  const words = String(input)
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z\d]+/)
    .filter(Boolean)
  return words.map((word) => word.toLowerCase()).join('-')
}

/** 递归把嵌套样式压平成 `selector path -> { prop: value }`，对齐 Amis `traverseStyle`。 */
function traverseStyle(style: unknown, path: string, result: Record<string, any>): void {
  if (!isPlainObject(style)) return
  for (const key of Object.keys(style)) {
    if (key === '$$id') continue
    const value = style[key]
    if (isPlainObject(value)) {
      const keys = key.split(',')
      const nowPath = path
        ? keys
            .map((k) => {
              const paths = path.split(',')
              return paths.map((p) => `${p} ${k}`).join(',')
            })
            .join(',')
        : key
      traverseStyle(value, nowPath, result)
    } else if (path === '') {
      if (!result[key]) result[key] = {}
      result[key] = value
    } else {
      if (!result[path]) result[path] = {}
      result[path][key] = value
    }
  }
}

/** Amis `hasExpression`：style 的键或值里有没有表达式。 */
export function hasCustomStyleExpression(customStyle: unknown): boolean {
  const styles: Record<string, any> = {}
  traverseStyle(customStyle || {}, '', styles)
  if (isEmptyObject(styles)) return false
  return Object.keys(styles).some((key) => {
    const entry = styles[key]
    if (isPlainObject(entry)) {
      return Object.keys(entry).some(
        (subKey) => isStyleExpression(entry[subKey]) || isStyleExpression(subKey),
      )
    }
    return isStyleExpression(entry) || isStyleExpression(key)
  })
}

/** 采用 `filterTpl` 对齐 Amis `resolveVariableAndFilter(value, data, '| raw')` 的表达式求值。 */
function resolveStyleValue(value: unknown, data?: PlainObject): unknown {
  if (typeof value !== 'string') return value
  const resolved = filterTpl(value, data || {}, 'raw')
  return resolved || value
}

function handleInheritData(statusMap: Record<string, any>, defaultData: any): void {
  if (!defaultData) return
  const statuses: Array<'hover' | 'active'> = ['hover', 'active']
  for (const status of statuses) {
    for (const key of Object.keys(statusMap[status])) {
      const entry = statusMap[status][key]
      if (typeof entry === 'object') {
        for (const style of Object.keys(entry)) {
          if (entry[style] === 'inherit') {
            if (statusMap.default[key] && statusMap.default[key][style]) {
              entry[style] = statusMap.default[key][style]
            } else {
              const value = inheritValueMap[key] || key
              entry[style] = defaultData['default']?.body?.[value]?.[style]
            }
          }
        }
      } else if (entry === 'inherit') {
        if (statusMap.default[key] && statusMap.default[key]) {
          statusMap[status][key] = statusMap.default[key]
        } else {
          const value = inheritValueMap[key] || key
          statusMap[status][key] = defaultData['default']?.body?.[value]
        }
      }
    }
  }
}

const STATUS_PSEUDO: PlainObject = {
  default: '',
  hover: ':hover',
  active: ':hover:active',
  focused: '',
  disabled: '',
}

/**
 * 对齐 Amis `formatStyle`：themeCss + classNames → CSS 文本。
 * 每个 className 按 `:default/:hover/:active/:focused/:disabled` 状态拆开，
 * 权重决定 parent/pre/suf/inner/important。
 */
export function formatStyle(
  themeCss: any,
  classNames?: CustomStyleClassName[],
  id?: string,
  defaultData?: any,
  data?: PlainObject,
): { value: string; origin: Array<{ className: string; content: string }> } {
  if (!themeCss || !classNames) {
    return { value: '', origin: [] }
  }
  const res: Array<{ className: string; content: string }> = []
  const safeId = String(id ?? '').replace('u:', '')

  for (const item of classNames) {
    const body = themeCss[item.key]
    if (!body) continue

    let className = `${item.key}-${safeId}`
    const weightsList = item.weights || {}
    const bodyHasExpression = hasCustomStyleExpression(body)
    if (typeof data?.index === 'number' && bodyHasExpression !== false) {
      className += `-${data.index}`
    }

    const statusMap: Record<CustomStyleStatus, Record<string, any>> = {
      default: {},
      hover: {},
      active: {},
      focused: {},
      disabled: {},
    }
    for (const key of Object.keys(body || {})) {
      if (key === '$$id' || !body[key]) continue
      const value = isPlainObject(body[key]) ? { ...body[key] } : body[key]
      if (~key.indexOf(':default')) {
        statusMap.default[key.replace(':default', '')] = value
      } else if (~key.indexOf(':hover')) {
        statusMap.hover[key.replace(':hover', '')] = value
      } else if (~key.indexOf(':active')) {
        statusMap.active[key.replace(':active', '')] = value
      } else if (~key.indexOf(':focused')) {
        statusMap.focused[key.replace(':focused', '')] = value
      } else if (~key.indexOf(':disabled')) {
        statusMap.disabled[key.replace(':disabled', '')] = value
      } else {
        statusMap.default[key] = value
      }
    }
    handleInheritData(statusMap, defaultData)

    for (const status of Object.keys(statusMap) as CustomStyleStatus[]) {
      const weights = weightsList[status]
      const styles: string[] = []
      const fn = (key: string, rawValue: unknown) => {
        const prop = valueMap[key] || key
        const resolved = resolveStyleValue(rawValue, data) || rawValue
        styles.push(
          `${prop.startsWith('--') ? prop : kebabCase(prop)}: ${
            String(resolved) + (weights?.important ? ' !important' : '')
          };`,
        )
      }
      for (const key of Object.keys(statusMap[status])) {
        if (key === '$$id') continue
        const style = statusMap[status][key]
        if (style && typeof style === 'object') {
          if (key === 'radius') {
            fn(
              'border-radius',
              [
                style['top-left-border-radius'] || 0,
                style['top-right-border-radius'] || 0,
                style['bottom-right-border-radius'] || 0,
                style['bottom-left-border-radius'] || 0,
              ].join(' '),
            )
          } else {
            for (const subKey of Object.keys(style)) {
              if (subKey === '$$id') continue
              const value = style[subKey]
              value && fn(subKey, value)
            }
          }
        } else if (key === 'iconSize') {
          fn('width', style)
          fn('height', style)
          fn('font-size', style)
        } else if (style) {
          fn(key, style)
        }
      }
      if (styles.length > 0) {
        const cx = (weights?.pre || '') + className + (weights?.suf || '')
        const inner = weights?.inner || ''
        const parent = weights?.parent || ''
        const pseudo = STATUS_PSEUDO[status] || ''
        res.push({
          className: parent + cx + pseudo + inner,
          content: `${parent} .${cx + pseudo} ${inner}{\n  ${styles.join('\n  ')}\n}`,
        })
      }
    }
  }
  return {
    value: res.map((item) => item.content).join('\n'),
    origin: res,
  }
}

export interface FormatCustomStyleParams {
  customStyle: any
  id?: string
  doc?: Document
  cssHasExpression?: boolean
  customStyleClassPrefix?: string
  data?: PlainObject
  [propName: string]: any
}

/** 对齐 Amis `formatCustomStyle`：wrapperCustomStyle 嵌套对象 → `.wrapperCustomStyle-{id}` CSS 文本。 */
export function formatCustomStyle(params: FormatCustomStyleParams): {
  content: string
  index?: string
  id: string
} {
  const { customStyle, data, cssHasExpression, customStyleClassPrefix } = params
  const id = params.id?.replace?.('u:', '') || params.id + ''
  const styles: Record<string, any> = {}
  traverseStyle(customStyle, '', styles)

  let content = ''
  let index = ''
  if (typeof data?.index === 'number' && cssHasExpression !== false) {
    index = `-${data.index}`
  }
  if (!isEmptyObject(styles)) {
    let className = `.wrapperCustomStyle-${id}${index}`
    if (customStyleClassPrefix) {
      className = `${customStyleClassPrefix} ${className}`
    }
    for (const key of Object.keys(styles)) {
      const value = styles[key]
      if (!isPlainObject(value)) {
        content += `\n${className} {\n  ${key}: ${String(
          resolveStyleValue(value, data) || value,
        ).replace(/['|"]/g, '')}\n}`
      } else if (key.startsWith('root')) {
        const declarations = Object.keys(value).map(
          (subKey) =>
            `${subKey}: ${String(resolveStyleValue(value[subKey], data) || value[subKey]).replace(
              /['|"]/g,
              '',
            )};`,
        )
        content += `\n${key.replace(/root/g, className)} {\n  ${declarations.join('\n  ')}\n}`
      } else {
        const declarations = Object.keys(value).map(
          (subKey) =>
            `${subKey}: ${String(resolveStyleValue(value[subKey], data) || value[subKey]).replace(
              /['|"]/g,
              '',
            )};`,
        )
        const keys = key.split(',')
        content += `\n${keys.map((k) => `${className} ${k}`).join(',')} {\n  ${declarations.join(
          '\n  ',
        )}\n}`
      }
    }
  }
  return { content, index, id }
}

/**
 * 对齐 Amis `setThemeClassName`：themeCss 里有这个 key 才输出 class，
 * 有表达式且行数据带 index 时补 `-{index}`。
 */
export function setThemeClassName(params: {
  name: string | string[]
  id?: string
  themeCss: any
  extra?: string
  data?: PlainObject
}): string {
  const { name, id, themeCss, extra, data } = params
  if (!id || !themeCss) return ''
  const cssHasExpression = hasCustomStyleExpression(themeCss || {})
  let index = ''
  if (typeof data?.index === 'number' && cssHasExpression !== false) {
    index = `-${data.index}`
  }
  const make = (n: string, rawId: string) => {
    if (n !== 'wrapperCustomStyle' && !themeCss[n]) return ''
    return `${n}-${String(rawId).replace('u:', '')}` + (extra ? `-${extra}` : '') + index
  }
  if (typeof name === 'string') return make(name, id)
  return name.map((n) => make(n, id)).filter(Boolean).join(' ')
}

function localUuid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * 对齐 Amis `findOrCreateStyle`：按 id=`amis-{classId}` 找/建 style 元素，
 * `class` 属性存 id 前缀，并支持插到 before 类元素之前。
 */
export function findOrCreateStyle(params: {
  classId: string
  doc?: Document
  before?: string
  id?: string
}): HTMLStyleElement | undefined {
  const doc =
    params.doc || (typeof document !== 'undefined' ? document : undefined)
  if (!doc) return undefined
  let styleTag = doc.getElementById(params.classId) as HTMLStyleElement | null
  if (!styleTag) {
    styleTag = doc.createElement('style')
    styleTag.id = params.classId
    styleTag.setAttribute('class', params.id || '')
    const beforeTag = params.before
      ? (doc.getElementsByClassName(params.before)?.[0] as HTMLElement | undefined)
      : undefined
    if (beforeTag) {
      beforeTag.before(styleTag)
    } else {
      doc.body.appendChild(styleTag)
    }
  }
  return styleTag
}

/** 对齐 Amis `insertStyle`：写入 `<style id="amis-{classId}">`，空文本时移除。 */
export function insertStyle(params: {
  style: string
  classId: string
  id?: string
  doc?: Document
  before?: string
}): void {
  const styleTag = findOrCreateStyle({
    classId: 'amis-' + params.classId,
    doc: params.doc,
    before: params.before,
    id: params.id,
  })
  if (!styleTag) return
  styleTag.textContent = params.style
  if (!params.style) styleTag.remove()
}

export interface InsertCustomStyleParams {
  themeCss: any
  classNames: CustomStyleClassName[]
  id: string
  defaultData?: any
  customStyleClassPrefix?: string
  doc?: Document
  cssHasExpression?: boolean
  data?: PlainObject
  [propName: string]: any
}

/** 对齐 Amis `insertCustomStyle`。 */
export function insertCustomStyle(params: InsertCustomStyleParams): void {
  const {
    themeCss,
    classNames,
    id,
    defaultData,
    customStyleClassPrefix,
    doc,
    data,
    cssHasExpression,
  } = params
  if (!themeCss) return

  let { value } = formatStyle(themeCss, classNames, id, defaultData, data)
  value = customStyleClassPrefix ? `${customStyleClassPrefix} ${value}` : value
  let classId = String(id).replace('u:', '')
  if (typeof data?.index === 'number' && cssHasExpression !== false) {
    classId += `-${data.index}`
  }
  // 与 Amis 一致：themeCss 的 style 标签要排在 wrapperCustomStyle 之前。
  insertStyle({
    style: value,
    classId,
    doc,
    id: classId.replace(/(-.*)/, ''),
    before: classId.replace(/(-.*)/, ''),
  })
}

/** 对齐 Amis `insertEditCustomStyle`：注入 wrapperCustomStyle 规则。 */
export function insertEditCustomStyle(params: FormatCustomStyleParams): string {
  const { content, index, id } = formatCustomStyle(params)
  insertStyle({
    style: content,
    classId: 'wrapperCustomStyle-' + (id || localUuid()) + index,
    doc: params.doc,
    id: String(id).replace(/(-.*)/, ''),
  })
  return content
}

/** 对齐 Amis `removeCustomStyle`：按 style id 移除注入的 `<style>`。 */
export function removeCustomStyle(
  type: string,
  id: string,
  doc?: Document,
  data?: PlainObject,
  cssHasExpression?: boolean,
): void {
  const documentRef = doc || (typeof document !== 'undefined' ? document : undefined)
  if (!documentRef) return
  let styleId =
    'amis-' + (type ? type + '-' : '') + (String(id).replace('u:', '') || String(id))
  if (typeof data?.index === 'number' && cssHasExpression !== false) {
    styleId += `-${data.index}`
  }
  documentRef.getElementById(styleId)?.remove()
}

export interface CustomStyleConfig {
  id?: string | number | null
  themeCss?: CustomStyleObject | null
  wrapperCustomStyle?: CustomStyleObject | null
  classNames?: CustomStyleClassName[]
  data?: PlainObject
  defaultData?: any
  customStyleClassPrefix?: string
}

/** 同一个 styleId 被多个实例使用时延迟到最后一个卸载才移除（对齐 Amis `styleIdCount`）。 */
const styleIdCount = new Map<string, number>()

function styleIdOf(
  id: string,
  data: PlainObject | undefined,
  cssHasExpression: boolean,
): string {
  return id + (typeof data?.index === 'number' && cssHasExpression ? `-${data.index}` : '')
}

interface HeldStyle {
  styleId: string
  id: string
  data?: PlainObject
  cssHasExpression: boolean
  doc?: Document
}

/**
 * Vue 版 CustomStyle 副作用：themeCss + wrapperCustomStyle 注入与卸载清理。
 * docs 取 `env.getModalContainer()?.ownerDocument`（对齐 Amis）。
 */
export function useCustomStyleEffect(
  getConfig: () => CustomStyleConfig | null | undefined,
  options?: { env?: { getModalContainer?: () => HTMLElement | undefined; customStyleClassPrefix?: string } },
): void {
  const env = options?.env ?? inject(EnvKey, undefined) ?? undefined

  let held: HeldStyle | undefined

  /** 释放本实例持有的 styleId；最后一个引用卸载或换 id 时移除两份注入。 */
  function releaseHeld(): void {
    if (!held) return
    const count = styleIdCount.get(held.styleId) || 0
    if (count <= 1) {
      styleIdCount.delete(held.styleId)
      removeCustomStyle('', held.id, held.doc, held.data, held.cssHasExpression)
      removeCustomStyle(
        'wrapperCustomStyle',
        held.id,
        held.doc,
        held.data,
        held.cssHasExpression,
      )
    } else {
      styleIdCount.set(held.styleId, count - 1)
    }
    held = undefined
  }

  function apply(): void {
    const config = getConfig()
    const rawId = config?.id
    const id = rawId == null || rawId === '' ? undefined : String(rawId)
    const data = config?.data
    const themeCss = config?.themeCss || undefined
    const wrapperCustomStyle = config?.wrapperCustomStyle || undefined
    const classNames = config?.classNames || []
    const doc =
      env?.getModalContainer?.()?.ownerDocument ||
      (typeof document !== 'undefined' ? document : undefined)
    const cssHasExpression =
      hasCustomStyleExpression(themeCss || {}) ||
      hasCustomStyleExpression(wrapperCustomStyle || {})

    const styleId = id ? styleIdOf(id, data, cssHasExpression) : undefined
    if (styleId !== held?.styleId) {
      releaseHeld()
      if (styleId && id) {
        styleIdCount.set(styleId, (styleIdCount.get(styleId) || 0) + 1)
        held = { styleId, id, data, cssHasExpression, doc }
      }
    } else if (held) {
      // 同一 styleId 下只更新本实例的清理上下文，引用计数不变。
      held.data = data
      held.cssHasExpression = cssHasExpression
      held.doc = doc
    }

    if (!id || !doc) return
    const prefix = config?.customStyleClassPrefix ?? env?.customStyleClassPrefix
    const count = styleIdCount.get(styleId || id) || 1

    if (themeCss && !isEmptyObject(themeCss)) {
      insertCustomStyle({
        themeCss,
        classNames,
        id,
        defaultData: config?.defaultData,
        customStyleClassPrefix: prefix,
        doc,
        data,
        cssHasExpression,
      })
    } else if (count <= 1) {
      removeCustomStyle('', id, doc, data, cssHasExpression)
    }

    if (wrapperCustomStyle && !isEmptyObject(wrapperCustomStyle)) {
      insertEditCustomStyle({
        customStyle: wrapperCustomStyle,
        id,
        customStyleClassPrefix: prefix,
        doc,
        data,
        cssHasExpression,
      })
    } else if (count <= 1) {
      removeCustomStyle('wrapperCustomStyle', id, doc, data, cssHasExpression)
    }
  }

  watchEffect(apply, { flush: 'post' })
  if (getCurrentScope()) {
    onScopeDispose(releaseHeld)
  }
}

export interface UseCustomStyleOptions {
  classNames?: CustomStyleClassName[]
  id?: MaybeRefOrGetter<string | number | null | undefined>
  themeCss?: MaybeRefOrGetter<CustomStyleObject | null | undefined>
  wrapperCustomStyle?: MaybeRefOrGetter<CustomStyleObject | null | undefined>
  data?: MaybeRefOrGetter<PlainObject | undefined>
  defaultData?: MaybeRefOrGetter<any>
  /** 默认 true；只取 class 名、不需注入（例如父组件统一注入）时传 false。 */
  inject?: boolean
}

/**
 * 渲染器接入 CustomStyle 的入口：
 * - 自动按 schema 的 `id` / `themeCss` / `wrapperCustomStyle` 注入规则；
 * - `themeClass(name)` 返回 `{name}-{id}` 类名（themeCss 里没有该 key 时为空）；
 * - `wrapperClass` 返回 `wrapperCustomStyle-{id}` 类名。
 */
export function useCustomStyle(
  schema: MaybeRefOrGetter<SchemaObject | null | undefined>,
  options: CustomStyleClassName[] | UseCustomStyleOptions = [],
): {
  themeClass: (name: string | string[], extra?: string) => string
  wrapperClass: ComputedRef<string>
  id: ComputedRef<string | undefined>
  themeCss: () => CustomStyleObject | undefined
  wrapperCustomStyle: () => CustomStyleObject | undefined
} {
  const opts: UseCustomStyleOptions = Array.isArray(options) ? { classNames: options } : options
  const classNames = opts.classNames || []
  const injectedData = useData()
  const env = inject(EnvKey, undefined)

  const dataGetter = (): PlainObject | undefined =>
    opts.data != null ? toValue(opts.data) : injectedData.value

  const idGetter = computed<string | undefined>(() => {
    const raw = opts.id != null ? toValue(opts.id) : (toValue(schema) as SchemaObject | null | undefined)?.id
    return raw == null || raw === '' ? undefined : String(raw)
  })

  const themeCssGetter = (): CustomStyleObject | undefined =>
    opts.themeCss != null
      ? (toValue(opts.themeCss) || undefined)
      : ((toValue(schema) as SchemaObject | null | undefined)?.themeCss as CustomStyleObject | undefined)

  const wrapperGetter = (): CustomStyleObject | undefined =>
    opts.wrapperCustomStyle != null
      ? (toValue(opts.wrapperCustomStyle) || undefined)
      : ((toValue(schema) as SchemaObject | null | undefined)?.wrapperCustomStyle as
          | CustomStyleObject
          | undefined)

  if (opts.inject !== false) {
    useCustomStyleEffect(
      () => ({
        id: idGetter.value,
        themeCss: themeCssGetter(),
        wrapperCustomStyle: wrapperGetter(),
        classNames,
        data: dataGetter(),
        defaultData: opts.defaultData != null ? toValue(opts.defaultData) : undefined,
      }),
      { env },
    )
  }

  const themeClass = (name: string | string[], extra?: string): string =>
    setThemeClassName({
      name,
      id: idGetter.value,
      themeCss: themeCssGetter(),
      extra,
      data: dataGetter(),
    })

  const wrapperClass = computed<string>(() => {
    const wrapper = wrapperGetter()
    const id = idGetter.value
    if (!wrapper || !id) return ''
    return setThemeClassName({
      name: 'wrapperCustomStyle',
      id,
      themeCss: wrapper,
      data: dataGetter(),
    })
  })

  return {
    themeClass,
    wrapperClass,
    id: idGetter,
    themeCss: themeCssGetter,
    wrapperCustomStyle: wrapperGetter,
  }
}
