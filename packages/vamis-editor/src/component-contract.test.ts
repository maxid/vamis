import { describe, expect, it } from 'vitest'
import {
  ACTION_CONTRACT,
  ACTION_EVENTS,
  ACTION_EVENT_LOCALES,
  createComponentContractQuery,
  getComponentContract,
  getComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('component contract public queries', () => {
  it('returns found canonical/alias contracts and locales with original requestedType and absent for unindexed types', () => {
    const action = getComponentContract('action')
    expect(action.status).toBe('found')
    if (action.status !== 'found') return
    expect(action.requestedType).toBe('action')
    expect(action.canonicalType).toBe('action')
    expect(action.contract.protocol).toBe(1)
    expect(action.contract.type).toBe('action')
    expect(action.contract.events?.map((item) => item.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const button = getComponentContract('button')
    expect(button.status).toBe('found')
    if (button.status !== 'found') return
    expect(button.requestedType).toBe('button')
    expect(button.canonicalType).toBe('action')
    expect(button.contract).toBe(action.contract)

    expect(getComponentContract('input-text').status).toBe('found')
    expect(getComponentContract('input-password').status).toBe('found')
    expect(getComponentContract('form').status).toBe('found')
    expect(getComponentContract('tpl').status).toBe('found')
    expect(getComponentContract('html').status).toBe('found')

    const locales = getComponentContractLocales('button')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(locales.canonicalType).toBe('action')
    expect(locales.locales['zh-CN']?.['Action.event.click']).toBe('点击')
    expect(locales.locales['en-US']?.['Action.event.click']).toBe('Click')
    expect(getComponentContractLocales('input-text').status).toBe('found')
    expect(getComponentContractLocales('form').status).toBe('found')

    expect(ACTION_EVENTS.map((item) => item.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(ACTION_EVENT_LOCALES['zh-CN']?.['Action.event.mouseenter']).toBe('鼠标移入')
  })

  it('exposes block as a boolean auto property with defaultValue false and zh-CN/en-US labels on button/action', () => {
    const lookup = getComponentContract('button')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const block = lookup.contract.properties?.find((item) => item.name === 'block')
    expect(block).toEqual({
      name: 'block',
      labelKey: 'Action.property.block',
      valueType: 'boolean',
      defaultValue: false,
      edit: 'auto',
    })

    const actionLookup = getComponentContract('action')
    expect(actionLookup.status).toBe('found')
    if (actionLookup.status !== 'found') return
    expect(actionLookup.contract.properties).toBe(lookup.contract.properties)

    const locales = getComponentContractLocales('button')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(locales.locales['zh-CN']?.['Action.property.block']).toBe('块状显示')
    expect(locales.locales['en-US']?.['Action.property.block']).toBe('Block')
  })

  it('exposes label string auto property with accepts false and bilingual labels on shared button/action contract', () => {
    const lookup = getComponentContract('button')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const label = lookup.contract.properties?.find((item) => item.name === 'label')
    expect(label).toEqual({
      name: 'label',
      labelKey: 'Action.property.label',
      valueType: 'string',
      accepts: [false],
      edit: 'auto',
    })

    const actionLookup = getComponentContract('action')
    expect(actionLookup.status).toBe('found')
    if (actionLookup.status !== 'found') return
    expect(actionLookup.contract.properties).toBe(lookup.contract.properties)

    const locales = getComponentContractLocales('action')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(locales.locales['zh-CN']?.['Action.property.label']).toBe('按钮文案')
    expect(locales.locales['en-US']?.['Action.property.label']).toBe('Button text')
  })

  it('exposes level string auto enum property with 11 stable options and bilingual labels without static defaultValue', () => {
    const lookup = getComponentContract('button')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const level = lookup.contract.properties?.find((item) => item.name === 'level')!
    expect(level).toBeTruthy()
    expect(level).toMatchObject({
      name: 'level',
      labelKey: 'Action.property.level',
      valueType: 'string',
      edit: 'auto',
    })
    expect(Object.prototype.hasOwnProperty.call(level, 'defaultValue')).toBe(false)

    const expectedOptions: Array<[string, string, string]> = [
      ['default', '默认', 'Default'],
      ['link', '链接', 'Link'],
      ['primary', '主色', 'Primary'],
      ['light', '淡色', 'Light'],
      ['dark', '深色', 'Dark'],
      ['info', '提示', 'Info'],
      ['success', '成功', 'Success'],
      ['warning', '警告', 'Warning'],
      ['danger', '严重', 'Danger'],
      ['secondary', '次要', 'Secondary'],
      ['enhance', '加强', 'Enhance'],
    ]
    expect(level.options?.map((option) => option.value)).toEqual(expectedOptions.map(([value]) => value))
    expect(level.options?.map((option) => option.labelKey)).toEqual([
      'Action.property.level.option.default',
      'Action.property.level.option.link',
      'Action.property.level.option.primary',
      'Action.property.level.option.light',
      'Action.property.level.option.dark',
      'Action.property.level.option.info',
      'Action.property.level.option.success',
      'Action.property.level.option.warning',
      'Action.property.level.option.danger',
      'Action.property.level.option.secondary',
      'Action.property.level.option.enhance',
    ])

    const actionLookup = getComponentContract('action')
    expect(actionLookup.status).toBe('found')
    if (actionLookup.status !== 'found') return
    expect(actionLookup.contract.properties).toBe(lookup.contract.properties)

    const locales = getComponentContractLocales('button')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    const zh = locales.locales['zh-CN'] || {}
    const en = locales.locales['en-US'] || {}
    expect(zh['Action.property.level']).toBe('样式')
    expect(en['Action.property.level']).toBe('Style')
    for (const [value, zhLabel, enLabel] of expectedOptions) {
      const option = level.options!.find((item) => item.value === value)!
      expect(zh[option.labelKey]).toBe(zhLabel)
      expect(en[option.labelKey]).toBe(enLabel)
    }
  })

  it('exposes size string auto enum property with xs/sm/md/lg options, bilingual labels and no editor control or defaultValue', () => {
    const lookup = getComponentContract('button')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const size = lookup.contract.properties?.find((item) => item.name === 'size')!
    expect(size).toBeTruthy()
    expect(size).toEqual({
      name: 'size',
      labelKey: 'Action.property.size',
      valueType: 'string',
      edit: 'auto',
      options: [
        { labelKey: 'Action.property.size.option.xs', value: 'xs' },
        { labelKey: 'Action.property.size.option.sm', value: 'sm' },
        { labelKey: 'Action.property.size.option.md', value: 'md' },
        { labelKey: 'Action.property.size.option.lg', value: 'lg' },
      ],
    })
    expect(Object.prototype.hasOwnProperty.call(size, 'defaultValue')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(size, 'control')).toBe(false)

    const locales = getComponentContractLocales('action')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    const zh = locales.locales['zh-CN'] || {}
    const en = locales.locales['en-US'] || {}
    expect(zh['Action.property.size']).toBe('尺寸')
    expect(en['Action.property.size']).toBe('Size')
    const expectedLabels: Array<[string, string, string]> = [
      ['Action.property.size.option.xs', '极小', 'Extra small'],
      ['Action.property.size.option.sm', '小', 'Small'],
      ['Action.property.size.option.md', '中', 'Medium'],
      ['Action.property.size.option.lg', '大', 'Large'],
    ]
    for (const [key, zhLabel, enLabel] of expectedLabels) {
      expect(zh[key]).toBe(zhLabel)
      expect(en[key]).toBe(enLabel)
    }
  })

  it('validates properties declarations and reports unsupported diagnostics even when events are omitted', () => {
    const base = ACTION_CONTRACT
    const invalidCases: Array<{ contract: unknown; pathPrefix: string }> = [
      {
        contract: {
          protocol: 1,
          type: 'bad-dup',
          properties: [
            { name: 'block', labelKey: 'A', valueType: 'boolean', edit: 'auto' },
            { name: 'block', labelKey: 'B', valueType: 'boolean', edit: 'auto' },
          ],
        },
        pathPrefix: 'contract.properties[1].name',
      },
      {
        contract: { protocol: 1, type: 'bad-name', properties: [{ labelKey: 'A', valueType: 'boolean', edit: 'auto' }] },
        pathPrefix: 'contract.properties[0].name',
      },
      {
        contract: { protocol: 1, type: 'bad-label', properties: [{ name: 'x', labelKey: '', valueType: 'boolean', edit: 'auto' }] },
        pathPrefix: 'contract.properties[0].labelKey',
      },
      {
        contract: { protocol: 1, type: 'bad-type', properties: [{ name: 'x', labelKey: 'X', valueType: 'date', edit: 'auto' }] },
        pathPrefix: 'contract.properties[0].valueType',
      },
      {
        contract: { protocol: 1, type: 'bad-edit', properties: [{ name: 'x', labelKey: 'X', valueType: 'boolean', edit: 'input-text' }] },
        pathPrefix: 'contract.properties[0].edit',
      },
      {
        contract: { protocol: 1, type: 'bad-arr', properties: {} },
        pathPrefix: 'contract.properties',
      },
    ]
    const query = createComponentContractQuery(
      invalidCases.map((item) => ({ contract: item.contract as typeof base })),
    )
    for (const [index, item] of invalidCases.entries()) {
      const type = (item.contract as { type: string }).type
      const lookup = query.getComponentContract(type)
      expect(lookup.status, `${type} case ${index}`).toBe('unsupported')
      if (lookup.status !== 'unsupported') continue
      expect(lookup.diagnostics.some((d) => d.type === type && d.path.startsWith(item.pathPrefix) && d.reason.length > 0)).toBe(
        true,
      )
      expect(query.getComponentContractLocales(type).status).toBe('unsupported')
    }

    const both = createComponentContractQuery([
      {
        contract: {
          protocol: 1,
          type: 'both-bad',
          events: [{ eventLabel: 'no name' }],
          properties: [{ name: 'block' }],
        } as unknown as typeof base,
      },
    ]).getComponentContract('both-bad')
    expect(both.status).toBe('unsupported')
    if (both.status === 'unsupported') {
      expect(both.diagnostics.some((d) => d.path.startsWith('contract.events'))).toBe(true)
      expect(both.diagnostics.some((d) => d.path.startsWith('contract.properties'))).toBe(true)
    }

    const valid = createComponentContractQuery([
      {
        contract: {
          protocol: 1,
          type: 'valid-props',
          properties: [{ name: 'block', labelKey: 'L', valueType: 'boolean', defaultValue: false, edit: 'auto' }],
        },
      },
    ]).getComponentContract('valid-props')
    expect(valid.status).toBe('found')
  })

  it('returns unsupported with type/path/reason diagnostics for unknown protocols or malformed events without breaking other components', () => {
    const query = createComponentContractQuery([
      { contract: ACTION_CONTRACT, locales: ACTION_EVENT_LOCALES },
      {
        contract: {
          protocol: 99,
          type: 'input-text',
          events: [{ eventName: 'futureEvent', eventLabel: 'Future' }],
        } as unknown as typeof ACTION_CONTRACT,
      },
      {
        contract: {
          protocol: 1,
          type: 'form',
          events: [{ eventLabel: '缺少事件名' }],
        } as unknown as typeof ACTION_CONTRACT,
      },
    ])

    const badProtocol = query.getComponentContract('input-email')
    expect(badProtocol.status).toBe('unsupported')
    if (badProtocol.status !== 'unsupported') return
    expect(badProtocol.requestedType).toBe('input-email')
    expect(badProtocol.diagnostics.length).toBeGreaterThan(0)
    expect(badProtocol.diagnostics[0]).toMatchObject({ type: 'input-email', path: 'contract.protocol' })
    expect(badProtocol.diagnostics[0].reason).toContain('99')
    expect(badProtocol.diagnostics[0].reason).toContain('1')
    expect(query.getComponentContractLocales('input-text').status).toBe('unsupported')

    const malformed = query.getComponentContract('form')
    expect(malformed.status).toBe('unsupported')
    if (malformed.status !== 'unsupported') return
    expect(malformed.diagnostics[0]?.type).toBe('form')
    expect(malformed.diagnostics[0]?.path).toMatch(/^contract\.events/)
    expect(malformed.diagnostics[0]?.reason.length).toBeGreaterThan(0)

    const stillFound = query.getComponentContract('button')
    expect(stillFound.status).toBe('found')
    expect(query.getComponentContract('crud2').status).toBe('absent')
  })
})
