// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { makeTranslator, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { ACTION_CONTRACT, type ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import {
  CONTRACT_PROPERTY_REF_TYPE,
  composePropertyContractPanel,
  localizePropertyContractPanel,
  propertyControlForContract,
  resolveEditorProperties,
  type HostPropertySource,
} from './property-contract'
import { fieldsForType, panelBodyForType, panelTabDescriptorsForBody } from './panels'
import { collectTopLevelFields } from './panel-metadata'
import { isPanelFieldNode } from './SchemaControls.vue'
import { CONTRACT_PROPERTY_READONLY_TYPE } from './contract-readonly'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import './builtins'

registerRenderer({ type: 'button', component: { render: () => null } })

const ACTION_CONTRACT_PROPERTY_NAMES = [
  'block',
  'label',
  'level',
  'size',
  'confirmText',
  'confirmTitle',
  'tooltip',
  'disabledTip',
  'tooltipPlacement',
  'badge',
  'icon',
  'rightIcon',
  'actionType',
  'msg',
  'url',
  'api',
  'activeLevel',
  'primary',
  'active',
  'activeClassName',
  'countDown',
  'countDownTpl',
  'hotKey',
  'loading',
  'loadingOn',
  'redirect',
  'downloadFileName',
  'fileName',
  'blank',
  'copyFormat',
  'title',
  'iconOnly',
  'tooltipRootClose',
  'vendor',
  'popOverContainerSelector',
  'body',
  'feedback',
  'dialog',
  'drawer',
  'toast',
  'required',
  'nextCondition',
  'close',
  'tooltipTrigger',
  'reload',
  'args',
  'messages',
  'onClick',
]

function expectButtonOtherProperties(group: SchemaObject | undefined) {
  const body = Array.isArray(group?.body) ? (group!.body as SchemaObject[]) : []
  const writable = body.filter((node) => typeof node.name === 'string' && node.name)
  const readonlyNodes = body.filter((node) => node.type === CONTRACT_PROPERTY_READONLY_TYPE)
  expect(writable.map((node) => node.name)).toEqual([
    'block',
    'primary',
    'active',
    'activeClassName',
    'countDown',
    'countDownTpl',
    'hotKey',
    'loading',
    'loadingOn',
    'redirect',
    'downloadFileName',
    'fileName',
    'blank',
    'copyFormat',
    'title',
    'iconOnly',
    'tooltipRootClose',
    'vendor',
    'popOverContainerSelector',
  ])
  expect(readonlyNodes.map((node) => node.fieldName)).toEqual([
    'badge',
    'body',
    'feedback',
    'dialog',
    'drawer',
    'toast',
    'required',
    'nextCondition',
    'close',
    'tooltipTrigger',
    'reload',
    'args',
    'messages',
    'onClick',
  ])
  for (const node of readonlyNodes) expect(node.name).toBeUndefined()
}

describe('editor property contract resolver and adapter', () => {
  it('resolves contract properties for button alias, registers component locales on resolution and returns detached copies', () => {
    const resolved = resolveEditorProperties({ type: 'button' })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('action')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.properties).toHaveLength(48)
    expect(resolved.properties.map((p) => p.name)).toEqual(ACTION_CONTRACT_PROPERTY_NAMES)
    expect(resolved.properties[0]).toMatchObject({
      name: 'block',
      labelKey: 'Action.property.block',
      valueType: 'boolean',
      defaultValue: false,
      edit: 'auto',
    })

    expect(makeTranslator('zh-CN')('Action.property.block')).toBe('块状显示')
    expect(makeTranslator('en-US')('Action.property.block')).toBe('Block')

    const original = ACTION_CONTRACT.properties![0]
    expect(resolved.properties[0]).not.toBe(original)
    resolved.properties[0].labelKey = 'Mutated.label'
    expect(ACTION_CONTRACT.properties![0].labelKey).toBe('Action.property.block')
    expect(resolveEditorProperties({ type: 'action' }).properties[0].labelKey).toBe('Action.property.block')
  })

  it('honors host property takeover in order requested host, canonical host, then contract, distinguishing [] from undefined', () => {
    const hostProp: ComponentPropertyContract = {
      name: 'hostSwitch',
      labelKey: '宿主开关',
      valueType: 'boolean',
      edit: 'auto',
      options: [{ labelKey: '开', value: true }],
    }
    const hostMap: Record<string, HostPropertySource> = {
      button: [],
      action: [hostProp],
    }
    const getHostProperties = (type: string) => hostMap[type]

    const takenOver = resolveEditorProperties({ type: 'button', getHostProperties })
    expect(takenOver.source).toBe('host')
    expect(takenOver.properties).toEqual([])
    expect(takenOver.diagnostics).toEqual([])

    const dynamicMap: Record<string, HostPropertySource> = {
      button: (schema) => (schema.mode === 'full' ? [hostProp] : []),
    }
    const dynamicOff = resolveEditorProperties({ type: 'button', schema: { mode: 'off' }, getHostProperties: (t) => dynamicMap[t] })
    expect(dynamicOff).toMatchObject({ source: 'host', properties: [] })
    const dynamicOn = resolveEditorProperties({ type: 'button', schema: { mode: 'full' }, getHostProperties: (t) => dynamicMap[t] })
    expect(dynamicOn.source).toBe('host')
    expect(dynamicOn.properties.map((p) => p.name)).toEqual(['hostSwitch'])
    expect(dynamicOn.properties[0]).not.toBe(hostProp)
    expect(dynamicOn.properties[0].options).not.toBe(hostProp.options)

    const canonicalOnly = resolveEditorProperties({
      type: 'button',
      getHostProperties: (type) => (type === 'action' ? [hostProp] : undefined),
    })
    expect(canonicalOnly.source).toBe('host')
    expect(canonicalOnly.canonicalType).toBe('action')
    expect(canonicalOnly.properties.map((p) => p.name)).toEqual(['hostSwitch'])

    const canonicalOnCanonical = resolveEditorProperties({
      type: 'action',
      getHostProperties: (type) => (type === 'action' ? [hostProp] : undefined),
    })
    expect(canonicalOnCanonical.source).toBe('host')
    expect(canonicalOnCanonical.properties.map((p) => p.name)).toEqual(['hostSwitch'])

    const noHost = resolveEditorProperties({ type: 'button', getHostProperties: () => undefined })
    expect(noHost.source).toBe('contract')
    expect(noHost.properties.map((p) => p.name)).toEqual(ACTION_CONTRACT_PROPERTY_NAMES)
  })
})

