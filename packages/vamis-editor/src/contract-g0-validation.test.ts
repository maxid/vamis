import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import type { ComponentContract } from '@maxid-open/vamis/contracts'
import {
  ACTION_CONTRACT,
  ACTION_EVENT_LOCALES,
  createComponentContractQuery,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('G0 contract index conflicts and structural validation', () => {
  it('rejects competing canonical/alias index claims with type/path/reason diagnostics while leaving conflict-free types found', () => {
    const defs = [
      { type: 'alpha', alias: ['shared-alias', 'beta'] },
      { type: 'beta', alias: ['shared-alias'] },
      { type: 'gamma', alias: ['gamma-alias'] },
      { type: 'dup', alias: ['dup-alias'] },
    ]
    const query = createComponentContractQuery(
      [
        { contract: { protocol: 1, type: 'alpha' }, locales: { 'zh-CN': { a: '甲' }, 'en-US': { a: 'A' } } },
        { contract: { protocol: 1, type: 'beta' } },
        { contract: { protocol: 1, type: 'gamma' } },
        { contract: { protocol: 1, type: 'dup', properties: [{ name: 'x', labelKey: 'L', valueType: 'string', edit: 'auto' }] } },
        { contract: { protocol: 1, type: 'dup', properties: [{ name: 'y', labelKey: 'L2', valueType: 'string', edit: 'auto' }] } },
      ],
      defs,
    )

    for (const conflictedKey of ['shared-alias', 'beta']) {
      const lookup = query.getComponentContract(conflictedKey)
      expect(lookup.status, conflictedKey).toBe('unsupported')
      if (lookup.status !== 'unsupported') continue
      expect(lookup.requestedType).toBe(conflictedKey)
      expect(lookup.diagnostics.length).toBeGreaterThan(0)
      for (const d of lookup.diagnostics) {
        expect(d.type).toBe(conflictedKey)
        expect(typeof d.path).toBe('string')
        expect(d.path.length).toBeGreaterThan(0)
        expect(typeof d.reason).toBe('string')
        expect(d.reason.length).toBeGreaterThan(0)
      }
      expect(query.getComponentContract(conflictedKey.toUpperCase()).status).toBe('unsupported')
      expect(query.getComponentContractLocales(conflictedKey).status).toBe('unsupported')
    }

    for (const dupKey of ['dup', 'dup-alias']) {
      expect(query.getComponentContract(dupKey).status).toBe('unsupported')
      expect(query.getComponentContractLocales(dupKey).status).toBe('unsupported')
    }

    expect(query.getComponentContract('alpha').status).toBe('found')
    expect(query.getComponentContract('gamma').status).toBe('found')
    expect(query.getComponentContract('gamma-alias').status).toBe('found')
    const gammaLocales = query.getComponentContractLocales('gamma-alias')
    expect(gammaLocales).toMatchObject({ status: 'found', requestedType: 'gamma-alias', canonicalType: 'gamma' })

    const crossAliasDefs = [{ type: 'one', alias: 'two' }, { type: 'two' }]
    const crossAliasQuery = createComponentContractQuery(
      [{ contract: { protocol: 1, type: 'one' } }, { contract: { protocol: 1, type: 'two' } }],
      crossAliasDefs,
    )
    expect(crossAliasQuery.getComponentContract('two').status).toBe('unsupported')
    expect(crossAliasQuery.getComponentContract('one').status).toBe('found')

    const cleanQuery = createComponentContractQuery([{ contract: ACTION_CONTRACT, locales: ACTION_EVENT_LOCALES }])
    expect(cleanQuery.getComponentContract('action').status).toBe('found')
    expect(cleanQuery.getComponentContract('button').status).toBe('found')
    expect(cleanQuery.getComponentContract('nobody').status).toBe('absent')
    expect(getComponentContract('action').status).toBe('found')
    expect(getComponentContractLocales('button').status).toBe('found')
  })

  it('validates styles structure (array, unique non-empty className, labelKey, enum states/capabilities and selectors) as unsupported diagnostics', () => {
    const baseEvents = [{ eventName: 'ok', eventLabel: 'Ev.label' }]
    const baseProps = [{ name: 'flag', labelKey: 'P.flag', valueType: 'boolean' as const, edit: 'auto' as const }]
    const invalidStyles: Array<{ type: string; styles: unknown; pathPrefix: string }> = [
      { type: 's-not-array', styles: {}, pathPrefix: 'contract.styles' },
      { type: 's-no-class', styles: [{ labelKey: 'S.a' }], pathPrefix: 'contract.styles[0].className' },
      { type: 's-empty-class', styles: [{ className: '', labelKey: 'S.a' }], pathPrefix: 'contract.styles[0].className' },
      {
        type: 's-dup-class',
        styles: [
          { className: 'root', labelKey: 'S.a' },
          { className: 'root', labelKey: 'S.b' },
        ],
        pathPrefix: 'contract.styles[1].className',
      },
      { type: 's-no-label', styles: [{ className: 'root' }], pathPrefix: 'contract.styles[0].labelKey' },
      { type: 's-empty-label', styles: [{ className: 'root', labelKey: '' }], pathPrefix: 'contract.styles[0].labelKey' },
      { type: 's-states-arr', styles: [{ className: 'r', labelKey: 'L', states: 'hover' }], pathPrefix: 'contract.styles[0].states' },
      { type: 's-states-bad', styles: [{ className: 'r', labelKey: 'L', states: ['hover', 'pressed'] }], pathPrefix: 'contract.styles[0].states' },
      { type: 's-states-dup', styles: [{ className: 'r', labelKey: 'L', states: ['hover', 'hover'] }], pathPrefix: 'contract.styles[0].states' },
      { type: 's-caps-arr', styles: [{ className: 'r', labelKey: 'L', capabilities: {} }], pathPrefix: 'contract.styles[0].capabilities' },
      { type: 's-caps-bad', styles: [{ className: 'r', labelKey: 'L', capabilities: ['font', 'layout'] }], pathPrefix: 'contract.styles[0].capabilities' },
      { type: 's-caps-dup', styles: [{ className: 'r', labelKey: 'L', capabilities: ['font', 'font'] }], pathPrefix: 'contract.styles[0].capabilities' },
      { type: 's-sel-arr', styles: [{ className: 'r', labelKey: 'L', selectors: {} }], pathPrefix: 'contract.styles[0].selectors' },
      { type: 's-sel-label', styles: [{ className: 'r', labelKey: 'L', selectors: [{ labelKey: '', selector: '.a' }] }], pathPrefix: 'contract.styles[0].selectors[0].labelKey' },
      { type: 's-sel-sel', styles: [{ className: 'r', labelKey: 'L', selectors: [{ labelKey: 'S', selector: '' }] }], pathPrefix: 'contract.styles[0].selectors[0].selector' },
      {
        type: 's-sel-dup',
        styles: [
          {
            className: 'r',
            labelKey: 'L',
            selectors: [
              { labelKey: 'S1', selector: '.same' },
              { labelKey: 'S2', selector: '.same' },
            ],
          },
        ],
        pathPrefix: 'contract.styles[0].selectors[1].selector',
      },
    ]

    const query = createComponentContractQuery([
      ...invalidStyles.map((item) => ({
        contract: { protocol: 1, type: item.type, styles: item.styles, events: baseEvents, properties: baseProps } as ComponentContract,
      })),
      {
        contract: {
          protocol: 1,
          type: 's-valid',
          styles: [
            {
              className: 'root',
              labelKey: 'S.root',
              states: ['default', 'hover'],
              capabilities: ['font', 'background'],
              selectors: [
                { labelKey: 'S.root.self', selector: '.root', isRoot: true },
                { labelKey: 'S.icon', selector: '.icon' },
              ],
            },
          ],
          events: baseEvents,
          properties: baseProps,
        },
      },
      {
        contract: { protocol: 1, type: 'healthy-neighbor', events: baseEvents, properties: baseProps },
      },
    ])

    for (const item of invalidStyles) {
      const lookup = query.getComponentContract(item.type)
      expect(lookup.status, item.type).toBe('unsupported')
      if (lookup.status !== 'unsupported') continue
      expect(lookup.diagnostics.some((d) => d.type === item.type && d.path.startsWith(item.pathPrefix) && d.reason.length > 0), `${item.type} ${item.pathPrefix} ${JSON.stringify(lookup.diagnostics)}`).toBe(true)
      expect(query.getComponentContractLocales(item.type).status).toBe('unsupported')
    }

    const valid = query.getComponentContract('s-valid')
    expect(valid.status).toBe('found')
    if (valid.status === 'found') {
      expect(valid.contract.events).toHaveLength(1)
      expect(valid.contract.properties).toHaveLength(1)
    }
    expect(query.getComponentContract('healthy-neighbor').status).toBe('found')
  })

  it('validates property options and defaultValue scalar structure without rejecting false/0/empty-string/null', () => {
    const propCases: Array<{ type: string; prop: Record<string, unknown>; pathPrefix: string }> = [
      { type: 'p-opt-nonarr', prop: { options: {} }, pathPrefix: 'contract.properties[0].options' },
      { type: 'p-opt-label', prop: { options: [{ labelKey: '', value: 'a' }] }, pathPrefix: 'contract.properties[0].options[0].labelKey' },
      {
        type: 'p-opt-dup-str',
        prop: { options: [{ labelKey: 'A', value: 'a' }, { labelKey: 'B', value: 'a' }] },
        pathPrefix: 'contract.properties[0].options[1].value',
      },
      {
        type: 'p-opt-dup-zero',
        prop: { options: [{ labelKey: 'Z', value: 0 }, { labelKey: 'Z2', value: 0 }] },
        pathPrefix: 'contract.properties[0].options[1].value',
      },
      { type: 'p-opt-obj-val', prop: { options: [{ labelKey: 'O', value: { a: 1 } }] }, pathPrefix: 'contract.properties[0].options' },
      { type: 'p-opt-arr-val', prop: { options: [{ labelKey: 'A', value: ['a'] }] }, pathPrefix: 'contract.properties[0].options' },
      { type: 'p-opt-missing-val', prop: { options: [{ labelKey: 'M' }] }, pathPrefix: 'contract.properties[0].options' },
      { type: 'p-opt-nan-val', prop: { options: [{ labelKey: 'N', value: Number.NaN }] }, pathPrefix: 'contract.properties[0].options' },
      { type: 'p-def-obj', prop: { defaultValue: { a: 1 } }, pathPrefix: 'contract.properties[0].defaultValue' },
      { type: 'p-def-arr', prop: { defaultValue: ['x'] }, pathPrefix: 'contract.properties[0].defaultValue' },
      { type: 'p-def-nan', prop: { defaultValue: Number.NaN }, pathPrefix: 'contract.properties[0].defaultValue' },
    ]

    const validScalarProps = [
      { name: 'boolDef', labelKey: 'V.boolDef', valueType: 'boolean', defaultValue: false, edit: 'auto' },
      { name: 'numDef', labelKey: 'V.numDef', valueType: 'number', defaultValue: 0, edit: 'auto' },
      { name: 'strDef', labelKey: 'V.strDef', valueType: 'string', defaultValue: '', edit: 'auto' },
      { name: 'nullDef', labelKey: 'V.nullDef', valueType: 'string', defaultValue: null, edit: 'auto' },
      {
        name: 'mixedOptions',
        labelKey: 'V.mixed',
        valueType: 'string',
        edit: 'auto',
        options: [
          { labelKey: 'O.false', value: false },
          { labelKey: 'O.zero', value: 0 },
          { labelKey: 'O.empty', value: '' },
          { labelKey: 'O.null', value: null },
        ],
      },
    ]

    const query = createComponentContractQuery([
      ...propCases.map((item) => ({
        contract: {
          protocol: 1,
          type: item.type,
          properties: [{ name: 'field', labelKey: 'F.label', valueType: 'string', edit: 'auto', ...item.prop }],
        } as unknown as ComponentContract,
      })),
      {
        contract: { protocol: 1, type: 'p-scalars-valid', properties: validScalarProps } as unknown as ComponentContract,
      },
    ])

    for (const item of propCases) {
      const lookup = query.getComponentContract(item.type)
      expect(lookup.status, item.type).toBe('unsupported')
      if (lookup.status !== 'unsupported') continue
      expect(lookup.diagnostics.some((d) => d.path.startsWith(item.pathPrefix) && d.type === item.type && d.reason.length > 0), `${item.type}: ${JSON.stringify(lookup.diagnostics)}`).toBe(true)
    }

    const valid = query.getComponentContract('p-scalars-valid')
    expect(valid.status).toBe('found')
    expect(getComponentContract('button').status).toBe('found')
  })

  it('validateComponentContractLocales checks raw zh-CN/en-US required keys, values, key sets and interpolation params without registering locales', () => {
    const requiredKeys = [
      'L.prop.size',
      'L.prop.size.desc',
      'L.prop.size.optA',
      'L.ev.go',
      'L.ev.go.desc',
      'L.ev.go.strong',
      'L.ev.data.root',
      'L.ev.data.nested',
      'L.ev.data.deep',
      'L.sty.root',
      'L.sty.icon',
      'L.act.do',
      'L.act.do.desc',
    ]
    const contract: ComponentContract = {
      protocol: 1,
      type: 'locale-fixture',
      properties: [
        {
          name: 'size',
          labelKey: 'L.prop.size',
          descriptionKey: 'L.prop.size.desc',
          valueType: 'string',
          edit: 'auto',
          options: [{ labelKey: 'L.prop.size.optA', value: 'a' }],
        },
      ],
      events: [
        {
          eventName: 'go',
          eventLabel: 'L.ev.go',
          description: 'L.ev.go.desc',
          strongDesc: 'L.ev.go.strong',
          dataSchema: [
            {
              type: 'object',
              title: 'L.ev.data.root',
              properties: {
                nested: {
                  title: 'L.ev.data.nested',
                  items: [{ title: 'L.ev.data.deep' }],
                },
              },
            },
          ],
        },
      ],
      styles: [{ className: 'root', labelKey: 'L.sty.root', selectors: [{ labelKey: 'L.sty.icon', selector: '.icon' }] }],
      actions: [{ actionType: 'doIt', actionLabel: 'L.act.do', description: 'L.act.do.desc' }],
    }

    const makePacks = () => {
      const zh: Record<string, string> = Object.fromEntries(requiredKeys.map((key) => [key, `中文 ${key}`]))
      const en: Record<string, string> = Object.fromEntries(requiredKeys.map((key) => [key, `English ${key}`]))
      zh['L.act.do'] = '执行 {{count}} 次 {{user.name}}'
      en['L.act.do'] = 'Run {{count}} times for {{user.name}}'
      return { 'zh-CN': zh, 'en-US': en }
    }

    expect(makeTranslator('zh-CN')('L.prop.size')).toBe('L.prop.size')
    const validPacks = makePacks()
    expect(validateComponentContractLocales(contract, validPacks)).toEqual([])
    expect(makeTranslator('zh-CN')('L.prop.size')).toBe('L.prop.size')
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])

    const noPacks = validateComponentContractLocales(contract, undefined)
    expect(noPacks.some((d) => d.type === 'locale-fixture' && d.path.includes('zh-CN') && d.reason.length > 0)).toBe(true)
    expect(noPacks.some((d) => d.path.includes('en-US') && d.reason.length > 0)).toBe(true)

    for (const localeName of ['zh-CN', 'en-US'] as const) {
      for (const key of requiredKeys) {
        const packs = makePacks()
        delete packs[localeName][key]
        const diagnostics = validateComponentContractLocales(contract, packs)
        expect(
          diagnostics.some((d) => d.type === 'locale-fixture' && d.path.includes(localeName) && d.path.includes(key) && d.reason.length > 0),
          `${localeName} missing ${key}: ${JSON.stringify(diagnostics)}`,
        ).toBe(true)
      }
    }

    const emptyEn = makePacks()
    emptyEn['en-US']['L.sty.icon'] = ''
    emptyEn['en-US']['L.ev.go.strong'] = '   '
    const emptyEnDiags = validateComponentContractLocales(contract, emptyEn)
    expect(emptyEnDiags.some((d) => d.path.includes('en-US') && d.path.includes('L.sty.icon'))).toBe(true)
    expect(emptyEnDiags.some((d) => d.path.includes('en-US') && d.path.includes('L.ev.go.strong'))).toBe(true)

    const nonStringZh = makePacks()
    ;(nonStringZh['zh-CN'] as Record<string, unknown>)['L.prop.size'] = 42
    expect(validateComponentContractLocales(contract, nonStringZh).some((d) => d.path.includes('zh-CN') && d.path.includes('L.prop.size'))).toBe(true)

    const extraEn = makePacks()
    extraEn['en-US']['L.extra.onlyEn'] = 'Only English'
    expect(validateComponentContractLocales(contract, extraEn).some((d) => d.path.includes('L.extra.onlyEn') || d.reason.includes('L.extra.onlyEn'))).toBe(true)

    const extraZh = makePacks()
    extraZh['zh-CN']['L.extra.onlyZh'] = '仅中文'
    expect(validateComponentContractLocales(contract, extraZh).some((d) => d.path.includes('L.extra.onlyZh') || d.reason.includes('L.extra.onlyZh'))).toBe(true)

    const mismatchParam = makePacks()
    mismatchParam['zh-CN']['L.prop.size'] = '共 {{count}} 项'
    mismatchParam['en-US']['L.prop.size'] = '{{total}} items'
    expect(validateComponentContractLocales(contract, mismatchParam).some((d) => d.path.includes('L.prop.size') && /interpolat/i.test(d.reason))).toBe(true)
  })

  it('keeps getComponentContractLocales lookup compatible with host plain-string event metadata and empty locale packs', () => {
    const plainContract: ComponentContract = {
      protocol: 1,
      type: 'host-plain-events',
      events: [{ eventName: 'custom', eventLabel: '宿主普通事件名', description: '宿主普通说明' }],
    }
    const locales = { 'zh-CN': { unrelated: '词包值' }, 'en-US': { unrelated: 'Pack value' } }
    const query = createComponentContractQuery([
      { contract: plainContract, locales },
      { contract: { ...plainContract, type: 'host-plain-no-locales' } },
    ])
    const lookup = query.getComponentContractLocales('host-plain-events')
    expect(lookup.status).toBe('found')
    if (lookup.status === 'found') {
      expect(lookup.locales).toBe(locales)
    }
    const noLocales = query.getComponentContractLocales('host-plain-no-locales')
    expect(noLocales.status).toBe('found')
    if (noLocales.status === 'found') {
      expect(noLocales.locales).toEqual({})
    }
    expect(query.getComponentContract('host-plain-events').status).toBe('found')
    expect(getComponentContractLocales('action').status).toBe('found')
  })
})
