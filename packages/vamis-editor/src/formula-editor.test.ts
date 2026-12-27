// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { fieldItems, flush, mountBl01Editor, setInputValue, switchRightTab } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 formula real VamisEditor writeback', () => {
  it('writes formula text verbatim (spaces, $ syntax, explicit empty string) with undo/redo and switches panel labels zh->en without schema drift', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        body: [
          {
            type: 'formula',
            name: 'total',
            formula: 'a + b',
            condition: 'a > 0',
            initSet: false,
            autoSet: false,
            onEvent: { customEvt: { actions: [{ actionType: 'toast', msg: 'KEEP' }] } },
          },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const before = cleanNodeSourceValue(m.schema)

    const input = () => fieldItems(el, 'formula')[0].querySelector('input')!
    await setInputValue(input(), '  SUM(a, b) + "${c}"  ')
    expect(node().formula).toBe('  SUM(a, b) + "${c}"  ')
    expect(node().initSet).toBe(false)
    m.undo()
    await flush()
    expect(node().formula).toBe('a + b')
    m.redo()
    await flush()
    expect(node().formula).toBe('  SUM(a, b) + "${c}"  ')

    await setInputValue(input(), '')
    expect('formula' in node()).toBe(true)
    expect(node().formula).toBe('')
    m.undo()
    await flush()
    expect(node().formula).toBe('  SUM(a, b) + "${c}"  ')

    const cleanBeforeLocale = cleanNodeSourceValue(m.schema)
    expect(el.textContent).toContain('公式表达式')
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Formula expression')
    expect(el.textContent).toContain('Apply condition')
    expect(cleanNodeSourceValue(m.schema)).toEqual(cleanBeforeLocale)
    expect(cleanNodeSourceValue(node().onEvent)).toEqual({ customEvt: { actions: [{ actionType: 'toast', msg: 'KEEP' }] } })
    void before

    await switchRightTab(el, 'events')
    expect(el.querySelectorAll('.vamis-editor-right-panel [data-event-option]').length).toBe(0)
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
