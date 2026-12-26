import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import type { ComponentStyleContract } from '@maxid-open/vamis/contracts'

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  const widgetStyles: ComponentStyleContract[] = [
    {
      className: 'contractRegion',
      labelKey: 'Widget.style.region',
      states: ['default'],
      capabilities: ['font'],
      selectors: [{ labelKey: 'Widget.style.region.sel', selector: '.widget-inner' }],
    },
  ]
  return {
    ...actual,
    getComponentContract: (type: string) => {
      const key = type.toLowerCase()
      if (key === 'widget-alias') {
        return {
          status: 'found' as const,
          requestedType: type,
          canonicalType: 'widget-main',
          contract: { protocol: 1 as const, type: 'widget-main', styles: widgetStyles },
        }
      }
      if (key === 'widget-main') {
        return {
          status: 'found' as const,
          requestedType: type,
          canonicalType: 'widget-main',
          contract: { protocol: 1 as const, type: 'widget-main', styles: widgetStyles },
        }
      }
      if (key === 'bad-style-contract') {
        return {
          status: 'unsupported' as const,
          requestedType: type,
          canonicalType: 'widget-main',
          diagnostics: [
            { type, path: 'contract.styles[0].capabilities', reason: 'Unsupported style capability value "layout"' },
          ],
        }
      }
      return actual.getComponentContract(type)
    },
    getComponentContractLocales: (type: string) => {
      if (type.toLowerCase() === 'widget-main' || type.toLowerCase() === 'widget-alias') {
        return {
          status: 'found' as const,
          requestedType: type,
          canonicalType: 'widget-main',
          locales: {
            'zh-CN': { 'Widget.style.region': '部件区域', 'Widget.style.region.sel': '部件内部' },
            'en-US': { 'Widget.style.region': 'Widget Region', 'Widget.style.region.sel': 'Widget Inner' },
          },
        }
      }
      return actual.getComponentContractLocales(type)
    },
  }
})

import { CONTRACT_STYLE_REF_TYPE, composeStyleContractPanel, hasContractStyleReferences, localizeStyleContractPanel, resolveEditorStyles } from './style-contract'

