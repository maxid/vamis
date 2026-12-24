import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(
  schema: unknown,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function buttonByText(root: ParentNode, text: string) {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => (button.textContent || '').trim() === text,
  )
}

async function clickButton(root: ParentNode, text: string) {
  const button = buttonByText(root, text)
  expect(button, `button ${text}`).toBeTruthy()
  button!.click()
  await nextTick()
}

function openDrawers() {
  return [...document.querySelectorAll<HTMLElement>('[data-vamis-overlay="drawer"]')]
}

describe('Drawer multi-level stack', () => {
  it('renders every layer, exposes decrement level and reveals parent on close', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '多级抽屉',
        actionType: 'drawer',
        drawer: {
          title: '一级',
          body: '一级内容',
          actions: [
            {
              type: 'button',
              label: '开二级',
              actionType: 'drawer',
              drawer: {
                title: '二级',
                body: '二级内容',
                actions: [
                  {
                    type: 'button',
                    label: '开三级',
                    actionType: 'drawer',
                    drawer: {
                      title: '三级',
                      body: '三级内容',
                      actions: [{ type: 'button', label: '收起', actionType: 'close' }],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    })
    await nextTick()
    await clickButton(host, '多级抽屉')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerLevel).toBe('1')
    expect(openDrawers()[0].dataset.vamisDrawerSize).toBe('md')
    expect(openDrawers()[0].dataset.vamisDrawerSide).toBe('right')
    expect(document.querySelectorAll('[data-slot="sheet-overlay"]')).toHaveLength(1)

    await clickButton(document, '开二级')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(2))
    expect(openDrawers().map((el) => el.dataset.vamisDrawerLevel)).toEqual(['1', '2'])
    expect(openDrawers().map((el) => el.querySelector('[data-slot="sheet-title"]')?.textContent?.trim())).toEqual(['一级', '二级'])
    expect(document.querySelectorAll('[data-slot="sheet-overlay"]')).toHaveLength(2)

    await clickButton(document, '开三级')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(3))
    expect(openDrawers().map((el) => el.dataset.vamisDrawerLevel)).toEqual(['1', '2', '3'])
    expect(openDrawers().map((el) => el.querySelector('[data-slot="sheet-title"]')?.textContent?.trim())).toEqual([
      '一级',
      '二级',
      '三级',
    ])

    // 关闭最上层，只弹一层，父层仍在
    const topClose = openDrawers().at(-1)!.querySelector<HTMLButtonElement>('.vamis-drawer-close')
    topClose?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(2))
    expect(openDrawers().map((el) => el.dataset.vamisDrawerLevel)).toEqual(['1', '2'])

    openDrawers().at(-1)!.querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerLevel).toBe('1')
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
  })

  it('keeps each layer form data local while nested and restores the parent data after close', async () => {
    const { host } = mount({
      type: 'page',
      data: { name: 'Ada' },
      body: {
        type: 'button',
        label: '带表单抽屉',
        actionType: 'drawer',
        drawer: {
          title: '一级表单',
          body: [
            { type: 'input-text', name: 'name', label: '名称' },
            {
              type: 'button',
              label: '开内层',
              actionType: 'drawer',
              drawer: {
                title: '二级表单',
                body: { type: 'input-text', name: 'name', label: '内层名称' },
                actions: [{ type: 'button', label: '关内层', actionType: 'close' }],
              },
            },
          ],
        },
      },
    })
    await nextTick()
    await clickButton(host, '带表单抽屉')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    const outerInput = () =>
      openDrawers()[0]?.querySelector<HTMLInputElement>('input[name="name"], input') as HTMLInputElement | null
    expect(outerInput()?.value).toBe('Ada')

    await clickButton(document, '开内层')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(2))
    const inner = openDrawers()[1].querySelector<HTMLInputElement>('input')
    expect(inner?.value).toBe('Ada')
    if (inner) {
      inner.value = 'Grace'
      inner.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await nextTick()
    await clickButton(document, '关内层')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(outerInput()?.value).toBe('Ada')
  })
})

