import { describe, expect, it } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import { composePropertyContractPanel, localizePropertyContractPanel } from './property-contract'

function findAll(nodes: SchemaObject[], pred: (n: SchemaObject) => boolean): SchemaObject[] {
  const out: SchemaObject[] = []
  const walk = (list: SchemaObject[]) => {
    for (const n of list) {
      if (!n || typeof n !== 'object') continue
      if (pred(n)) out.push(n)
      if (Array.isArray(n.body)) walk(n.body as SchemaObject[])
    }
  }
  walk(nodes)
  return out
}

describe('G4 customField support for shared remark and API config editors', () => {
  it('registers formitem contract locales and resolves remark-switch-control and api-config-control customField templates without stringifying union values and falls back to readonly for unsupported scalar types', async () => {
    const { registerComponentContractLocales } = await import('./event-locale')
    registerComponentContractLocales('formitem')
    const props: ComponentPropertyContract[] = [
      { name: 'labelRemark', labelKey: 'FormItem.property.labelRemark', valueType: 'object', edit: 'custom' },
      { name: 'validateApi', labelKey: 'FormItem.property.validateApi', valueType: 'object', edit: 'custom' },
      { name: 'remark', labelKey: 'FormItem.property.remark', valueType: 'object', edit: 'custom' },
    ]
    const layout: SchemaObject[] = [
      {
        type: 'collapse',
        __editorId: 'basic',
        title: '基本',
        body: [
          {
            type: 'contract-property',
            name: 'labelRemark',
            customField: { type: 'remark-switch-control', panelCustomControl: true },
          },
          {
            type: 'contract-property',
            name: 'validateApi',
            customField: { type: 'api-config-control', placeholder: 'http://', panelCustomControl: true },
          },
          {
            type: 'contract-property',
            name: 'remark',
            customField: { type: 'remark-switch-control', panelCustomControl: true },
          },
        ],
      },
    ]
    const schema: SchemaObject = {
      type: 'input-text',
      labelRemark: '纯字符串提示原文',
      validateApi: { url: '/api/verify', method: 'post' },
      remark: 42,
    }
    const zh = makeTranslator('zh-CN')
    const result = composePropertyContractPanel(layout, props, {
      type: 'input-text',
      schema,
      translate: zh,
      autoCollect: false,
      strict: false,
    })
    expect(result.diagnostics).toEqual([])
    expect(result.consumed).toEqual(['labelRemark', 'validateApi', 'remark'])

    const remarkNodes = findAll(result.body, (n) => n.name === 'labelRemark')
    expect(remarkNodes).toHaveLength(1)
    expect(remarkNodes[0]).toMatchObject({
      type: 'remark-switch-control',
      name: 'labelRemark',
      label: zh('FormItem.property.labelRemark'),
      panelCustomControl: true,
      __editorContractField: 'labelRemark',
    })
    expect(remarkNodes[0]).not.toHaveProperty('value')
    expect(remarkNodes[0]).not.toHaveProperty('pipeIn')

    const apiNodes = findAll(result.body, (n) => n.name === 'validateApi')
    expect(apiNodes).toHaveLength(1)
    expect(apiNodes[0]).toMatchObject({
      type: 'api-config-control',
      name: 'validateApi',
      placeholder: 'http://',
      panelCustomControl: true,
      __editorContractField: 'validateApi',
    })

    const remarkUnsupported = findAll(result.body, (n) => n.fieldName === 'remark')
    expect(remarkUnsupported).toHaveLength(1)
    expect(remarkUnsupported[0].type).toBe('contract-property-readonly')
    expect(findAll(result.body, (n) => n.name === 'remark')).toHaveLength(0)

    const enLocalized = localizePropertyContractPanel(result.body, makeTranslator('en-US'))
    expect(findAll(enLocalized, (n) => n.name === 'labelRemark')[0].label).toBe('Label remark')
    expect(findAll(enLocalized, (n) => n.name === 'validateApi')[0].label).toBe('Validation API')
  })
})

describe('G4 contract-property ref clearable display preference', () => {
  it('allows explicit clearable:true ref slot for enum size to clear back to dynamic default while keeping contract options single-source', () => {
    const props: ComponentPropertyContract[] = [
      {
        name: 'size',
        labelKey: 'FormItem.property.size',
        valueType: 'string',
        edit: 'auto',
        options: [
          { labelKey: 'FormItem.property.size.option.md', value: 'md' },
          { labelKey: 'FormItem.property.size.option.full', value: 'full' },
        ],
      },
    ]
    const result = composePropertyContractPanel(
      [{ type: 'contract-property', name: 'size', clearable: true, placeholder: '自适应' }],
      props,
      { type: 'control', schema: { size: 'custom-size' }, translate: makeTranslator('zh-CN'), strict: false },
    )
    expect(result.diagnostics).toEqual([])
    expect(result.body).toHaveLength(1)
    expect(result.body[0]).toMatchObject({
      type: 'select',
      name: 'size',
      clearable: true,
      placeholder: '自适应',
      __editorContractField: 'size',
    })
    expect(result.body[0].options.map((o: SchemaObject) => o.value)).toEqual(['md', 'full'])
  })
})