describe('resolveEditorStyles', () => {
  it('prioritizes requested host styles (array/function/explicit []) over canonical host, clones deeply and supports schema callback', () => {
    const requestedStyles: ComponentStyleContract[] = [
      {
        className: 'hostBox',
        labelKey: 'Host.box',
        states: ['default', 'hover'],
        capabilities: ['background', 'margin'],
        selectors: [{ labelKey: 'Host.box.root', selector: '.host-box', isRoot: true }],
      },
    ]
    const canonicalFn = vi.fn(() => [
      { className: 'canonicalBox', labelKey: 'Canonical.box' },
    ])
    const hostMap: Record<string, unknown> = {
      'widget-alias': (schema: SchemaObject) => {
        expect(schema.customFlag).toBe('from-schema')
        return requestedStyles
      },
      'widget-main': canonicalFn,
    }
    const resolved = resolveEditorStyles({
      type: 'widget-alias',
      schema: { type: 'widget-alias', customFlag: 'from-schema' },
      getHostStyles: (type) => hostMap[type] as never,
    })
    expect(resolved.source).toBe('host')
    expect(resolved.styles.map((item) => item.className)).toEqual(['hostBox'])
    expect(canonicalFn).not.toHaveBeenCalled()

    const returned = resolved.styles[0]
    returned.states && (returned.states as string[]).push('disabled')
    ;(returned.capabilities as string[]).push('shadow')
    returned.selectors![0].labelKey = 'MUTATED'
    expect(requestedStyles[0].states).toEqual(['default', 'hover'])
    expect(requestedStyles[0].capabilities).toEqual(['background', 'margin'])
    expect(requestedStyles[0].selectors![0].labelKey).toBe('Host.box.root')

    const explicitEmpty = resolveEditorStyles({
      type: 'widget-alias',
      schema: { type: 'widget-alias' },
      getHostStyles: (type) => (type === 'widget-alias' ? [] : hostMap[type] as never),
    })
    expect(explicitEmpty).toMatchObject({ source: 'host', styles: [], diagnostics: [] })
    expect(canonicalFn).not.toHaveBeenCalled()
  })

  it('falls back to canonical host styles for non-hardcoded canonical types and absent returns none', () => {
    const canonicalFn = vi.fn(() => [
      { className: 'canonicalBox', labelKey: 'Canonical.box' },
    ])
    const resolved = resolveEditorStyles({
      type: 'widget-alias',
      getHostStyles: (type) => (type === 'widget-main' ? canonicalFn : undefined),
    })
    expect(resolved).toMatchObject({ source: 'host', canonicalType: 'widget-main', diagnostics: [] })
    expect(resolved.styles.map((item) => item.className)).toEqual(['canonicalBox'])
    expect(canonicalFn).toHaveBeenCalledTimes(1)

    const absent = resolveEditorStyles({ type: 'no-style-contract-xyz', getHostStyles: () => undefined })
    expect(absent).toEqual({ source: 'none', styles: [], diagnostics: [] })
  })

  it('uses builtin contract styles with deep-cloned arrays and registers component locale packs via shared mechanism', () => {
    const resolved = resolveEditorStyles({ type: 'widget-main' })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('widget-main')
    expect(resolved.styles.map((item) => item.className)).toEqual(['contractRegion'])
    expect(makeTranslator('zh-CN')('Widget.style.region')).toBe('部件区域')
    expect(makeTranslator('en-US')('Widget.style.region')).toBe('Widget Region')
    expect(makeTranslator('en-US')('Widget.style.region.sel')).toBe('Widget Inner')

    const first = resolved.styles[0]
    ;(first.states as string[])[0] = 'hover'
    ;(first.capabilities as string[])[0] = 'shadow'
    first.selectors![0].selector = '.mutated'
    const second = resolveEditorStyles({ type: 'widget-main' }).styles[0]
    expect(second.states).toEqual(['default'])
    expect(second.capabilities).toEqual(['font'])
    expect(second.selectors).toEqual([{ labelKey: 'Widget.style.region.sel', selector: '.widget-inner' }])
  })

  it('returns empty styles and diagnostics for unsupported contracts without throwing', () => {
    const unsupported = resolveEditorStyles({
      type: 'bad-style-contract',
      getHostStyles: () => undefined,
    })
    expect(unsupported.source).toBe('unsupported')
    expect(unsupported.styles).toEqual([])
    expect(unsupported.diagnostics).toEqual([
      expect.objectContaining({ type: 'bad-style-contract', path: 'contract.styles[0].capabilities' }),
    ])
    if (unsupported.diagnostics[0]) unsupported.diagnostics[0].reason = 'MUTATED'
    expect(resolveEditorStyles({ type: 'bad-style-contract' }).diagnostics[0]?.reason).toContain('Unsupported style capability')
  })
})

function appearanceBodyOf(body: SchemaObject[]): SchemaObject[] {
  const tabsNode = body.find((node) => node.type === 'tabs')!
  const tabs = tabsNode.tabs as SchemaObject[]
  return (tabs.find((tab) => tab.__editorId === 'appearance' || (!tab.__editorId && tab.title === '外观'))!.body || []) as SchemaObject[]
}

function baseFieldsOf(group: SchemaObject): SchemaObject {
  return (group.body as SchemaObject[]).find((node) => node.type === 'theme-base-fields')!
}

