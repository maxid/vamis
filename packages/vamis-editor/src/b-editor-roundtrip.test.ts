// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const EDITOR_EVENTS = ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave']
const DIFF_EDITOR_EVENTS = ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave']
const RICH_TEXT_EVENTS = ['change', 'click', 'mouseenter', 'mouseleave']

describe('B-Editor A/B and B->A->B fidelity', () => {
  it('editor upgrades auto-collected inline, size/full option and change event only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'editor',
      id: 'editor-roundtrip-1',
      name: 'code',
      label: '代码',
      language: 'javascript',
      size: 'md',
      options: { lineNumbers: 'on', minimap: { enabled: false } },
      editorTheme: 'vs',
      allowFullscreen: false,
      hideButtons: false,
      intellisense: 'schema',
      editorDidMount: 'editor.updateOptions({ lineNumbers: "off" })',
      value: 'const a = 1',
      resetValue: 'const a = 0',
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customEditorEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-EDITOR' }] },
      },
      unknownEditor: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEditorEnum: 'legacy-editor-value',
      themeCss: { unknownEditorTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-editor': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'editor',
      initial,
      filter: {
        excludeProps: ['inline'],
        excludeEvents: ['change'],
        excludeOptionValues: { size: ['full'] },
      },
      bEventNames: EDITOR_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'change',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'language', value: 'typescript', expectValue: 'typescript' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-monaco')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(45)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('change')
    expect(res.b1Events).toEqual(EDITOR_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownEditor).toEqual(initial.unknownEditor)
    expect(clean.unknownEditorEnum).toBe('legacy-editor-value')
    expect(clean.options).toEqual(initial.options)
    expect(clean.editorDidMount).toBe(initial.editorDidMount)
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    const size = res.managerB2.getPluginProperties('editor')?.find((prop) => prop.name === 'size')
    expect(size?.options?.map((option) => option.value)).toEqual(['sm', 'md', 'lg', 'xl', 'xxl', 'full'])
  }, 180000)

  it('diff-editor upgrades auto-collected inline, editorTheme hc-black option and focus event only in B', async () => {
    const initial: SchemaObject = {
      type: 'diff-editor',
      id: 'diff-roundtrip-1',
      name: 'diff',
      label: '对比',
      diffValue: 'original',
      value: 'modified',
      language: 'json',
      size: 'md',
      options: { renderSideBySide: true },
      editorTheme: 'vs',
      resetValue: 'reset',
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customDiffEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-DIFF' }] },
      },
      unknownDiff: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownDiffEnum: 'legacy-diff-value',
      themeCss: { unknownDiffTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-diff': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'diff-editor',
      initial,
      filter: {
        excludeProps: ['inline'],
        excludeEvents: ['focus'],
        excludeOptionValues: { editorTheme: ['hc-black'] },
      },
      bEventNames: DIFF_EDITOR_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'focus',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'language', value: 'yaml', expectValue: 'yaml' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-monaco')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(41)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('focus')
    expect(res.b1Events).toEqual(DIFF_EDITOR_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownDiff).toEqual(initial.unknownDiff)
    expect(clean.unknownDiffEnum).toBe('legacy-diff-value')
    expect(clean.options).toEqual(initial.options)
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    const theme = res.managerB2.getPluginProperties('diff-editor')?.find((prop) => prop.name === 'editorTheme')
    expect(theme?.options?.map((option) => option.value)).toEqual(['vs', 'vs-dark', 'hc-black'])
  }, 180000)

  it('input-rich-text upgrades auto-collected inline and mouseenter event only in B while keeping unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'input-rich-text',
      id: 'rich-roundtrip-1',
      name: 'rich',
      label: '富文本',
      placeholder: '旧占位',
      value: '<p>旧值</p>',
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customRichEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-RICH' }] },
      },
      unknownRich: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownRichEnum: 'legacy-rich-value',
      themeCss: { unknownRichTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-rich': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-rich-text',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['mouseenter'] },
      bEventNames: RICH_TEXT_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'placeholder', value: 'A 占位', expectValue: 'A 占位' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-rich-text')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(46)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('mouseenter')
    expect(res.b1Events).toEqual(RICH_TEXT_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownRich).toEqual(initial.unknownRich)
    expect(clean.unknownRichEnum).toBe('legacy-rich-value')
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    const placeholder = res.managerB2.getPluginProperties('input-rich-text')?.find((prop) => prop.name === 'placeholder')
    expect(placeholder?.labelKey).toBe('FormItem.property.placeholder')
  }, 180000)
})
