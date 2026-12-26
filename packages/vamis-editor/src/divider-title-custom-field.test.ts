import { describe, expect, it } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { DIVIDER_CONTRACT } from '@maxid-open/vamis/contracts'
import { CONTRACT_PROPERTY_REF_TYPE, composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { CONTRACT_PROPERTY_READONLY_TYPE } from './contract-readonly'

function composeWithTitle(title: unknown): SchemaObject {
  resolveEditorProperties({ type: 'divider' })
  const layout = [
    {
      type: 'collapse',
      __editorId: 'basic',
      title: '基本',
      body: [
        {
          type: CONTRACT_PROPERTY_REF_TYPE,
          name: 'title',
          customField: { type: 'input-text', __editorKeepEmptyString: true, clearValueOnEmpty: true },
        },
      ],
    },
  ]
  const composed = composePropertyContractPanel(layout, DIVIDER_CONTRACT.properties || [], {
    type: 'divider',
    schema: { type: 'divider', title: title as SchemaObject['title'] },
    translate: makeTranslator('zh-CN'),
    strict: true,
  })
  expect(composed.diagnostics).toEqual([])
  expect(composed.consumed).toEqual(['title'])
  return (composed.body[0].body as SchemaObject[])[0]
}

describe('P-DIV title union customField editing and readonly source fallback', () => {
  it('edits string titles via input-text without stringifying or writing defaults', () => {
    const node = composeWithTitle('章节 ${count}')
    expect(node.type).toBe('input-text')
    expect(node.name).toBe('title')
    expect(node.label).toBe('标题')
    expect(node.__editorContractField).toBe('title')
    expect(node.value).toBeUndefined()
    expect(node.__editorKeepEmptyString).toBe(true)
  })

  it('edits numeric titles via customField text input while keeping numeric type on numeric input and string type on string titles', () => {
    const numNode = composeWithTitle(42)
    expect(numNode.type).toBe('input-text')
    expect(typeof numNode.pipeOut).toBe('function')
    expect(numNode.pipeOut('100', {})).toBe(100)
    expect(numNode.pipeOut('一百', {})).toBe('一百')

    const strNode = composeWithTitle('2024')
    expect(strNode.type).toBe('input-text')
    if (typeof strNode.pipeOut === 'function') {
      expect(strNode.pipeOut('2025', {})).toBe('2025')
    }
  })

  it('falls back to readonly source control for object, array and boolean titles without stringifying values into labels', () => {
    for (const value of [
      { type: 'tag', label: '对象标签', color: 'red' },
      [{ type: 'tpl', tpl: '数组模板' }],
      false,
    ]) {
      const node = composeWithTitle(value)
      expect(node.type).toBe(CONTRACT_PROPERTY_READONLY_TYPE)
      expect(node.fieldName).toBe('title')
      expect(node.panelCustomControl).toBe(true)
      expect(node.name).toBeUndefined()
      expect(node.value).toBeUndefined()
      expect(String(node.label)).toBe('标题')
      expect(JSON.stringify(node)).not.toContain('对象标签')
      expect(JSON.stringify(node)).not.toContain('数组模板')
    }
  })
})
