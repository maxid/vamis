// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ tag: string; value: unknown; native: boolean }> = []
let preventChange = false

registerAction('bOpt1BgsInspect', (action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  events.push({ tag: String((action as { tag?: string }).tag || ''), value: ev?.data?.value, native: !!ev?.context?.nativeEvent })
  if (preventChange && (action as { tag?: string }).tag === 'change') ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  preventChange = false
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

describe('B-Opt1 U4 button-group-select contract runtime behavior', () => {
  it('handles single/multiple/clearable value shapes, active variant levels, prevented change, host click once and fallback buttons with 0 change', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'bf',
      actions: [],
      body: [
        {
          type: 'button-group-select',
          id: 'bgsMain',
          name: 'choice',
          label: '按钮组业务标题',
          placeholder: '业务空提示',
          btnActiveLevel: 'danger',
          clearable: true,
          options: [{ label: '选项甲', value: 'a' }, { label: '选项乙', value: 'b' }],
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1BgsInspect', tag: 'change' }] },
            click: { actions: [{ actionType: 'bOpt1BgsInspect', tag: 'click' }] },
          },
        },
        {
          type: 'button-group-select',
          name: 'multiChoice',
          multiple: true,
          joinValues: false,
          extractValue: true,
          btnClassName: 'btn-danger',
          options: [{ label: '多A', value: 'x' }, { label: '多B', value: 'y' }],
          onEvent: { change: { actions: [{ actionType: 'bOpt1BgsInspect', tag: 'mchange' }] } },
        },
        {
          type: 'button-group-select',
          name: 'emptyBgs',
          label: '备用按钮组',
          options: [],
          placeholder: '备用组不显示占位',
          buttons: [{ type: 'button', label: '备用按钮一', onEvent: { click: { actions: [{ actionType: 'bOpt1BgsInspect', tag: 'innerBtn' }] } } }],
          onEvent: { change: { actions: [{ actionType: 'bOpt1BgsInspect', tag: 'bgsFallbackChange' }] } },
        },
        { type: 'button-group-select', name: 'pureEmptyBgs', options: [], placeholder: '空态业务占位' },
      ],
    }, 'en-US')
    await flush()

    const groups = host.querySelectorAll('[data-vamis-button-group]')
    const buttons0 = groups[0].querySelectorAll('button')
    expect(buttons0).toHaveLength(2)
    buttons0[0].click()
    await vi.waitFor(() => expect(formData(scoped, 'bf').choice).toBe('a'))
    await flush()
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(1)
    expect(events.find((e) => e.tag === 'change')?.value).toBe('a')
    expect(events.filter((e) => e.tag === 'click')).toHaveLength(1)
    expect(events.find((e) => e.tag === 'click')?.native).toBe(true)
    expect(buttons0[0].getAttribute('data-variant')).toBe('destructive')

    buttons0[0].click()
    await vi.waitFor(() => expect(formData(scoped, 'bf').choice).toBe(''))
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(2)

    preventChange = true
    buttons0[1].click()
    await vi.waitFor(() => expect(events.filter((e) => e.tag === 'change')).toHaveLength(3))
    await flush()
    preventChange = false
    expect(formData(scoped, 'bf').choice).toBe('')

    const multiBtns = groups[1].querySelectorAll('button')
    expect(multiBtns[0].getAttribute('data-variant')).toBe('destructive')
    multiBtns[0].click()
    await vi.waitFor(() => expect(formData(scoped, 'bf').multiChoice).toEqual(['x']))
    await flush()
    expect(multiBtns[0].getAttribute('data-variant')).toBe('default')
    expect(multiBtns[1].getAttribute('data-variant')).toBe('destructive')
    multiBtns[1].click()
    await vi.waitFor(() => expect(formData(scoped, 'bf').multiChoice).toEqual(['x', 'y']))

    expect(groups[2].querySelector('.vamis-button-group__placeholder')).toBeNull()
    expect(groups[3].querySelector('.vamis-button-group__placeholder')?.textContent).toBe('空态业务占位')
    expect(host.textContent).toContain('备用按钮一')
    const innerBtn = [...groups[2].querySelectorAll('button')].find((b) => b.textContent?.includes('备用按钮一'))!
    innerBtn.click()
    await vi.waitFor(() => expect(events.some((e) => e.tag === 'innerBtn')).toBe(true))
    await flush()
    expect(events.filter((e) => e.tag === 'bgsFallbackChange')).toHaveLength(0)
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(3)

    expect(host.textContent).not.toContain('Buttons')
    expect(host.querySelector('.vamis-form-item__label-text')?.textContent).toBe('按钮组业务标题')

    const api = (scoped.getComponentById('bgsMain') || scoped.getComponentByName('bgsMain')) as unknown as { doAction?: (a: unknown) => Promise<void> }
    const beforeSet = events.filter((e) => e.tag === 'change').length
    await api.doAction?.({ actionType: 'setValue', args: { value: 'b' } })
    await flush(4)
    expect(formData(scoped, 'bf').choice).toBe('b')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(beforeSet)
    await api.doAction?.({ actionType: 'reset' })
    await flush(4)
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(beforeSet + 1)
  })
})
