import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { trusted: true })
  mounts.push(scoped)
  return { host, scoped }
}

interface FormApiLike {
  validateAsync?: () => Promise<boolean>
  submit?: () => Promise<boolean>
  setData?: (values: Record<string, unknown>, replace?: boolean) => void
}

function formItemOf(host: HTMLElement, name: string): HTMLElement {
  return host.querySelector<HTMLElement>(`.vamis-form-item[data-name="${name}"]`)!
}

function directFeedback(item: HTMLElement): HTMLElement | null {
  return item.querySelector<HTMLElement>(':scope > .vamis-form-item__value > .vamis-form-item__feedback')
}

async function flush() {
  await nextTick()
  await nextTick()
}

describe('FormItem 验证提示与 description 共用容器并预算文字高度', () => {
  it('有 description 时错误与说明复用同一个 DOM 容器节点，清除错误后原节点恢复说明', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'sharedDescForm',
      wrapWithPanel: false,
      actions: [],
      body: [
        {
          type: 'input-text',
          name: 'city',
          label: '城市',
          description: '请输入城市名，例如北京',
          descriptionClassName: 'custom-desc-cls',
          validate: 'if (value === "北京") return true; return "只能填北京"',
        },
      ],
    })
    await flush()

    const item = formItemOf(host, 'city')
    const initialBox = directFeedback(item)!
    expect(initialBox).not.toBeNull()
    expect(initialBox.classList.contains('vamis-form-description')).toBe(true)
    expect(initialBox.classList.contains('custom-desc-cls')).toBe(true)
    expect(initialBox.classList.contains('is-empty')).toBe(false)
    expect(initialBox.textContent).toBe('请输入城市名，例如北京')

    const form = scoped.getComponentByName('sharedDescForm') as FormApiLike
    expect(await form.validateAsync!()).toBe(false)
    await flush()

    const errorBox = directFeedback(item)!
    expect(errorBox).toBe(initialBox)
    expect(errorBox.classList.contains('vamis-form__error')).toBe(true)
    expect(errorBox.classList.contains('vamis-form-description')).toBe(false)
    expect(errorBox.classList.contains('custom-desc-cls')).toBe(false)
    expect(errorBox.textContent).toBe('只能填北京')
    expect(item.querySelectorAll('.vamis-form__error')).toHaveLength(1)
    expect(item.querySelector('p.vamis-form__error')).toBeNull()

    form.setData!({ city: '北京' })
    await nextTick()
    expect(await form.submit!()).toBe(true)
    await flush()

    const restoredBox = directFeedback(item)!
    expect(restoredBox).toBe(initialBox)
    expect(restoredBox.classList.contains('vamis-form-description')).toBe(true)
    expect(restoredBox.classList.contains('custom-desc-cls')).toBe(true)
    expect(restoredBox.classList.contains('vamis-form__error')).toBe(false)
    expect(restoredBox.textContent).toBe('请输入城市名，例如北京')
  })

  it('预算字段挂 text-budget 类，无 description 时初始渲染 is-empty 槽位节点，报错原地复用同一节点并切 has-feedback', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'reserveForm',
      wrapWithPanel: false,
      actions: [],
      body: [
        { type: 'input-text', name: 'first', label: '首项', required: true },
        { type: 'input-text', name: 'lastPlain', label: '末项无描述', required: true },
      ],
    })
    await flush()

    const firstItem = formItemOf(host, 'first')
    expect(firstItem.classList.contains('vamis-form-item--text-budget')).toBe(true)
    expect(firstItem.classList.contains('vamis-form-item--has-feedback')).toBe(false)

    const lastItem = formItemOf(host, 'lastPlain')
    expect(lastItem.classList.contains('vamis-form-item--text-budget')).toBe(true)
    const beforeBox = directFeedback(lastItem)
    expect(beforeBox).not.toBeNull()
    expect(beforeBox!.classList.contains('is-empty')).toBe(true)
    expect(beforeBox!.classList.contains('vamis-form-description')).toBe(false)
    expect(beforeBox!.classList.contains('vamis-form__error')).toBe(false)
    expect(beforeBox!.textContent).toBe('')

    const form = scoped.getComponentByName('reserveForm') as FormApiLike
    expect(await form.validateAsync!()).toBe(false)
    await flush()

    const afterBox = directFeedback(lastItem)!
    expect(afterBox).toBe(beforeBox)
    expect(lastItem.classList.contains('vamis-form-item--has-feedback')).toBe(true)
    expect(afterBox.classList.contains('is-empty')).toBe(false)
    expect(afterBox.classList.contains('vamis-form__error')).toBe(true)
    expect(afterBox.textContent).toBe('这是必填项')

    form.setData!({ first: 'ok', lastPlain: 'ok' })
    await nextTick()
    await form.validateAsync!()
    await flush()

    const clearedBox = directFeedback(lastItem)!
    expect(clearedBox).toBe(beforeBox)
    expect(lastItem.classList.contains('vamis-form-item--has-feedback')).toBe(false)
    expect(clearedBox.classList.contains('is-empty')).toBe(true)
    expect(clearedBox.classList.contains('vamis-form__error')).toBe(false)
    expect(lastItem.querySelector('.vamis-form-description')).toBeNull()
  })

  it('inline / static / 容器型 Group 外壳与 button-toolbar 不参与文字预算（无 --text-budget 与空槽位），报错时按需渲染错误容器', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inlineReserveForm',
      mode: 'inline',
      wrapWithPanel: false,
      actions: [],
      body: [
        { type: 'input-text', name: 'kw', label: '关键词', required: true },
        { type: 'button-toolbar', label: '按钮组', buttons: [{ type: 'button', label: '点我' }] },
        { type: 'input-text', name: 'st', label: '静态项', static: true, value: '固定值' },
        {
          type: 'group',
          label: '分组',
          body: [{ type: 'input-text', name: 'inner', label: '组内项', mode: 'horizontal', required: true }],
        },
      ],
    })
    await flush()

    const kwItem = formItemOf(host, 'kw')
    expect(kwItem.classList.contains('vamis-form-item--text-budget')).toBe(false)
    expect(directFeedback(kwItem)).toBeNull()

    const innerItem = formItemOf(host, 'inner')
    expect(innerItem.classList.contains('vamis-form-item--text-budget')).toBe(true)
    expect(directFeedback(innerItem)?.classList.contains('is-empty')).toBe(true)
    const groupItem = innerItem.parentElement!.closest('.vamis-form-item') as HTMLElement
    expect(groupItem).not.toBeNull()
    expect(groupItem).not.toBe(innerItem)
    expect(groupItem.classList.contains('vamis-form-item--text-budget')).toBe(false)
    expect(directFeedback(groupItem)).toBeNull()

    const stItem = formItemOf(host, 'st')
    expect(stItem.classList.contains('vamis-form-item--text-budget')).toBe(false)

    const form = scoped.getComponentByName('inlineReserveForm') as FormApiLike
    await form.validateAsync!()
    await flush()
    expect(kwItem.classList.contains('is-error')).toBe(true)
    const kwBox = directFeedback(kwItem)!
    expect(kwBox.classList.contains('vamis-form__error')).toBe(true)
    expect(kwBox.classList.contains('is-empty')).toBe(false)
    expect(kwBox.textContent).toBe('这是必填项')
  })
})
