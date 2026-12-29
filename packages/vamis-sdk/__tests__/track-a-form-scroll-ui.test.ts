import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  if (originalScrollIntoView) {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: originalScrollIntoView,
    })
  } else {
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView
  }
})

async function flushMicrotasks(rounds = 15) {
  for (let i = 0; i < rounds; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

function stubScrollIntoView() {
  const spy = vi.fn()
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: spy,
  })
  return spy
}

function mountForm() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    {
      type: 'form',
      submitText: '提交校验',
      body: [
        { type: 'input-text', name: 'ok1', label: '可选项1' },
        { type: 'input-text', name: 'ok2', label: '可选项2' },
        { type: 'input-text', name: 'bad1', label: '必填1', required: true },
        { type: 'input-text', name: 'bad2', label: '必填2', required: true },
      ],
    },
    undefined,
    { notify: vi.fn() },
  )
  mounts.push(scoped)
  return { host, scoped }
}

function submitButton(host: HTMLElement) {
  const btn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '提交校验')
  if (!btn) throw new Error('missing submit button')
  return btn
}

describe('Form submit validation failure focus and scroll', () => {
  it('focuses the first error field input inside the form and scrolls into center', async () => {
    const scrollSpy = stubScrollIntoView()
    const { host } = mountForm()
    await flushMicrotasks()

    submitButton(host).click()
    await flushMicrotasks()

    const bad1Item = host.querySelector<HTMLElement>('.vamis-form-item[data-name="bad1"]')
    const bad2Item = host.querySelector<HTMLElement>('.vamis-form-item[data-name="bad2"]')
    const bad1Input = bad1Item?.querySelector<HTMLInputElement>('input')
    const bad2Input = bad2Item?.querySelector<HTMLInputElement>('input')
    expect(bad1Item?.classList.contains('is-error')).toBe(true)
    expect(bad2Item?.classList.contains('is-error')).toBe(true)
    expect(document.activeElement).toBe(bad1Input)
    expect(document.activeElement).not.toBe(bad2Input)
    expect(scrollSpy).toHaveBeenCalled()
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(scrollSpy.mock.instances).toContain(bad1Item)
  })

  it('does not focus error or scroll when submit validation passes', async () => {
    const scrollSpy = stubScrollIntoView()
    const { host } = mountForm()
    await flushMicrotasks()

    for (const name of ['bad1', 'bad2']) {
      const input = host.querySelector<HTMLInputElement>(`.vamis-form-item[data-name="${name}"] input`)
      if (!input) throw new Error(`missing input ${name}`)
      input.value = `ok-${name}`
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await flushMicrotasks()
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus')

    submitButton(host).click()
    await flushMicrotasks()

    expect(scrollSpy).not.toHaveBeenCalled()
    expect(focusSpy).not.toHaveBeenCalled()
  })

  it('throttles repeated failures within 250ms leading window and cleans timer on unmount', async () => {
    vi.useFakeTimers()
    const scrollSpy = stubScrollIntoView()
    const { host, scoped } = mountForm()
    await flushMicrotasks()

    submitButton(host).click()
    await flushMicrotasks()
    expect(scrollSpy).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(100)
    submitButton(host).click()
    await flushMicrotasks()
    expect(scrollSpy).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(151)
    submitButton(host).click()
    await flushMicrotasks()
    expect(scrollSpy).toHaveBeenCalledTimes(2)

    mounts.splice(mounts.indexOf(scoped), 1)
    scoped.unmount()
    await vi.advanceTimersByTimeAsync(1000)
    expect(vi.getTimerCount()).toBe(0)
  })
})
