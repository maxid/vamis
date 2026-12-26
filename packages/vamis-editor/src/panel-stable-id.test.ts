// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { panelBodyForType, panelTabTitlesForBody, panelTabDescriptorsForBody, formPanelBody, crudPanelBody } from './panels'
import { panelFor } from './builtins'
import { buildFallbackPanelBody } from './fallback-plugin'
import { collectTopLevelFields, dedicatedPanelTypes, group as createGroup, withCommonPropertyGroups } from './panel-metadata'
import type { PropField } from './panels'

function replaceAllTitlesWithEnglishOnlyCopy(nodes: unknown): unknown {
  let seq = 0
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(visit)
    if (!value || typeof value !== 'object') return value
    const source = value as SchemaObject
    const next: SchemaObject = { ...source }
    if (typeof next.title === 'string') next.title = `EnglishTitle${++seq}`
    for (const key of ['body', 'tabs', 'items'] as const) {
      if (Array.isArray(next[key])) next[key] = visit(next[key])
    }
    return next
  }
  return visit(nodes)
}

function fieldNamesOf(node: SchemaObject): string[] {
  if (Array.isArray(node.body)) {
    return (node.body as SchemaObject[]).flatMap(fieldNamesOf)
  }
  return typeof node.name === 'string' && node.name ? [node.name] : []
}