describe('composeStyleContractPanel explicit references and builders', () => {
  it('builds explicit refs in place via themeBaseGroup/singleCssGroup mapping capabilities, states, extra and stable IDs without letting ref override contract', () => {
    const styles: ComponentStyleContract[] = [
      {
        className: 'className',
        labelKey: 'Style.base',
        states: ['default', 'hover'],
        capabilities: ['font', 'background', 'border', 'margin', 'radius', 'shadow'],
        selectors: [
          { labelKey: 'Style.sel.root', selector: '.root-btn', isRoot: true },
          { labelKey: 'Style.sel.text', selector: 'span' },
        ],
      },
      {
        className: 'paddingOnly',
        labelKey: 'Style.pad',
        capabilities: ['padding'],
      },
    ]
    const contractSnapshot = JSON.stringify(styles)
    const extraField = {
      type: 'select',
      name: 'themeCss.iconClassName.iconSize',
      label: '图标尺寸',
      options: [{ label: '12px', value: '12px' }],
    }
    const layout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          { __editorId: 'properties', title: '属性', body: [{ type: 'input-text', name: 'label' }] },
          {
            __editorId: 'appearance',
            title: '外观',
            body: [
              { type: 'collapse', __editorId: 'fixed', title: '固定', body: [] },
              {
                type: CONTRACT_STYLE_REF_TYPE,
                className: 'className',
                extra: [extraField],
                states: ['disabled'],
                capabilities: ['padding'],
                selectors: [{ labelKey: 'Fake', selector: '.fake' }],
                classname: 'wrongClassName',
              } as SchemaObject,
              { type: CONTRACT_STYLE_REF_TYPE, className: 'paddingOnly' },
            ],
          },
        ],
      },
    ]

    const composed = composeStyleContractPanel(layout, styles, {
      type: 'fixture-style',
      translate: (key) => `T(${key})`,
    })
    expect(composed.diagnostics).toEqual([])
    expect(composed.consumed).toEqual(['className', 'paddingOnly'])
    const appBody = appearanceBodyOf(composed.body)
    expect(appBody[0].__editorId).toBe('fixed')
    expect(appBody.filter((node) => node.type === CONTRACT_STYLE_REF_TYPE)).toHaveLength(0)

    const baseGroups = appBody.filter((node) => node.__editorStyleKind === 'base')
    expect(baseGroups).toHaveLength(2)
    const base = baseGroups[0]
    expect(base.title).toBe('T(Style.base)')
    expect(base.__editorId).toBe('contract-style:base:className')
    const fieldsNode = baseFieldsOf(base)
    expect(fieldsNode.__editorId).toBe('contract-style:fields:className')
    expect(fieldsNode.classname).toBe('className')
    expect((fieldsNode.stateOptions as Array<{ value: string }>).map((o) => o.value)).toEqual(['default', 'hover'])
    const configs = fieldsNode.fieldConfigs as Array<SchemaObject>
    expect(configs.map((c) => c.kind)).toEqual(['font', 'background', 'border', 'padding-and-margin', 'radius', 'boxShadow', 'custom'])
    const pmCfg = configs.find((c) => c.kind === 'padding-and-margin')!
    expect(pmCfg.hideMargin).toBe(false)
    expect(pmCfg.hidePadding).toBe(true)
    const extraCfg = configs[configs.length - 1]
    expect(extraCfg.customSchema).toMatchObject({ name: 'themeCss.iconClassName.iconSize', label: '图标尺寸' })

    const padOnlyBase = baseGroups[1]
    const padConfigs = baseFieldsOf(padOnlyBase).fieldConfigs as Array<SchemaObject>
    expect(padConfigs).toHaveLength(1)
    expect(padConfigs[0]).toMatchObject({ kind: 'padding-and-margin', hidePadding: false, hideMargin: true })
    expect(appBody.filter((node) => node.__editorStyleKind === 'css' && node.__editorStyleRegion === 'paddingOnly')).toHaveLength(0)

    const cssGroups = appBody.filter((node) => node.__editorStyleKind === 'css')
    expect(cssGroups).toHaveLength(1)
    expect(cssGroups[0].title).toBe('T(Editor.styleContract.customCss)')
    expect(cssGroups[0].__editorId).toBe('contract-style:css:className')
    const cssFields = cssGroups[0].body as SchemaObject[]
    expect(cssFields.map((f) => [f.name, f.selector])).toEqual([
      ['wrapperCustomStyle[root]', 'root'],
      ['wrapperCustomStyle[span]', 'span'],
    ])
    expect(cssFields.map((f) => f.label)).toEqual(['T(Style.sel.root)', 'T(Style.sel.text)'])
    expect(typeof cssFields[0].__editorId).toBe('string')
    expect(cssFields[0].__editorId).not.toBe(cssFields[1].__editorId)

    const idsOf = (nodes: SchemaObject[]): string[] =>
      nodes.flatMap((n) => [String(n.__editorId || ''), ...idsOf((n.body as SchemaObject[]) || []), ...((n.tabs as SchemaObject[]) || []).flatMap((t) => idsOf((t.body as SchemaObject[]) || []))])
    const enCopy = composeStyleContractPanel(layout, styles, { type: 'fixture-style', translate: (key) => `EN:${key}` })
    expect(idsOf(enCopy.body)).toEqual(idsOf(composed.body))
    expect(extraField.label).toBe('图标尺寸')
    expect(JSON.stringify(styles)).toBe(contractSnapshot)
  })
})

