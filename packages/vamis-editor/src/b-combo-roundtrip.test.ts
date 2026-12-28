// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const COMBO_EVENTS = ['add', 'delete', 'dragEnd', 'tabsChange', 'click', 'mouseenter', 'mouseleave']
const TABLE_EVENTS = [
  'add',
  'addConfirm',
  'addSuccess',
  'addFail',
  'edit',
  'editConfirm',
  'editSuccess',
  'editFail',
  'delete',
  'deleteSuccess',
  'deleteFail',
  'change',
  'orderChange',
  'rowClick',
  'rowDbClick',
  'rowMouseEnter',
  'rowMouseLeave',
  'click',
  'mouseenter',
  'mouseleave',
]
const WIZARD_EVENTS = [
  'inited',
  'stepChange',
  'change',
  'stepSubmitSucc',
  'stepSubmitFail',
  'finished',
  'submitSucc',
  'submitFail',
  'click',
  'mouseenter',
  'mouseleave',
]

function eventTarget(selector: string) {
  return (el: HTMLElement) => el.querySelector(`[data-editor-canvas] ${selector}`)?.closest('.vamis-node') || null
}

describe('B-Combo A/B and B->A->B fidelity', () => {
  it('combo upgrades auto-collected inline, add event and keeps unknowns through A', async () => {
    const initial: SchemaObject = {
      type: 'combo',
      id: 'combo-roundtrip-1',
      name: 'rows',
      label: '组合',
      placeholder: '旧占位',
      items: [{ type: 'input-text', name: 'label', label: '名称' }],
      multiple: true,
      addable: true,
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customComboEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-COMBO' }] },
      },
      unknownCombo: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownComboEnum: 'legacy-combo-value',
      themeCss: { unknownComboTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-combo': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'combo',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['add'] },
      bEventNames: COMBO_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'add',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'placeholder', value: '新占位', expectValue: '新占位' },
      eventTarget: eventTarget('.vamis-combo'),
    })
    expect(res.fullPropNames).toHaveLength(76)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('add')
    expect(res.b1Events).toEqual(COMBO_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownCombo).toEqual(initial.unknownCombo)
    expect(clean.unknownComboEnum).toBe('legacy-combo-value')
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(clean.placeholder).toBe('新占位')
  }, 180000)

  it('input-table upgrades auto-collected inline, change event and keeps unknowns through A', async () => {
    const initial: SchemaObject = {
      type: 'input-table',
      id: 'input-table-roundtrip-1',
      name: 'list',
      label: '表格',
      placeholder: '旧占位',
      columns: [{ name: 'name', label: '名称' }],
      addable: true,
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customInputTableEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE' }] },
      },
      unknownInputTable: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownInputTableEnum: 'legacy-table-value',
      themeCss: { unknownTableTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-table',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['change'] },
      bEventNames: TABLE_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'change',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'placeholder', value: '新占位', expectValue: '新占位' },
      eventTarget: eventTarget('.vamis-input-table'),
    })
    expect(res.fullPropNames).toHaveLength(88)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('change')
    expect(res.b1Events).toEqual(TABLE_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownInputTable).toEqual(initial.unknownInputTable)
    expect(clean.unknownInputTableEnum).toBe('legacy-table-value')
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(clean.placeholder).toBe('新占位')
  }, 180000)

  it('wizard upgrades auto-collected initFetch, stepChange event and keeps unknowns through A', async () => {
    const initial: SchemaObject = {
      type: 'wizard',
      id: 'wizard-roundtrip-1',
      name: 'flow',
      steps: [{ title: '第一步', body: [{ type: 'input-text', name: 'a' }] }],
      initFetch: false,
      actionPrevLabel: '旧上一步',
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customWizardEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-WIZARD' }] },
      },
      unknownWizard: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownWizardEnum: 'legacy-wizard-value',
      themeCss: { unknownWizardTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-wizard': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'wizard',
      initial,
      filter: { excludeProps: ['initFetch'], excludeEvents: ['stepChange'] },
      bEventNames: WIZARD_EVENTS,
      bOnlyPropName: 'initFetch',
      bOnlyEventName: 'stepChange',
      bWrite: { kind: 'switch', name: 'initFetch', expectValue: true },
      aWrite: { kind: 'input', name: 'actionPrevLabel', value: '后退', expectValue: '后退' },
      eventTarget: eventTarget('.vamis-wizard'),
    })
    expect(res.fullPropNames).toHaveLength(21)
    expect(res.aPropNames).not.toContain('initFetch')
    expect(res.aEvents).not.toContain('stepChange')
    expect(res.b1Events).toEqual(WIZARD_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownWizard).toEqual(initial.unknownWizard)
    expect(clean.unknownWizardEnum).toBe('legacy-wizard-value')
    expect(clean.initFetch).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(clean.actionPrevLabel).toBe('后退')
  }, 180000)
})
