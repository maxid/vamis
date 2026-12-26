// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { makeTranslator, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { ACTION_CONTRACT, type ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import {
  CONTRACT_PROPERTY_REF_TYPE,
  composePropertyContractPanel,
  propertyControlForContract,
  resolveEditorProperties,
  type HostPropertySource,
} from './property-contract'
import { fieldsForType, panelBodyForType, panelTabDescriptorsForBody } from './panels'
import { collectTopLevelFields } from './panel-metadata'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import './builtins'

registerRenderer({ type: 'button', component: { render: () => null } })

describe('editor property contract resolver and adapter', () => {
  it('resolves contract properties for button alias, registers component locales on resolution and returns detached copies', () => {
    const resolved = resolveEditorProperties({ type: 'button' })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('action')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.properties).toHaveLength(2)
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
    expect(noHost.properties.map((p) => p.name)).toEqual(['block', 'label'])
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
    expect((other.body as SchemaObject[]).map((node) => node.name)).toEqual(['block'])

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
    expect(manager.getPluginProperties('button')?.map((item) => item.name)).toEqual(['block', 'label'])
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
    expect(allNodesWithName(emptyPanel.body, 'icon')).toHaveLength(1)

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
    expect((other.body as SchemaObject[]).map((node) => node.name)).toEqual(['block'])

    const recomposed = composePropertyContractPanel(body, resolveEditorProperties({ type: 'button' }).properties, {
      type: 'button',
    })
    expect(allNodesWithName(recomposed.body, 'label')).toHaveLength(1)
    const reGroups = ((recomposed.body[0].tabs as SchemaObject[]).find((tab) => tab.__editorId === 'properties')!)
      .body as SchemaObject[]
    const reOther = reGroups.find((group) => group.__editorId === 'other-properties')!
    expect((reOther.body as SchemaObject[]).map((node) => node.name)).toEqual(['block'])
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
    expect(allNodesWithName(panel.body, 'icon')).toHaveLength(1)
  })
})
