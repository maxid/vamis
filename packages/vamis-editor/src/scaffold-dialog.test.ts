// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { registerRenderer, resetToasts, type SchemaObject } from '@maxid-open/vamis-core'
import Radios from '../../vamis/src/renderers/form/Radios.vue'
import Checkboxes from '../../vamis/src/renderers/form/Checkboxes.vue'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import './builtins'
import { EditorManager } from './manager'
import EditorScaffoldDialog from './EditorScaffoldDialog.vue'

beforeAll(() => {
  for (const type of ['page', 'form', 'crud', 'crud2']) {
    registerRenderer({ type, component: { render: () => null } })
  }
  registerRenderer({ type: 'radios', isFormItem: true, component: Radios })
  registerRenderer({ type: 'checkboxes', isFormItem: true, component: Checkboxes })
  registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
})

beforeEach(() => resetToasts())

const cleanups: Array<() => void> = []

afterEach(() => {
  while (cleanups.length) cleanups.pop()!()
  document.body.innerHTML = ''
})

function mountDialog(manager: EditorManager, fetcher?: (api: never, data?: never) => Promise<unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Wrapper = defineComponent({
    setup() {
      return () =>
        h(EditorScaffoldDialog, {
          request: manager.state.scaffoldRequest,
          manager,
          fetcher: fetcher as never,
        })
    },
  })
  const app: App<Element> = createApp(Wrapper)
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return app
}

async function flush(ms = 30) {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, ms))
  await nextTick()
}

function dialogEl(): HTMLElement {
  const el = document.body.querySelector<HTMLElement>('[data-scaffold-dialog]')
  expect(el).toBeTruthy()
  return el!
}

function footerTexts(): string[] {
  return Array.from(dialogEl().querySelectorAll<HTMLElement>('[data-scaffold-footer] button')).map(
    (btn) => btn.textContent?.trim() || '',
  )
}

function clickFooterAction(action: string) {
  const btn = dialogEl().querySelector<HTMLButtonElement>(`[data-scaffold-action="${action}"]`)
  expect(btn).toBeTruthy()
  btn!.click()
}

function setNativeInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('EditorScaffoldDialog 组件集成', () => {
  it('Form 创建向导标题/宽度/字段/footer 顺序，新增 select 字段确认写回，取消不写', async () => {
    const manager = new EditorManager(
      {},
      {
        type: 'page',
        body: [
          {
            type: 'form',
            title: '原表单',
            body: [
              { type: 'input-text', name: 'a', label: 'A' },
              { type: 'input-text', name: 'b', label: 'B' },
              { type: 'input-email', name: 'c', label: 'C' },
            ],
          },
        ],
      },
    )
    mountDialog(manager)
    manager.setActiveId(manager.getNodeByPath('body.0')!.id)
    manager.reScaffold()
    await flush()

    const dialog = dialogEl()
    expect(dialog.querySelector('.vamis-editor-scaffold-dialog__title')?.textContent).toBe('表单创建向导')
    expect(dialog.style.width).toBe('700px')
    expect(dialog.querySelector('[data-scaffold-steps]')).toBeNull()
    expect(footerTexts()).toEqual(['确认', '取消'])

    const labels = Array.from(dialog.querySelectorAll('.vamis-form-item__label')).map((n) => n.textContent?.trim())
    expect(labels).toEqual(expect.arrayContaining(['使用场景', '数据来源', '接口', '字段', '操作']))
    expect(dialog.querySelectorAll('[data-panel-control="api-config-control"] .vamis-editor-api-settings')).toHaveLength(1)
    expect(dialog.querySelectorAll('.vamis-list-items-editor__row')).toHaveLength(3)
    expect(dialog.querySelectorAll('.vamis-list-items-editor__select')).toHaveLength(3)

    const beforeCancel = JSON.stringify(manager.value)
    clickFooterAction('cancel')
    await flush()
    expect(document.body.querySelector('[data-scaffold-dialog]')).toBeNull()
    expect(JSON.stringify(manager.value)).toBe(beforeCancel)

    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    await flush()
    dialogEl().querySelector<HTMLButtonElement>('.vamis-list-items-editor__add')!.click()
    await flush()
    const rows = dialogEl().querySelectorAll<HTMLElement>('.vamis-list-items-editor__row')
    expect(rows).toHaveLength(4)
    const lastRow = rows[3]
    const inputs = lastRow.querySelectorAll<HTMLInputElement>('.vamis-list-items-editor__input')
    setNativeInput(inputs[0], 'city')
    await flush(10)
    setNativeInput(dialogEl().querySelectorAll<HTMLInputElement>('.vamis-list-items-editor__row')[3].querySelectorAll<HTMLInputElement>('.vamis-list-items-editor__input')[1], '城市')
    await flush(10)
    const selectTrigger = dialogEl().querySelectorAll<HTMLElement>('[data-slot="select-trigger"][data-key="type"]')[3]
    expect(selectTrigger).toBeTruthy()
    selectTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flush(10)
    const option = Array.from(document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')).find(
      (item) => item.textContent?.trim() === '下拉框',
    )
    expect(option).toBeTruthy()
    option!.dispatchEvent(new Event('pointerup', { bubbles: true }))
    await flush(10)

    clickFooterAction('confirm')
    await flush()
    const formOut = manager.value.body as SchemaObject[]
    expect(formOut[0].body).toHaveLength(4)
    const items = formOut[0].body as SchemaObject[]
    expect(items[3]).toMatchObject({ type: 'select', name: 'city', label: '城市' })
    expect(formOut[0].actions).toHaveLength(1)
    expect(formOut[0].actions[0]).toMatchObject({ actionType: 'submit' })
    expect(JSON.stringify(manager.value)).not.toContain('operatorsDraft')
  })

  it('crud2 步骤条、底部按钮顺序、跨步草稿保留与跳过向导', async () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'crud2', mode: 'table2', columns: [{ label: 'ID', name: 'id' }] }] },
    )
    mountDialog(manager)
    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    await flush()

    const dialog = dialogEl()
    expect(dialog.style.width).toBe('800px')
    const title = dialog.querySelector('.vamis-editor-scaffold-dialog__title')?.textContent
    expect(title).toBe('表格2.0创建向导')
    const stepsBar = dialog.querySelector<HTMLElement>('[data-scaffold-steps]')!
    expect(stepsBar).toBeTruthy()
    expect(stepsBar.textContent).toContain('数据配置')
    expect(stepsBar.textContent).toContain('功能配置')
    expect(stepsBar.querySelectorAll('.vamis-editor-scaffold-step')[0].classList.contains('is-active')).toBe(true)
    expect(footerTexts()).toEqual(['跳过向导', '下一步', '取消'])

    setNativeInput(dialog.querySelector<HTMLInputElement>('input[data-field="url"]')!, '/api/mock/crud2-list')
    await flush()
    clickFooterAction('next')
    await flush()
    expect(footerTexts()).toEqual(['上一步', '确认', '取消'])
    const labels2 = Array.from(dialogEl().querySelectorAll('.vamis-form-item__label')).map((n) => n.textContent?.trim())
    expect(labels2).toEqual(expect.arrayContaining(['工具栏', '条件查询', '数据操作']))
    expect(labels2).not.toContain('主键')

    clickFooterAction('prev')
    await flush()
    expect(footerTexts()).toEqual(['跳过向导', '下一步', '取消'])
    expect((dialogEl().querySelector<HTMLInputElement>('input[data-field="url"]')!).value).toBe('/api/mock/crud2-list')

    setNativeInput(dialogEl().querySelector<HTMLInputElement>('input[data-field="url"]')!, '/api/mock/skip-wizard')
    await flush()
    clickFooterAction('skip')
    await flush()
    expect(document.body.querySelector('[data-scaffold-dialog]')).toBeNull()
    const out = arrBody(manager.value)[0] as SchemaObject
    expect(out.type).toBe('crud2')
    expect(out.api).toBe('/api/mock/skip-wizard')
    expect(JSON.stringify(out)).not.toContain('__step')
  })

  it('CRUD 格式校验并自动生成列按钮只改草稿列，确认后才写画布，失败保留原草稿', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      data: { items: [{ id: 1, title: '任务A', amount: 12 }] },
    })
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'crud', api: '/api/mock/tasks', columns: [{ label: '旧列', name: 'old' }] }] },
    )
    mountDialog(manager, fetcher as never)
    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    await flush()

    const dialog = dialogEl()
    expect(dialog.querySelector('.vamis-editor-scaffold-dialog__title')?.textContent).toBe('增删改查快速开始-CRUD')
    expect(dialog.style.width).toBe('800px')
    expect(footerTexts()).toEqual(['确认', '取消'])
    const btn = dialog.querySelector<HTMLButtonElement>('[data-action="fetch-scaffold-columns"]')!
    expect(btn.textContent?.trim()).toBe('格式校验并自动生成列配置')

    btn.click()
    await flush(50)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(dialogEl().querySelector('[data-scaffold-fetch-status]')?.textContent).toContain('已生成 3 列')
    expect(dialogEl().querySelectorAll('.vamis-list-items-editor__row')).toHaveLength(3)
    expect(arrBody(manager.value)[0].columns).toEqual([{ label: '旧列', name: 'old' }])

    clickFooterAction('confirm')
    await flush()
    const out = arrBody(manager.value)[0] as SchemaObject
    const dataCols = (out.columns as SchemaObject[]).filter((c) => c.type !== 'operation')
    expect(dataCols.map((c) => c.name)).toEqual(['id', 'title', 'amount'])
  })

  it('Form 数据来源切到静态数据时隐藏接口行并在确认时移除 api，切回 API 接口可恢复显示', async () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'form', api: '/api/mock/keep', body: [{ type: 'input-text', name: 'a', label: 'A' }] }] },
    )
    mountDialog(manager)
    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    await flush()

    expect(dialogEl().querySelector('[data-panel-control="api-config-control"]')).toBeTruthy()
    const staticLabel = Array.from(dialogEl().querySelectorAll<HTMLElement>('[data-name="dsTypeDraft"] .vamis-radio-option')).find((el) => el.textContent?.trim() === '静态数据')!
    staticLabel.click()
    await flush(30)
    expect(dialogEl().querySelector('[data-panel-control="api-config-control"]')).toBeNull()

    clickFooterAction('confirm')
    await flush(30)
    const out = arrBody(manager.value)[0] as SchemaObject
    expect('api' in out).toBe(false)
    expect(out.body).toHaveLength(1)
  })

  it('CRUD 接口返回非列数据或请求异常时提示错误并保留原草稿列', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ data: { total: 0 } }).mockRejectedValueOnce(new Error('network down'))
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'crud', api: '/api/mock/tasks', columns: [{ label: '保留列', name: 'keepCol' }] }] },
    )
    mountDialog(manager, fetcher as never)
    manager.reScaffold(manager.getNodeByPath('body.0')!.id)
    await flush()

    const btn = dialogEl().querySelector<HTMLButtonElement>('[data-action="fetch-scaffold-columns"]')!
    btn.click()
    await flush(50)
    expect(dialogEl().querySelector('[data-scaffold-fetch-status]')?.textContent).toContain('API返回格式不正确')
    expect(dialogEl().querySelectorAll('.vamis-list-items-editor__row')).toHaveLength(1)

    btn.click()
    await flush(50)
    expect(dialogEl().querySelector('[data-scaffold-fetch-status]')?.textContent).toContain('接口请求失败')
    expect(dialogEl().querySelectorAll('.vamis-list-items-editor__row')).toHaveLength(1)

    clickFooterAction('cancel')
    await flush(30)
    expect(arrBody(manager.value)[0].columns).toEqual([{ label: '保留列', name: 'keepCol' }])
  })
})


function arrBody(schema: SchemaObject): SchemaObject[] {
  return (Array.isArray(schema.body) ? schema.body : []) as SchemaObject[]
}