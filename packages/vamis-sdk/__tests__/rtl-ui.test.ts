import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})

function mount(wrapperDir?: 'ltr' | 'rtl') {
  const host = document.createElement('div')
  if (wrapperDir) host.setAttribute('dir', wrapperDir)
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'page', body: { type: 'tpl', tpl: 'hello' } }, { locale: 'zh-CN' })
  mounts.push(scoped)
  return { host, scoped }
}

describe('SDK RTL direction pipeline', () => {
  it('sets root dir from EmbedProps.direction and updates it without remounting', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, { type: 'page', body: 'hello' }, { locale: 'zh-CN', direction: 'rtl' })
    mounts.push(scoped)
    await nextTick()
    const root = host.querySelector('.vamis-root') as HTMLElement
    expect(root.getAttribute('dir')).toBe('rtl')

    scoped.updateProps({ direction: 'ltr' })
    await nextTick()
    expect(root.getAttribute('dir')).toBe('ltr')

    scoped.updateProps({ direction: 'auto' })
    await nextTick()
    expect(root.hasAttribute('dir')).toBe(false)
  })

  it('derives RTL from RTL locales when direction is auto', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, { type: 'page', body: 'hello' }, { locale: 'ar-EG' })
    mounts.push(scoped)
    await nextTick()
    const root = host.querySelector('.vamis-root') as HTMLElement
    expect(root.getAttribute('dir')).toBe('rtl')

    scoped.updateProps({ locale: 'zh-CN' })
    await nextTick()
    expect(root.hasAttribute('dir')).toBe(false)

    scoped.updateProps({ locale: 'ar-EG', direction: 'ltr' })
    await nextTick()
    expect(root.getAttribute('dir')).toBe('ltr')
  })

  it('inherits direction from a host wrapper when direction is auto', async () => {
    const { host } = mount('rtl')
    await nextTick()
    const root = host.querySelector('.vamis-root') as HTMLElement
    expect(root.hasAttribute('dir')).toBe(false)
    expect(root.closest('[dir]')).toBe(host)
  })

  it('reads root schema direction and lets EmbedProps.direction override it', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      { type: 'page', direction: 'rtl', body: { type: 'tpl', tpl: 'hello' } },
      { locale: 'zh-CN' },
    )
    mounts.push(scoped)
    await nextTick()
    const root = host.querySelector('.vamis-root') as HTMLElement
    expect(root.getAttribute('dir')).toBe('rtl')

    scoped.updateProps({ direction: 'ltr' })
    await nextTick()
    expect(root.getAttribute('dir')).toBe('ltr')

    scoped.updateSchema({ type: 'page', direction: 'rtl', body: 'hello' }, { direction: 'auto' })
    await nextTick()
    expect(root.getAttribute('dir')).toBe('rtl')
  })
})