function allNodesWithName(nodes: unknown, name: string): SchemaObject[] {
  const found: SchemaObject[] = []
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    if (!value || typeof value !== 'object') return
    const node = value as SchemaObject
    if (node.name === name) found.push(node)
    if (Array.isArray(node.body)) visit(node.body)
    if (Array.isArray(node.tabs)) visit(node.tabs)
  }
  visit(nodes)
  return found
}

function groupTitles(tab: SchemaObject | undefined): string[] {
  return Array.isArray(tab?.body) ? (tab.body as SchemaObject[]).map((node) => String(node.title || '')) : []
}

describe('property panel auto collection adapter', () => {
  it('places button block once in properties 其他属性 and removes the hand-written appearance switch', () => {
    const body = panelBodyForType('button')!
    const descriptors = panelTabDescriptorsForBody(body)
    const propsTab = descriptors.find((item) => item.id === 'properties')!.tab
    const appearanceTab = descriptors.find((item) => item.id === 'appearance')!.tab

    expect(allNodesWithName(body, 'block')).toHaveLength(1)
    expect(allNodesWithName(appearanceTab, 'block')).toHaveLength(0)
    expect(allNodesWithName(propsTab, 'block')[0]).toMatchObject({
      type: 'switch',
      name: 'block',
      label: '块状显示',
      value: false,
    })
    expect(groupTitles(propsTab)).toContain('其他属性')

    const extracted: { key: string; control: string }[] = []
    collectTopLevelFields(propsTab.body, extracted as never, new Set())
    expect(extracted.filter((item) => item.key === 'block')).toEqual([
      expect.objectContaining({ key: 'block', control: 'boolean' }),
    ])
    expect(fieldsForType('button').filter((item) => item.key === 'block')).toHaveLength(1)
    expect(allNodesWithName(propsTab, 'label')).toHaveLength(1)
  })

  it('collects remaining supported auto scalars in contract order without duplicating hand-written names or rendering empty groups', () => {
    const layout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          {
            __editorId: 'properties',
            title: '属性',
            body: [{ type: 'collapse', __editorId: 'basic', title: '基本', body: [{ type: 'input-text', name: 'firstBool', label: '手写' }] }],
          },
        ],
      },
    ]
    const properties: ComponentPropertyContract[] = [
      { name: 'firstBool', labelKey: '契约First', valueType: 'boolean', defaultValue: true, edit: 'auto' },
      { name: 'block', labelKey: 'Action.property.block', valueType: 'boolean', defaultValue: false, edit: 'auto' },
      { name: 'style.width', labelKey: 'Path', valueType: 'string', edit: 'auto' },
      { name: 'obj', labelKey: 'Obj', valueType: 'object', edit: 'auto' },
      { name: 'customOne', labelKey: 'Custom', valueType: 'string', edit: 'custom' },
    ]
    const composed = composePropertyContractPanel(layout, properties, { type: 'probe' })
    expect(composed.diagnostics).toEqual([])
    expect(allNodesWithName(composed.body, 'firstBool')).toHaveLength(1)
    expect(composed.body[0] && (composed.body[0].tabs as SchemaObject[])[0].title).toBe('属性')
    const tabBody = ((composed.body[0].tabs as SchemaObject[])[0].body) as SchemaObject[]
    const other = tabBody.find((node) => node.__editorId === 'other-properties')!
    expect(other.title).toBe('其他属性')
    expect((other.body as SchemaObject[]).filter((node) => node.name).map((node) => node.name)).toEqual(['block'])
    expect((other.body as SchemaObject[]).filter((node) => !node.name).map((node) => node.fieldName)).toEqual([
      'obj',
      'customOne',
    ])

    const empty = composePropertyContractPanel(layout, [], { type: 'probe' })
    expect(groupTitles((empty.body[0].tabs as SchemaObject[])[0])).not.toContain('其他属性')
  })
})

