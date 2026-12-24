import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, {
    notify: () => {},
    ...(env || {}),
  } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await nextTick()
}

describe('Cards itemClassName grid', () => {
  it('applies the Amis default responsive grid classes when itemClassName is omitted', async () => {
    const { host } = mount({
      type: 'cards',
      data: { items: [{ name: 'A' }, { name: 'B' }] },
      card: { header: { title: '${name}' } },
    })
    await flush()
    const items = [...host.querySelectorAll<HTMLElement>('.vamis-cards-item')]
    expect(items).toHaveLength(2)
    for (const item of items) {
      for (const cls of ['Grid-col--xs12', 'Grid-col--sm6', 'Grid-col--md4', 'Grid-col--lg3']) {
        expect(item.classList.contains(cls)).toBe(true)
      }
    }
  })

  it('keeps author itemClassName and swaps it for columnsCount / masonry like Amis', async () => {
    const custom = mount({
      type: 'cards',
      data: { items: [{ name: 'A' }] },
      itemClassName: 'Grid-col--xs6 Grid-col--sm4 Grid-col--md3 my-card',
      card: { header: { title: '${name}' } },
    })
    await flush()
    const customItem = custom.host.querySelector<HTMLElement>('.vamis-cards-item')!
    for (const cls of ['Grid-col--xs6', 'Grid-col--sm4', 'Grid-col--md3', 'my-card']) {
      expect(customItem.classList.contains(cls)).toBe(true)
    }
    expect(customItem.classList.contains('Grid-col--lg3')).toBe(false)

    const counted = mount({
      type: 'cards',
      data: { items: [{ name: 'A' }] },
      columnsCount: 3,
      itemClassName: 'Grid-col--xs6 my-card',
      card: { header: { title: '${name}' } },
    })
    await flush()
    const countedItem = counted.host.querySelector<HTMLElement>('.vamis-cards-item')!
    expect(countedItem.classList.contains('Grid-col--sm4')).toBe(true)
    expect(countedItem.classList.contains('Grid-col--xs6')).toBe(false)
    expect(countedItem.classList.contains('my-card')).toBe(false)

    const masonry = mount({
      type: 'cards',
      data: { items: [{ name: 'A' }] },
      masonryLayout: true,
      columnsCount: 3,
      card: { header: { title: '${name}' } },
    })
    await flush()
    const body = masonry.host.querySelector<HTMLElement>('.vamis-cards')!
    expect(body.classList.contains('is-masonry')).toBe(true)
    for (const cls of [
      'vamis-cards--masonry-xs4',
      'vamis-cards--masonry-sm4',
      'vamis-cards--masonry-md4',
      'vamis-cards--masonry-lg4',
    ]) {
      expect(body.classList.contains(cls)).toBe(true)
    }
    const masonryItem = masonry.host.querySelector<HTMLElement>('.vamis-cards-item')!
    expect(masonryItem.classList.contains('Grid-col--xs4')).toBe(true)
    expect(masonryItem.classList.contains('Grid-col--lg4')).toBe(true)

    const masonryAuthor = mount({
      type: 'cards',
      data: { items: [{ name: 'A' }] },
      masonryLayout: true,
      itemClassName: 'Grid-col--xs6 Grid-col--sm4 Grid-col--md3 my-masonry',
      card: { header: { title: '${name}' } },
    })
    await flush()
    const masonryAuthorBody = masonryAuthor.host.querySelector<HTMLElement>('.vamis-cards')!
    for (const cls of [
      'is-masonry',
      'vamis-cards--masonry-xs6',
      'vamis-cards--masonry-sm4',
      'vamis-cards--masonry-md3',
      'my-masonry',
    ]) {
      expect(masonryAuthorBody.classList.contains(cls)).toBe(true)
    }
  })
})

const quickEditSchema = (onEvent?: Record<string, unknown>) => ({
  type: 'page',
  data: {
    items: [
      { id: 1, engine: 'Trident', browser: 'Internet Explorer 4.0', grade: 'A' },
      { id: 2, engine: 'Gecko', browser: 'Firefox', grade: 'B' },
    ],
  },
  body: {
    type: 'cards',
    id: 'cardsQuickEdit',
    source: '$items',
    card: {
      header: { title: '${engine}' },
      body: [{ type: 'static', name: 'browser', label: 'Browser', quickEdit: true }],
    },
    ...(onEvent ? { onEvent } : {}),
  },
})

describe('Cards submitQuickEdit', () => {
  it('quick edits a card field and submits modified rows from the unsaved bar', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(
      quickEditSchema({
        quickEditSubmit: {
          actions: [
            {
              actionType: 'toast',
              args: {
                msgType: 'info',
                msg: '${rows[0].browser}|${rowsDiff[0].browser}|${rowsOrigin[0].browser}|${indexes[0]}|${rows.length}|${unModifiedItems.length}',
              },
            },
          ],
        },
      }),
      { notify },
    )
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-field-quick-edit-btn')?.click()
    const input = await vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(el).toBeTruthy()
      return el!
    })
    input.value = 'Edited'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    const buttons = document.querySelectorAll<HTMLButtonElement>(
      '.vamis-quick-edit-popover__footer [data-slot="button"]',
    )
    expect(buttons.length).toBeGreaterThanOrEqual(2)
    buttons[buttons.length - 1]?.click()

    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-cards-title')?.textContent).toContain('当前有 1 条记录修改了内容')
    })
    const submit = [...host.querySelectorAll<HTMLButtonElement>('.vamis-cards-title button')].find((btn) =>
      btn.textContent?.includes('提交'),
    )
    expect(submit).toBeTruthy()
    submit?.click()

    await vi.waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        'info',
        'Edited|Edited|Internet Explorer 4.0|0|1|1',
        expect.anything(),
      )
    })
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-cards-title')?.textContent || '').not.toContain('修改了内容')
    })
    expect(host.querySelector('.vamis-cards-title')?.textContent || '').not.toContain('提交')
    expect(host.querySelector('.vamis-card')?.textContent).toContain('Edited')

    notify.mockClear()
    await scoped.doAction({ actionType: 'submitQuickEdit', componentId: 'cardsQuickEdit' })
    await flush()
    expect(notify).not.toHaveBeenCalled()
  })

  it('does nothing without modified rows and supports the submitQuickEdit action with preventDefault', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(
      quickEditSchema({
        quickEditSubmit: {
          actions: [
            { actionType: 'preventDefault' },
            { actionType: 'toast', args: { msgType: 'info', msg: 'quickEditSubmit' } },
          ],
        },
      }),
      { notify },
    )
    await flush()
    await scoped.doAction({ actionType: 'submitQuickEdit', componentId: 'cardsQuickEdit' })
    expect(notify).not.toHaveBeenCalled()

    await scoped.doAction({
      actionType: 'setValue',
      componentId: 'cardsQuickEdit',
      args: { value: { browser: 'Changed' }, index: 0 },
    })
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-cards-title')?.textContent).toContain('当前有 1 条记录修改了内容')
    })
    await scoped.doAction({ actionType: 'submitQuickEdit', componentId: 'cardsQuickEdit' })
    await vi.waitFor(() => {
      expect(notify).toHaveBeenCalledWith('info', 'quickEditSubmit', expect.anything())
    })
    await flush()
    expect(host.querySelector('.vamis-cards-title')?.textContent).toContain('当前有 1 条记录修改了内容')
    expect(host.querySelector('.vamis-card')?.textContent).toContain('Changed')
  })
})
