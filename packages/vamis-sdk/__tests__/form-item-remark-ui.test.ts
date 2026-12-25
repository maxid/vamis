import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitFor(check: () => boolean, timeout = 800): Promise<void> {
  const start = Date.now()
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error('Timed out waiting for condition')
    await wait(20)
  }
  await nextTick()
}

function visibleTooltips(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.vamis-tooltip')).filter(
    (el) => el.getClientRects().length === 0 || getComputedStyle(el).display !== 'none',
  )
}

function currentTooltip(): HTMLElement | null {
  return visibleTooltips()[0] || null
}

async function hoverAndRead(trigger: Element): Promise<HTMLElement> {
  trigger.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
  await waitFor(() => !!currentTooltip()?.textContent)
  return currentTooltip()!
}

async function unhoverAndSettle(trigger: Element) {
  trigger.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
  await wait(260)
  await nextTick()
}

describe('FormItem labelRemark + schema.remark dual rendering', () => {
  it('renders labelRemark in label and remark next to control, with independent tooltips and placement', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: [
        {
          type: 'input-text',
          name: 'title',
          label: '字段标题',
          labelRemark: {
            title: '标签标题',
            content: '标签内容',
            icon: 'fa fa-question-circle',
            className: 'Remark--warning',
            trigger: ['hover'],
            placement: 'top',
          },
          remark: {
            title: '控件标题',
            content: '控件内容',
            icon: 'fa fa-question-circle',
            className: 'Remark--warning',
            trigger: ['hover'],
            placement: 'bottom',
          },
        },
      ],
    })
    await nextTick()
    await wait(30)

    const labelEl = host.querySelector('.vamis-form-item__label')!
    const valueEl = host.querySelector('.vamis-form-item__value')!
    const labelIcon = labelEl.querySelector('.vamis-remark') as HTMLElement
    const controlIcon = valueEl.querySelector('.vamis-remark') as HTMLElement

    expect(host.querySelectorAll('.vamis-remark')).toHaveLength(2)
    expect(labelIcon).toBeTruthy()
    expect(controlIcon).toBeTruthy()
    expect(labelIcon.contains(controlIcon)).toBe(false)
    expect(valueEl.contains(labelIcon)).toBe(false)
    expect(labelIcon.className).toContain('Remark--warning')
    expect(controlIcon.className).toContain('Remark--warning')
    expect(labelIcon.querySelector('i.fa.fa-question-circle')).toBeTruthy()
    expect(controlIcon.querySelector('i.fa.fa-question-circle')).toBeTruthy()
    expect(
      labelIcon.compareDocumentPosition(controlIcon) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    const labelTip = await hoverAndRead(labelIcon)
    expect(labelTip.querySelector('.vamis-tooltip__title')?.textContent).toBe('标签标题')
    expect(labelTip.textContent).toContain('标签标题')
    expect(labelTip.textContent).toContain('标签内容')
    expect(labelTip.textContent).not.toContain('控件内容')
    expect(labelTip.className).toContain('vamis-tooltip--top')
    await unhoverAndSettle(labelIcon)
    expect(currentTooltip()).toBeNull()

    const controlTip = await hoverAndRead(controlIcon)
    expect(controlTip.querySelector('.vamis-tooltip__title')?.textContent).toBe('控件标题')
    expect(controlTip.textContent).toContain('控件内容')
    expect(controlTip.textContent).not.toContain('标签内容')
    expect(controlTip.className).toContain('vamis-tooltip--bottom')
    await unhoverAndSettle(controlIcon)
    expect(currentTooltip()).toBeNull()
  })

  it('supports string shorthand and renders 0 icons when off / false and 1 icon when only one side set', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: [
        {
          type: 'input-text',
          name: 'a',
          label: 'A',
          labelRemark: '标签简写提示',
          remark: '控件简写提示',
        },
      ],
    })
    await nextTick()
    await wait(30)
    expect(host.querySelectorAll('.vamis-remark')).toHaveLength(2)
    const labelIcon = host.querySelector('.vamis-form-item__label .vamis-remark')!
    const controlIcon = host.querySelector('.vamis-form-item__value .vamis-remark')!
    expect((await hoverAndRead(labelIcon)).textContent).toContain('标签简写提示')
    await unhoverAndSettle(labelIcon)
    expect((await hoverAndRead(controlIcon)).textContent).toContain('控件简写提示')

    const { host: onlyLabel } = mount({
      type: 'form',
      actions: [],
      body: [{ type: 'input-text', name: 'b', label: 'B', labelRemark: { content: '仅标签' }, remark: false }],
    })
    await nextTick()
    await wait(20)
    expect(onlyLabel.querySelectorAll('.vamis-remark')).toHaveLength(1)
    expect(onlyLabel.querySelector('.vamis-form-item__label .vamis-remark')).toBeTruthy()

    const { host: onlyControl } = mount({
      type: 'form',
      actions: [],
      body: [{ type: 'input-text', name: 'c', label: 'C', labelRemark: null, remark: { content: '仅控件' } }],
    })
    await nextTick()
    await wait(20)
    expect(onlyControl.querySelectorAll('.vamis-remark')).toHaveLength(1)
    expect(onlyControl.querySelector('.vamis-form-item__value .vamis-remark')).toBeTruthy()
  })

  it('honors click trigger and rootClose on control remark', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: [
        {
          type: 'input-text',
          name: 'clicky',
          label: '可点击',
          remark: {
            title: '点击标题',
            content: '点击正文',
            trigger: ['click'],
            rootClose: true,
            placement: 'bottom',
          },
        },
      ],
    })
    await nextTick()
    await wait(30)

    const icon = host.querySelector('.vamis-form-item__value .vamis-remark') as HTMLElement
    icon.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await wait(40)
    expect(currentTooltip()).toBeNull()

    icon.click()
    await waitFor(() => !!currentTooltip())
    expect(currentTooltip()?.textContent).toContain('点击标题')
    expect(currentTooltip()?.textContent).toContain('点击正文')

    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await wait(50)
    await nextTick()
    expect(currentTooltip()).toBeNull()
  })
})

