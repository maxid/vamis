import { getComponentContract } from '@maxid-open/vamis/contracts'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

export interface OptRoundtripCase {
  canonical: string
  type?: string
  bOnlyPropName: string
  bWrite: { kind: 'switch' | 'input'; name: string; value?: string; expectValue: unknown }
  extraInitial?: SchemaObject
  excludeOptionValues?: Record<string, Array<string | number | boolean | null>>
  excludeStyles?: readonly string[]
  innerSelector: string
  bWriteKind?: 'switch' | 'input'
}

export async function runOptCase(c: OptRoundtripCase) {
  const lookup = getComponentContract(c.canonical)
  if (lookup.status !== 'found') throw new Error(`missing ${c.canonical}`)
  const evNames = lookup.contract.events!.map((e) => e.eventName)
  const schemaType = c.type || c.canonical
  const initial: SchemaObject = {
    type: schemaType,
    name: `orig_${schemaType.replace(/-/g, '_')}`,
    label: '原业务标签',
    options: [{ label: '甲', value: 'a', extra: { keep: false, n: 0 } }, { label: '乙', value: 'b' }],
    mode: 'legacy-unknown-mode',
    unknownOptField: { z: 0, f: false, s: '', n: null, arr: [1, '2', null] },
    themeCss: { unknownOptTheme: { background: 'yellow', opacity: 0 } },
    wrapperCustomStyle: { '.keep-opt-style': { opacity: '0.9' } },
    onEvent: {
      mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
      change: { actions: [{ actionType: 'toast', msg: `KEEP-${schemaType}-CHANGE` }] },
    },
    ...(c.extraInitial || {}),
  }
  const res = await runBf01Roundtrip({
    canonical: c.canonical,
    type: schemaType,
    initial,
    filter: {
      excludeProps: [c.bOnlyPropName],
      excludeEvents: ['change'],
      excludeOptionValues: c.excludeOptionValues || {},
      ...(c.excludeStyles ? { excludeStyles: c.excludeStyles } : {}),
    },
    bEventNames: evNames,
    bOnlyPropName: c.bOnlyPropName,
    bOnlyEventName: 'change',
    bWrite: c.bWrite as never,
    aWrite: { kind: 'input', name: 'label', value: 'A改业务标签', expectValue: 'A改业务标签' },
    eventTarget: (el) =>
      Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-node')).find((n) =>
        n.querySelector(c.innerSelector),
      ) || null,
  })
  return { res, initial }
}