describe('Drawer cxd attributes and options', () => {
  const toolbarSchema = {
    type: 'page',
    body: {
      type: 'button-toolbar',
      buttons: [
        { type: 'button', label: '默认抽屉', actionType: 'drawer', drawer: { title: '默认', body: '内容' } },
        { type: 'button', label: '空尺寸', actionType: 'drawer', drawer: { size: '', title: '空尺寸', body: '内容' } },
        { type: 'button', label: '左侧', actionType: 'drawer', drawer: { position: 'left', title: '左侧', body: '内容' } },
        { type: 'button', label: '顶部', actionType: 'drawer', drawer: { position: 'top', title: '顶部', body: '内容' } },
        {
          type: 'button',
          label: '自定义宽高',
          actionType: 'drawer',
          drawer: { position: 'bottom', width: 300, height: 240, title: '自定义', body: '内容' },
        },
        {
          type: 'button',
          label: '可拖拽',
          actionType: 'drawer',
          drawer: { resizable: true, title: '可拖拽', body: '内容' },
        },
      ],
    },
  }

  it('marks default md and explicit empty size / sides / custom width-height', async () => {
    const { host } = mount(toolbarSchema)
    await nextTick()

    await clickButton(host, '默认抽屉')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerSize).toBe('md')
    expect(openDrawers()[0].dataset.vamisDrawerSide).toBe('right')
    expect(openDrawers()[0].style.width).toBe('')
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '空尺寸')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerSize).toBe('')
    expect(openDrawers()[0].style.width).toBe('')
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '左侧')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerSide).toBe('left')
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '顶部')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerSide).toBe('top')
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '自定义宽高')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].dataset.vamisDrawerSide).toBe('bottom')
    // 只在对应方向生效：bottom 用 height，不写 width
    expect(openDrawers()[0].style.height).toBe('240px')
    expect(openDrawers()[0].style.width).toBe('')
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
  })

  it('does not render resizable handle (known Vamis gap)', async () => {
    const { host } = mount(toolbarSchema)
    await nextTick()
    await clickButton(host, '可拖拽')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(document.querySelector('.vamis-drawer-resizeCtrl, [data-vamis-drawer-resize]')).toBeNull()
    expect(openDrawers()[0].querySelector('.vamis-drawer-close')).not.toBeNull()
  })

  it('hides close button / overlay / footer and renders custom actions like Amis', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button-toolbar',
        buttons: [
          {
            type: 'button',
            label: '无关闭',
            actionType: 'drawer',
            drawer: {
              title: '无关闭',
              body: { type: 'button', label: '关掉', actionType: 'close' },
              showCloseButton: false,
            },
          },
          {
            type: 'button',
            label: '无遮罩',
            actionType: 'drawer',
            drawer: { title: '无遮罩', body: '内容', overlay: false },
          },
          {
            type: 'button',
            label: '空动作',
            actionType: 'drawer',
            drawer: { title: '空动作', body: '内容', actions: [] },
          },
          {
            type: 'button',
            label: '一个动作',
            actionType: 'drawer',
            drawer: {
              title: '一个动作',
              body: '内容',
              actions: [{ type: 'button', label: 'OK', actionType: 'close', primary: true }],
            },
          },
        ],
      },
    })
    await nextTick()

    await clickButton(host, '无关闭')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].querySelector('.vamis-drawer-close')).toBeNull()
    await clickButton(document, '关掉')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '无遮罩')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(document.querySelector('[data-slot="sheet-overlay"]')).toBeNull()
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '空动作')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    expect(openDrawers()[0].querySelector('[data-slot="sheet-footer"]')).toBeNull()
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))

    await clickButton(host, '一个动作')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    const footerButtons = [
      ...openDrawers()[0].querySelectorAll<HTMLButtonElement>('[data-slot="sheet-footer"] button'),
    ]
    expect(footerButtons.map((button) => (button.textContent || '').trim())).toEqual(['OK'])
    footerButtons[0].click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
  })

  it('renders the close glyph without the old sheet tooltip attribute', async () => {
    const { host } = mount(toolbarSchema)
    await nextTick()
    await clickButton(host, '默认抽屉')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    const close = openDrawers()[0].querySelector<HTMLElement>('.vamis-drawer-close')
    expect(close).not.toBeNull()
    expect(close?.hasAttribute('data-tooltip')).toBe(false)
    expect(close?.hasAttribute('data-position')).toBe(false)
    expect(close?.querySelector('svg')).not.toBeNull()
  })
})

describe('Drawer action close and events', () => {
  it('closes the current drawer after an ajax action with close: true', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: 'ok', data: {} }))
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: {
          type: 'button',
          label: '打开',
          actionType: 'drawer',
          drawer: {
            title: '动作关闭',
            body: '内容',
            actions: [
              { type: 'button', label: '保存后关闭', actionType: 'ajax', api: '/api/save', close: true },
            ],
          },
        },
      },
      { fetcher, notify },
    )
    await nextTick()
    await clickButton(host, '打开')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    await clickButton(document, '保存后关闭')
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
  })

  it('closes an outer named drawer from a nested layer with close: name', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '多级',
        actionType: 'drawer',
        drawer: {
          name: 'drawer_1',
          title: '外层',
          body: '外层内容',
          actions: [
            {
              type: 'button',
              label: '再弹一个',
              actionType: 'drawer',
              drawer: {
                title: '内层',
                body: '内层内容',
                actions: [{ type: 'button', label: '关闭所有', close: 'drawer_1' }],
              },
            },
          ],
        },
      },
    })
    await nextTick()
    await clickButton(host, '多级')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    await clickButton(document, '再弹一个')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(2))
    await clickButton(document, '关闭所有')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
  })

  it('dispatches confirm/cancel events and honors preventDefault', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '确认事件',
            actionType: 'drawer',
            drawer: {
              title: '确认事件',
              body: '内容',
              onEvent: {
                confirm: { actions: [{ actionType: 'toast', args: { msg: 'confirm事件' } }] },
              },
            },
          },
          {
            type: 'button',
            label: '取消事件',
            actionType: 'drawer',
            drawer: {
              title: '取消事件',
              body: '内容',
              onEvent: {
                cancel: { actions: [{ actionType: 'toast', args: { msg: 'cancel事件' } }] },
              },
            },
          },
          {
            type: 'button',
            label: '阻止确认',
            actionType: 'drawer',
            drawer: {
              title: '阻止确认',
              body: '内容',
              onEvent: {
                confirm: {
                  actions: [
                    { actionType: 'toast', args: { msg: '阻止了' } },
                    { actionType: 'preventDefault' },
                  ],
                },
              },
            },
          },
        ],
      },
      { notify } as Parameters<typeof embed>[3],
    )
    await nextTick()

    await clickButton(host, '确认事件')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    await clickButton(document, '确认')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
    expect(notify.mock.calls.some((call) => call[1] === 'confirm事件')).toBe(true)

    await clickButton(host, '取消事件')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    // 右上角 X 走 cancel 事件
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
    expect(notify.mock.calls.some((call) => call[1] === 'cancel事件')).toBe(true)

    await clickButton(host, '阻止确认')
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(1))
    await clickButton(document, '确认')
    await vi.waitFor(() =>
      expect(notify.mock.calls.some((call) => call[1] === '阻止了')).toBe(true),
    )
    expect(openDrawers()).toHaveLength(1)
    openDrawers()[0].querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    await vi.waitFor(() => expect(openDrawers()).toHaveLength(0))
  })
})
