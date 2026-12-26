import { describe, expect, it } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import {
  ACTION_CONTRACT,
  ACTION_EVENT_LOCALES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
  type ComponentPropertyContract,
} from '@maxid-open/vamis/contracts'
import { CONTRACT_PROPERTY_REF_TYPE, composePropertyContractPanel, localizePropertyContractPanel } from './property-contract'

describe('explicit contract-property fallback boundary', () => {
  it('renders readonly in place for unrepresentable current value of an auto explicit ref without diagnostics or stringification', () => {
    const secret = { nested: { token: 'KEEP-OBJECT-RAW' }, list: [1, 2] }
    const prop: ComponentPropertyContract = {
      name: 'hintText',
      labelKey: 'Fixture.hintText',
      valueType: 'string',
      edit: 'auto',
    }
    const layout: SchemaObject[] = [
      { type: 'collapse', __editorId: 'basic', title: '基本', body: [{ type: CONTRACT_PROPERTY_REF_TYPE, name: 'hintText' }] },
    ]
    const composed = composePropertyContractPanel(layout, [prop], {
      type: 'probe',
      schema: { type: 'probe', hintText: secret },
      translate: (key) => `译:${key}`,
    })

    expect(composed.diagnostics).toEqual([])
    expect(composed.consumed).toEqual(['hintText'])
    const groupBody = composed.body[0].body as SchemaObject[]
    expect(groupBody).toHaveLength(1)
    expect(groupBody[0]).toMatchObject({
      type: 'contract-property-readonly',
      fieldName: 'hintText',
      label: '译:Fixture.hintText',
      reason: 'current-value',
    })
    expect('name' in groupBody[0]).toBe(false)
    expect(JSON.stringify(composed.body)).not.toContain('KEEP-OBJECT-RAW')
    expect((groupBody[0] as SchemaObject).label).not.toContain('[object Object]')
  })

  it('resolves customField layout template from contract metadata for string values and falls back to readonly for object values', () => {
    const prop: ComponentPropertyContract = {
      name: 'tooltip',
      labelKey: 'Fixture.tooltip',
      valueType: 'schema',
      edit: 'custom',
    }
    const layout: SchemaObject[] = [
      {
        type: 'collapse',
        __editorId: 'basic',
        title: '基本',
        body: [
          {
            type: CONTRACT_PROPERTY_REF_TYPE,
            name: 'tooltip',
            customField: {
              type: 'input-text',
              label: '手写重复标签不应生效',
              __editorKeepEmptyString: true,
              placeholder: '输入提示或模板',
            },
          },
        ],
      },
    ]
    const objectValue = { content: '对象提示', placement: 'left', showArrow: false }
    const objectSchema = { type: 'probe', tooltip: objectValue }

    const stringComposed = composePropertyContractPanel(layout, [prop], {
      type: 'probe',
      schema: { type: 'probe', tooltip: '字符串提示' },
      translate: (key) => `zh:${key}`,
    })
    expect(stringComposed.diagnostics).toEqual([])
    expect(stringComposed.consumed).toEqual(['tooltip'])
    const stringNode = (stringComposed.body[0].body as SchemaObject[])[0]
    expect(stringNode).toMatchObject({
      type: 'input-text',
      name: 'tooltip',
      label: 'zh:Fixture.tooltip',
      __editorLabelKey: 'Fixture.tooltip',
      __editorContractField: 'tooltip',
      __editorKeepEmptyString: true,
      placeholder: '输入提示或模板',
    })
    expect(stringNode.value).toBeUndefined()

    const enNodes = localizePropertyContractPanel(stringComposed.body, (key) => `en:${key}`)
    expect((enNodes[0].body as SchemaObject[])[0].label).toBe('en:Fixture.tooltip')

    const objectComposed = composePropertyContractPanel(layout, [prop], {
      type: 'probe',
      schema: objectSchema,
      translate: (key) => `zh:${key}`,
    })
    expect(objectComposed.diagnostics).toEqual([])
    expect(objectComposed.consumed).toEqual(['tooltip'])
    const objectNode = (objectComposed.body[0].body as SchemaObject[])[0]
    expect(objectNode).toMatchObject({
      type: 'contract-property-readonly',
      fieldName: 'tooltip',
      label: 'zh:Fixture.tooltip',
      reason: 'current-value',
    })
    expect('name' in objectNode).toBe(false)
    expect(JSON.stringify(objectComposed.body)).not.toContain('对象提示')
    expect(objectSchema.tooltip).toEqual(objectValue)
  })

  it('declares stable contracts and complete zh-CN/en-US locales for all six P-ACT complex fields including button alias', () => {
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])
    expect(getComponentContract('button')).toMatchObject({ status: 'found', canonicalType: 'action' })
    expect(getComponentContractLocales('button')).toMatchObject({ status: 'found', canonicalType: 'action' })

    const byName = new Map(ACTION_CONTRACT.properties?.map((p) => [p.name, p]))
    const expected = [
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'confirmText',
      'confirmTitle',
      'badge',
      'icon',
      'rightIcon',
      'actionType',
      'msg',
      'url',
      'api',
      'activeLevel',
    ]
    for (const name of expected) {
      const prop = byName.get(name)
      expect(prop, name).toBeTruthy()
      expect(ACTION_EVENT_LOCALES['zh-CN'][prop!.labelKey]).toBeTruthy()
      expect(ACTION_EVENT_LOCALES['en-US'][prop!.labelKey]).toBeTruthy()
      for (const opt of prop?.options || []) {
        expect(ACTION_EVENT_LOCALES['zh-CN'][opt.labelKey]).toBeTruthy()
        expect(ACTION_EVENT_LOCALES['en-US'][opt.labelKey]).toBeTruthy()
      }
    }
  })

  it('preserves ref hiddenOn/visibleOn/placeholder and translates placeholderKey on compose and locale switch', () => {
    const props: ComponentPropertyContract[] = [
      { name: 'icon', labelKey: 'Fixture.icon', valueType: 'string', edit: 'auto' },
      { name: 'activeLevel', labelKey: 'Fixture.activeLevel', valueType: 'string', edit: 'auto', options: [{ labelKey: 'Fixture.optA', value: 'a' }] },
      { name: 'api', labelKey: 'Fixture.api', valueType: 'schema', edit: 'custom' },
    ]
    const layout: SchemaObject[] = [{
      type: 'collapse',
      title: 'G',
      body: [
        { type: CONTRACT_PROPERTY_REF_TYPE, name: 'icon', placeholder: '如 fa-check' },
        { type: CONTRACT_PROPERTY_REF_TYPE, name: 'activeLevel', visibleOn: 'this.active' },
        {
          type: CONTRACT_PROPERTY_REF_TYPE,
          name: 'api',
          hiddenOn: "actionType && actionType !== 'ajax'",
          placeholderKey: 'Fixture.api.placeholder',
          customField: { type: 'input-text', __editorKeepEmptyString: true },
        },
      ],
    }]
    const composed = composePropertyContractPanel(layout, props, {
      type: 'probe',
      translate: (key) => `zh:${key}`,
    })
    expect(composed.diagnostics).toEqual([])
    const [iconNode, activeNode, apiNode] = composed.body[0].body as SchemaObject[]
    expect(iconNode).toMatchObject({ type: 'input-text', name: 'icon', placeholder: '如 fa-check' })
    expect(activeNode).toMatchObject({ type: 'select', name: 'activeLevel', visibleOn: 'this.active', clearable: false })
    expect(apiNode).toMatchObject({
      type: 'input-text',
      name: 'api',
      hiddenOn: "actionType && actionType !== 'ajax'",
      placeholder: 'zh:Fixture.api.placeholder',
      __editorPlaceholderKey: 'Fixture.api.placeholder',
    })

    const en = localizePropertyContractPanel(composed.body, (key) => `en:${key}`)
    expect((en[0].body as SchemaObject[])[2].placeholder).toBe('en:Fixture.api.placeholder')
    expect((en[0].body as SchemaObject[])[2].hiddenOn).toBe("actionType && actionType !== 'ajax'")
  })
})