describe('panel stable internal IDs', () => {
  it('assigns stable tab IDs on built-in panels and exposes descriptors with title fallback for legacy bodies', () => {
    const normal = panelBodyForType('input-text')!
    const normalTabs = normal[0].tabs as SchemaObject[]
    expect(normalTabs.map((tab) => tab.__editorId)).toEqual(['properties', 'appearance', 'events'])
    expect(normalTabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
    const normalDescriptors = panelTabDescriptorsForBody(normal)
    expect(normalDescriptors.map((item) => item.id)).toEqual(['properties', 'appearance', 'events'])
    expect(normalDescriptors.map((item) => item.title)).toEqual(['属性', '外观', '事件'])
    expect(normalDescriptors[0].tab).toBe(normalTabs[0])
    expect(panelTabTitlesForBody(normal)).toEqual(['属性', '外观', '事件'])

    expect((formPanelBody()[0].tabs as SchemaObject[]).map((tab) => tab.__editorId)).toEqual([
      'properties',
      'appearance',
      'events',
    ])

    const crud = crudPanelBody()
    expect((crud[0].tabs as SchemaObject[]).map((tab) => tab.__editorId)).toEqual([
      'general',
      'api',
      'appearance',
      'events',
      'other',
    ])
    expect(panelTabTitlesForBody(crud)).toEqual(['常规', '接口', '外观', '事件', '其他'])

    const builtinsPanel = panelFor('page')
    expect(panelTabDescriptorsForBody(builtinsPanel).map((item) => item.id)).toEqual([
      'properties',
      'appearance',
      'events',
    ])

    const fallback = buildFallbackPanelBody('custom-x', { title: 'T' })
    expect(panelTabDescriptorsForBody(fallback).map((item) => item.id)).toEqual([
      'properties',
      'appearance',
      'events',
    ])

    const legacyBody: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          { title: '属性', body: [{ type: 'input-text', name: 'title' }] },
          { title: '外观', body: [] },
          { title: '定制配置', body: [] },
        ],
      },
    ]
    const legacyDescriptors = panelTabDescriptorsForBody(legacyBody)
    expect(legacyDescriptors.map((item) => [item.id, item.title])).toEqual([
      ['属性', '属性'],
      ['外观', '外观'],
      ['定制配置', '定制配置'],
    ])
    expect(panelTabTitlesForBody(legacyBody)).toEqual(['属性', '外观', '定制配置'])

    const withoutTabs = panelTabDescriptorsForBody([{ type: 'event-editor', name: 'onEvent' }])
    expect(withoutTabs.map((item) => [item.id, item.title])).toEqual([
      ['properties', '属性'],
      ['appearance', '外观'],
      ['events', '事件'],
    ])
  })

  it('tags group IDs and resolves common groups and top-level fields by ID before title with legacy fallback', () => {
    const allBuiltInPanels = dedicatedPanelTypes().map((type) => panelBodyForType(type)!).filter(Boolean)
    for (const panel of [...allBuiltInPanels, panelFor('page'), buildFallbackPanelBody('x-y', { title: 'T' })]) {
      const walkGroups = (value: unknown) => {
        if (!Array.isArray(value)) return
        const collapseIds: string[] = []
        for (const node of value as SchemaObject[]) {
          if (node.type === 'collapse') {
            expect(typeof node.__editorId === 'string' && node.__editorId.length > 0).toBe(true)
            collapseIds.push(String(node.__editorId))
          }
          walkGroups(node.body)
          walkGroups(node.tabs)
        }
        expect(new Set(collapseIds).size).toBe(collapseIds.length)
      }
      walkGroups(panel)
    }

    const zhInput = panelBodyForType('input-text')!
    const zhPropTab = (zhInput[0].tabs as SchemaObject[])[0]
    expect((zhPropTab.body as SchemaObject[]).map((group) => group.title)).toEqual([
      '基本',
      '输入设置',
      '长度与样式',
      '其他属性',
      '状态',
      '校验',
    ])
    expect((zhPropTab.body as SchemaObject[]).map((group) => group.__editorId).slice(0, 1)).toEqual(['basic'])
    expect((zhPropTab.body as SchemaObject[]).some((group) => group.__editorId === 'state')).toBe(true)
    expect((zhPropTab.body as SchemaObject[]).some((group) => group.__editorId === 'validation')).toBe(true)

    const zhRebuilt = withCommonPropertyGroups('input-text', zhInput)
    const zhRebuiltPropTab = (zhRebuilt[0].tabs as SchemaObject[])[0]
    expect((zhRebuiltPropTab.body as SchemaObject[]).map((group) => group.title)).toEqual([
      '基本',
      '输入设置',
      '长度与样式',
      '其他属性',
      '状态',
      '校验',
    ])

    const enCopy = replaceAllTitlesWithEnglishOnlyCopy(zhInput) as SchemaObject[]
    const enAssembled = withCommonPropertyGroups('input-text', enCopy)
    const enPropTab = (enAssembled[0].tabs as SchemaObject[]).find((tab) => tab.__editorId === 'properties')!
    expect(enPropTab).toBeTruthy()
    expect(String(enPropTab.title)).toMatch(/^EnglishTitle/)
    const enGroups = enPropTab.body as SchemaObject[]
    expect(enGroups.filter((group) => group.__editorId === 'state')).toHaveLength(1)
    expect(enGroups.filter((group) => group.__editorId === 'validation')).toHaveLength(1)
    const allPropNames = fieldNamesOf({ type: 'collapse', body: enGroups })
    for (const name of ['name', 'label', 'visible', 'visibleOn', 'disabled', 'required', 'validateApi', 'validateOnChange', 'labelRemark', 'remark']) {
      expect(allPropNames.filter((item) => item === name), name).toHaveLength(1)
    }

    const enExtracted: PropField[] = []
    collectTopLevelFields(enAssembled, enExtracted, new Set())
    const enKeys = enExtracted.map((field) => field.key)
    expect(enKeys).toContain('name')
    expect(enKeys).toContain('label')
    expect(enKeys).toContain('required')
    expect(enKeys).toContain('visible')
    expect(enKeys).toContain('validateApi')
    expect(enKeys).not.toContain('className')
    expect(enKeys).not.toContain('onEvent')

    const legacyBody: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          {
            title: '属性',
            body: [
              {
                type: 'collapse',
                title: '基本',
                body: [
                  { type: 'input-text', name: 'label', label: '标题' },
                  { type: 'switch', name: 'visible', label: '显示' },
                ],
              },
            ],
          },
          { title: '外观', body: [{ type: 'collapse', title: '样式', body: [{ type: 'input-text', name: 'className' }] }] },
        ],
      },
    ]
    const legacyAssembled = withCommonPropertyGroups('input-text', legacyBody)
    const legacyPropBody = (legacyAssembled[0].tabs as SchemaObject[])[0].body as SchemaObject[]
    expect(legacyPropBody.map((group) => group.title)).toEqual(['基本', '状态', '校验'])
    expect(fieldNamesOf({ type: 'collapse', body: legacyPropBody }).filter((name) => name === 'remark')).toHaveLength(1)
    const legacyFields: PropField[] = []
    collectTopLevelFields(legacyBody, legacyFields, new Set())
    expect(legacyFields.map((field) => field.key)).toEqual(['label', 'visible'])
  })

  it('keeps group __editorId independent of body prepend/reorder while unique per semantic group', () => {
    const baseBody: SchemaObject[] = [
      { type: 'input-text', name: 'title', label: '标题' },
      { type: 'switch', name: 'visible', label: '显示' },
    ]
    const prependedBody: SchemaObject[] = [
      { type: 'switch', name: 'brandNewTopField', label: '新增顶部字段' },
      ...baseBody.map((field) => ({ ...field })),
    ]
    const reorderedBody: SchemaObject[] = [baseBody[1], baseBody[0]].map((field) => ({ ...field }))

    const plainBase = createGroup('自定义配置', baseBody)
    expect(createGroup('自定义配置', prependedBody).__editorId).toBe(plainBase.__editorId)
    expect(createGroup('自定义配置', reorderedBody).__editorId).toBe(plainBase.__editorId)

    const explicitBase = createGroup('自定义配置', baseBody, 'semantic-custom-group')
    expect(createGroup('自定义配置', prependedBody, 'semantic-custom-group').__editorId).toBe(explicitBase.__editorId)
    expect(explicitBase.__editorId).toBe('semantic-custom-group')

    expect(createGroup('基本', prependedBody).__editorId).toBe('basic')
    expect(createGroup('状态', prependedBody).__editorId).toBe('state')
    expect(createGroup('校验', prependedBody).__editorId).toBe('validation')

    const sameTitleA = createGroup('自定义样式', baseBody, 'appearance-custom-css')
    const sameTitleB = createGroup('自定义样式', reorderedBody, 'appearance-selector-css')
    expect(sameTitleA.__editorId).not.toBe(sameTitleB.__editorId)
    expect(sameTitleA.title).toBe('自定义样式')
    expect(sameTitleB.title).toBe('自定义样式')

    for (const type of dedicatedPanelTypes()) {
      const body = panelBodyForType(type) || []
      const assertUniqueSiblings = (nodes: unknown) => {
        if (!Array.isArray(nodes)) return
        const ids: string[] = []
        for (const node of nodes as SchemaObject[]) {
          if (node && typeof node === 'object' && node.type === 'collapse') ids.push(String(node.__editorId || ''))
          if (node && typeof node === 'object') {
            assertUniqueSiblings(node.body)
            assertUniqueSiblings(node.tabs)
          }
        }
        expect(new Set(ids).size, `${type} duplicate sibling group IDs: ${ids.join(',')}`).toBe(ids.length)
      }
      assertUniqueSiblings(body)
    }
  })
})
