// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 static A/B and B->A->B fidelity', () => {
  it('upgrades auto text prop, borderMode.half option and mouseleave event only in B and roundtrips complex configs/aliases safely', async () => {
    const initial: SchemaObject = {
      type: 'static',
      name: 'stOrig',
      label: '原静态标签',
      value: '原静态值',
      borderMode: 'full',
      quickEdit: { type: 'input-number', saveImmediately: false },
      popOver: { title: '详情标题', body: { type: 'tpl', tpl: '正文' } },
      copyable: { content: '${stOrig}', tooltip: '自定义复制提示勿译' },
      unknownStaticMeta: { keep: [0, null, false] },
      themeCss: { unknownStaticTheme: { color: 'teal' } },
      wrapperCustomStyle: { '.keep-st': { fontWeight: '600' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-ST-CHANGE' }] },
        customStaticEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-ST' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'static',
      initial,
      filter: {
        excludeProps: ['text'],
        excludeEvents: ['mouseleave'],
        excludeOptionValues: { borderMode: ['half'] },
      },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'text',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'text', value: 'B-only纯文本', expectValue: 'B-only纯文本' },
      aWrite: { kind: 'input', name: 'label', value: 'A改静态标签', expectValue: 'A改静态标签' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-static')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(37)
    expect(res.aPropNames).toHaveLength(36)
    expect(res.b1StyleNames).toEqual([])
    expect(cleanNodeSourceValue(res.managerB2.schema.quickEdit)).toEqual({ type: 'input-number', saveImmediately: false })
    expect(cleanNodeSourceValue(res.managerB2.schema.popOver)).toEqual({ title: '详情标题', body: { type: 'tpl', tpl: '正文' } })
    expect(cleanNodeSourceValue(res.managerB2.schema.copyable)).toEqual({ content: '${stOrig}', tooltip: '自定义复制提示勿译' })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual({ unknownStaticTheme: { color: 'teal' } })
  }, 90000)
})
