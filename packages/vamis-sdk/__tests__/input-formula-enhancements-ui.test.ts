// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Mounted {
  host: HTMLElement
  scoped: ReturnType<typeof embed>
}

const mounts: Mounted[] = []

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function mount(body: Record<string, unknown>, env: Record<string, unknown> = {}): Mounted {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    { type: 'form', name: 'formulaEnhForm', actions: [], body: [body] },
    undefined,
    { notify: () => {}, ...env } as never,
  )
  const item = { host, scoped }
  mounts.push(item)
  return item
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (
    scoped.getComponentByName('formulaEnhForm') as { getData?: () => Record<string, unknown> } | undefined
  )?.getData?.()
}

function openDesktop(host: HTMLElement) {
  const trigger = host.querySelector<HTMLElement>(
    '.vamis-formula-picker__button, .vamis-formula-picker__action, .vamis-formula-picker__toggler',
  )
  expect(trigger).toBeTruthy()
  trigger!.click()
}

function dialog(): HTMLElement {
  const el = document.body.querySelector<HTMLElement>('.vamis-input-formula-dialog')
  expect(el, 'formula dialog').toBeTruthy()
  return el!
}

function setArea(area: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, value)
  area.dispatchEvent(new Event('input', { bubbles: true }))
}

const GROUPED_VARS = [
  {
    label: '表单字段',
    children: [
      { label: '文章名', value: 'name', tag: '文本' },
      { label: '售价', value: 'price', tag: '数字' },
    ],
  },
  {
    label: '流程字段',
    children: [{ label: '联系电话', value: 'telphone' }],
  },
]

