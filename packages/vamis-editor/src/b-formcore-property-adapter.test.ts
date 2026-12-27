import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import { composePropertyContractPanel } from './property-contract'
import { buildPanelData, collectPanelFields, convertPanelWriteValue } from './SchemaControls.vue'

describe('B-FormCore contract property adapter platform support', () => {
  it('resolves customField type json on custom array/object properties into one JSON editor that parses writes back to values', () => {
    const prop: ComponentPropertyContract = {
      name: 'rules',
      labelKey: 'Form.property.rules',
      valueType: 'array',
      edit: 'custom',
    }
    const layout: SchemaObject[] = [
      {
        type: 'collapse',
        title: '组合校验',
        body: [
          {
            type: 'contract-property',
            name: 'rules',
            customField: { type: 'json', placeholder: '[{"rule":"valids.required"}]' },
          },
        ],
      },
    ]
    const composed = composePropertyContractPanel(layout, [prop], {
      type: 'form',
      schema: { type: 'form', rules: [{ rule: 'valids.required' }] },
      translate: makeTranslator('zh-CN'),
      autoCollect: false,
      strict: true,
    })
    expect(composed.diagnostics).toEqual([])
    const fields: SchemaObject[] = []
    const walk = (nodes: unknown) => {
      if (!Array.isArray(nodes)) return
      for (const item of nodes as SchemaObject[]) {
        if (!item || typeof item !== 'object') continue
        if (item.name === 'rules' || item.fieldName === 'rules') fields.push(item)
        walk(item.body)
      }
    }
    walk(composed.body)
    expect(fields).toHaveLength(1)
    expect(fields[0].type).toBe('json')
    expect(fields[0].placeholder).toBe('[{"rule":"valids.required"}]')
    expect(fields[0].__editorContractField).toBe('rules')

    const written = convertPanelWriteValue({ ...fields[0], __editorJson: true }, '[{"rule":"${a}>0","message":"必须大于0"}]')
    expect(written.ok).toBe(true)
    expect(written.value).toEqual([{ rule: '${a}>0', message: '必须大于0' }])
    expect(convertPanelWriteValue({ ...fields[0], __editorJson: true }, '{bad json').ok).toBe(false)
  })

  it('preserves ref pipeIn/pipeOut on auto boolean and enum refs and executes each once per panel build/write', () => {
    const props: ComponentPropertyContract[] = [
      { name: 'persistData', labelKey: 'Form.property.persistData', valueType: 'boolean', edit: 'auto' },
      {
        name: 'labelOverflow',
        labelKey: 'Form.property.labelOverflow',
        valueType: 'string',
        edit: 'auto',
        options: [
          { labelKey: 'Form.property.labelOverflow.option.default', value: 'default' },
          { labelKey: 'Form.property.labelOverflow.option.ellipsis', value: 'ellipsis' },
        ],
      },
    ]
    const persistIn = vi.fn((value: unknown) => !!value)
    const persistOut = vi.fn((value: unknown) => (value ? 'vamis-editor-form-demo' : undefined))
    const overflowIn = vi.fn((value: unknown) => (value === undefined || value === '' ? 'default' : value))
    const layout: SchemaObject[] = [
      { type: 'contract-property', name: 'persistData', pipeIn: persistIn, pipeOut: persistOut },
      { type: 'contract-property', name: 'labelOverflow', pipeIn: overflowIn, control: 'button-group-select', size: 'xs' },
    ]
    const result = composePropertyContractPanel(layout, props, {
      type: 'form',
      schema: { type: 'form', persistData: 'existing-key' },
      translate: makeTranslator('zh-CN'),
      autoCollect: false,
      strict: true,
    })
    expect(result.diagnostics).toEqual([])
    const nodes: SchemaObject[] = []
    const walk = (list: unknown) => {
      if (!Array.isArray(list)) return
      for (const n of list as SchemaObject[]) {
        if (n && typeof n === 'object') {
          if (n.name === 'persistData' || n.name === 'labelOverflow') nodes.push(n)
          walk(n.body)
        }
      }
    }
    walk(result.body)
    expect(nodes).toHaveLength(2)
    expect(nodes[0].pipeIn).toBe(persistIn)
    expect(nodes[0].pipeOut).toBe(persistOut)
    expect(nodes[1].pipeIn).toBe(overflowIn)
    expect(nodes[1].type).toBe('button-group-select')
    expect(nodes[1].size).toBe('xs')

    const fieldMap = collectPanelFields(result.body)
    const panelData = buildPanelData(fieldMap, { persistData: 'existing-key' })
    expect(panelData.persistData).toBe(true)
    expect(persistIn).toHaveBeenCalledTimes(1)
    expect(convertPanelWriteValue(fieldMap.get('persistData'), false, { persistData: 'existing-key' })).toEqual({
      ok: true,
      value: undefined,
    })
    expect(persistOut).toHaveBeenCalledTimes(1)
    expect(overflowIn).toHaveBeenCalledTimes(1)
    expect(panelData.labelOverflow).toBe('default')
  })
})
