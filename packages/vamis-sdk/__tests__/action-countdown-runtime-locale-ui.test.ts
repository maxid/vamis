import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { extendLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  localStorage.clear()
  extendLocale('zh-CN', { 'Action.runtime.countDown': '${timeLeft} 秒' })
  extendLocale('en-US', { 'Action.runtime.countDown': 'Wait for ${timeLeft}s' })
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mountEmbed(schema: Record<string, unknown>, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale })
  mounted.push(scoped)
  return { host, scoped }
}

function buttonText(host: HTMLElement): string {
  const btn = host.querySelector<HTMLButtonElement>('button[data-slot="button"]')
  expect(btn).toBeTruthy()
  return (btn!.textContent || '').trim()
}

describe('SDK Action default countdown template locale', () => {
  it('resolves default countDown template via instance translator across updateProps and keeps author countDownTpl verbatim', async () => {
    const { host, scoped } = mountEmbed({ type: 'button', label: '发送验证码', countDown: 30, actionType: 'toast', msg: 'ok' }, 'zh-CN')
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(buttonText(host)).toBe('30 秒')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(buttonText(host)).toBe('Wait for 30s')
    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(buttonText(host)).toBe('30 秒')

    const custom = mountEmbed({ type: 'button', label: '重发', countDown: 18, countDownTpl: '自定义 ${timeLeft} 秒重发', actionType: 'toast', msg: 'ok' }, 'en-US')
    await flush()
    custom.host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(buttonText(custom.host)).toBe('自定义 18 秒重发')
    custom.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(buttonText(custom.host)).toBe('自定义 18 秒重发')
  })

  it('honors host extendLocale override for Action.runtime.countDown', async () => {
    extendLocale('en-US', { 'Action.runtime.countDown': 'Resend in ${timeLeft}s' })
    const { host } = mountEmbed({ type: 'button', label: 'Code', countDown: 12, actionType: 'toast', msg: 'ok' }, 'en-US')
    await flush()
    host.querySelector<HTMLButtonElement>('button')!.click()
    await flush()
    expect(buttonText(host)).toBe('Resend in 12s')
  })
})
