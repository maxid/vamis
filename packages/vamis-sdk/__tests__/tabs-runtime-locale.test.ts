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

describe('B-L02 Tabs runtime default tab title i18n and component doAction', () => {
  it('localizes missing-title Tab N via Tabs.defaultTabTitle with host preset/extend priority and drives changeActiveKey/deleteTab via real component doAction without mutating schema.tabs', async () => {
    const key = 'Tabs.defaultTabTitle'
    const tabsArray = [
      { title: '占位甲', hash: 'tab-a', body: [{ type: 'tpl', tpl: 'A内容' }] },
      { title: '业务乙标签', hash: 'tab-b', body: [{ type: 'tpl', tpl: 'B内容' }] },
    ]
    const schemaObj = {
      type: 'tabs',
      id: 'tabs-rt-1',
      addable: true,
      tabs: tabsArray,
      onEvent: {
        change: { actions: [{ actionType: 'toast', msg: 'TAB-CHG|${event.data.value}' }] },
        delete: { actions: [{ actionType: 'toast', msg: 'TAB-DEL|${event.data.value}' }] },
      },
    }
    try {
      registerLocale('zh-CN', { [key]: '宿主标签 {{index}}' })
      registerLocale('en-US', { [key]: 'HostTab {{index}}' })

      const untitledSchema = {
        type: 'tabs',
        tabs: [{ body: [{ type: 'tpl', tpl: '无标题甲' }] }, { title: '业务标题不动', body: [{ type: 'tpl', tpl: '乙' }] }],
      }
      const u = mountEmbed(untitledSchema, 'zh-CN')
      await flush()
      const texts = (h: HTMLElement) => Array.from(h.querySelectorAll('.vamis-tabs__text')).map((el) => el.textContent?.trim())
      expect(texts(u.host)[0]).toBe('宿主标签 1')
      u.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(texts(u.host)[0]).toBe('HostTab 1')
      expect(texts(u.host)[1]).toBe('业务标题不动')

      extendLocale('en-US', { [key]: 'ExtTab {{index}}' })
      u.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      u.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(texts(u.host)[0]).toBe('ExtTab 1')
      const parallelZh = mountEmbed(untitledSchema, 'zh-CN')
      await flush()
      expect(texts(parallelZh.host)[0]).toBe('宿主标签 1')

      registerLocale('zh-CN', { [key]: 'Tab {{index}}' })
      registerLocale('en-US', { [key]: 'Tab {{index}}' })
      const defaultZh = mountEmbed(untitledSchema, 'zh-CN')
      await flush()
      expect(texts(defaultZh.host)[0]).toBe('Tab 1')
    } finally {
      registerLocale('zh-CN', { [key]: 'Tab {{index}}' })
      registerLocale('en-US', { [key]: 'Tab {{index}}' })
    }

    const notify = vi.fn()
    const { host, scoped } = mountEmbed(schemaObj, 'zh-CN', { notify })
    await flush()
    const comp = scoped.getComponentById('tabs-rt-1') as { doAction(a: unknown): Promise<void> }
    expect(comp).toBeTruthy()
    const links = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-tabs__links > .vamis-tabs__link:not(.vamis-tabs__more-host)'))

    await comp.doAction({ actionType: 'changeActiveKey', args: { activeKey: 2 } })
    await flush(6)
    expect(links()[1].classList.contains('is-active')).toBe(true)
    expect(notify.mock.calls.map((c) => c[1])).toContain('TAB-CHG|tab-b')

    await comp.doAction({ actionType: 'changeActiveKey', args: { activeKey: 'tab-a' } })
    await flush(6)
    expect(links()[0].classList.contains('is-active')).toBe(true)
    expect(notify.mock.calls.map((c) => c[1])).toContain('TAB-CHG|tab-a')

    await comp.doAction({ actionType: 'changeActiveKey', args: { activeKey: '2' } })
    await flush(6)
    expect(links()[1].classList.contains('is-active')).toBe(true)

    await comp.doAction({ actionType: 'deleteTab', args: { deleteHash: 'tab-b' } })
    await flush(8)
    expect(links()).toHaveLength(1)
    expect(notify.mock.calls.map((c) => c[1]).filter((x) => x === 'TAB-DEL|tab-b')).toHaveLength(1)
    expect(schemaObj.tabs).toHaveLength(2)
  })
})
