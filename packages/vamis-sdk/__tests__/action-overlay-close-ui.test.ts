import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

function clickLabel(host: ParentNode, label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === label,
  )
  if (!button) throw new Error(`missing button ${label}`)
  button.click()
}

const dialogCount = () => document.querySelectorAll('[data-vamis-overlay="dialog"]').length
const drawerCount = () => document.querySelectorAll('[data-vamis-overlay="drawer"]').length

describe('Action close by ancestor name', () => {
  it('closes a named dialog from a generic handler action (toast + close)', async () => {
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '打开',
        actionType: 'dialog',
        dialog: {
          name: 'outer_dialog',
          title: '外层',
          body: '内容',
          actions: [
            { type: 'button', label: '提示并关闭', actionType: 'toast', args: { msg: '已保存' }, close: 'outer_dialog' },
          ],
        },
      },
    }, { notify })
    await nextTick()
    clickLabel(host, '打开')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '提示并关闭')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))
    expect(notify).toHaveBeenCalled()
  })

  it('closes mixed dialog → drawer → dialog nesting through the outer dialog name', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '多级',
        actionType: 'dialog',
        dialog: {
          name: 'outer_dialog',
          title: '外层弹框',
          body: [
            {
              type: 'button',
              label: '开抽屉',
              actionType: 'drawer',
              drawer: {
                name: 'inner_drawer',
                title: '抽屉',
                body: [
                  {
                    type: 'button',
                    label: '再弹框',
                    actionType: 'dialog',
                    dialog: {
                      title: '最内层',
                      body: [
                        { type: 'button', label: '关外层', close: 'outer_dialog' },
                      ],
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
    clickLabel(host, '多级')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '开抽屉')
    await vi.waitFor(() => expect(drawerCount()).toBe(1))
    clickLabel(document, '再弹框')
    await vi.waitFor(() => expect(dialogCount()).toBe(2))
    clickLabel(document, '关外层')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))
    expect(drawerCount()).toBe(0)
  })

  it('closes every named ancestor in a comma separated close list', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '打开',
        actionType: 'drawer',
        drawer: {
          name: 'drawer_1',
          title: '抽屉',
          body: [
            {
              type: 'button',
              label: '打开弹框',
              actionType: 'dialog',
              dialog: {
                name: 'dialog_1',
                title: '弹框',
                body: [
                  { type: 'button', label: '关闭两层', close: 'dialog_1,drawer_1' },
                ],
              },
            },
          ],
        },
      },
    })
    await nextTick()
    clickLabel(host, '打开')
    await vi.waitFor(() => expect(drawerCount()).toBe(1))
    clickLabel(document, '打开弹框')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '关闭两层')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))
    expect(drawerCount()).toBe(0)
  })

  it('keeps the dialog open when the close name does not match an ancestor', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '打开',
        actionType: 'dialog',
        dialog: {
          name: 'dialog_keep',
          title: '保留',
          body: [{ type: 'button', label: '关别人', close: 'not_exists' }],
        },
      },
    })
    await nextTick()
    clickLabel(host, '打开')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '关别人')
    await nextTick()
    expect(dialogCount()).toBe(1)
  })

  it('resolves close name expressions against the action data', async () => {
    const { host } = mount({
      type: 'page',
      data: { target: 'outer_expr' },
      body: {
        type: 'button',
        label: '打开',
        actionType: 'dialog',
        dialog: {
          name: 'outer_expr',
          title: '表达式关闭',
          body: [{ type: 'button', label: '关闭', close: '${target}' }],
        },
      },
    })
    await nextTick()
    clickLabel(host, '打开')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '关闭')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))
  })

  it('re-registers a reopened dialog so close by name keeps working', async () => {
    const { host } = mount({
      type: 'page',
      body: [{
        type: 'button',
        label: '打开外层弹框',
        actionType: 'dialog',
        dialog: {
          name: 'outer_dialog',
          title: '外层弹框',
          body: [
            {
              type: 'button',
              label: '打开内层抽屉',
              actionType: 'drawer',
              drawer: {
                name: 'inner_drawer',
                title: '内层抽屉',
                body: [{ type: 'button', label: '关闭外层弹框', close: 'outer_dialog' }],
              },
            },
            { type: 'button', label: '提示并关闭', actionType: 'toast', args: { msg: '已保存' }, close: 'outer_dialog' },
          ],
        },
      }],
    })
    await nextTick()
    clickLabel(host, '打开外层弹框')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '提示并关闭')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))

    clickLabel(host, '打开外层弹框')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '打开内层抽屉')
    await vi.waitFor(() => expect(drawerCount()).toBe(1))
    clickLabel(document, '关闭外层弹框')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))
    expect(drawerCount()).toBe(0)
  })

  it('closeDialog with componentId closes the named dialog and nested layers above it', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '打开',
        actionType: 'dialog',
        dialog: {
          id: 'outer_by_id',
          title: '外层',
          body: [
            {
              type: 'button',
              label: '开抽屉',
              actionType: 'drawer',
              drawer: {
                title: '抽屉',
                body: [{ type: 'button', label: '按 id 关闭', actionType: 'closeDialog', componentId: 'outer_by_id' }],
              },
            },
          ],
        },
      },
    })
    await nextTick()
    clickLabel(host, '打开')
    await vi.waitFor(() => expect(dialogCount()).toBe(1))
    clickLabel(document, '开抽屉')
    await vi.waitFor(() => expect(drawerCount()).toBe(1))
    clickLabel(document, '按 id 关闭')
    await vi.waitFor(() => expect(dialogCount()).toBe(0))
    expect(drawerCount()).toBe(0)
  })
})
