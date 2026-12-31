import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const WATERMARK_PROPERTIES = [
  {
    name: 'content',
    labelKey: 'Watermark.property.content',
    descriptionKey: 'Watermark.property.content.description',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'image',
    labelKey: 'Watermark.property.image',
    descriptionKey: 'Watermark.property.image.description',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'rotate',
    labelKey: 'Watermark.property.rotate',
    valueType: 'number',
    edit: 'auto',
    defaultValue: -22,
    editorPrecision: 0,
  },
  {
    name: 'fontSize',
    labelKey: 'Watermark.property.fontSize',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 14,
    editorPrecision: 0,
  },
  {
    name: 'color',
    labelKey: 'Watermark.property.color',
    descriptionKey: 'Watermark.property.color.description',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'opacity',
    labelKey: 'Watermark.property.opacity',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 0.15,
    editorPrecision: 2,
  },
  {
    name: 'tileWidth',
    labelKey: 'Watermark.property.tileWidth',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 200,
    editorPrecision: 0,
  },
  {
    name: 'tileHeight',
    labelKey: 'Watermark.property.tileHeight',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 120,
    editorPrecision: 0,
  },
  {
    name: 'imageWidth',
    labelKey: 'Watermark.property.imageWidth',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 120,
    editorPrecision: 0,
  },
  {
    name: 'imageHeight',
    labelKey: 'Watermark.property.imageHeight',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 60,
    editorPrecision: 0,
  },
  {
    name: 'zIndex',
    labelKey: 'Watermark.property.zIndex',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 10,
    editorPrecision: 0,
  },
  {
    name: 'fullPage',
    labelKey: 'Watermark.property.fullPage',
    descriptionKey: 'Watermark.property.fullPage.description',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
] as const

/** 水印覆盖层由 pointer-events: none 保证点击穿透；不伪造 themeCss 区域。 */
export const WATERMARK_STYLES: readonly ComponentStyleContract[] = []

export const WATERMARK_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Watermark')

export const WATERMARK_ACTIONS = [
  {
    actionType: 'updateWatermark',
    actionLabel: 'Watermark.action.updateWatermark',
    description: 'Watermark.action.updateWatermark.description',
    fields: [
      {
        key: 'args.content',
        labelKey: 'Watermark.property.content',
        control: 'text',
        placeholderKey: 'Watermark.action.contentPlaceholder',
      },
      {
        key: 'args.opacity',
        labelKey: 'Watermark.property.opacity',
        control: 'number',
        min: 0.01,
        max: 1,
      },
      {
        key: 'args.rotate',
        labelKey: 'Watermark.property.rotate',
        control: 'number',
        min: -180,
        max: 180,
      },
    ],
  },
  {
    actionType: 'refreshWatermark',
    actionLabel: 'Watermark.action.refreshWatermark',
    description: 'Watermark.action.refreshWatermark.description',
  },
] as const

export const WATERMARK_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'watermark',
  labelKey: 'Watermark.meta.name',
  descriptionKey: 'Watermark.meta.description',
  category: 'Watermark.meta.category',
  scaffold: {
    type: 'watermark',
    rotate: -22,
    opacity: 0.15,
    body: [
      {
        type: 'panel',
        title: 'Vamis 内容区',
        body: [{ type: 'tpl', tpl: 'Vamis 水印组件：覆盖层不拦截点击，内部原生积木可直接编辑。' }],
      },
    ],
  },
  properties: WATERMARK_PROPERTIES,
  styles: WATERMARK_STYLES,
  events: WATERMARK_EVENTS,
  actions: WATERMARK_ACTIONS,
  slots: [
    {
      key: 'body',
      labelKey: 'Watermark.slot.body',
      multiple: true,
    },
  ],
}