describe('explicit property references, exclusions and conflict protection', () => {
  const blockProp: ComponentPropertyContract = {
    name: 'block',
    labelKey: 'Action.property.block',
    valueType: 'boolean',
    defaultValue: false,
    edit: 'auto',
  }

  function layoutWithBasic(body: SchemaObject[]): SchemaObject[] {
    return [
      {
        type: 'tabs',
        tabs: [{ __editorId: 'properties', title: '属性', body: [{ type: 'collapse', __editorId: 'basic', title: '基本', body }] }],
      },
    ]
  }

  it('replaces explicit contract-property references in place, records consumption and omits empty 其他属性', () => {
    const layout = layoutWithBasic([
      { type: 'input-text', name: 'label', label: '按钮文案' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' },
    ])
    const result = composePropertyContractPanel(layout, [blockProp], { type: 'button' })
    expect(result.consumed).toEqual(['block'])
    expect(result.diagnostics).toEqual([])
    expect(allNodesWithName(result.body, 'block')).toHaveLength(1)
    const tab = (result.body[0].tabs as SchemaObject[])[0]
    const basic = (tab.body as SchemaObject[])[0]
    expect((basic.body as SchemaObject[]).map((node) => node.name)).toEqual(['label', 'block'])
    expect((basic.body as SchemaObject[])[1]).toMatchObject({ type: 'switch', value: false, label: '块状显示' })
    expect(groupTitles(tab)).toEqual(['基本'])

    const refStillInInput = allNodesWithName(layout, 'block')[0]
    expect(refStillInInput).toEqual({ type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' })
  })

  it('throws on missing, duplicate or hand-written-colliding references in dev/CI default and skips conflicts with diagnostics in non-strict mode', () => {
    const missingLayout = layoutWithBasic([{ type: CONTRACT_PROPERTY_REF_TYPE, name: 'ghost' }])
    expect(() => composePropertyContractPanel(missingLayout, [blockProp], { type: 'button' })).toThrow(/ghost/)

    const dupLayout = layoutWithBasic([
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' },
    ])
    expect(() => composePropertyContractPanel(dupLayout, [blockProp], { type: 'button' })).toThrow(/block/)

    const collideLayout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          {
            __editorId: 'properties',
            title: '属性',
            body: [
              { type: 'collapse', __editorId: 'g1', title: 'A', body: [{ type: 'switch', name: 'block', label: '手写块' }] },
              {
                type: 'collapse',
                __editorId: 'g2',
                title: 'B',
                body: [{ type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' }],
              },
            ],
          },
        ],
      },
    ]
    expect(() => composePropertyContractPanel(collideLayout, [blockProp], { type: 'button' })).toThrow(/block/)

    const nonStrictDup = composePropertyContractPanel(dupLayout, [blockProp], { type: 'button', strict: false })
    expect(allNodesWithName(nonStrictDup.body, 'block').length).toBeLessThanOrEqual(1)
    expect(nonStrictDup.diagnostics.length).toBeGreaterThan(0)
    expect(nonStrictDup.diagnostics[0]).toMatchObject({ type: 'button', path: expect.any(String), reason: expect.any(String) })

    const nonStrictCollide = composePropertyContractPanel(collideLayout, [blockProp], { type: 'button', strict: false })
    expect(allNodesWithName(nonStrictCollide.body, 'block')).toHaveLength(1)
    expect(allNodesWithName(nonStrictCollide.body, 'block')[0].label).toBe('手写块')
    expect(nonStrictCollide.diagnostics.length).toBeGreaterThan(0)

    const nonStrictMissing = composePropertyContractPanel(missingLayout, [blockProp], { type: 'button', strict: false })
    expect(allNodesWithName(nonStrictMissing.body, 'ghost')).toHaveLength(0)
    expect(nonStrictMissing.diagnostics.length).toBeGreaterThan(0)
  })

  it('honors exclude options/tab excludeProperties and suppresses auto fields on host custom layouts with autoCollect false', () => {
    const plain = layoutWithBasic([{ type: 'input-text', name: 'label', label: '文案' }])
    const optExcluded = composePropertyContractPanel(plain, [blockProp], { type: 'button', exclude: ['block'] })
    expect(allNodesWithName(optExcluded.body, 'block')).toHaveLength(0)
    expect(groupTitles((optExcluded.body[0].tabs as SchemaObject[])[0])).not.toContain('其他属性')

    const tabExcludedLayout = layoutWithBasic([{ type: 'input-text', name: 'label', label: '文案' }])
    ;((tabExcludedLayout[0].tabs as SchemaObject[])[0] as SchemaObject).excludeProperties = ['block']
    const tabExcluded = composePropertyContractPanel(tabExcludedLayout, [blockProp], { type: 'button' })
    expect(allNodesWithName(tabExcluded.body, 'block')).toHaveLength(0)

    const hostCustom = composePropertyContractPanel(plain, [blockProp], { type: 'button', autoCollect: false })
    expect(allNodesWithName(hostCustom.body, 'block')).toHaveLength(0)

    const hostRefLayout = layoutWithBasic([{ type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' }])
    const hostRef = composePropertyContractPanel(hostRefLayout, [blockProp], { type: 'button', autoCollect: false })
    expect(allNodesWithName(hostRef.body, 'block')).toHaveLength(1)
    expect(allNodesWithName(hostRef.body, 'block')[0].type).toBe('switch')
  })
})

describe('EditorManager property contract consumption', () => {
  it('builds builtin button panels from contract, lets host properties/[] take over and resolves explicit refs on host panels', () => {
    const manager = new EditorManager({ autoFocus: true }, { type: 'button', label: 'B' })
    expect(manager.getPluginProperties('button')?.map((item) => item.name)).toEqual(ACTION_CONTRACT_PROPERTY_NAMES)
    const panel = manager.state.panels.find((item) => item.key === 'config')!
    expect(allNodesWithName(panel.body, 'block')).toHaveLength(1)
    const panelTabs = panelTabDescriptorsForBody(panel.body)
    const propsTab = panelTabs.find((item) => item.id === 'properties')!.tab
    expect(groupTitles(propsTab)).toContain('其他属性')
    expect(allNodesWithName(panelTabs.find((item) => item.id === 'appearance')!.tab, 'block')).toHaveLength(0)

    class HostEmptyPropsPlugin extends BasePlugin {
      rendererName = 'button'
      properties: readonly ComponentPropertyContract[] = []
    }
    const emptyManager = new EditorManager(
      { autoFocus: true, plugins: [HostEmptyPropsPlugin] },
      { type: 'button', label: 'B' },
    )
    expect(emptyManager.getPluginProperties('button')).toEqual([])
    const emptyPanel = emptyManager.state.panels.find((item) => item.key === 'config')!
    expect(allNodesWithName(emptyPanel.body, 'block')).toHaveLength(0)
    expect(allNodesWithName(emptyPanel.body, 'label')).toHaveLength(0)
    expect(allNodesWithName(emptyPanel.body, 'icon')).toHaveLength(0)

    class HostCustomPropsPlugin extends BasePlugin {
      rendererName = 'button'
      properties: readonly ComponentPropertyContract[] = [
        { name: 'hostWide', labelKey: '宿主全宽', valueType: 'boolean', defaultValue: false, edit: 'auto' },
      ]
    }
    const customManager = new EditorManager(
      { autoFocus: true, plugins: [HostCustomPropsPlugin] },
      { type: 'button', label: 'B' },
    )
    expect(customManager.getPluginProperties('button')?.map((item) => item.name)).toEqual(['hostWide'])
    const customPanel = customManager.state.panels.find((item) => item.key === 'config')!
    expect(allNodesWithName(customPanel.body, 'block')).toHaveLength(0)
    expect(allNodesWithName(customPanel.body, 'hostWide')).toHaveLength(1)

    class HostRefPanelPlugin extends BasePlugin {
      name = '宿主引用面板'
      rendererName = 'button'
      panelBody: SchemaObject[] = [
        {
          type: 'tabs',
          tabs: [
            {
              __editorId: 'properties',
              title: '属性',
              body: [
                {
                  type: 'collapse',
                  __editorId: 'basic',
                  title: '基本',
                  body: [{ type: CONTRACT_PROPERTY_REF_TYPE, name: 'block' }],
                },
              ],
            },
          ],
        },
      ]
    }
    const hostRefManager = new EditorManager(
      { autoFocus: true, disableBultinPlugin: true, plugins: [HostRefPanelPlugin] },
      { type: 'button' },
    )
    const hostRefPanel = hostRefManager.state.panels.find((item) => item.key === 'config')!
    expect(allNodesWithName(hostRefPanel.body, 'block')).toHaveLength(1)
    expect(allNodesWithName(hostRefPanel.body, 'block')[0].type).toBe('switch')
  })
})

describe('string property adapter for label', () => {
  it('maps top-level string auto property to input-text without clearValueOnEmpty or default value, marking keep-empty-string', () => {
    const labelProp: ComponentPropertyContract = {
      name: 'label',
      labelKey: 'Action.property.label',
      valueType: 'string',
      accepts: [false],
      edit: 'auto',
    }
    const node = propertyControlForContract(labelProp, (key) => (key === 'Action.property.label' ? '按钮文案' : key))!
    expect(node).toBeTruthy()
    expect(node).toMatchObject({
      type: 'input-text',
      name: 'label',
      label: '按钮文案',
      __editorLabelKey: 'Action.property.label',
      __editorKeepEmptyString: true,
    })
    expect(node.clearValueOnEmpty).toBeUndefined()
    expect(node.value).toBeUndefined()
    expect(typeof node.pipeIn).toBe('function')
    expect((node.pipeIn as (v: unknown, d?: SchemaObject) => unknown)(false, { label: false })).toBe('')
    expect((node.pipeIn as (v: unknown, d?: SchemaObject) => unknown)(undefined, { title: '回退' })).toBeUndefined()
    expect((node.pipeIn as (v: unknown, d?: SchemaObject) => unknown)('${name}', { name: 'Ada' })).toBe('${name}')

    expect(
      propertyControlForContract({ ...labelProp, name: 'style.fontFamily' }, (key) => key),
    ).toBeNull()
    expect(
      propertyControlForContract({ ...labelProp, edit: 'custom' }, (key) => key),
    ).toBeNull()
  })
})

describe('string enum property adapter and option localization', () => {
  it('maps options string property to non-clearable select with localized labels and re-localizes options without mutating contract', () => {
    const levelProp = ACTION_CONTRACT.properties!.find((item) => item.name === 'level')!
    const contractSnapshot = JSON.parse(JSON.stringify(levelProp))
    const zhNode = propertyControlForContract(levelProp, makeTranslator('zh-CN'))!
    expect(zhNode).toMatchObject({
      type: 'select',
      name: 'level',
      label: '样式',
      clearable: false,
      __editorLabelKey: 'Action.property.level',
      __editorContractField: 'level',
    })
    expect(zhNode.value).toBeUndefined()
    const zhPairs: Array<[string, string]> = [
      ['默认', 'default'],
      ['链接', 'link'],
      ['主色', 'primary'],
      ['淡色', 'light'],
      ['深色', 'dark'],
      ['提示', 'info'],
      ['成功', 'success'],
      ['警告', 'warning'],
      ['严重', 'danger'],
      ['次要', 'secondary'],
      ['加强', 'enhance'],
    ]
    const enPairs: Array<[string, string]> = [
      ['Default', 'default'],
      ['Link', 'link'],
      ['Primary', 'primary'],
      ['Light', 'light'],
      ['Dark', 'dark'],
      ['Info', 'info'],
      ['Success', 'success'],
      ['Warning', 'warning'],
      ['Danger', 'danger'],
      ['Secondary', 'secondary'],
      ['Enhance', 'enhance'],
    ]
    expect((zhNode.options as Array<{ label: string; value: string }>).map((o) => [o.label, o.value])).toEqual(zhPairs)

    const plainText = propertyControlForContract(
      { name: 'tooltip', labelKey: 'K.tooltip', valueType: 'string', edit: 'auto' },
      makeTranslator('zh-CN'),
    )!
    expect(plainText.type).toBe('input-text')
    expect(plainText.options).toBeUndefined()

    const layout = [{ type: 'collapse', title: '基本', body: [zhNode] }]
    const enLayout = localizePropertyContractPanel(layout, makeTranslator('en-US'))
    const enLevel = (enLayout[0].body as SchemaObject[])[0]
    expect(enLevel.label).toBe('Style')
    expect((enLevel.options as Array<{ label: string; value: string }>).map((o) => [o.label, o.value])).toEqual(enPairs)
    expect(enLevel.options).not.toBe(zhNode.options)
    expect((zhNode.options as Array<{ label: string; value: string }>).map((o) => [o.label, o.value])).toEqual(zhPairs)
    expect(levelProp).toEqual(contractSnapshot)
  })
})

describe('layout display preferences on explicit contract-property refs', () => {
  it('applies whitelisted control and size prefs from ref without letting ref rewrite contract label, options or value', () => {
    const sizeProp = ACTION_CONTRACT.properties!.find((item) => item.name === 'size')!
    const contractSnapshot = JSON.stringify(sizeProp)
    const layout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          {
            __editorId: 'appearance',
            title: '外观',
            body: [
              {
                type: 'collapse',
                __editorId: 'g1',
                title: '基本',
                body: [
                  {
                    type: CONTRACT_PROPERTY_REF_TYPE,
                    name: 'size',
                    control: 'button-group-select',
                    size: 'xs',
                    options: [{ label: '伪造选项', value: 'bogus' }],
                    defaultValue: 'lg',
                    value: 'lg',
                    label: '布局伪造标题',
                  },
                ],
              },
            ],
          },
        ],
      },
    ]
    const composed = composePropertyContractPanel(layout, [sizeProp], { type: 'button' })
    const nodes = allNodesWithName(composed.body, 'size')
    expect(nodes).toHaveLength(1)
    const node = nodes[0]
    expect(node).toMatchObject({
      type: 'button-group-select',
      name: 'size',
      size: 'xs',
      label: '尺寸',
      __editorLabelKey: 'Action.property.size',
      __editorContractField: 'size',
    })
    expect(node.options.map((option: { label: string; value: string }) => option.label)).toEqual(['极小', '小', '中', '大'])
    expect(node.options.map((option: { value: string }) => option.value)).toEqual(['xs', 'sm', 'md', 'lg'])
    expect(node.value).toBeUndefined()
    expect(node.defaultValue).toBeUndefined()
    expect(composed.diagnostics).toEqual([])
    expect(JSON.stringify(sizeProp)).toBe(contractSnapshot)
  })

  it('ignores non-whitelisted control/size prefs, ignores prefs on boolean props and auto-collects size as generic select', () => {
    const sizeProp = ACTION_CONTRACT.properties!.find((item) => item.name === 'size')!
    const blockProp = ACTION_CONTRACT.properties!.find((item) => item.name === 'block')!
    const layout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          {
            __editorId: 'properties',
            title: '属性',
            body: [
              {
                type: 'collapse',
                __editorId: 'g1',
                title: '基本',
                body: [
                  { type: CONTRACT_PROPERTY_REF_TYPE, name: 'size', control: 'switch', size: 'xl' },
                  { type: CONTRACT_PROPERTY_REF_TYPE, name: 'block', control: 'button-group-select', size: 'xs' },
                ],
              },
            ],
          },
        ],
      },
    ]
    const composed = composePropertyContractPanel(layout, [sizeProp, blockProp], { type: 'probe' })
    const sizeNodes = allNodesWithName(composed.body, 'size')
    expect(sizeNodes).toHaveLength(1)
    expect(sizeNodes[0].type).toBe('select')
    expect(sizeNodes[0].size).toBeUndefined()
    expect(sizeNodes[0].options.map((option: { value: string }) => option.value)).toEqual(['xs', 'sm', 'md', 'lg'])
    const blockNodes = allNodesWithName(composed.body, 'block')
    expect(blockNodes).toHaveLength(1)
    expect(blockNodes[0].type).toBe('switch')

    const autoLayout: SchemaObject[] = [
      { type: 'tabs', tabs: [{ __editorId: 'properties', title: '属性', body: [] }] },
    ]
    const autoComposed = composePropertyContractPanel(autoLayout, [sizeProp], { type: 'button' })
    const autoSize = allNodesWithName(autoComposed.body, 'size')
    expect(autoSize).toHaveLength(1)
    expect(autoSize[0].type).toBe('select')
    expect(autoSize[0].__editorContractAuto).toBe(true)
    expect(autoSize[0].size).toBeUndefined()

    const badSizeLayout = structuredClone(layout)
    const badRef = allNodesWithName(badSizeLayout, 'size')[0]
    badRef.control = 'button-group-select'
    badRef.size = 'xl'
    const badSizeComposed = composePropertyContractPanel(badSizeLayout, [sizeProp, blockProp], { type: 'button' })
    const badSizeNode = allNodesWithName(badSizeComposed.body, 'size')[0]
    expect(badSizeNode.type).toBe('button-group-select')
    expect(badSizeNode.size).toBeUndefined()
  })
})

