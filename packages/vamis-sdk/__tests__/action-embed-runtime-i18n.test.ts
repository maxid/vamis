import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { resetToasts, useToastState } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  await nextTick()
  resetToasts()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mountEmbed(schema: unknown, locale: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale })
  mounted.push(scoped)
  return { host, scoped }
}

async function clickAndReadBody(host: HTMLElement): Promise<string | undefined> {
  await flush()
  const btn = host.querySelector<HTMLElement>('button[data-slot="button"], button')
  expect(btn).toBeTruthy()
  btn!.click()
  await flush()
  return useToastState().items[useToastState().items.length - 1]?.body
}

describe('SDK vamis.embed runtime Action fallback i18n', () => {
  it('uses initial en and updateProps zh→en on the same instance for real clicks', async () => {
    const { host, scoped } = mountEmbed({
      type: 'button',
      label: 'Embed run',
      onClick: () => {
        throw { nonError: true }
      },
    }, 'en')

    resetToasts()
    expect(await clickAndReadBody(host)).toBe('Operation failed')
    expect(document.querySelector('.vamis-toast__body')?.textContent).toContain('Operation failed')

    scoped.updateProps({ locale: 'zh-CN' })
    resetToasts()
    expect(await clickAndReadBody(host)).toBe('操作失败')

    scoped.updateProps({ locale: 'en-US' })
    resetToasts()
    expect(await clickAndReadBody(host)).toBe('Operation failed')

    scoped.updateProps({ locale: 'zh-CN' })
    resetToasts()
    expect(await clickAndReadBody(host)).toBe('操作失败')
  })

  it('keeps two simultaneous embed instances with different locales isolated', async () => {
    const zh = mountEmbed({ type: 'action', label: 'ZH', onClick: () => { throw 'zh-fail' } }, 'zh-CN')
    const en = mountEmbed({ type: 'action', label: 'EN', onClick: () => { throw 'en-fail' } }, 'en-US')
    await flush()

    expect(await clickAndReadBody(zh.host)).toBe('操作失败')
    expect(await clickAndReadBody(en.host)).toBe('Operation failed')
    expect(await clickAndReadBody(zh.host)).toBe('操作失败')
    expect(await clickAndReadBody(en.host)).toBe('Operation failed')
  })

  it('preserves Error.message in SDK embed across updateProps locale switches', async () => {
    const { host, scoped } = mountEmbed({
      type: 'action',
      label: 'Err',
      onClick: () => {
        throw new Error('sdk-exact-error')
      },
    }, 'en-US')
    expect(await clickAndReadBody(host)).toBe('sdk-exact-error')
    scoped.updateProps({ locale: 'zh-CN' })
    expect(await clickAndReadBody(host)).toBe('sdk-exact-error')
  })
})