describe('InputFormula editor parity: functions, variable modes, properties', () => {
  it('renders Amis three-pane desktop editor with built-in/custom functions and tree/list insertion', async () => {
    const { host, scoped } = mount({
      type: 'input-formula',
      name: 'fx',
      label: '业务公式',
      title: '自定义标题',
      header: '自定义头部',
      inputMode: 'button',
      variableMode: 'tree',
      variableClassName: 'my-var-class',
      functionClassName: 'my-fn-class',
      variables: GROUPED_VARS,
      functions: [{ groupName: '自定义函数', items: [{ name: 'MYFN', description: '我的函数' }] }],
    })
    await flush()
    const btn = host.querySelector<HTMLButtonElement>('.vamis-formula-picker__button')!
    expect(btn.textContent?.trim()).toBe('公式编辑')
    expect(btn.querySelector('.vamis-formula-picker__icon')).toBeNull()
    openDesktop(host)
    await flush()
    const d = dialog()
    expect(d.querySelector('.vamis-input-formula-dialog__header')?.textContent).toContain('自定义标题')
    expect(d.querySelector('.vamis-input-formula-editor__header-title')?.textContent).toBe('自定义头部')
    expect(d.querySelector('.vamis-input-formula-editor__functions')?.classList.contains('my-fn-class')).toBe(true)
    expect(d.querySelector('.vamis-input-formula-editor__variables')?.textContent).toContain('变量')
    await waitFor(() => {
      const titles = [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__group-title')].map(
        (b) => b.textContent?.trim(),
      )
      return titles.includes('逻辑函数') && titles.includes('自定义函数')
    })
    const groups = () =>
      [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__group-title')].map((b) =>
        b.textContent?.trim(),
      )
    expect(groups()).toEqual(['逻辑函数', '数学函数', '文本函数', '日期函数', '数组', '编码', '其他', '对象操作', '自定义函数'])
    const initialFuncs = [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__item')].map(
      (b) => b.textContent?.trim(),
    )
    expect(initialFuncs.slice(0, 3)).toEqual(['IF', 'AND', 'OR'])
    // 数学函数可展开并点击插入 SUM()
    ;[...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__group-title')]
      .find((b) => b.textContent?.trim() === '数学函数')!
      .click()
    await flush(3)
    const sum = [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__item')].find(
      (b) => b.textContent?.trim() === 'SUM',
    )!
    expect(sum).toBeTruthy()
    sum.click()
    await flush(4)
    const area = d.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    expect(area.value).toBe('SUM()')
    // tree 模式默认折叠，展开全部后点击叶子插入到括号内
    let rows = [...d.querySelectorAll<HTMLElement>('.vamis-input-formula-varlist__tree-row')]
    expect(rows.map((r) => r.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['表单字段', '流程字段'])
    const switchInputs = d.querySelectorAll<HTMLInputElement>('.vamis-input-formula-varlist__header-toolbar .vamis-switch__input')
    expect(switchInputs).toHaveLength(1)
    switchInputs[0].click()
    await flush(4)
    rows = [...d.querySelectorAll<HTMLElement>('.vamis-input-formula-varlist__tree-row')]
    expect(rows.map((r) => r.textContent?.replace(/\s+/g, ' ').trim())).toContain('文章名文本')
    expect(
      d.querySelector('.vamis-input-formula-editor__variables .my-var-class'),
    ).toBeTruthy()
    rows
      .find((r) => r.textContent?.includes('文章名'))!
      .click()
    await flush(4)
    expect(area.value).toBe('SUM(name)')
    const confirm = [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-dialog__footer button')].find(
      (b) => b.textContent?.trim() === '确认',
    )!
    confirm.click()
    await waitFor(() => formVal(scoped)?.fx === 'SUM(name)')
  }, 30000)

  it('supports list and tabs variable modes, search filter and custom trigger properties', async () => {
    const { host } = mount({
      type: 'input-formula',
      name: 'fx',
      label: '公式',
      variableMode: 'tabs',
      variables: GROUPED_VARS,
    })
    await flush()
    openDesktop(host)
    await flush()
    let d = dialog()
    expect(d.querySelector('.vamis-input-formula-varlist__header')).toBeNull()
    const tabLabels = () =>
      [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-varlist__tab')].map((b) =>
        b.textContent?.trim(),
      )
    expect(tabLabels()).toEqual(['表单字段', '流程字段'])
    let rowLabels = () =>
      [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-varlist__row')].map((b) =>
        b.textContent?.replace(/\s+/g, ' ').trim(),
      )
    expect(rowLabels()).toEqual(['文章名文本', '售价数字'])
    const tabs = d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-varlist__tab')
    tabs[1].click()
    await flush(4)
    expect(rowLabels()).toEqual(['联系电话'])
    // search filter in tab pane
    const search = d.querySelector<HTMLInputElement>('.vamis-input-formula-varlist__searchbox input')!
    search.value = '联系'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    expect(rowLabels()).toEqual(['联系电话'])
    search.value = ''
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    ;[...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-dialog__footer button')]
      .find((b) => b.textContent?.trim() === '取消')!
      .click()
    await flush(3)

    const second = mount({
      type: 'input-formula',
      name: 'fx2',
      label: '列表公式',
      variableMode: 'list',
      variables: GROUPED_VARS,
    })
    await flush()
    openDesktop(second.host)
    await flush(3)
    d = dialog()
    expect(d.querySelector('.vamis-input-formula-panel__header')?.textContent).toContain('函数')
    expect(d.querySelectorAll('.vamis-input-formula-panel__header')[1]?.textContent).toContain('变量')
    expect(
      [...d.querySelectorAll('.vamis-input-formula-varlist__group-label')].map((n) => n.textContent?.trim()),
    ).toEqual(['表单字段', '流程字段'])
    expect(rowLabels()).toEqual(['文章名文本', '售价数字', '联系电话'])
  })

  it('supports button icon/level/btnSize, borderMode, placeholder, allowInput and run/source toolbars', async () => {
    const { host, scoped } = mount({
      type: 'input-formula',
      name: 'fx',
      label: '公式',
      inputMode: 'button',
      value: 'a + b',
      btnLabel: '编辑',
      level: 'primary',
      btnSize: 'sm',
      icon: 'fa fa-list',
    })
    await flush()
    const btn = host.querySelector<HTMLButtonElement>('.vamis-formula-picker__button')!
    expect(btn.textContent?.trim()).toBe('编辑')
    expect(btn.classList.contains('is-active')).toBe(true)
    expect(btn.querySelector('i.fa.fa-list')).toBeTruthy()
    openDesktop(host)
    await flush(3)
    const d = dialog()
    // source switch toggles class; run switch opens context/result panel
    const switches = d.querySelectorAll<HTMLInputElement>('.vamis-input-formula-editor__toolbar .vamis-switch__input')
    expect(switches).toHaveLength(2)
    switches[0].click()
    await flush(3)
    expect(d.querySelector('.vamis-input-formula-editor__code')?.classList.contains('is-source')).toBe(true)
    switches[1].click()
    await flush(3)
    const runPanel = d.querySelector('.vamis-input-formula-editor__run-panel')
    expect(runPanel).toBeTruthy()
    const area = d.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    const context = d.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__run-context-input')!
    setArea(context, '{"a":2,"b":3}')
    await flush(3)
    expect(d.querySelector('.vamis-input-formula-editor__run-result > div')?.textContent).toBe('5')
    setArea(area, 'SUM(')
    await flush(2)
    const confirm = () =>
      [...d.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-dialog__footer button')].find(
        (b) => b.textContent?.trim() === '确认',
      )!
    confirm().click()
    await flush(3)
    expect(d.querySelector('.vamis-formula-dialog__error')?.textContent).toContain('公式值校验错误')
    expect(document.body.querySelector('.vamis-input-formula-dialog')).toBeTruthy()
    expect(formVal(scoped)?.fx).toBe('a + b')
    setArea(area, 'a + 10')
    await flush(2)
    confirm().click()
    await waitFor(() => formVal(scoped)?.fx === 'a + 10')
    await flush(4)
    expect(document.body.querySelector('.vamis-input-formula-dialog')).toBeNull()

    // borderMode / placeholder / allowInput / input-group
    const modes = mount({
      type: 'input-formula',
      name: 'fx3',
      label: '模式',
      inputMode: 'input-group',
      borderMode: 'half',
      allowInput: false,
      placeholder: '输入公式',
      value: 'keep',
    })
    await flush()
    const picker = modes.host.querySelector<HTMLElement>('.vamis-formula-picker.is-input-group')!
    expect(picker.classList.contains('is-border-half')).toBe(true)
    const input = picker.querySelector<HTMLInputElement>('.vamis-formula-picker__input')!
    expect(input.readOnly).toBe(true)
    expect(input.placeholder).toBe('输入公式')
    const defaultInput = mount({
      type: 'input-formula',
      name: 'fx4',
      label: '默认',
      inputMode: 'input-button',
      borderMode: 'none',
    })
    await flush()
    const nonePicker = defaultInput.host.querySelector<HTMLElement>('.vamis-formula-picker')!
    expect(nonePicker.classList.contains('is-border-none')).toBe(true)
    expect(nonePicker.querySelector<HTMLInputElement>('.vamis-formula-picker__input')?.placeholder).toBe('请输入')
  })
})

describe('InputFormula mobile PopUp', () => {
  it('opens bottom PopUp 580 with confirm/cancel draft semantics and validation error', async () => {
    const { host, scoped } = mount(
      {
        type: 'input-formula',
        name: 'fx',
        label: '公式',
        inputMode: 'input-group',
        allowInput: false,
        variables: [{ label: '变量甲', value: 'a' }, { label: '变量乙', value: 'b' }],
      },
      { mobileUI: true },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-formula-picker__toggler')!.click()
    await flush(6)
    expect(document.body.querySelector('.vamis-input-formula-dialog')).toBeNull()
    let popup = document.body.querySelector<HTMLElement>('.vamis-input-formula-popup')
    expect(popup).toBeTruthy()
    expect(popup!.style.height).toBe('580px')
    expect(popup!.querySelector('.vamis-popup__bar')?.textContent).toContain('取消')
    expect(popup!.querySelector('.vamis-popup__bar')?.textContent).toContain('确认')
    const area = popup!.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    setArea(area, 'a + 2')
    await flush(3)
    ;(popup!.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await waitFor(() => formVal(scoped)?.fx === 'a + 2')
    await flush(4)
    expect(document.body.querySelector('.vamis-input-formula-popup')).toBeTruthy()
    await new Promise((resolve) => setTimeout(resolve, 550))
    expect(document.body.querySelector('.vamis-input-formula-popup')).toBeNull()

    // reopen: invalid expression keeps popup open with error; cancel discards draft
    host.querySelector<HTMLElement>('.vamis-formula-picker__toggler')!.click()
    await flush(6)
    popup = document.body.querySelector<HTMLElement>('.vamis-input-formula-popup')!
    const area2 = popup.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    expect(area2.value).toBe('a + 2')
    setArea(area2, 'SUM(')
    ;(popup!.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(4)
    expect(popup!.querySelector('.vamis-input-formula-popup__error')?.textContent).toContain('公式值校验错误')
    expect(document.body.querySelector('.vamis-input-formula-popup')).toBeTruthy()
    setArea(area2, 'b + 3')
    ;(popup!.querySelector('.vamis-popup__cancel') as HTMLButtonElement).click()
    await flush(4)
    await new Promise((resolve) => setTimeout(resolve, 550))
    expect(formVal(scoped)?.fx).toBe('a + 2')
    expect(document.body.querySelector('.vamis-input-formula-popup')).toBeNull()
  })
})
