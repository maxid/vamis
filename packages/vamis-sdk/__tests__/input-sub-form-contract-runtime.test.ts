// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

let changeCalls = 0
let clickNativeType = ''
registerAction('b2SubCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  if (event.type === 'change') changeCalls += 1
  if (event.type === 'click') clickNativeType = String((event.context?.nativeEvent as { type?: string } | undefined)?.type || '')
})

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  changeCalls = 0
  clickNativeType = ''
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function inputText(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function dialogConfirm(dialog: HTMLElement) {
  const btn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find((b) => ['确认', 'Confirm'].includes((b.textContent || '').trim()))
  expect(btn, 'dialog confirm button').toBeTruthy()
  btn!.click()
}

function dialogEl(): HTMLElement {
  const d = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')
  expect(d, 'overlay dialog open').toBeTruthy()
  return d!
}

describe('B-FormB2 input-sub-form runtime contract', () => {
  it('preserves object/array/nested shapes and labelField summary, enforces min/max, localizes SubForm controls without translating business labels, and never dispatches proprietary change', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const initialSub = [{ title: '<b>甲</b>', extra: 'keep' }]
    const scoped = embed(host, {
      type: 'form',
      name: 'subRtForm',
      actions: [],
      data: { sub: initialSub },
      body: [
        {
          type: 'input-sub-form',
          name: 'sub',
          label: '子表单业务标签',
          multiple: true,
          minLength: 1,
          maxLength: 2,
          labelField: 'title',
          form: {
            title: '编辑详情弹窗',
            body: [{ type: 'input-text', name: 'title', label: '业务标题字段' }],
          },
          onEvent: {
            change: { actions: [{ actionType: 'b2SubCapture' }] },
            click: { actions: [{ actionType: 'b2SubCapture' }] },
          },
        },
        { type: 'input-sub-form', name: 'subStatic', static: true, multiple: true, value: [{ label: '甲' }, { label: '乙' }] },
        { type: 'input-sub-form', name: 'subPh', multiple: true, placeholder: '业务空态提示' },
      ],
    }, undefined, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('subRtForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    const mainRoot = host.querySelectorAll('.vamis-subform')[0]
    const staticRoot = host.querySelectorAll('.vamis-subform__static')[0]

    expect(staticRoot.textContent).toBe('甲、乙')
    expect(mainRoot.querySelector('.vamis-subform__value-label')?.textContent).toBe('甲')
    expect(mainRoot.querySelector('.vamis-subform__add-btn')?.textContent).toBe('新增一项')
    expect(mainRoot.querySelector('.vamis-subform__value-edit')?.getAttribute('aria-label')).toBe('编辑详情')
    expect(mainRoot.querySelector('.vamis-subform__value-del')).toBeNull()

    scoped.updateProps({ locale: 'en-US' })
    await flush(6)
    expect(mainRoot.querySelector('.vamis-subform__add-btn')?.textContent?.trim()).toBe('New')
    expect(mainRoot.querySelector('.vamis-subform__value-edit')?.getAttribute('aria-label')).toBe('Edit Detail')
    expect(host.querySelector('.vamis-form-item__label')?.textContent).toContain('子表单业务标签')

    mainRoot.querySelector<HTMLButtonElement>('.vamis-subform__add-btn')!.click()
    await flush(6)
    let dialog = dialogEl()
    expect(dialog.textContent).toContain('编辑详情弹窗')
    expect(dialog.textContent).toContain('业务标题字段')
    inputText(dialog.querySelector('input')!, '乙')
    await flush(3)
    dialogConfirm(dialog)
    await flush(8)
    expect(data().sub).toEqual([{ title: '<b>甲</b>', extra: 'keep' }, { title: '乙' }])
    expect(mainRoot.querySelectorAll('.vamis-subform__value')).toHaveLength(2)
    expect(mainRoot.querySelector<HTMLButtonElement>('.vamis-subform__add-btn')?.disabled).toBe(true)

    mainRoot.querySelectorAll<HTMLElement>('.vamis-subform__value-edit')[0].click()
    await flush(6)
    dialog = dialogEl()
    const editInput = dialog.querySelector('input')!
    expect(editInput.value).toBe('<b>甲</b>')
    inputText(editInput, '甲改')
    await flush(3)
    dialogConfirm(dialog)
    await flush(8)
    expect(data().sub).toEqual([{ title: '甲改', extra: 'keep' }, { title: '乙' }])

    mainRoot.querySelectorAll<HTMLElement>('.vamis-subform__value-del').item(1).click()
    await flush(5)
    expect(data().sub).toEqual([{ title: '甲改', extra: 'keep' }])
    expect(mainRoot.querySelector('.vamis-subform__value-del')).toBeNull()
    expect(changeCalls).toBe(0)

    const api = (scoped.getComponentByName('sub') || scoped.getComponentById?.('sub')) as { doAction?: (a: unknown) => Promise<void> }
    await api.doAction?.({ actionType: 'setValue', args: { value: [{ title: 'Z', nested: { k: 0 } }] } })
    await flush(4)
    expect(data().sub).toEqual([{ title: 'Z', nested: { k: 0 } }])
    await api.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(data().sub).toEqual([])
    expect(mainRoot.querySelector('.vamis-subform__placeholder')?.textContent).toBe('<Empty>')
    await api.doAction?.({ actionType: 'reset' })
    await flush(4)
    expect(data().sub).toEqual(initialSub)
    expect(changeCalls).toBe(0)

    mainRoot.closest('.vamis-node')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(3)
    expect(clickNativeType).toBe('click')

    expect(host.querySelector('.vamis-form-item[data-name="subPh"] .vamis-subform__placeholder')?.textContent).toBe('业务空态提示')
    expect(staticRoot.textContent).toBe('甲, 乙')
  })
})