describe('label explicit reference placement in button layout', () => {
  it('places contract label once at the first slot of 基本 via explicit ref without entering 其他属性, and recomposes idempotently', () => {
    const body = panelBodyForType('button')!
    const tabs = panelTabDescriptorsForBody(body)
    const propsTab = tabs.find((item) => item.id === 'properties')!.tab
    const groups = propsTab.body as SchemaObject[]
    const basic = groups.find((group) => group.__editorId === 'basic')!
    const first = (basic.body as SchemaObject[])[0]
    expect(first).toMatchObject({
      type: 'input-text',
      name: 'label',
      label: '按钮文案',
      __editorLabelKey: 'Action.property.label',
      __editorKeepEmptyString: true,
    })
    expect(allNodesWithName(body, 'label')).toHaveLength(1)
    const other = groups.find((group) => group.__editorId === 'other-properties')!
    expectButtonOtherProperties(other)

    const recomposed = composePropertyContractPanel(body, resolveEditorProperties({ type: 'button' }).properties, {
      type: 'button',
    })
    expect(allNodesWithName(recomposed.body, 'label')).toHaveLength(1)
    const reGroups = ((recomposed.body[0].tabs as SchemaObject[]).find((tab) => tab.__editorId === 'properties')!)
      .body as SchemaObject[]
    const reOther = reGroups.find((group) => group.__editorId === 'other-properties')!
    expectButtonOtherProperties(reOther)
  })

})

