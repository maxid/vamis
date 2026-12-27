// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import { INPUT_REPEAT_RUNTIME_LOCALES } from '../../vamis/src/renderers/form/InputRepeat.locale'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  extendLocale('en-US', { ...INPUT_REPEAT_RUNTIME_LOCALES['en-US'] })
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB2 runtime i18n host override and multi-instance isolation', () => {
  it('keeps zh/en dual instances isolated, lets host VamisRoot translate prop win with fallback, and applies post-mount extendLocale on new lookups/instances with key fallback', async () => {
    const hA = document.createElement('div')
    const hB = document.createElement('div')
    const hC = document.createElement('div')
    document.body.append(hA, hB, hC)
    const schema = (name: string) => ({ type: 'form', actions: [], body: [{ type: 'input-repeat', name, options: 'daily,weekly', value: 'daily:2' }] })

    const mA = embed(hA, schema('ra'), { locale: 'zh-CN' })
    const mB = embed(hB, schema('rb'), { locale: 'en-US' })
    mounts.push(mA, mB)
    await flush()

    const optionLabels = (root: HTMLElement) => Array.from(root.querySelectorAll('option')).map((o) => o.textContent)
    expect(optionLabels(hA)).toEqual(['不重复', '天', '周'])
    expect(optionLabels(hB)).toEqual(['No repeat', 'Day', 'Week'])

    const enT = makeTranslator('en-US')
    const customTranslate = (str: string, data?: Record<string, unknown>) =>
      str === 'Signature.confirm' ? 'HOST_TRANSLATE_CONFIRM' : enT(str, data as never)
    const appC = createApp(defineComponent({
      setup() {
        return () => h(VamisRoot as never, { schema: { type: 'form', actions: [], body: [{ type: 'input-signature', name: 'sc' }] }, locale: 'en-US', translate: customTranslate })
      },
    }))
    const { createPinia } = await import('pinia')
    appC.use(createPinia())
    appC.mount(hC)
    mounts.push({ unmount: () => { appC.unmount(); hC.remove() } } as never)
    await flush()
    expect(hC.querySelector('.vamis-signature__actions-right button')?.textContent?.trim()).toBe('HOST_TRANSLATE_CONFIRM')
    expect(hC.querySelector('.vamis-signature__actions-left button')?.getAttribute('aria-label')).toBe('clear')
    expect(enT('Nonexistent.B2.MissingKey')).toBe('Nonexistent.B2.MissingKey')

    extendLocale('en-US', { 'Repeat.unit.daily': 'PostExtendDay' })
    const hD = document.createElement('div')
    document.body.appendChild(hD)
    const mD = embed(hD, schema('rd'), { locale: 'en-US' })
    mounts.push(mD)
    await flush()
    expect(optionLabels(hD)[1]).toBe('PostExtendDay')
    expect(optionLabels(hB)[1]).toBe('Day')
    mB.updateProps({ locale: 'zh-CN' })
    await flush()
    mB.updateProps({ locale: 'en-US' })
    await flush()
    expect(optionLabels(hB)[1]).toBe('PostExtendDay')
    expect(optionLabels(hA)[1]).toBe('天')
  })
})
