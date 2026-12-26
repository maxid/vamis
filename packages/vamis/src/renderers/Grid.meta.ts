import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const GRID_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type GridEventName = (typeof GRID_EVENT)[keyof typeof GRID_EVENT]

export interface GridNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const GRID_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'gap',
    labelKey: 'Grid.property.gap',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Grid.property.gap.option.xs', value: 'xs' },
      { labelKey: 'Grid.property.gap.option.sm', value: 'sm' },
      { labelKey: 'Grid.property.gap.option.base', value: 'base' },
      { labelKey: 'Grid.property.gap.option.none', value: 'none' },
      { labelKey: 'Grid.property.gap.option.md', value: 'md' },
      { labelKey: 'Grid.property.gap.option.lg', value: 'lg' },
    ],
  },
  {
    name: 'align',
    labelKey: 'Grid.property.align',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Grid.property.align.option.left', value: 'left' },
      { labelKey: 'Grid.property.align.option.right', value: 'right' },
      { labelKey: 'Grid.property.align.option.center', value: 'center' },
      { labelKey: 'Grid.property.align.option.between', value: 'between' },
    ],
  },
  {
    name: 'columns',
    labelKey: 'Grid.property.columns',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'body',
    labelKey: 'Grid.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'valign',
    labelKey: 'Grid.property.valign',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Grid.property.valign.option.top', value: 'top' },
      { labelKey: 'Grid.property.valign.option.middle', value: 'middle' },
      { labelKey: 'Grid.property.valign.option.bottom', value: 'bottom' },
      { labelKey: 'Grid.property.valign.option.between', value: 'between' },
    ],
  },
]

export const GRID_NON_PROPERTY_FIELDS: Record<string, GridNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical grid）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId 与根/列 CustomStyle id', reason: 'Grid 根 id 与列 columns[i].id 分别驱动根/列 setThemeClassName 与 CustomStyle 注入 id。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 控件', reason: '顶层 className 落外层宿主 div.vamis-node；列类名 columnClassName 是 columns[i] 内嵌字段由 Grid.vue colClass 挂载。' },
  style: { owner: '根 style 由 SchemaRenderer 外层 nodeStyle 解析；列 style 由 Grid.vue colStyle（columns[i].style）解析', reason: '根内联样式与列内联样式各归其层，不合并成顶层字符串属性。' },
  themeCss: { owner: 'GRID_STYLES 根 baseControlClassName 契约区域；列 themeCss 由 columns[i].themeCss + colThemeClass + <CustomStyle> 消费', reason: '列 themeCss 属于嵌套列项 owner（需列 id 才生成类名与注入样式），不新建伪 canonical 或顶层列样式区域。' },
  wrapperCustomStyle: { owner: '根 wrapperClass 挂 [data-vamis-grid] 并由 useCustomStyleEffect 注入；列 colWrapperClass 挂列 div 并由列 <CustomStyle> 注入', reason: '根 wrapperCustomStyle 由契约 selector 槽位编辑；列 wrapperCustomStyle 属 columns[i] 内嵌配置边界。' },
  onEvent: { owner: '事件页 EventEditor + GRID_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组已提供 visible 开关并控制外层节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组已提供 visibleOn 条件输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（Grid.vue 不读取 disabled prop）', reason: 'Grid.vue 不消费 disabled 业务属性；列 mode/horizontal 属列项内嵌字段。' },
}

export const GRID_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Grid.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Grid.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Grid.style.selector.child', selector: '.vamis-node' },
    ],
  },
]

export const GRID_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Grid')

export const GRID_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'grid',
  properties: GRID_PROPERTIES,
  styles: GRID_STYLES,
  events: GRID_EVENTS,
}
