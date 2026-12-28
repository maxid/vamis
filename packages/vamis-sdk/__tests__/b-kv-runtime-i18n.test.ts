// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []
const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(async () => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { locale?: string; data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.data ? { data: options.data } : {}),
    },
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string, data?: Record<string, unknown>) => string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(host)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => host.remove() })
  return host
}

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string) {
  const original = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: original === key ? '' : String(original) })
  extendLocale(locale, { [key]: value })
}

describe('B-KV runtime i18n, host overrides and style boundaries', () => {
  it('input-kv switches built-in copy live, keeps business text/default Key-Value and honors host overrides', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'kv-i18n-form',
        actions: [],
        body: [
          {
            type: 'input-kv',
            id: 'kv-i18n',
            name: 'kv',
            label: '业务标签不翻译',
            className: 'kv-rt-class',
            style: { color: 'rgb(18, 52, 86)' },
            themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
            wrapperCustomStyle: { '.keep-kv-style': { 'letter-spacing': '9px' } },
          },
        ],
      },
      { locale: 'zh-CN', data: { kv: {} } },
    )
    await flush()
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.querySelector('.vamis-combo-placeholder')?.textContent?.trim()).toBe('<空>')
    expect(host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('新增')
    const node = host.querySelector('.vamis-combo')?.closest('.vamis-node') as HTMLElement
    expect(node.classList.contains('kv-rt-class')).toBe(true)
    expect(getComputedStyle(node).color).toBe('rgb(18, 52, 86)')
    expect(host.innerHTML).not.toContain('baseControlClassName')
    expect(
      Array.from(document.querySelectorAll('style')).some((style) =>
        (style.textContent || '').includes('.keep-kv-style'),
      ),
    ).toBe(false)

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-combo-placeholder')?.textContent?.trim()).toBe('<Empty>')
    expect(host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('Add')
    expect(host.textContent).toContain('业务标签不翻译')
    ;(host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await flush(8)
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('Delete')
    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input'))
    expect(inputs.map((input) => input.getAttribute('placeholder'))).toEqual(['Key', 'Value'])
    expect(inputs.map((input) => input.getAttribute('placeholder'))).toEqual(['Key', 'Value'])
    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('删除')
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')).map((input) =>
      input.getAttribute('placeholder'),
    )).toEqual(['Key', 'Value'])

    overrideLocale('zh-CN', 'Combo.add', 'HOST_KV_ADD')
    const preset = mount(
      {
        type: 'form',
        id: 'kv-host-form',
        actions: [],
        body: [{ type: 'input-kv', id: 'kv-host', name: 'kv' }],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('HOST_KV_ADD')

    const root = mountRoot(
      {
        type: 'form',
        id: 'kv-root-form',
        actions: [],
        body: [{ type: 'input-kv', id: 'kv-root', name: 'kv' }],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'Combo.add' ? 'HOST_ROOT_KV_ADD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('HOST_ROOT_KV_ADD')
  }, 60000)

  it('input-kvs keeps explicit addButtonText/business labels and switches Combo built-ins live', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'kvs-i18n-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-i18n',
            name: 'kv',
            label: '业务对象标签',
            addButtonText: '新增字段',
            keyItem: { label: '字段名' },
            valueItems: [{ type: 'switch', name: 'primary', label: '主键' }],
            themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
            wrapperCustomStyle: { '.keep-kvs-style': { 'letter-spacing': '9px' } },
          },
        ],
      },
      { locale: 'zh-CN', data: { kv: { id: { primary: true } } } },
    )
    await flush()
    expect(host.textContent).toContain('业务对象标签')
    expect(host.textContent).toContain('字段名')
    expect(host.textContent).toContain('主键')
    expect(host.querySelector('.vamis-combo')?.classList.contains('vamis-combo--ver')).toBe(true)
    expect(host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('新增字段')
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('删除')
    expect(host.innerHTML).not.toContain('baseControlClassName')
    expect(
      Array.from(document.querySelectorAll('style')).some((style) =>
        (style.textContent || '').includes('.keep-kvs-style'),
      ),
    ).toBe(false)

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('新增字段')
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('Delete')
    expect(host.textContent).toContain('业务对象标签')
    expect(host.textContent).toContain('字段名')
    expect(host.textContent).toContain('主键')
    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    expect(host.querySelector('.vamis-combo-del')?.getAttribute('aria-label')).toBe('删除')

    // 未配置 addButtonText 时使用 core Combo.add 键并支持宿主覆盖
    overrideLocale('zh-CN', 'Combo.add', 'HOST_KVS_ADD')
    const preset = mount(
      {
        type: 'form',
        id: 'kvs-host-form',
        actions: [],
        body: [{
          type: 'input-kvs',
          id: 'kvs-host',
          name: 'kv',
          valueItems: [{ type: 'switch', name: 'primary' }],
        }],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('HOST_KVS_ADD')

    const root = mountRoot(
      {
        type: 'form',
        id: 'kvs-root-form',
        actions: [],
        body: [{
          type: 'input-kvs',
          id: 'kvs-root',
          name: 'kv',
          valueItems: [{ type: 'switch', name: 'primary' }],
        }],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'Combo.add' ? 'HOST_ROOT_KVS_ADD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-combo-add')?.textContent?.trim()).toContain('HOST_ROOT_KVS_ADD')
  }, 60000)
})
