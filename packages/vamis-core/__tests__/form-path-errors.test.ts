import { describe, expect, it } from 'vitest'
import {
  formErrorPathResolved,
  mergeRowFieldErrors,
  relativeFormErrors,
  spreadRowPathErrors,
  unmatchedFormErrorMessages,
} from '../src/utils/form-path-errors'
import { autoFillConfig } from '../src/utils/form-item'

describe('FormItem path errors (Amis FormStore.setFormItemErrors)', () => {
  it('splits direct and relative path keys with bracket or dot notation', () => {
    const result = relativeFormErrors(
      {
        table: '表格有问题',
        'table[0].a': '第一项 a',
        'table.1.b': '第二项 b',
        'combo.table[0].b': '子表 b',
        'other.x': '别的',
      },
      'table',
    )
    expect(result).toEqual({
      direct: '表格有问题',
      fields: { '0.a': '第一项 a', '1.b': '第二项 b' },
    })
  })

  it('splits relative errors onto rows and keeps longer nested row paths', () => {
    expect(spreadRowPathErrors({ '0.a': 'a', '1.b': 'b', '0.1.c': 'c' }, ['0', '1', '0.1'])).toEqual({
      '0': { a: 'a' },
      '1': { b: 'b' },
      '0.1': { c: 'c' },
    })
    expect(mergeRowFieldErrors({ a: '本地' }, { a: '远端', b: '远端b' })).toEqual({
      a: '本地',
      b: '远端b',
    })
  })

  it('resolves combo single / multiple and input-table paths like Amis getItemsByPath', () => {
    const nodes = [
      {
        type: 'combo',
        name: 'combo1',
        multiple: true,
        items: [
          { type: 'input-text', name: 'a' },
          { type: 'select', name: 'b' },
        ],
      },
      {
        type: 'combo',
        name: 'combo2',
        items: [{ type: 'input-text', name: 'b' }],
      },
      {
        type: 'input-table',
        name: 'table',
        needConfirm: false,
        columns: [{ type: 'input-text', name: 'a' }],
      },
      {
        type: 'input-table',
        name: 'quickTable',
        columns: [{ type: 'text', name: 'a', quickEdit: { mode: 'inline' } }],
      },
    ]
    expect(formErrorPathResolved(nodes, 'combo1')).toBe(true)
    expect(formErrorPathResolved(nodes, 'combo1[1].a')).toBe(true)
    expect(formErrorPathResolved(nodes, 'combo1.1.a')).toBe(true)
    expect(formErrorPathResolved(nodes, 'combo2.b')).toBe(true)
    expect(formErrorPathResolved(nodes, 'combo2.a')).toBe(false)
    expect(formErrorPathResolved(nodes, 'table[1].a')).toBe(true)
    // Amis docs「Table 校验」的 quickEdit inline text 列走独立草稿域 → 进入 restError
    expect(formErrorPathResolved(nodes, 'quickTable[0].a')).toBe(false)
    expect(formErrorPathResolved(nodes, 'unknown.x')).toBe(false)
  })

  it('lists only unmatched messages for Form restError', () => {
    const nodes = [
      {
        type: 'combo',
        name: 'combo',
        items: [
          {
            type: 'input-table',
            name: 'table',
            columns: [{ type: 'text', name: 'b', quickEdit: { mode: 'inline' } }],
          },
        ],
      },
      {
        type: 'input-table',
        name: 'table',
        columns: [{ type: 'text', name: 'a', quickEdit: { mode: 'inline' } }],
      },
    ]
    expect(
      unmatchedFormErrorMessages(
        {
          table: '表格有问题',
          'table[0].a': '第一项 a',
          'combo.table[0].b': '子表 b',
        },
        nodes,
      ),
    ).toEqual(['第一项 a', '子表 b'])
  })
})

describe('autoFillConfig', () => {
  it('parses showSuggestion family defaults and explicit settings', () => {
    const config = autoFillConfig({
      autoFill: {
        showSuggestion: true,
        api: '/api/rows',
        trigger: 'focus',
        mode: 'dialog',
        multiple: true,
        defaultSelection: '${combo}',
        labelField: 'name',
        valueField: 'platform',
        columns: [{ name: 'platform', label: '平台' }],
        filter: { body: [] },
        size: 'md',
        offset: { x: 1, y: 2 },
      },
    })!
    expect(config.showSuggestion).toBe(true)
    expect(config.trigger).toBe('focus')
    expect(config.mode).toBe('dialog')
    expect(config.multiple).toBe(true)
    expect(config.labelField).toBe('name')
    expect(config.valueField).toBe('platform')
    expect(config.columns).toHaveLength(1)
    expect(config.filter).toEqual({ body: [] })
    expect(config.offset).toEqual([1, 2])
    expect(config.silent).toBe(false)
  })

  it('honors autoFill.silent and autoFill.api.silent', () => {
    expect(autoFillConfig({ autoFill: { api: '/x' } })!.silent).toBe(false)
    expect(autoFillConfig({ autoFill: { api: { url: '/x', silent: true } } })!.silent).toBe(true)
    expect(autoFillConfig({ autoFill: { silent: true, api: '/x' } })!.silent).toBe(true)
    expect(autoFillConfig({ autoFill: { silent: false, api: '/x' } })!.silent).toBe(false)
    expect(autoFillConfig({ autoFill: { silent: false, api: { url: '/x', silent: true } } })!.silent).toBe(
      true,
    )
    expect(autoFillConfig({ autoFill: { trigger: 'focus' } })!.trigger).toBe('focus')
    expect(autoFillConfig({ autoFill: { mode: 'popOver' } })!.mode).toBe('popOver')
    expect(autoFillConfig({ autoFill: { showSuggestion: true } })!.silent).toBe(false)
  })
})