describe('level contract placement and activeLevel derived options in button layout', () => {
  it('places contract level once at first slot of appearance 基本 and derives activeLevel options from level contract', () => {
    const body = panelBodyForType('button')!
    const tabs = panelTabDescriptorsForBody(body)
    const appearance = tabs.find((item) => item.id === 'appearance')!.tab
    const groups = appearance.body as SchemaObject[]
    const levelOwner = groups.find((group) =>
      (group.body as SchemaObject[] | undefined)?.some((node) => node.name === 'level'),
    )!
    expect(levelOwner).toBeTruthy()
    expect(levelOwner.title).toBe('基本')
    const bodyNames = (levelOwner.body as SchemaObject[]).map((node) => node.name)
    expect(bodyNames.slice(0, 3)).toEqual(['level', 'activeLevel', 'size'])

    const levelNode = (levelOwner.body as SchemaObject[])[0]
    const activeLevelNode = (levelOwner.body as SchemaObject[])[1]
    const expectedValues = ['default', 'link', 'primary', 'light', 'dark', 'info', 'success', 'warning', 'danger', 'secondary', 'enhance']
    expect(levelNode).toMatchObject({
      type: 'select',
      name: 'level',
      label: '样式',
      clearable: false,
      __editorLabelKey: 'Action.property.level',
      __editorContractField: 'level',
    })
    expect(levelNode.options.map((option: { value: string }) => option.value)).toEqual(expectedValues)
    expect(activeLevelNode).toMatchObject({
      type: 'select',
      name: 'activeLevel',
      label: '高亮样式',
      clearable: false,
      visibleOn: 'this.active',
    })
    expect(activeLevelNode.options.map((option: { value: string }) => option.value)).toEqual(expectedValues)
    expect(activeLevelNode.options.map((option: { __editorLabelKey: string }) => option.__editorLabelKey)).toEqual(
      levelNode.options.map((option: { __editorLabelKey: string }) => option.__editorLabelKey),
    )

    expect(allNodesWithName(body, 'level')).toHaveLength(1)
    expect(allNodesWithName(body, 'activeLevel')).toHaveLength(1)
    const propsTab = tabs.find((item) => item.id === 'properties')!.tab
    expect(allNodesWithName(propsTab, 'level')).toHaveLength(0)
    const otherGroup = (propsTab.body as SchemaObject[]).find((group) => group.__editorId === 'other-properties')!
    expectButtonOtherProperties(otherGroup)
  })

  it('places size explicit ref with button-group-select display prefs once and keeps label/level refs once and collects remaining unreferenced properties in 其他属性', () => {
    const body = panelBodyForType('button')!
    const tabs = panelTabDescriptorsForBody(body)
    const appearance = tabs.find((item) => item.id === 'appearance')!.tab
    const groups = appearance.body as SchemaObject[]
    const levelOwner = groups.find((group) =>
      (group.body as SchemaObject[] | undefined)?.some((node) => node.name === 'level'),
    )!
    const bodyNames = (levelOwner.body as SchemaObject[]).map((node) => node.name)
    expect(bodyNames.slice(0, 3)).toEqual(['level', 'activeLevel', 'size'])

    const sizeNode = (levelOwner.body as SchemaObject[])[2]
    expect(sizeNode).toMatchObject({
      type: 'button-group-select',
      name: 'size',
      label: '尺寸',
      size: 'xs',
      __editorLabelKey: 'Action.property.size',
      __editorContractField: 'size',
    })
    expect(sizeNode.options.map((option: { label: string; value: string }) => [option.label, option.value])).toEqual([
      ['极小', 'xs'],
      ['小', 'sm'],
      ['中', 'md'],
      ['大', 'lg'],
    ])
    expect(sizeNode.value).toBeUndefined()

    for (const name of ['label', 'level', 'size', 'activeLevel']) {
      expect(allNodesWithName(body, name), `${name} count`).toHaveLength(1)
    }
    const propsTab = tabs.find((item) => item.id === 'properties')!.tab
    expect(allNodesWithName(propsTab, 'size')).toHaveLength(0)
    const otherGroup = (propsTab.body as SchemaObject[]).find((group) => group.__editorId === 'other-properties')!
    expectButtonOtherProperties(otherGroup)

    const baseBody = panelBodyForType('button', { composeContractProperties: false })!
    const refs = (function collect(nodes: SchemaObject[]): SchemaObject[] {
      return nodes.reduce<SchemaObject[]>((acc, item) => {
        if (item.type === CONTRACT_PROPERTY_REF_TYPE && item.name === 'size') acc.push(item)
        if (Array.isArray(item.body)) acc.push(...collect(item.body as SchemaObject[]))
        if (Array.isArray(item.tabs)) acc.push(...collect(item.tabs as SchemaObject[]))
        return acc
      }, [])
    })(baseBody)
    expect(refs).toHaveLength(1)
    expect(refs[0]).toMatchObject({ control: 'button-group-select', size: 'xs' })
    expect(refs[0].options).toBeUndefined()
  })
})

