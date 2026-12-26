import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mountEmbed(schema: unknown, locale: string, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, env as never)
  mounted.push(scoped)
  return { host, scoped }
}

function ariaLabels(host: HTMLElement) {
  return {
    removeChip: host.querySelector('.vamis-text-control__chip-remove')?.getAttribute('aria-label'),
    clear: host.querySelector('button.vamis-select__clear')?.getAttribute('aria-label'),
    reveal: host.querySelector('button.vamis-text-control__reveal')?.getAttribute('aria-label'),
  }
}

describe('P-IT InputText runtime fixed UI strings i18n', () => {
  it('switches chip remove, clear and password toggle aria labels zh->en->zh on one embed without changing business schema values', async () => {
    const { host, scoped } = mountEmbed(
      {
        type: 'form',
        body: [
          {
            type: 'input-text',
            name: 'tags',
            label: '业务标签原文',
            multiple: true,
            options: [{ label: '业务选项甲', value: 'a' }],
            value: 'a',
            clearable: true,
          },
          {
            type: 'input-password',
            name: 'pwd',
            value: 'secret',
          },
        ],
      },
      'zh-CN',
    )
    await flush()

    expect(ariaLabels(host)).toEqual({ removeChip: '移除', clear: '清除', reveal: '显示密码' })
    host.querySelector<HTMLButtonElement>('button.vamis-text-control__reveal')!.click()
    await flush()
    expect(host.querySelector('button.vamis-text-control__reveal')?.getAttribute('aria-label')).toBe('隐藏密码')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(ariaLabels(host)).toEqual({ removeChip: 'Remove', clear: 'Clear', reveal: 'Hide password' })

    host.querySelector<HTMLButtonElement>('button.vamis-text-control__reveal')!.click()
    await flush()
    expect(host.querySelector('button.vamis-text-control__reveal')?.getAttribute('aria-label')).toBe('Show password')
    host.querySelector<HTMLButtonElement>('button.vamis-text-control__reveal')!.click()
    await flush()
    expect(host.querySelector('button.vamis-text-control__reveal')?.getAttribute('aria-label')).toBe('Hide password')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(ariaLabels(host)).toEqual({ removeChip: '移除', clear: '清除', reveal: '隐藏密码' })
    expect(host.textContent).toContain('业务选项甲')
  })
})

describe('P-IT InputText suggest new-option prefix locale', () => {
  it('localizes creatable new-option prefix with raw typed label across zh-en-zh and isolates two simultaneous instances', async () => {
    const schema = {
      type: 'form',
      body: [{
        type: 'input-text',
        name: 'm',
        multiple: true,
        options: [{ label: '固定业务选项', value: 'fixed' }],
      }],
    }
    const zh = mountEmbed(JSON.parse(JSON.stringify(schema)), 'zh-CN')
    const en = mountEmbed(JSON.parse(JSON.stringify(schema)), 'en-US')
    await flush()

    const typeIn = async (host: HTMLElement, text: string) => {
      const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native')!
      input.dispatchEvent(new FocusEvent('focus'))
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, text)
      input.dispatchEvent(new InputEvent('input', { bubbles: true }))
      await flush()
    }
    const newTexts = () => Array.from(document.querySelectorAll('.vamis-text-control__sug.is-new')).map((el) => el.textContent?.trim())

    await typeIn(zh.host, 'brandnew')
    await typeIn(en.host, 'brandnew')
    expect(newTexts()).toEqual(['新增：brandnew', 'Add: brandnew'])

    en.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(newTexts()).toEqual(['新增：brandnew', '新增：brandnew'])

    en.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(newTexts()).toEqual(['新增：brandnew', 'Add: brandnew'])
    expect(schema.body[0].options[0].label).toBe('固定业务选项')
  })
})

describe('P-IT InputText suggest loading text locale', () => {
  it('localizes suggest loading indicator while remote source request is pending and keeps business option labels verbatim after resolve', async () => {
    let resolveFetch: ((value: unknown) => void) | undefined
    const fetcher = () => new Promise((resolve) => {
      resolveFetch = resolve
    })
    const { host, scoped } = mountEmbed(
      {
        type: 'form',
        body: [{
          type: 'input-text',
          name: 'remote',
          source: '/api/mock2/slow-options',
        }],
      },
      'zh-CN',
      { fetcher },
    )
    await flush()
    const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native')!
    input.dispatchEvent(new FocusEvent('focus'))
    await flush()

    const loadingText = () => document.querySelector('.vamis-text-control__sug.is-muted')?.textContent?.trim()
    expect(loadingText()).toBe('加载中…')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(loadingText()).toBe('Loading…')

    resolveFetch?.({ status: 200, msg: '', data: { options: [{ label: '远端业务选项甲', value: 'r1' }] } })
    await vi.waitFor(() => expect(loadingText()).toBeUndefined())
    await flush()
    expect(document.body.textContent).toContain('远端业务选项甲')
  })
})

describe('P-IT InputText network fallback locale and Error.message preservation', () => {
  it('localizes non-Error source/autocomplete failure fallbacks per instance while keeping exact Error.message untranslated', async () => {
    const schema = {
      type: 'form',
      body: [
        { type: 'input-text', name: 's', source: '/api/src-fail' },
        { type: 'input-text', name: 'a', autoComplete: '/api/ac-fail' },
        { type: 'input-text', name: 'e', autoComplete: '/api/err-fail' },
      ],
    }
    const fetcher = (api: { url?: string }) => {
      const url = String(api?.url || '')
      if (url.includes('/src-fail')) return Promise.reject('RAW-SRC-FAIL-NON-ERROR')
      if (url.includes('/ac-fail')) return Promise.reject({ raw: 'RAW-AC-FAIL-NON-ERROR' })
      return Promise.reject(new Error('EXACT-HTTP-ERR-500'))
    }
    const notifyZh = vi.fn()
    const notifyEn = vi.fn()
    mountEmbed(JSON.parse(JSON.stringify(schema)), 'zh-CN', { fetcher, notify: notifyZh })
    mountEmbed(JSON.parse(JSON.stringify(schema)), 'en-US', { fetcher, notify: notifyEn })

    await vi.waitFor(() => {
      expect(notifyZh).toHaveBeenCalledTimes(3)
      expect(notifyEn).toHaveBeenCalledTimes(3)
    })
    const zhMsgs = notifyZh.mock.calls.map((c) => [c[0], c[1]])
    const enMsgs = notifyEn.mock.calls.map((c) => [c[0], c[1]])
    expect(zhMsgs).toHaveLength(3)
    expect([...zhMsgs].sort((a, b) => String(a[1]).localeCompare(String(b[1])))).toEqual(
      [
        ['error', '选项加载失败'],
        ['error', '自动补全失败'],
        ['error', 'EXACT-HTTP-ERR-500'],
      ].sort((a, b) => String(a[1]).localeCompare(String(b[1]))),
    )
    expect(enMsgs).toHaveLength(3)
    expect([...enMsgs].sort((a, b) => String(a[1]).localeCompare(String(b[1])))).toEqual(
      [
        ['error', 'Failed to load options'],
        ['error', 'Autocomplete failed'],
        ['error', 'EXACT-HTTP-ERR-500'],
      ].sort((a, b) => String(a[1]).localeCompare(String(b[1]))),
    )
  })
})
