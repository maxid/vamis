// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Row {
  type: string
  data: Record<string, unknown>
  context: Record<string, unknown>
}

const rows: Row[] = []
registerAction('bFormB1SwitchCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, data: { ...event.data }, context: { ...event.context } })
  if (action.prevent) event.preventDefault()
})

afterAll(() => unregisterAction('bFormB1SwitchCapture'))
const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  rows.length = 0
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB1 switch runtime event/sentinel/state and static i18n', () => {
  it('toggles sentinels via native input click with prevented DOM/store rollback, loading/loadingOn locks, size sm and optionAtLeft', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'swForm',
      data: { isLoading: true },
      actions: [],
      body: [
        {
          type: 'switch',
          name: 's1',
          label: '开关一',
          option: '旁注',
          optionAtLeft: true,
          size: 'sm',
          onText: '业务开文案勿译',
          offText: '业务关文案勿译',
          value: 'N',
          trueValue: 'Y',
          falseValue: 'N',
          onEvent: { change: { actions: [{ actionType: 'bFormB1SwitchCapture' }] } },
        },
        {
          type: 'switch',
          name: 's2',
          value: false,
          trueValue: true,
          falseValue: false,
          onEvent: { change: { actions: [{ actionType: 'bFormB1SwitchCapture', prevent: true }] } },
        },
        { type: 'switch', name: 's3', loading: true, value: false },
        { type: 'switch', name: 's4', loadingOn: '${isLoading}', value: false },
      ],
    }, { locale: 'en-US' })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('swForm') as { getData?: () => Record<string, unknown> }
    const labels = host.querySelectorAll<HTMLElement>('.vamis-switch')
    const inputs = host.querySelectorAll<HTMLInputElement>('input.vamis-switch__input')
    expect(labels[0].classList.contains('vamis-switch--sm')).toBe(true)
    const control0 = labels[0].closest('.vamis-switch-control')!
    expect(control0.firstElementChild?.classList.contains('vamis-switch-option')).toBe(true)
    expect(control0.firstElementChild?.textContent).toBe('旁注')
    expect(labels[0].querySelector('.vamis-switch__text')?.textContent).toBe('业务关文案勿译')

    inputs[0].click()
    await flush()
    expect(form.getData!().s1).toBe('Y')
    expect(labels[0].querySelector('.vamis-switch__text')?.textContent).toBe('业务开文案勿译')
    expect(rows.length).toBe(1)
    expect(rows[0].type).toBe('change')
    expect(rows[0].data.value).toBe('Y')
    expect(rows[0].data.s1).toBe('Y')
    expect(Object.keys(rows[0].context)).toEqual([])

    expect(inputs[1].checked).toBe(false)
    inputs[1].click()
    await flush()
    expect(form.getData!().s2).toBe(false)
    expect(inputs[1].checked).toBe(false)

    expect(labels[2].querySelector('.vamis-switch__spinner')).toBeTruthy()
    expect(inputs[2].disabled).toBe(true)
    expect(labels[3].querySelector('.vamis-switch__spinner')).toBeTruthy()
    expect(inputs[3].disabled).toBe(true)
    inputs[2].click()
    inputs[3].click()
    await flush()
    expect(rows.length).toBe(2)
  })

  it('static fallback uses Switch.on/off core keys bilingually, business onText/offText never translated, doAction writes local/named without change', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(
      host,
      {
        type: 'form',
        name: 'swStaticForm',
        actions: [],
        body: [
          { type: 'switch', name: 'st1', static: true, value: true },
          { type: 'switch', name: 'st2', static: true, value: '1', trueValue: '1', onText: '业务开勿译', offText: '业务关勿译' },
          { type: 'switch', id: 'localSwApi', option: '本地开关', onText: '开文案', offText: '关文案', value: false, trueValue: true, falseValue: false },
        ],
      },
      { locale: 'en-US' },
    )
    mounts.push(handle)
    await flush()

    const staticText = () => host.querySelectorAll('.vamis-form-static')
    expect(staticText()[0]?.textContent).toContain('On')
    expect(staticText()[1]?.textContent).toContain('业务开勿译')

    handle.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(staticText()[0]?.textContent).toContain('开')
    expect(staticText()[0]?.textContent).not.toContain('On')
    expect(staticText()[1]?.textContent).toContain('业务开勿译')

    const localApi = handle.getComponentById('localSwApi') as unknown as { doAction?: (a: Record<string, unknown>) => Promise<void> } | undefined
    expect(typeof localApi?.doAction).toBe('function')
    await localApi!.doAction!({ actionType: 'setValue', args: { value: true } })
    await flush()
    expect(host.querySelectorAll('.vamis-switch')[0]?.textContent).toContain('开文案')
    await localApi!.doAction!({ actionType: 'clear' })
    await flush()
    await localApi!.doAction!({ actionType: 'reset' })
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(0)
  })
})
