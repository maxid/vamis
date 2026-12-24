import { canInsertChild, insertKeyFor, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import EventEditorRenderer from './EventEditorRenderer.vue'
import {
  BasePlugin,
  type BaseEventContext,
  type BuildPanelEventContext,
  type ContextMenuEntry,
  type ContextMenuEventContext,
  type BasicSubRenderInfo,
  type PluginInterface,
  type RegionConfig,
  type ToolbarItem,
} from './plugin'
import { primaryRegionKey, registerEditorPlugin } from './manager'
import { paletteGroups, paletteSearchText } from './palette'
import { collectPointerChain, getMoveAvailability } from './interactions'
import { fieldsForType, panelBodyForType } from './panels'
import { dedicatedPanelTypes } from './panel-metadata'
import { PRESET_SCAFFOLD_ITEMS } from './presets'
import type { ScaffoldForm } from './plugin'

function regionsFor(scaffold: SchemaObject): RegionConfig[] | undefined {
  if (!canInsertChild(scaffold)) return undefined
  if (scaffold.type === 'form') {
    return [
      { key: 'body', label: '表单集合' },
      { key: 'actions', label: '操作区' },
    ]
  }
  if (scaffold.type === 'panel') {
    return [
      { key: 'body', label: '内容区' },
      { key: 'actions', label: '按钮组' },
    ]
  }
  const key =
    scaffold.type === 'tabs'
      ? 'tabs'
      : scaffold.type === 'wizard'
        ? 'steps'
        : scaffold.type === 'flex'
          ? 'items'
          : scaffold.type === 'table' || scaffold.type === 'crud'
            ? 'columns'
            : scaffold.type === 'button-group' || scaffold.type === 'button-toolbar'
              ? 'buttons'
              : 'body'
  return [{ key, label: key === 'body' ? '内容区' : key }]
}

function group(title: string, body: SchemaObject[]): SchemaObject {
  return { type: 'collapse', title, body, collapsed: false }
}

function editorTabs(properties: SchemaObject[], appearance?: SchemaObject[]): SchemaObject[] {
  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        { title: '属性', body: properties },
        {
          title: '外观',
          body: appearance || [
            group('基本样式', [
              { type: 'input-text', name: 'className', label: 'CSS 类名' },
              { type: 'input-text', name: 'style.width', label: '宽度', placeholder: 'auto / 100% / 320px' },
              { type: 'input-text', name: 'style.height', label: '高度', placeholder: 'auto / 240px' },
              { type: 'input-text', name: 'style.background', label: '背景' },
              { type: 'input-text', name: 'style.color', label: '文字颜色' },
            ]),
            group('状态', [
              { type: 'switch', name: 'hidden', label: '隐藏' },
              { type: 'switch', name: 'disabled', label: '禁用' },
              { type: 'input-text', name: 'visibleOn', label: '显隐表达式' },
              { type: 'input-text', name: 'disabledOn', label: '禁用表达式' },
            ]),
          ],
        },
        {
          title: '事件',
          body: [group('事件动作', [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }])],
        },
      ],
    },
  ]
}

function panelFor(type: string): SchemaObject[] {
  const dedicated = panelBodyForType(type)
  if (dedicated) return dedicated
  const fields = fieldsForType(type).map((field) => ({
    type:
      field.control === 'textarea'
        ? 'textarea'
        : field.control === 'number'
          ? 'input-number'
          : field.control === 'boolean'
            ? 'switch'
            : field.control === 'select'
              ? 'select'
              : 'input-text',
    name: field.key,
    label: field.label,
    options: field.options,
  }))
  return editorTabs([group('基本', [{ type: 'input-text', name: 'type', label: '组件类型' }, ...fields])])
}

const PAGE_REGIONS_DEFAULT = ['body', 'toolbar', 'aside', 'header']
const pageRegionsPipeIn = (value: unknown) =>
  Array.isArray(value)
    ? value
    : typeof value === 'string' && value.trim()
      ? value.split(',').map((item) => item.trim()).filter(Boolean)
      : [...PAGE_REGIONS_DEFAULT]
const pageRegionsPipeOut = (value: unknown) =>
  Array.isArray(value) && value.length ? value : [...PAGE_REGIONS_DEFAULT]