describe('contract panel refs under disabled or host-overridden properties', () => {
  it('skips explicit refs without throwing when contract capability is disabled (enabled:false), while enabled layouts still guard typos', () => {
    const layout = [
      {
        type: 'tabs',
        tabs: [{ __editorId: 'properties', title: '属性', body: [{ type: CONTRACT_PROPERTY_REF_TYPE, name: 'label' }] }],
      },
    ]
    const disabled = composePropertyContractPanel(layout, [], { type: 'button', enabled: false })
    expect(allNodesWithName(disabled.body, 'label')).toHaveLength(0)
    expect(disabled.consumed).toEqual([])
  })

  it('re-resolves layout explicit refs against host [] takeover from pristine base layout instead of stale pre-composed controls', () => {
    class HostEmptyPropsOnlyPlugin extends BasePlugin {
      rendererName = 'button'
      properties: readonly ComponentPropertyContract[] = []
    }
    const manager = new EditorManager(
      { autoFocus: true, plugins: [HostEmptyPropsOnlyPlugin] },
      { type: 'button', label: 'B' },
    )
    const panel = manager.state.panels.find((item) => item.key === 'config')!
    expect(allNodesWithName(panel.body, 'block')).toHaveLength(0)
    expect(allNodesWithName(panel.body, 'label')).toHaveLength(0)
    expect(allNodesWithName(panel.body, 'icon')).toHaveLength(0)
    expect(allNodesWithName(panel.body, 'activeLevel')).toHaveLength(0)
  })
})