describe('composeStyleContractPanel autoCollect and appearance boundaries', () => {
  const autoStyles: ComponentStyleContract[] = [
    { className: 'first', labelKey: 'S.first', capabilities: ['font'] },
    { className: 'second', labelKey: 'S.second', capabilities: ['background'], selectors: [{ labelKey: 'S.second.sel', selector: '.sub' }] },
    { className: 'third', labelKey: 'S.third', capabilities: ['radius'] },
    { className: 'emptyRegion', labelKey: 'S.empty' },
  ]

  it('auto-places unreferenced styles in contract order into existing appearance tab without duplicates and honors exclude/autoCollect:false', () => {
    const layout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          { __editorId: 'properties', title: '属性', body: [] },
          {
            __editorId: 'appearance',
            title: '外观',
            body: [
              { type: 'collapse', __editorId: 'keep', title: '固定组', body: [] },
              { type: CONTRACT_STYLE_REF_TYPE, className: 'second' },
            ],
          },
        ],
      },
    ]
    const composed = composeStyleContractPanel(layout, autoStyles, { type: 'auto-fixture', exclude: ['third'], autoCollect: true })
    expect(composed.diagnostics).toEqual([])
    const app = appearanceBodyOf(composed.body)
    const baseOrder = app.filter((n) => n.__editorStyleKind === 'base').map((n) => n.__editorStyleRegion)
    expect(baseOrder).toEqual(['second', 'first'])
    expect(app.filter((n) => n.__editorStyleRegion === 'second' && n.__editorStyleKind === 'base')).toHaveLength(1)
    expect(app.some((n) => n.__editorStyleRegion === 'third')).toBe(false)
    expect(app.some((n) => n.__editorStyleRegion === 'emptyRegion')).toBe(false)
    const cssRegions = app.filter((n) => n.__editorStyleKind === 'css').map((n) => n.__editorStyleRegion)
    expect(cssRegions).toEqual(['second'])

    const noAuto = composeStyleContractPanel(layout, autoStyles, { type: 'auto-fixture', autoCollect: false })
    const noAutoApp = appearanceBodyOf(noAuto.body)
    expect(noAutoApp.filter((n) => n.__editorStyleRegion === 'second' && n.__editorStyleKind === 'base')).toHaveLength(1)
    expect(noAutoApp.some((n) => n.__editorStyleRegion === 'first')).toBe(false)
    expect(noAutoApp.some((n) => n.__editorStyleRegion === 'third')).toBe(false)

    const noAppearance: SchemaObject[] = [{ type: 'tabs', tabs: [{ __editorId: 'properties', title: '属性', body: [] }] }]
    const untouched = composeStyleContractPanel(noAppearance, autoStyles, { type: 'auto-fixture', autoCollect: true })
    expect(untouched.body).toEqual(noAppearance)

    const allEmpty = composeStyleContractPanel(noAppearance, [], { type: 'auto-fixture', autoCollect: true })
    expect(allEmpty.body).toEqual(noAppearance)
  })
})