describe('Page flat remark.title runtime', () => {
  it('renders both flat title and content in header tooltip with placement and className', async () => {
    const { host } = mount({
      type: 'page',
      title: 'Simple Form Page',
      regions: ['header', 'body'],
      remark: {
        icon: 'fa fa-question-circle',
        trigger: ['hover'],
        className: 'Remark--warning',
        placement: 'right',
        title: '提示A',
        content: '内容B',
      },
      body: [],
    })
    await nextTick()
    await wait(30)

    const remarkEl = host.querySelector('.vamis-remark') as HTMLElement
    expect(remarkEl).toBeTruthy()
    expect(remarkEl.className).toContain('Remark--warning')
    expect(remarkEl.querySelector('i.fa.fa-question-circle')).toBeTruthy()

    const tip = await hoverAndRead(remarkEl)
    expect(tip.querySelector('.vamis-tooltip__title')?.textContent).toBe('提示A')
    expect(tip.querySelector('.vamis-tooltip__body')?.textContent).toBe('内容B')
    expect(tip.textContent).toContain('提示A')
    expect(tip.textContent).toContain('内容B')
    expect(tip.className).toContain('vamis-tooltip--right')
  })

  it('keeps string remark shorthand working on Page', async () => {
    const { host } = mount({
      type: 'page',
      title: '字符串提示页',
      regions: ['header', 'body'],
      remark: '纯文本',
      body: [],
    })
    await nextTick()
    await wait(30)
    const remarkEl = host.querySelector('.vamis-remark') as HTMLElement
    expect(remarkEl).toBeTruthy()
    const tip = await hoverAndRead(remarkEl)
    expect(tip.textContent).toContain('纯文本')
  })
})
