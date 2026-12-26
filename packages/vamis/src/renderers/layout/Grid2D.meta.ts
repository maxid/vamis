import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const GRID_2D_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type Grid2DEventName = (typeof GRID_2D_EVENT)[keyof typeof GRID_2D_EVENT]

export interface Grid2DNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const GRID_2D_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'gap',
    labelKey: 'Grid2D.property.gap',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'rowHeight',
    labelKey: 'Grid2D.property.rowHeight',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'width',
    labelKey: 'Grid2D.property.width',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'gapRow',
    labelKey: 'Grid2D.property.gapRow',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'grids',
    labelKey: 'Grid2D.property.grids',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'rowGap',
    labelKey: 'Grid2D.property.rowGap',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'cols',
    labelKey: 'Grid2D.property.cols',
    valueType: 'number',
    edit: 'auto',
  },
]

export const GRID_2D_NON_PROPERTY_FIELDS: Record<string, Grid2DNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical grid-2d）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId', reason: '节点 id 由通用节点管道维护；Grid2D 无 CustomStyle 样式 id 注入。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass（根）；格子 gridClassName 是 grids[i] 内嵌字段由 Grid2D.vue resolveClassName 挂载', reason: '根 className 与每格 gridClassName 分层归属，不混作根 themeCss 区域。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（resolveInlineStyle）', reason: '根 style 由内联节点样式管道消费；Grid2D.vue 格子 style 只由 grid2dCellStyle 计算位置属性，不读取 grid.style。' },
  themeCss: { owner: '无运行时挂载：Grid2D.vue 未调用 useCustomStyle 或 <CustomStyle>（Amis Grid2D 亦无 themeCss 键）', reason: '按真实挂载原则 GRID_2D_STYLES 显式为 []，不声明 themeCss 区域也不补伪管道。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Grid2D.vue 未注入 wrapperCustomStyle CSS，也未挂载 wrapperClass', reason: 'GRID_2D_STYLES 为空故不声明 selectors，wrapperCustomStyle 原值随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + GRID_2D_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible；格子 grids[i].visibleOn 由 Grid2D isVisible 过滤', reason: '根 visible 归公共状态组；格子级可见条件在格子项内嵌配置，不重复建根属性。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供根 visibleOn 输入；grids[i].visibleOn 属格子项内嵌字段。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（Grid2D.vue 不读取 disabled prop）', reason: 'Grid2D.vue 不消费 disabled 业务属性，不伪造禁用外观分支。' },
}

export const GRID_2D_STYLES: readonly ComponentStyleContract[] = []

export const GRID_2D_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Grid2D')

export const GRID_2D_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'grid-2d',
  properties: GRID_2D_PROPERTIES,
  styles: GRID_2D_STYLES,
  events: GRID_2D_EVENTS,
}
