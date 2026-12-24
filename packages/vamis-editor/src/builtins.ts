import { canInsertChild, insertKeyFor, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import EventEditorRenderer from './EventEditorRenderer.vue'
import {
  BasePlugin,
  type BaseEventContext,
  type BuildPanelEventContext,
  type ContextMenuEntry,
  type ContextMenuEventContext,
  type PluginInterface,
  type RegionConfig,
  type ToolbarItem,
} from './plugin'
import { primaryRegionKey, registerEditorPlugin } from './manager'
import { paletteGroups, paletteSearchText } from './palette'
import { collectPointerChain, getMoveAvailability } from './interactions'
import { fieldsForType, panelBodyForType } from './panels'
import { dedicatedPanelTypes } from './panel-metadata'
import type { ScaffoldForm } from './plugin'

function regionsFor(scaffold: SchemaObject): RegionConfig[] | undefined {
  if (!canInsertChild(scaffold)) return undefined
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
      { type: 'input-text', name: 'remark', label: '标题提示', hiddenOn: `!title` },
      { type: 'switch', name: 'asideResizor', label: '边栏宽度可调节', hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')` },
      { type: 'input-number', name: 'asideMinWidth', label: '边栏最小宽度', min: 0, hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')` },
      { type: 'input-number', name: 'asideMaxWidth', label: '边栏最大宽度', min: 0, hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')` },
      { type: 'switch', name: 'asideSticky', label: '边栏固定', value: true, hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')` },
      {
        type: 'button-group-select',
        name: 'asidePosition',
        label: '边栏位置',
        value: 'left',
        options: [{ label: '左', value: 'left' }, { label: '右', value: 'right' }],
        hiddenOn: `regions && !ARRAYINCLUDES(regions, 'aside')`,
      },
    ]),
    group('数据', [
      { type: 'json', name: 'data', label: '组件静态数据', placeholder: '{ "key": "value" }' },
      { type: 'input-text', name: 'initApi', label: '初始化接口', placeholder: 'http://' },
    ]),
    group('移动端', [
      { type: 'switch', name: 'pullRefresh.disabled', label: '禁用下拉刷新', value: true },
      { type: 'input-text', name: 'pullRefresh.pullingText', label: '下拉文案' },
      { type: 'input-text', name: 'pullRefresh.loosingText', label: '释放文案' },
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
    { key: 'toolbar', label: '工具栏' },
    { key: 'aside', label: '边栏', placeholder: '边栏内容' },
    { key: 'body', label: '内容区', placeholder: '页面内容' },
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
        tooltip: '快速配置',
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
          !manager.hasClipboard ||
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
    ).map((region) => ({ ...region, label: REGION_LABELS[region.key] || region.label }))
    const renderers = manager.state.availableRenderers.filter((item) => item.isBaseComponent !== false)
    const componentItems = (regionKey: string): ContextMenuEntry[] =>
      renderers.map((renderer) => ({
        id: `insert-${regionKey}-${renderer.rendererName || renderer.id}`,
        label: renderer.name,
        onSelect: () => {
          manager.setActiveId(node.id)
          manager.addElem(renderer, { region: regionKey })
        },
      }))

    menus.push({
      id: 'insert',
      label: '插入组件',
      disabled: !regions.length || !renderers.length,
      children: regions.length
        ? regions.length > 1
          ? regions.map((region) => ({
              id: `insert-region-${region.key}`,
              label: region.label,
              children: componentItems(region.key),
            }))
          : componentItems(regions[0].key)
        : undefined,
    })

    menus.push({
      id: 'replace',
      label: '替换组件',
      disabled:
        !node.parent ||
        node.info?.typeMutable === false ||
        !node.replaceable ||
        !renderers.length,
      children: renderers.map((renderer) => ({
        id: `replace-${renderer.rendererName || renderer.id}`,
        label: renderer.name,
        onSelect: () => {
          manager.replaceChild(
            node.id,
            renderer.scaffold || { type: renderer.type || renderer.rendererName || 'tpl' },
            renderer,
          )
        },
      })),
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
registerPalettePlugins()
registerPanelOnlyPlugins()
