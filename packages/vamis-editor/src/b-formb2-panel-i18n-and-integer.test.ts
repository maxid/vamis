// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { fieldItems, flush, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const TEN = [
  'formula',
  'input-array',
  'input-group',
  'input-repeat',
  'input-rating',
  'input-range',
  'input-verification-code',
  'input-signature',
  'input-sub-form',
  'input-formula',
]

function collect(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const n of nodes as SchemaObject[]) {
    if (!n || typeof n !== 'object') continue
    out.push(n)
    collect(n.body, out)
    if (Array.isArray(n.tabs)) for (const t of n.tabs as SchemaObject[]) collect(t?.body, out)
  }
  return out
}

describe('B-FormB2 panel label/title localization and integer editorPrecision', () => {
  it('localizes every __editorLabelKey/__editorTitleKey/option labelKey via supplied translator in zh and en for all 10 panels', () => {
    for (const type of TEN) {
      const zhT = makeTranslator('zh-CN')
      const enT = makeTranslator('en-US')
      const zhNodes = collect(buildPanelBody(type, { translate: zhT })!)
      const enNodes = collect(buildPanelBody(type, { translate: enT })!)
      let labelChecked = 0
      for (const node of zhNodes) {
        if (typeof node.__editorLabelKey === 'string') {
          expect(node.label, `${type}.${String(node.name)} zh`).toBe(zhT(node.__editorLabelKey))
          labelChecked++
        }
        if (typeof node.__editorTitleKey === 'string') expect(node.title, `${type} group zh`).toBe(zhT(node.__editorTitleKey))
        if (Array.isArray(node.options)) {
          for (const opt of node.options as SchemaObject[]) {
            if (typeof opt.__editorLabelKey === 'string') expect(opt.label, `${type} opt zh`).toBe(zhT(opt.__editorLabelKey))
          }
        }
      }
      for (const node of enNodes) {
        if (typeof node.__editorLabelKey === 'string') expect(node.label, `${type}.${String(node.name)} en`).toBe(enT(node.__editorLabelKey))
        if (typeof node.__editorTitleKey === 'string') expect(node.title, `${type} group en`).toBe(enT(node.__editorTitleKey))
        if (Array.isArray(node.options)) {
          for (const opt of node.options as SchemaObject[]) {
            if (typeof opt.__editorLabelKey === 'string') expect(opt.label, `${type} opt en`).toBe(enT(opt.__editorLabelKey))
          }
        }
      }
      expect(labelChecked, `${type} label count`).toBeGreaterThan(0)

      const lookup = ns.getComponentContract(type)
      if (lookup.status === 'found') {
        for (const p of lookup.contract.properties || []) {
          if (p.labelKey.startsWith('FormItem.')) continue
          expect(p.labelKey.startsWith('Input') || p.labelKey.startsWith('Formula.')).toBe(true)
        }
      }
    }
  })

  it('renders plain integer strings (no 10-digit padding) in real panel number inputs for integer editorPrecision fields and edits them numerically', async () => {
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [
        { type: 'input-signature', name: 'sg', width: 240, height: 150 },
        { type: 'input-sub-form', name: 'sb', multiple: true, minLength: 2, maxLength: 5, form: { body: [{ type: 'input-text', name: 'a' }] } },
        { type: 'input-verification-code', name: 'vc', length: 8 },
      ],
    })
    const m = manager()
    const cases: Array<[number, string, string, number]> = [
      [0, 'width', '240', 300],
      [0, 'height', '150', 180],
      [1, 'minLength', '2', 3],
      [1, 'maxLength', '5', 6],
      [2, 'length', '8', 9],
    ]
    for (const [idx, field, text, nextNum] of cases) {
      const node = () => (m.schema.body as SchemaObject[])[idx]
      m.setActiveId(String(node().$$id || ''))
      await flush(8)
      const input = fieldItems(el, field)[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
      expect(input.value, `${field} display`).toBe(text)
      await setInputValue(input, String(nextNum))
      await vi.waitFor(() => expect(node()[field]).toBe(nextNum), { timeout: 2000 })
      expect(typeof node()[field]).toBe('number')
      m.undo()
      await flush(4)
      expect(node()[field]).toBe(Number(text))
    }
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 90000)
})