describe('composeStyleContractPanel layout diagnostics and idempotency', () => {
  const walkNodes = (nodes: unknown): SchemaObject[] => {
    if (!Array.isArray(nodes)) return []
    return (nodes as SchemaObject[]).flatMap((n) => [n, ...walkNodes(n.body), ...((n.tabs as SchemaObject[]) || []).flatMap((t) => walkNodes(t.body))])
  }

  it('reports missing, duplicate and hand-written conflicts without duplicating controls, throws in strict mode and honors enabled:false', () => {
    const styles: ComponentStyleContract[] = [
      { className: 'dup', labelKey: 'S.dup', capabilities: ['font'] },
      { className: 'conflictBase', labelKey: 'S.cb', capabilities: ['background'] },
      {
        className: 'withCss',
        labelKey: 'S.css',
        capabilities: ['font'],
        selectors: [
          { labelKey: 'S.css.r', selector: '.r', isRoot: true },
          { labelKey: 'S.css.s', selector: 'span' },
        ],
      },
    ]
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
                __editorId: 'hw-base',
                title: '手写基础组',
                body: [{ type: 'theme-base-fields', classname: 'conflictBase', panelCustomControl: true, fieldConfigs: [] }],
              },
              {
                type: 'collapse',
                __editorId: 'hw-css',
                title: '手写CSS',
                body: [{ type: 'css-code-editor', name: 'wrapperCustomStyle[span]', panelCustomControl: true }],
              },
              { type: CONTRACT_STYLE_REF_TYPE, className: 'dup' },
              { type: CONTRACT_STYLE_REF_TYPE, className: 'dup' },
              { type: CONTRACT_STYLE_REF_TYPE, className: 'missingStyle' },
              { type: CONTRACT_STYLE_REF_TYPE, className: 'conflictBase' },
            ],
          },
        ],
      },
    ]

    const composed = composeStyleContractPanel(layout, styles, { type: 'diag-style', strict: false })
    const all = walkNodes(composed.body)
    const baseGroups = all.filter((n) => n.__editorStyleKind === 'base')
    expect(baseGroups.map((n) => n.__editorStyleRegion)).toEqual(['dup', 'withCss'])
    expect(all.filter((n) => n.type === 'theme-base-fields' && n.classname === 'conflictBase')).toHaveLength(1)
    expect(all.filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(1)
    expect(all.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(1)
    expect(all.some((n) => n.type === CONTRACT_STYLE_REF_TYPE)).toBe(false)

    const reasons = composed.diagnostics.map((d) => d.reason)
    expect(composed.diagnostics.every((d) => d.type === 'diag-style' && typeof d.path === 'string' && d.path.length > 0)).toBe(true)
    expect(reasons.some((r) => r.includes('missingStyle') && /Missing|missing/.test(r))).toBe(true)
    expect(reasons.some((r) => r.includes('dup') && /Duplicate|duplicate/.test(r))).toBe(true)
    expect(reasons.filter((r) => /hand-written/i.test(r))).toHaveLength(2)

    expect(() => composeStyleContractPanel(layout, styles, { type: 'diag-style', strict: true })).toThrow(/Invalid contract style layout/)
    const disabled = composeStyleContractPanel(
      [{ type: 'tabs', tabs: [{ __editorId: 'appearance', title: '外观', body: [{ type: CONTRACT_STYLE_REF_TYPE, className: 'dup' }] }] }],
      styles,
      { type: 'diag-style', enabled: false, autoCollect: true, strict: false },
    )
    expect(appearanceBodyOf(disabled.body)).toHaveLength(0)
  })
})

describe('style reference detection and recomposition', () => {
  it('detects nested contract-style refs and recomposes output idempotently including ref extra and updated contract styles', () => {
    const plain: SchemaObject[] = [{ type: 'tabs', tabs: [{ __editorId: 'appearance', title: '外观', body: [{ type: 'collapse', body: [] }] }] }]
    const withRef: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          { __editorId: 'properties', title: '属性', body: [{ type: 'collapse', body: [{ type: CONTRACT_STYLE_REF_TYPE, className: 'alpha' }] }] },
          { __editorId: 'appearance', title: '外观', body: [] },
        ],
      },
    ]
    expect(hasContractStyleReferences(plain)).toBe(false)
    expect(hasContractStyleReferences(withRef)).toBe(true)
    expect(hasContractStyleReferences(undefined)).toBe(false)

    const styles: ComponentStyleContract[] = [
      {
        className: 'alpha',
        labelKey: 'S.alpha',
        capabilities: ['font', 'margin'],
        selectors: [{ labelKey: 'S.alpha.sel', selector: 'span' }],
      },
      { className: 'beta', labelKey: 'S.beta', capabilities: ['background'] },
    ]
    const layout: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          { __editorId: 'properties', title: '属性', body: [] },
          {
            __editorId: 'appearance',
            title: '外观',
            body: [
              { type: CONTRACT_STYLE_REF_TYPE, className: 'alpha', extra: [{ type: 'select', name: 'themeCss.iconClassName.iconSize', label: '图标尺寸' }] },
            ],
          },
        ],
      },
    ]
    const opts = { type: 'recompose-style', autoCollect: true, strict: false, translate: (key: string) => `Z:${key}` }
    const once = composeStyleContractPanel(layout, styles, opts)
    const twice = composeStyleContractPanel(once.body, styles, opts)
    expect(twice.diagnostics).toEqual([])
    expect(twice.consumed).toEqual(once.consumed)
    expect(twice.body).toEqual(once.body)

    const updatedStyles: ComponentStyleContract[] = [
      { ...styles[0], capabilities: ['font', 'padding', 'margin'], selectors: [{ labelKey: 'S.alpha.sel2', selector: 'em' }] },
      styles[1],
      { className: 'gamma', labelKey: 'S.gamma', capabilities: ['border'] },
    ]
    const afterUpgrade = composeStyleContractPanel(once.body, updatedStyles, opts)
    const app = appearanceBodyOf(afterUpgrade.body)
    const alphaBase = app.filter((n) => n.__editorStyleKind === 'base' && n.__editorStyleRegion === 'alpha')
    expect(alphaBase).toHaveLength(1)
    const configs = baseFieldsOf(alphaBase[0]).fieldConfigs as Array<SchemaObject>
    expect(configs.map((c) => c.kind)).toEqual(['font', 'padding-and-margin', 'custom'])
    expect(JSON.stringify(alphaBase[0])).toContain('themeCss.iconClassName.iconSize')
    const alphaCss = app.filter((n) => n.__editorStyleKind === 'css' && n.__editorStyleRegion === 'alpha')
    expect(alphaCss).toHaveLength(1)
    expect(JSON.stringify(alphaCss[0])).toContain('wrapperCustomStyle[em]')
    expect(JSON.stringify(alphaCss[0])).not.toContain('wrapperCustomStyle[span]')
    expect(afterUpgrade.body[0].tabs).toBeDefined()
    const appTab = (afterUpgrade.body[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'appearance')!
    expect((appTab.body as SchemaObject[])[0].__editorStyleRegion).toBe('alpha')
  })
})

