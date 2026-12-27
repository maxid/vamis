// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ tag: string; value: unknown; sameName: unknown; native: boolean; selectedLen: number | null; hasItems: boolean }> = []
let blockChange = false

registerAction('bOpt1RadiosInspect', (_action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  events.push({
    tag: String(ev?.type || ''),
    value: data.value,
    sameName: data.rd ?? data.rdObj,
    native: !!ev?.context?.nativeEvent,
    selectedLen: Array.isArray(data.selectedItems) ? data.selectedItems.length : null,
    hasItems: Array.isArray(data.items) && Array.isArray(data.options),
  })
  if (blockChange && ev?.type === 'change') ev.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  blockChange = false
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale: 'zh-CN' }, { locale: 'zh-CN', notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, formName: string) {
  return (scoped.getComponentByName(formName) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

describe('B-Opt1 U3 radios contract runtime behavior', () => {
  it('dispatches single change per radio pick with no nativeEvent, host click once, prevented skip, object value mode and doAction shapes', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'rf',
      actions: [],
      body: [
        {
          type: 'radio',
          name: 'unusedSingle',
          label: '不在本批',
          visible: false,
        },
        {
          type: 'radios',
          id: 'radMain',
          name: 'rd',
          label: '单选组标签',
          value: 'a',
          options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }, { label: '丙', value: 'c' }],
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1RadiosInspect' }] },
            click: { actions: [{ actionType: 'bOpt1RadiosInspect' }] },
          },
        },
        {
          type: 'radios',
          name: 'rdObj',
          joinValues: false,
          extractValue: false,
          options: [{ label: '甲', value: 'a', extra: 'meta' }, { label: '乙', value: 'b' }],
          onEvent: { change: { actions: [{ actionType: 'bOpt1RadiosInspect' }] } },
        },
      ],
    })
    await flush()

    const radiosRoot = host.querySelector('.vamis-radios')!
    const inputs = radiosRoot.querySelectorAll<HTMLInputElement>('input[type="radio"]')
    expect(inputs).toHaveLength(3)
    inputs[1].click()
    await vi.waitFor(() => expect(formData(scoped, 'rf').rd).toBe('b'))
    await flush()

    const changes = events.filter((e) => e.tag === 'change')
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toBe('b')
    expect(changes[0].sameName).toBe('b')
    expect(changes[0].native).toBe(false)
    expect(changes[0].hasItems).toBe(true)
    expect(changes[0].selectedLen).toBe(1)
    expect(events.filter((e) => e.tag === 'click')).toHaveLength(1)
    expect(events.find((e) => e.tag === 'click')?.native).toBe(true)

    inputs[1].click()
    await flush()
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(1)

    blockChange = true
    inputs[2].click()
    await vi.waitFor(() => expect(events.filter((e) => e.tag === 'change')).toHaveLength(2))
    await flush()
    blockChange = false
    expect(formData(scoped, 'rf').rd).toBe('b')

    const objInputs = host.querySelectorAll('.vamis-radios')[1].querySelectorAll<HTMLInputElement>('input[type="radio"]')
    objInputs[1].click()
    await vi.waitFor(() => expect(formData(scoped, 'rf').rdObj).toEqual({ label: '乙', value: 'b' }))

    const api = (scoped.getComponentById('radMain') || scoped.getComponentByName('radMain')) as unknown as { doAction?: (a: unknown) => Promise<void> }
    const beforeSet = events.filter((e) => e.tag === 'change').length
    await api.doAction?.({ actionType: 'setValue', args: { value: 'c' } })
    await flush(4)
    expect(formData(scoped, 'rf').rd).toBe('c')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(beforeSet)

    await api.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(formData(scoped, 'rf').rd).toBe('')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(beforeSet + 1)
  })

  it('injects themeCss through formateCheckThemeCss weights and ignores direct overwritten checked keys', async () => {
    const { host } = mount({
      type: 'radios',
      id: 'radiosSkin',
      options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
      themeCss: {
        radiosClassName: { backgroundColor: '#112233' },
        radiosControlClassName: { 'checked-backgroundColor': '#334455' },
        radiosCheckedInnerClassName: { color: '#556677' },
        radiosShowClassName: { borderRadius: '10px' },
        radiosControlCheckedClassName: { backgroundColor: '#deadbe' },
        radiosCheckedClassName: { backgroundColor: '#deadce' },
      },
    })
    await flush(8)
    const styleTexts = [...document.querySelectorAll('style')].map((s) => s.textContent || '').join('\n')
    expect(styleTexts).toContain('radiosClassName-radiosSkin')
    expect(styleTexts).toContain('#112233')
    expect(styleTexts).toContain('radiosControlCheckedClassName-radiosSkin')
    expect(styleTexts).toContain('#334455')
    expect(styleTexts).toContain('#556677')
    expect(styleTexts).toContain('radiosShowClassName-radiosSkin')
    expect(styleTexts).not.toContain('#deadbe')
    expect(styleTexts).not.toContain('#deadce')
    expect(host.querySelector('.vamis-radios')?.className).toContain('radiosClassName-radiosSkin')
  })
})
