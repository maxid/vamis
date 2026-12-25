import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  BasePlugin,
  type BasicRendererInfo,
  type BasicSubRenderInfo,
  type RendererInfoResolveEventContext,
} from './plugin'
import type { EditorManager } from './manager'
import { commonStateGroup } from './panel-metadata'
import { panelGroupEditorId } from './panel-ids'

const SKIPPED_BASIC_KEYS = new Set([
  'type',
  'style',
  'onEvent',
  'themeCss',
  'wrapperCustomStyle',
  'className',
  'visible',
  'visibleOn',
  'disabled',
  'hidden',
  'disabledOn',
  'hiddenOn',
])

const BASIC_LABELS: Record<string, string> = {
  name: '字段名',
  label: '标题',
  title: '标题',
  formula: '公式',
  width: '宽度',
  height: '高度',
}

export function buildFallbackPanelBody(type: string, schema: SchemaObject): SchemaObject[] {
  const basicFields: SchemaObject[] = []
  for (const key of Object.keys(schema || {})) {
    if (key.startsWith('$') || SKIPPED_BASIC_KEYS.has(key)) continue
    const value = schema[key]
    if (value === null) continue
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue
    const fieldType =
      typeof value === 'boolean' ? 'switch' : typeof value === 'number' ? 'input-number' : 'input-text'
    basicFields.push({
      type: fieldType,
      name: key,
      label: BASIC_LABELS[key] || key,
    })
  }

  const propBody: SchemaObject[] = []
  if (basicFields.length) {
    propBody.push({ type: 'collapse', __editorId: panelGroupEditorId('基本'), title: '基本', body: basicFields })
  }
  propBody.push(commonStateGroup(type))

  const appBody: SchemaObject[] = [
    {
      type: 'collapse',
      __editorId: panelGroupEditorId('基本样式'),
      title: '基本样式',
      body: [
        { type: 'input-text', name: 'className', label: 'CSS 类名' },
        { type: 'input-text', name: 'style.width', label: '宽度' },
        { type: 'input-text', name: 'style.height', label: '高度' },
        { type: 'input-text', name: 'style.background', label: '背景' },
        { type: 'input-text', name: 'style.color', label: '文字颜色' },
      ],
    },
  ]

  const evBody: SchemaObject[] = [
    {
      type: 'collapse',
      __editorId: panelGroupEditorId('事件'),
      title: '事件',
      body: [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }],
    },
  ]

  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        { __editorId: 'properties', title: '属性', body: propBody },
        { __editorId: 'appearance', title: '外观', body: appBody },
        { __editorId: 'events', title: '事件', body: evBody },
      ],
    },
  ]
}

export class FallbackMetadataPlugin extends BasePlugin {
  static id = 'VamisFallbackMetadataPlugin'
  static order = 100000
  order = 100000
  name = '通用组件'
  disabledRendererPlugin = true
  isBaseComponent = true

  constructor(manager: EditorManager) {
    super(manager)
    this.panelTitle = '属性'
    this.panelBodyCreator = (ctx) =>
      buildFallbackPanelBody(String(ctx.schema?.type || ctx.info?.rendererName || ''), ctx.schema || {})
  }

  getRendererInfo(context: RendererInfoResolveEventContext): BasicRendererInfo | void {
    if (!context.renderer?.type || !context.schema) return undefined
    if (context.schema.type === '__table-column' || context.renderer.type === '__table-column') return undefined
    const type = context.schema.type || context.renderer.type
    const rendererLabel = context.renderer.name
    const name = typeof rendererLabel === 'string' && rendererLabel ? rendererLabel : String(type)
    return {
      name,
      icon: this.icon,
      pluginIcon: this.pluginIcon,
      description: this.description || context.renderer.description,
      tags: ['通用'],
      isBaseComponent: true,
      disabledRendererPlugin: true,
      rendererName: String(type),
      regions: [],
      replaceable: true,
      removable: true,
      draggable: true,
      movable: true,
    }
  }

  buildSubRenderers(): BasicSubRenderInfo[] {
    return []
  }
}
