import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mountEmbed(schema: unknown, locale: string, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, env as never)
  mounted.push(scoped)
  return { host, scoped }
}

describe('B-L02 Collapse runtime default header i18n and doAction parity', () => {
  it('localizes missing-title 折叠 via core Panel.collapse zh/en with host override and dual instances and shares setCollapsed path with doAction expand/collapse including prevented and idempotent guards', async () => {
    const titleText = (h: HTMLElement) => h.querySelector('.vamis-collapse__title')?.textContent?.trim()
    try {
      const a = mountEmbed({ type: 'collapse', id: 'col-def-a', body: [{ type: 'tpl', tpl: 'A正文' }] }, 'zh-CN')
      await flush()
      expect(titleText(a.host)).toBe('折叠')
      a.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(titleText(a.host)).toBe('Collapse')
      a.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      expect(titleText(a.host)).toBe('折叠')

      const b = mountEmbed({ type: 'collapse', id: 'col-def-b', body: [] }, 'en-US')
      const c = mountEmbed({ type: 'collapse', id: 'col-def-c', title: '业务标题原文不翻译', body: [] }, 'en-US')
      await flush()
      expect(titleText(a.host)).toBe('折叠')
      expect(titleText(b.host)).toBe('Collapse')
      expect(titleText(c.host)).toBe('业务标题原文不翻译')

      extendLocale('en-US', { 'Panel.collapse': 'Host Collapse Title' })
      const overrideInst = mountEmbed({ type: 'collapse', id: 'col-def-ov', body: [] }, 'en-US')
      await flush()
      expect(titleText(overrideInst.host)).toBe('Host Collapse Title')
    } finally {
      registerLocale('en-US', { 'Panel.collapse': 'Collapse' })
    }

    const notify = vi.fn()
    const seq: string[] = []
    const notifySeq = vi.fn((t: string, msg: unknown) => {
      seq.push(String(msg))
      return notify(t, msg)
    })
    const { host, scoped } = mountEmbed(
      {
        type: 'collapse',
        id: 'col-act-1',
        name: 'colByName',
        title: '动作折叠器',
        body: [{ type: 'tpl', tpl: '动作正文' }],
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'ACT-CHG|${event.data.collapsed}' }] },
          expand: { actions: [{ actionType: 'toast', msg: 'ACT-EXP|${event.data.collapsed}' }] },
          collapse: { actions: [{ actionType: 'toast', msg: 'ACT-COL|${event.data.collapsed}' }] },
        },
      },
      'zh-CN',
      { notify: notifySeq },
    )
    await flush()
    const comp = scoped.getComponentById('col-act-1') as { doAction(a: unknown): Promise<void>; getData(): { collapsed: boolean } }
    expect(comp).toBeTruthy()
    expect(comp.getData()).toEqual({ collapsed: true })
    expect(scoped.getComponentByName('colByName')).toBeTruthy()

    await comp.doAction({ actionType: 'expand' })
    await flush()
    expect(comp.getData()).toEqual({ collapsed: false })
    expect(host.querySelector('.vamis-collapse__header')?.getAttribute('aria-expanded')).toBe('true')
    expect(seq.filter((x) => x === 'ACT-CHG|false')).toHaveLength(1)
    expect(seq.filter((x) => x === 'ACT-EXP|false')).toHaveLength(1)
    expect(seq.indexOf('ACT-CHG|false')).toBeLessThan(seq.indexOf('ACT-EXP|false'))

    await comp.doAction({ actionType: 'expand' })
    await flush(6)
    expect(seq.filter((x) => x === 'ACT-CHG|false')).toHaveLength(1)
    expect(seq.filter((x) => x === 'ACT-EXP|false')).toHaveLength(1)

    await comp.doAction({ actionType: 'collapse' })
    await flush()
    expect(comp.getData()).toEqual({ collapsed: true })
    expect(seq.filter((x) => x === 'ACT-CHG|true')).toHaveLength(1)
    expect(seq.filter((x) => x === 'ACT-COL|true')).toHaveLength(1)

    const blocked = mountEmbed(
      {
        type: 'collapse',
        id: 'col-blocked-1',
        title: '阻止展开',
        body: [],
        onEvent: { change: { actions: [{ actionType: 'preventDefault' }] } },
      },
      'zh-CN',
    )
    await flush()
    const bcomp = blocked.scoped.getComponentById('col-blocked-1') as { doAction(a: unknown): Promise<void>; getData(): { collapsed: boolean } }
    await bcomp.doAction({ actionType: 'expand' })
    await flush()
    expect(bcomp.getData()).toEqual({ collapsed: true })
    expect(blocked.host.querySelector('.vamis-collapse__header')?.getAttribute('aria-expanded')).toBe('false')
  })
})
