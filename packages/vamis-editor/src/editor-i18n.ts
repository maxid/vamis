import { computed, inject, shallowReactive, type ComputedRef, type InjectionKey } from 'vue'
import {
  EnvKey,
  createDefaultEnv,
  getDefaultLocale,
  makeTranslator,
  normalizeLocale,
  provideEnv,
  registerLocalePack,
  type LocaleConfig,
  type RendererEnv,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'

export const EDITOR_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Editor.tab.properties': '属性',
    'Editor.tab.appearance': '外观',
    'Editor.tab.events': '事件',
    'Editor.tab.general': '常规',
    'Editor.tab.api': '接口',
    'Editor.tab.other': '其他',
    'Editor.leftPanel.components': '组件',
    'Editor.leftPanel.outline': '视图结构',
    'Editor.leftPanel.source': '源码',
    'Editor.leftPanel.globals': '全局变量',
    'Editor.action.preview': '预览',
    'Editor.action.edit': '编辑',
    'Editor.action.confirm': '确认',
    'Editor.action.cancel': '取消',
    'Editor.group.basic': '基本',
    'Editor.group.state': '状态',
    'Editor.group.validation': '校验',
    'Editor.group.otherProperties': '其他属性',
  },
  'en-US': {
    'Editor.tab.properties': 'Properties',
    'Editor.tab.appearance': 'Appearance',
    'Editor.tab.events': 'Events',
    'Editor.tab.general': 'General',
    'Editor.tab.api': 'API',
    'Editor.tab.other': 'Other',
    'Editor.leftPanel.components': 'Components',
    'Editor.leftPanel.outline': 'Outline',
    'Editor.leftPanel.source': 'Source',
    'Editor.leftPanel.globals': 'Global Variables',
    'Editor.action.preview': 'Preview',
    'Editor.action.edit': 'Edit',
    'Editor.action.confirm': 'Confirm',
    'Editor.action.cancel': 'Cancel',
    'Editor.group.basic': 'Basic',
    'Editor.group.state': 'State',
    'Editor.group.validation': 'Validation',
    'Editor.group.otherProperties': 'Other properties',
  },
}

export function registerEditorLocales(): void {
  registerLocalePack(EDITOR_LOCALES)
}

export const EditorTranslateKey: InjectionKey<ComputedRef<TranslateFn>> = Symbol('vamis-editor-translate')

/** 旧事件 i18n 注入键保留为同一注入槽的兼容别名，生产路径不再建立第二套 translator。 */
export const EditorEventTranslateKey: InjectionKey<ComputedRef<TranslateFn>> = EditorTranslateKey

export function useEditorTranslate(): ComputedRef<TranslateFn> {
  registerEditorLocales()
  const injected = inject(EditorTranslateKey, undefined)
  const env = inject(EnvKey, undefined)
  return computed<TranslateFn>(() => {
    if (injected) return injected.value
    if (env?.translate) {
      const hostTranslate = env.translate
      return (str, data) => hostTranslate(str, data)
    }
    return makeTranslator(normalizeLocale(env?.locale ?? getDefaultLocale()))
  })
}

/** 面板内嵌 SchemaRenderer 容器：有祖先 EnvKey 时直接继承，standalone 时才提供转发统一翻译器的默认 env。 */
export function provideEditorPanelEnv(): void {
  const ancestorEnv = inject(EnvKey, undefined)
  if (ancestorEnv) return
  const translate = useEditorTranslate()
  const env = shallowReactive(createDefaultEnv({ parseLocation: false })) as RendererEnv
  env.translate = (str, data) => translate.value(str, data)
  provideEnv(env)
}

const TAB_LABEL_KEY_BY_ID: Record<string, string> = {
  properties: 'Editor.tab.properties',
  appearance: 'Editor.tab.appearance',
  events: 'Editor.tab.events',
  general: 'Editor.tab.general',
  api: 'Editor.tab.api',
  other: 'Editor.tab.other',
}

const TAB_DEFAULT_ZH_TITLE: Record<string, string> = {
  properties: '属性',
  appearance: '外观',
  events: '事件',
  general: '常规',
  api: '接口',
  other: '其他',
}

export function localizeEditorPanelTabTitle(id: string, title: string, translate: TranslateFn): string {
  const key = TAB_LABEL_KEY_BY_ID[id]
  if (key && title === TAB_DEFAULT_ZH_TITLE[id]) return translate(key)
  return title
}

const COMMON_GROUP_LABEL_KEY_BY_ID: Record<string, string> = {
  basic: 'Editor.group.basic',
  state: 'Editor.group.state',
  validation: 'Editor.group.validation',
  'other-properties': 'Editor.group.otherProperties',
}

const COMMON_GROUP_DEFAULT_ZH: Record<string, string> = {
  basic: '基本',
  state: '状态',
  validation: '校验',
  'other-properties': '其他属性',
}

export function localizeEditorCommonGroups(nodes: SchemaObject[], translate: TranslateFn): SchemaObject[] {
  return nodes.map((node) => {
    if (!node || typeof node !== 'object') return node
    const next: SchemaObject = { ...node }
    const id = typeof next.__editorId === 'string' ? next.__editorId : ''
    const key = id ? COMMON_GROUP_LABEL_KEY_BY_ID[id] : undefined
    if (key && next.title === COMMON_GROUP_DEFAULT_ZH[id]) {
      next.title = translate(key)
    }
    if (Array.isArray(next.body)) {
      next.body = localizeEditorCommonGroups(next.body as SchemaObject[], translate)
    }
    if (Array.isArray(next.tabs)) {
      next.tabs = (next.tabs as SchemaObject[]).map((tab) => ({
        ...tab,
        ...(Array.isArray(tab.body) ? { body: localizeEditorCommonGroups(tab.body as SchemaObject[], translate) } : {}),
      }))
    }
    return next
  })
}