function pagePanel(): SchemaObject[] {
  return editorTabs([
    group('基本', [
      {
        type: 'checkboxes',
        name: 'regions',
        label: '区域展示',
        pipeIn: pageRegionsPipeIn,
        pipeOut: pageRegionsPipeOut,
        joinValues: false,
        extractValue: true,
        inline: false,
        options: [
          { label: '内容区', value: 'body' },
          { label: '标题栏', value: 'header' },
          { label: '工具栏', value: 'toolbar' },
          { label: '边栏', value: 'aside' },
        ],
      },
      { type: 'input-text', name: 'title', label: '页面标题' },
      { type: 'textarea', name: 'subTitle', label: '副标题' },
      {
        type: 'input-text',
        name: 'remark',
        label: '控件提示',
        hiddenOn: `!title || (regions && !ARRAYINCLUDES(regions, 'header'))`,
      },
      {
        type: 'switch',
        name: 'asideResizor',
        label: '边栏宽度可调节',
        value: false,
        pipeIn: (v: unknown) => v === true,
        hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')`,
      },
      {
        type: 'input-number',
        name: 'asideMinWidth',
        label: '最小宽度',
        min: 0,
        pipeIn: (v: unknown) => (v === undefined || v === null || v === '' ? 160 : v),
        pipeOut: (v: unknown) => Number(v) || 0,
        hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside') || !asideResizor`,
      },
      {
        type: 'input-number',
        name: 'asideMaxWidth',
        label: '最大宽度',
        min: 0,
        pipeIn: (v: unknown) => (v === undefined || v === null || v === '' ? 350 : v),
        pipeOut: (v: unknown) => Number(v) || 0,
        hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside') || !asideResizor`,
      },
      { type: 'switch', name: 'asideSticky', label: '边栏固定', value: true, hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')` },
      {
        type: 'button-group-select',
        name: 'asidePosition',
        label: '边栏位置',
        size: 'sm',
        value: 'left',
        pipeIn: (v: unknown) => v || 'left',
        options: [{ label: '左', value: 'left' }, { label: '右', value: 'right' }],
        hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')`,
      },
    ]),
    group('数据', [
      { type: 'json', name: 'data', label: '组件静态数据', placeholder: '{ "key": "value" }' },
      { type: 'input-text', name: 'initApi', label: '初始化接口', placeholder: 'http://' },
    ]),
    group('移动端', [
      {
        type: 'switch',
        name: 'pullRefresh.disabled',
        label: '下拉刷新',
        trueValue: false,
        falseValue: true,
      },
      {
        type: 'input-text',
        name: 'pullRefresh.pullingText',
        label: '下拉文案',
        hiddenOn: '!(pullRefresh && pullRefresh.disabled === false)',
      },
      {
        type: 'input-text',
        name: 'pullRefresh.loosingText',
        label: '释放文案',
        hiddenOn: '!(pullRefresh && pullRefresh.disabled === false)',
      },
    ]),
  ])
}

export class PagePlugin extends BasePlugin {
  static id = 'VamisPagePlugin'
  static scene = ['global', 'layout']
  name = '页面'
  description = '页面容器'
  rendererName = 'page'
  scaffold = { type: 'page', body: [] }
  isBaseComponent = true
  disabledRendererPlugin = true
  panelTitle = '页面'
  panelBody = pagePanel()
  regions: RegionConfig[] = [
    {
      key: 'body',
      label: '内容区',
      placeholder: '页面内容',
      hiddenOn: (schema: SchemaObject) => Array.isArray(schema.regions) && !schema.regions.includes('body'),
    },
    {
      key: 'aside',
      label: '边栏',
      placeholder: '边栏内容',
      hiddenOn: (schema: SchemaObject) => Array.isArray(schema.regions) && !schema.regions.includes('aside'),
    },
    {
      key: 'toolbar',
      label: '工具栏',
      hiddenOn: (schema: SchemaObject) => Array.isArray(schema.regions) && !schema.regions.includes('toolbar'),
    },
  ]
}

const MODE_OPTIONS = [
  { label: '上下布局', value: 'normal' },
  { label: '水平布局', value: 'horizontal' },
  { label: '行内布局', value: 'inline' },
]

function scaffoldFormForType(type: string): ScaffoldForm | undefined {
  if (type === 'form') {
    return {
      title: '快速构建「表单」',
      canRebuild: true,
      canSkip: true,
      body: [
        { type: 'input-text', name: 'title', label: '标题' },
        { type: 'input-text', name: 'name', label: '表单名称' },
        { type: 'input-text', name: 'submitText', label: '提交按钮名称' },
        { type: 'select', name: 'mode', label: '展示模式', value: 'normal', options: MODE_OPTIONS },
        { type: 'input-text', name: 'api', label: '保存接口' },
      ],
    }
  }
  if (type === 'crud' || type === 'input-table') {
    return {
      title: type === 'crud' ? '快速构建「CRUD」' : '快速构建「表格编辑框」',
      canRebuild: true,
      canSkip: true,
      body: [
        { type: 'input-text', name: 'title', label: '标题' },
        { type: 'input-text', name: 'api', label: '数据接口' },
        { type: 'input-number', name: 'perPage', label: '每页条数', value: 10, min: 1 },
      ],
    }
  }
  return undefined
}

function registerPalettePlugins() {
  for (const group of paletteGroups) {
    for (const item of group.items) {
      class PalettePlugin extends BasePlugin {
        static id = `Vamis${item.type.replace(/(^|-)([a-z])/g, (_match, _dash, char: string) => char.toUpperCase())}Plugin`
        static scene = ['global', 'layout']

        constructor(manager: InstanceType<typeof BasePlugin>['manager']) {
          super(manager)
          this.name = item.label
          this.rendererName = item.type
          this.type = item.type
          this.scaffold = item.snippet
          this.previewSchema = item.snippet
          this.icon = item.icon
          this.pluginIcon = item.icon
          this.searchKeywords = paletteSearchText(item)
          this.description = `${item.label}（${item.type}）`
          this.tags = [group.title]
          this.isBaseComponent = true
          this.regions = regionsFor(item.snippet)
          this.panelTitle = item.label
          this.panelBody = panelFor(item.type)
          this.scaffoldForm = scaffoldFormForType(item.type)
          if (item.type === 'tpl') this.popOverBody = [{ type: 'textarea', name: 'tpl', label: '内容' }]
        }
      }
      registerEditorPlugin(PalettePlugin)
    }
  }
}

const NON_PALETTE_NAMES: Record<string, string> = {
  'input-email': '邮箱输入',
  'input-password': '密码框',
  'input-url': '链接输入',
  action: '动作按钮',
  table: '表格',
  collapse: '折叠器',
  'static-table': '静态表格',
  'multi-select': '多选框',
}

function registerPanelOnlyPlugins() {
  const paletteTypes = new Set(paletteGroups.flatMap((group) => group.items.map((item) => item.type)))
  for (const type of dedicatedPanelTypes()) {
    if (paletteTypes.has(type) || type === 'page') continue
    const body = panelBodyForType(type)
    if (!body) continue
    const name = NON_PALETTE_NAMES[type] || type
    class PanelOnlyPlugin extends BasePlugin {
      static id = `VamisPanelOnly${type.replace(/(^|-)([a-z])/g, (_match, _dash, char: string) => char.toUpperCase())}Plugin`
      static scene = ['global', 'layout']

      constructor(manager: InstanceType<typeof BasePlugin>['manager']) {
        super(manager)
        this.name = name
        this.rendererName = type
        this.type = type
        this.scaffold = { type }
        this.searchKeywords = `${name} ${type}`
        this.description = `${name}（${type}）`
        this.disabledRendererPlugin = true
        this.isBaseComponent = true
        this.panelTitle = name
        this.panelBody = body
        this.regions =
          type === 'action'
            ? undefined
            : type === 'table' || type === 'static-table'
              ? [{ key: 'columns', label: '列' }]
              : regionsFor({ type })
      }
    }
    registerEditorPlugin(PanelOnlyPlugin)
  }
}

const REGION_LABELS: Record<string, string> = {
  body: '内容区',
  toolbar: '工具栏',
  aside: '边栏',
  header: '标题栏',
  items: '子项',
  tabs: '标签页',
  steps: '步骤',
  columns: '列',
  buttons: '按钮',
}

export class BasicToolbarPlugin extends BasePlugin {
  static id = 'BasicToolbarPlugin'
  static scene = ['global', 'layout']
  order = -9999

  buildEditorToolbar(context: BaseEventContext, toolbars: ToolbarItem[]) {
    const node = context.node
    if (node.parent) {
      const parentRegions = (node.parent.info?.regions || []).filter(
        (region) => !region.hiddenOn?.(node.parent!.schema),
      )
      const regionKey = node.region || primaryRegionKey(node.parent)
      const hasRegion =
        parentRegions.some((region) => region.key === regionKey) || canInsertChild(node.parent.schema)
      toolbars.push(
        {
          id: 'insert-before',
          icon: 'toolbar/left-arrow-to-left',
          tooltip: '向前插入组件',
          disabled: !hasRegion,
          order: -30,
          onClick: () => {},
        },
        {
          id: 'insert-after',
          icon: 'toolbar/arrow-to-right',
          tooltip: '向后插入组件',
          disabled: !hasRegion,
          order: -20,
          onClick: () => {},
        },
      )
    }
    if (node.info?.plugin.popOverBody || node.info?.plugin.popOverBodyCreator) {
      toolbars.push({
        id: 'edit',
        icon: 'toolbar/edit',
        tooltip: '编辑',
        order: -10,
        onClick: () => this.manager.openNodePopOverForm(node.id),
      })
    }
    if (node.info?.scaffoldForm?.canRebuild || node.info?.plugin.scaffoldForm?.canRebuild) {
      toolbars.push({
        id: 'build',
        icon: 'toolbar/hammer',
        tooltip: `快速构建「${node.info?.plugin.name}」`,
        order: 50,
        onClick: () => this.manager.reScaffold(node.id),
      })
    }
    if (node.parent) {
      toolbars.push({
        id: 'delete',
        icon: 'toolbar/delete-btn',
        tooltip: '删除',
        disabled: !node.removable,
        order: 999,
        onClick: () => this.manager.del(node.id),
      })
    }
  }

  buildEditorContextMenu(context: ContextMenuEventContext, menus: ContextMenuEntry[]) {
    const manager = this.manager
    const node = context.node

    if (context.selections.length) {
      menus.push(
        {
          id: 'copy',
          label: '重复一份',
          disabled: context.selections.some((item) => !item.node.duplicatable),
          onSelect: () => manager.duplicate(context.selections.map((item) => item.id)),
        },
        {
          id: 'unselect',
          label: '取消多选',
          onSelect: () => manager.setActiveId(node.id),
        },
        {
          id: 'delete',
          label: '删除',
          disabled: context.selections.some((item) => !item.node.removable),
          className: 'text-destructive',
          onSelect: () => manager.del(context.selections.map((item) => item.id)),
        },
      )
      return
    }

    const contextRegion = context.region
    if (contextRegion) {
      menus.push(
        {
          id: 'insert',
          label: '插入组件',
          onSelect: () => {
            manager.setActiveId(node.id)
            manager.openInsertPanel({ mode: 'insert', targetId: node.id, region: contextRegion })
          },
        },
        {
          id: 'clear',
          label: '清空',
          onSelect: () => manager.emptyRegion(node.id, contextRegion),
        },
        {
          id: 'paste',
          label: '粘贴',
          disabled: !manager.hasClipboard,
          onSelect: () => manager.paste(node.id, contextRegion),
        },
      )
      return
    }

    menus.push({
      id: 'select',
      label: `选中${node.info?.name || node.label || '当前组件'}`,
      disabled: manager.activeId === node.id,
      onSelect: () => manager.setActiveId(node.id),
    })

    const levelChildren = collectPointerChain(
      context.target,
      context.clientX,
      context.clientY,
      manager,
      node,
    ).map((item) => ({
      id: `select-node-${item.id}`,
      label: item.info?.name || item.label,
      onSelect: () => manager.setActiveId(item.id),
    }))
    if (levelChildren.length) {
      menus.push({ id: 'select-level', label: '选中层级', children: levelChildren })
    }

    menus.push({
      id: 'unselect',
      label: '取消选中',
      disabled: !manager.activeId || manager.activeId !== node.id,
      onSelect: () => manager.setActiveId(''),
    })

    const { canMoveUp, canMoveDown } = getMoveAvailability(node)
    menus.push(
      '|',
      {
        id: 'move-up',
        label: '向前移动',
        disabled: !canMoveUp,
        onSelect: () => manager.moveUp(node.id),
      },
      {
        id: 'move-down',
        label: '向后移动',
        disabled: !canMoveDown,
        onSelect: () => manager.moveDown(node.id),
      },
      '|',
      {
        id: 'copy',
        label: '重复一份',
        disabled: !node.duplicatable || !node.parent,
        onSelect: () => manager.duplicate(node.id),
      },
      {
        id: 'copy-config',
        label: '复制配置',
        onSelect: () => manager.copy(node.id),
      },
      {
        id: 'cut-config',
        label: '剪切配置',
        disabled: !node.removable || !node.parent,
        onSelect: () => manager.cut(node.id),
      },
      {
        id: 'paste-config',
        label: '粘贴配置',
        disabled:
          !node.parent ||
          !node.replaceable ||
          node.info?.typeMutable === false,
        onSelect: () => manager.paste(node.id),
      },
      {
        id: 'delete',
        label: '删除',
        disabled: !node.removable || !node.parent,
        className: 'text-destructive',
        onSelect: () => manager.del(node.id),
      },
      '|',
      {
        id: 'undo',
        label: '撤销（Undo）',
        disabled: !manager.canUndo,
        onSelect: () => manager.undo(),
      },
      {
        id: 'redo',
        label: '重做（Redo）',
        disabled: !manager.canRedo,
        onSelect: () => manager.redo(),
      },
      '|',
    )

    const regions = (
      node.info?.regions?.length
        ? node.info.regions.filter((region) => !region.hiddenOn?.(node.schema))
        : canInsertChild(node.schema)
          ? [{ key: primaryRegionKey(node) || insertKeyFor(node.schema), label: '内容区' }]
          : []
    ).map((region) => ({ ...region, label: region.label || REGION_LABELS[region.key] || region.key }))
    const hasInsertableRenderer = manager.state.availableRenderers.length > 0

    const insertChildren: ContextMenuEntry[] | undefined =
      regions.length > 1
        ? regions.map((region) => ({
            id: `insert-region-${region.key}`,
            label: region.label,
            onSelect: () => {
              manager.setActiveId(node.id)
              manager.openInsertPanel({ mode: 'insert', targetId: node.id, region: region.key })
            },
          }))
        : undefined

    if (regions.length) {
      menus.push({
        id: 'insert',
        label: '插入组件',
        disabled: !hasInsertableRenderer,
        children: insertChildren,
        onSelect:
          regions.length === 1
            ? () => {
                manager.setActiveId(node.id)
                manager.openInsertPanel({ mode: 'insert', targetId: node.id, region: regions[0].key })
              }
            : undefined,
      })
    }

    if (node.schema.type === 'container') {
      menus.push({
        id: 'clear',
        label: '清空容器',
        disabled: !Array.isArray(node.schema.body) || !node.schema.body.length,
        onSelect: () => manager.emptyRegion(node.id, 'body'),
      })
    }

    menus.push({
      id: 'replace',
      label: '替换组件',
      disabled:
        !node.parent ||
        node.info?.typeMutable === false ||
        !node.replaceable ||
        !hasInsertableRenderer,
      children: undefined,
      onSelect: () => {
        if (!node.parent) return
        manager.setActiveId(node.id)
        manager.openSubRendererPanel({
          mode: 'replace',
          targetId: node.parent.id,
          originId: node.id,
          region: node.region || primaryRegionKey(node.parent),
        })
      },
    })

    if (node.info?.scaffoldForm?.canRebuild || node.info?.plugin.scaffoldForm?.canRebuild) {
      menus.push({
        id: 'build',
        label: `快速构建「${node.info?.plugin.name}」`,
        disabled: !!(node.schema.$$commonSchema || node.schema.$$formSchema),
        onSelect: () => manager.reScaffold(node.id),
      })
    }
  }
}

export class PresetScaffoldPlugin extends BasePlugin {
  static id = 'VamisPresetScaffoldPlugin'
  static scene = ['global', 'layout']
  name = '布局预设'
  description = '常见布局与滚动容器预设'
  isBaseComponent = false
  order = 20

  buildSubRenderers(): BasicSubRenderInfo[] {
    return PRESET_SCAFFOLD_ITEMS.map((item) => {
      const type = String(item.scaffold.type || 'flex')
      return {
        name: item.name,
        icon: item.icon,
        pluginIcon: item.icon,
        description: item.description,
        tags: item.tags,
        type,
        rendererName: type,
        scaffold: item.scaffold,
        isBaseComponent: false,
        searchKeywords: `${item.name} ${item.tags.join(' ')} ${String(item.scaffold.type || '')} 布局 layout`,
      }
    })
  }
}

export class OutlinePlugin extends BasePlugin {
  static id = 'OutlinePlugin'
  buildEditorPanel(context: BuildPanelEventContext, panels: PanelItemLike[]) {
    if (!context.selections.length) return
    panels.push({ key: 'selection', title: '多选操作', body: [] })
  }
}

type PanelItemLike = Parameters<NonNullable<PluginInterface['buildEditorPanel']>>[1][number]

registerRenderer({
  type: 'event-editor',
  name: '事件动作编辑器',
  component: EventEditorRenderer,
})

registerEditorPlugin(BasicToolbarPlugin)
registerEditorPlugin(PagePlugin)
registerEditorPlugin(PresetScaffoldPlugin)
registerPalettePlugins()
registerPanelOnlyPlugins()