describe('localizeStyleContractPanel', () => {
  it('updates style group titles, selector labels and capability/state titles for the same tree without mutating originals or __editorId', () => {
    extendLocale('zh-CN', { 'Style.loc.alpha': '甲区域', 'Style.loc.alpha.sel': '甲文本选择器' }, false)
    extendLocale('en-US', { 'Style.loc.alpha': 'Alpha region', 'Style.loc.alpha.sel': 'Alpha text selector' }, false)
    const styles: ComponentStyleContract[] = [
      {
        className: 'alphaLoc',
        labelKey: 'Style.loc.alpha',
        states: ['default', 'hover'],
        capabilities: ['font', 'background', 'margin'],
        selectors: [{ labelKey: 'Style.loc.alpha.sel', selector: 'span' }],
      },
    ]
    const layout: SchemaObject[] = [
      { type: 'tabs', tabs: [{ __editorId: 'appearance', title: '外观', body: [{ type: CONTRACT_STYLE_REF_TYPE, className: 'alphaLoc' }] }] },
    ]
    const composed = composeStyleContractPanel(layout, styles, {
      type: 'loc-style',
      translate: makeTranslator('zh-CN'),
      autoCollect: false,
    })
    const appZh = appearanceBodyOf(composed.body)
    expect(appZh[0].title).toBe('甲区域')
    const snapshot = JSON.stringify(composed.body)
    const contractSnapshot = JSON.stringify(styles)

    const en = localizeStyleContractPanel(composed.body, makeTranslator('en-US'))
    const appEn = appearanceBodyOf(en)
    expect(appEn[0].title).toBe('Alpha region')
    const fieldsEn = baseFieldsOf(appEn[0])
    expect(fieldsEn.stateLabel).toBe('State')
    expect((fieldsEn.stateOptions as Array<{ label: string }>).map((o) => o.label)).toEqual(['Default', 'Hover'])
    const labelsEn = (fieldsEn.fieldConfigs as Array<SchemaObject>).map((c) => c.label)
    expect(labelsEn.slice(0, 3)).toEqual(['Font', 'Background', 'Spacing'])
    expect(appEn[1].title).toBe('Custom CSS')
    expect((appEn[1].body as SchemaObject[])[0].label).toBe('Alpha text selector')
    expect(JSON.stringify(composed.body)).toBe(snapshot)
    expect(JSON.stringify(styles)).toBe(contractSnapshot)

    const backZh = localizeStyleContractPanel(en, makeTranslator('zh-CN'))
    expect(JSON.stringify(backZh)).toBe(snapshot)
    const propNode = { type: 'input-text', name: 'label', label: '属性原文', __editorLabelKey: 'Action.property.label' }
    expect(localizeStyleContractPanel([propNode], makeTranslator('en-US'))[0].label).toBe('属性原文')
  })
})