describe('unsupported and custom contract fields collected as readonly items in 其他属性', () => {
  const mixedLayout: SchemaObject[] = [
    {
      type: 'tabs',
      tabs: [
        {
          __editorId: 'properties',
          title: '属性',
          body: [
            { type: 'collapse', __editorId: 'basic', title: '基本', body: [{ type: 'input-text', name: 'label', label: '手写文案' }] },
            { type: 'collapse', __editorId: 'state', title: '状态', body: [] },
          ],
        },
      ],
    },
  ]
  const mixedProps: ComponentPropertyContract[] = [
    { name: 'label', labelKey: 'L.label', valueType: 'string', edit: 'auto' },
    { name: 'autoFlag', labelKey: 'L.autoFlag', valueType: 'boolean', edit: 'auto' },
    { name: 'customObj', labelKey: 'L.customObj', valueType: 'object', edit: 'custom' },
    { name: 'roStr', labelKey: 'L.roStr', valueType: 'string', edit: 'readonly' },
    { name: 'autoArr', labelKey: 'L.autoArr', valueType: 'array', edit: 'auto' },
    { name: 'autoNum', labelKey: 'L.autoNum', valueType: 'number', edit: 'auto' },
    {
      name: 'futureSem',
      labelKey: 'L.futureSem',
      valueType: 'color-token' as ComponentPropertyContract['valueType'],
      edit: 'auto',
    },
    { name: 'excludedCustom', labelKey: 'L.excludedCustom', valueType: 'string', edit: 'custom' },
    { name: 'style.deep', labelKey: 'L.deep', valueType: 'object', edit: 'custom' },
  ]
  const translate = (key: string) => `译:${key}`
  const fieldKey = (node: SchemaObject) => String(node.name || node.fieldName || '')

  it('auto-collects unplaced custom/readonly/unsupported fields once as non-field readonly nodes with translated labelKey and keeps exclusions/empty-group/autoCollect/enabled rules', () => {
    const opts = { type: 'button', translate, exclude: ['excludedCustom'] }
    const result = composePropertyContractPanel(mixedLayout, mixedProps, opts)
    expect(result.diagnostics).toEqual([])

    const tabs = result.body[0].tabs as SchemaObject[]
    const propsTab = tabs[0]
    const tabBody = propsTab.body as SchemaObject[]
    const groups = tabBody.filter((group) => group.__editorId === 'other-properties')
    expect(groups).toHaveLength(1)
    expect(tabBody.indexOf(groups[0])).toBeLessThan(tabBody.findIndex((g) => g.__editorId === 'state'))
    expect(groups[0].title).toBe('其他属性')

    const entries = groups[0].body as SchemaObject[]
    expect(entries.map(fieldKey)).toEqual(['autoFlag', 'customObj', 'roStr', 'autoArr', 'autoNum', 'futureSem'])
    expect(entries[4]).toMatchObject({ type: 'input-number', name: 'autoNum', clearValueOnEmpty: true })
    const readonlyEntries = entries.filter((node) => node.type === 'contract-property-readonly')
    expect(readonlyEntries.map(fieldKey)).toEqual(['customObj', 'roStr', 'autoArr', 'futureSem'])
    for (const node of readonlyEntries) {
      expect(node.panelCustomControl).toBe(true)
      expect('name' in node).toBe(false)
      expect(node.__editorContractField).toBe(fieldKey(node))
      expect(node.__editorLabelKey).toMatch(/^L\./)
      expect(node.label).toBe(`译:${node.__editorLabelKey}`)
      expect(typeof node.reason).toBe('string')
      expect(isPanelFieldNode(node)).toBe(false)
    }

    const recomposed = composePropertyContractPanel(result.body, mixedProps, opts)
    const reOther = ((recomposed.body[0].tabs as SchemaObject[])[0].body as SchemaObject[]).filter(
      (group) => group.__editorId === 'other-properties',
    )
    expect(reOther).toHaveLength(1)
    expect((reOther[0].body as SchemaObject[]).map(fieldKey)).toEqual(entries.map(fieldKey))

    const onlyCustom: ComponentPropertyContract[] = [
      { name: 'onlyCustom', labelKey: 'L.onlyCustom', valueType: 'string', edit: 'custom' },
    ]
    const excludedOnly = composePropertyContractPanel(mixedLayout, onlyCustom, {
      type: 'button',
      exclude: ['onlyCustom'],
    })
    expect(groupTitles((excludedOnly.body[0].tabs as SchemaObject[])[0])).not.toContain('其他属性')

    const autoOff = composePropertyContractPanel(mixedLayout, onlyCustom, { type: 'button', autoCollect: false })
    expect(groupTitles((autoOff.body[0].tabs as SchemaObject[])[0])).not.toContain('其他属性')

    const disabledPanel = composePropertyContractPanel(mixedLayout, onlyCustom, { type: 'button', enabled: false })
    expect(groupTitles((disabledPanel.body[0].tabs as SchemaObject[])[0])).not.toContain('其他属性')
  })

  it('routes unrepresentable current values of auto fields to readonly without stringifying objects and keeps representable false/unknown enum writable in compose and Manager panels', () => {
    const valueLayout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [{ __editorId: 'properties', title: '属性', body: [{ type: 'collapse', __editorId: 'basic', title: '基本', body: [] }] }],
      },
    ]
    const valueProps: ComponentPropertyContract[] = [
      { name: 'switchField', labelKey: 'V.switchField', valueType: 'boolean', edit: 'auto' },
      { name: 'textObj', labelKey: 'V.textObj', valueType: 'string', edit: 'auto' },
      { name: 'numOnText', labelKey: 'V.numOnText', valueType: 'string', edit: 'auto' },
      { name: 'keepBool', labelKey: 'V.keepBool', valueType: 'boolean', edit: 'auto' },
      { name: 'label', labelKey: 'V.label', valueType: 'string', accepts: [false], edit: 'auto' },
      {
        name: 'level',
        labelKey: 'V.level',
        valueType: 'string',
        edit: 'auto',
        options: [{ labelKey: 'V.optA', value: 'a' }],
      },
    ]
    const currentSchema: SchemaObject = {
      type: 'probe-value',
      switchField: 'yes',
      textObj: { raw: { inner: 'KEEP-RAW-77' } },
      numOnText: 42,
      keepBool: false,
      label: false,
      level: 'legacy-unknown',
    }
    const composed = composePropertyContractPanel(valueLayout, valueProps, {
      type: 'probe-value',
      schema: currentSchema,
    })
    const otherGroup = ((composed.body[0].tabs as SchemaObject[])[0].body as SchemaObject[]).find(
      (group) => group.__editorId === 'other-properties',
    )!
    const body = otherGroup.body as SchemaObject[]
    expect(body.map(fieldKey)).toEqual(['switchField', 'textObj', 'numOnText', 'keepBool', 'label', 'level'])
    for (const key of ['switchField', 'textObj', 'numOnText']) {
      const node = body.find((item) => fieldKey(item) === key)!
      expect(node.type).toBe('contract-property-readonly')
      expect('name' in node).toBe(false)
    }
    expect(JSON.stringify(otherGroup)).not.toContain('KEEP-RAW-77')

    expect(body[3]).toMatchObject({ type: 'switch', name: 'keepBool' })
    expect(body[4]).toMatchObject({ type: 'input-text', name: 'label' })
    expect(body[5]).toMatchObject({ type: 'select', name: 'level' })

    const noSchema = composePropertyContractPanel(valueLayout, valueProps, { type: 'probe-value' })
    const noSchemaOther = ((noSchema.body[0].tabs as SchemaObject[])[0].body as SchemaObject[]).find(
      (group) => group.__editorId === 'other-properties',
    )!
    expect((noSchemaOther.body as SchemaObject[]).map((node) => node.name)).toEqual(valueProps.map((p) => p.name))

    class ProbeValueButtonPlugin extends BasePlugin {
      rendererName = 'button'
      properties: readonly ComponentPropertyContract[] = valueProps
    }
    const manager = new EditorManager(
      { autoFocus: true, plugins: [ProbeValueButtonPlugin] },
      { ...currentSchema, type: 'button' },
    )
    expect(manager.getPluginProperties('button')?.map((item) => item.name)).toEqual(valueProps.map((p) => p.name))
    expect(manager.value.textObj).toEqual({ raw: { inner: 'KEEP-RAW-77' } })
    const panel = manager.state.panels.find((item) => item.key === 'config')!
    const managerFields: SchemaObject[] = []
    const walk = (nodes: unknown) => {
      if (!Array.isArray(nodes)) return
      for (const item of nodes as SchemaObject[]) {
        managerFields.push(item)
        walk(item.body)
        if (Array.isArray(item.tabs)) {
          for (const tab of item.tabs as SchemaObject[]) walk(tab.body)
        }
      }
    }
    walk(panel.body)
    const textObjNodes = managerFields.filter((node) => node.fieldName === 'textObj' || node.name === 'textObj')
    expect(textObjNodes).toHaveLength(1)
    expect(textObjNodes[0].type).toBe('contract-property-readonly')
  })
})
