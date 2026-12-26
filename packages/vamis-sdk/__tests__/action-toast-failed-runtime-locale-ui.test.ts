import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { extendLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  extendLocale('en-US', { 'Toast.fallback': 'Notice', 'Action.requestFailed': 'Request failed' })
  extendLocale('zh-CN', { 'Toast.fallback': '提示', 'Action.requestFailed': '请求失败' })
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

describe('SDK embed toast and ajax failed fallback locale with updateProps', () => {
  it('switches empty toast fallback between Notice and 提示 across updateProps and keeps author msg', async () => {
    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, { type: 'button', label: 'Notify', actionType: 'toast' }, { locale: 'en' }, { notify })
    mounted.push(scoped)
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(notify).toHaveBeenLastCalledWith('info', 'Notice', expect.anything())

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(notify).toHaveBeenLastCalledWith('info', '提示', expect.anything())

    scoped.updateSchema({ type: 'button', label: 'Notify', actionType: 'toast', msg: '作者原文' })
    scoped.updateProps({ locale: 'en-US' })
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(notify).toHaveBeenLastCalledWith('info', '作者原文', expect.anything())
  })

  it('switches ajax failed fallback via real failed fetch across updateProps and keeps payload.msg', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const fetcher = vi.fn(async () => ({ status: 503 }))
    const scoped = embed(host, { type: 'button', label: 'Run', actionType: 'ajax', api: '/api/fail-embed' }, { locale: 'en-US' }, { notify, fetcher })
    mounted.push(scoped)
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenLastCalledWith('error', 'Request failed')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(notify).toHaveBeenLastCalledWith('error', '请求失败')
    vi.restoreAllMocks()
  })
})
