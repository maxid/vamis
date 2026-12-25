// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import {
  provideData,
  provideValueHost,
  resolveRenderer,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import KvDataEditor from './KvDataEditor.vue'
import ApiConfigControl from './ApiConfigControl.vue'
import {
  apiConfigField,
  kvDataField,
  registerPanelSpecialControls,
} from './panel-special-controls'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await nextTick()
  document.body.querySelectorAll('[data-reka-portal]').forEach((node) => node.remove())
  document.body.innerHTML = ''
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

function mountControl(options: {
  component: unknown
  schema: SchemaObject
  initialData: SchemaObject
}) {
  const hostEl = document.createElement('div')
  document.body.appendChild(hostEl)
  const calls: Array<[string, unknown]> = []
  const data: Ref<SchemaObject> = ref({ ...options.initialData })
  const schema = ref<SchemaObject>({ ...options.schema })

  const app: App = createApp(
    defineComponent({
      setup() {
        provideData(data)
        provideValueHost({
          setValue(name, value) {
            calls.push([name, value])
            const next = { ...data.value }
            if (value === undefined) delete next[name]
            else next[name] = value
            data.value = next
          },
        })
        return () =>
          h(options.component as never, {
            schema: schema.value,
          })
      },
    }),
  )
  app.mount(hostEl)
  cleanups.push(() => {
    app.unmount()
    hostEl.remove()
  })
  return { hostEl, calls, data, schema }
}

function setNativeValue(el: Element | null, value: string, eventName = 'input') {
  if (!el) throw new Error('Target element not found')
  const input = el as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  input.value = value
  el.dispatchEvent(new Event(eventName, { bubbles: true }))
}

function click(el: Element | null) {
  if (!el) throw new Error('Click target not found')
  ;(el as HTMLButtonElement).click()
}

function findDialog(): HTMLElement | null {
  return document.body.querySelector('[role="dialog"]')
}

function findDialogButton(text: string): HTMLButtonElement | undefined {
  const dialog = findDialog()
  if (!dialog) return undefined
  return Array.from(dialog.querySelectorAll('button')).find(
    (btn) => btn.textContent?.trim() === text,
  )
}

describe('panel special control schemas and registration', () => {
  it('builds schemas with panelCustomControl and registers renderers', () => {
    registerPanelSpecialControls()
    registerPanelSpecialControls()

    const kv = kvDataField()
    expect(kv).toMatchObject({
      type: 'kv-data-editor',
      name: 'data',
      label: '组件静态数据',
      panelCustomControl: true,
    })
    expect(kvDataField('extraData', '静态参数').name).toBe('extraData')

    const api = apiConfigField('initApi', '初始化接口', { placeholder: 'http://' })
    expect(api).toMatchObject({
      type: 'api-config-control',
      name: 'initApi',
      label: '初始化接口',
      panelCustomControl: true,
      placeholder: 'http://',
    })
    expect(apiConfigField('api', '保存接口').placeholder).toBe('http://')

    expect(resolveRenderer('kv-data-editor')?.type).toBe('kv-data-editor')
    expect(resolveRenderer('api-config-control')?.type).toBe('api-config-control')
  })
})

describe('KvDataEditor', () => {
  it('shows <空> initially when data is empty and adds/removes key-value rows immediately', async () => {
    const mounted = mountControl({
      component: KvDataEditor,
      schema: kvDataField(),
      initialData: {},
    })
    const { hostEl, calls } = mounted

    expect(hostEl.querySelector('.vamis-editor-kv-empty')?.textContent?.trim()).toBe('<空>')
    expect(hostEl.querySelectorAll('.vamis-editor-kv-row')).toHaveLength(0)

    click(hostEl.querySelector('button[aria-label="新增键值对"]'))
    await flush()
    expect(hostEl.querySelector('.vamis-editor-kv-empty')).toBeNull()
    expect(hostEl.querySelectorAll('.vamis-editor-kv-row')).toHaveLength(1)

    const keyInputs = () => hostEl.querySelectorAll('.vamis-editor-kv-row input[data-field="key"]')
    const valueInputs = () =>
      hostEl.querySelectorAll('.vamis-editor-kv-row input[data-field="value"]')

    setNativeValue(keyInputs()[0], 'a')
    await flush()
    setNativeValue(valueInputs()[0], '1')
    await flush()
    expect(calls.at(-1)).toEqual(['data', { a: '1' }])

    click(hostEl.querySelector('button[aria-label="新增键值对"]'))
    await flush()
    expect(keyInputs()).toHaveLength(2)
    setNativeValue(keyInputs()[1], 'b')
    await flush()
    setNativeValue(valueInputs()[1], '2')
    await flush()
    expect(calls.at(-1)).toEqual(['data', { a: '1', b: '2' }])

    click(hostEl.querySelector('.vamis-editor-kv-row button[aria-label="删除键值对"]'))
    await flush()
    expect(calls.at(-1)).toEqual(['data', { b: '2' }])
    expect(keyInputs()).toHaveLength(1)
    expect((keyInputs()[0] as HTMLInputElement).value).toBe('b')
  })

  it('initializes rows from existing object and syncs external replacement while keeping draft on own write', async () => {
    const mounted = mountControl({
      component: KvDataEditor,
      schema: kvDataField(),
      initialData: { data: { a: '1', obj: { deep: true } } },
    })
    const { hostEl, data } = mounted

    expect(hostEl.querySelectorAll('.vamis-editor-kv-row')).toHaveLength(2)
    expect((hostEl.querySelectorAll('input[data-field="value"]')[1] as HTMLInputElement).value).toBe(
      JSON.stringify({ deep: true }),
    )

    click(hostEl.querySelector('button[aria-label="新增键值对"]'))
    await flush()
    expect(hostEl.querySelectorAll('.vamis-editor-kv-row')).toHaveLength(3)
    expect(data.value.data).toEqual({ a: '1', obj: '{"deep":true}' })

    data.value = { data: { fresh: 'yes' } }
    await flush()
    expect(hostEl.querySelectorAll('.vamis-editor-kv-row')).toHaveLength(1)
    expect((hostEl.querySelector('input[data-field="key"]') as HTMLInputElement).value).toBe('fresh')

    data.value = { data: {} }
    await flush()
    expect(hostEl.querySelector('.vamis-editor-kv-empty')?.textContent?.trim()).toBe('<空>')
  })
})

describe('ApiConfigControl', () => {
  it('shows string URL, edits url inline and preserves object extras, and saves full config via dialog', async () => {
    const mounted = mountControl({
      component: ApiConfigControl,
      schema: apiConfigField('initApi', '初始化接口'),
      initialData: { initApi: '/api/mock2/sample' },
    })
    const { hostEl, calls } = mounted

    const inlineUrl = () => hostEl.querySelector('input[data-field="url"]')
    expect((inlineUrl() as HTMLInputElement).value).toBe('/api/mock2/sample')

    setNativeValue(inlineUrl(), '/api/inline')
    await flush()
    expect(calls.at(-1)).toEqual(['initApi', '/api/inline'])

    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()

    const dialog = findDialog()
    expect(dialog).not.toBeNull()
    expect(dialog?.textContent).toContain('高级设置')
    expect(dialog?.querySelector('select[data-field="method"]')).toBeNull()
    expect(dialog?.querySelector('[data-field="qs"]')).toBeNull()

    setNativeValue(dialog!.querySelector('input[data-field="url"]'), '/api/test')
    click(dialog!.querySelector('button[data-field="method"][data-value="post"]'))
    await flush()

    click(findDialogButton('确认')!)
    await flush()

    expect(calls.at(-1)).toEqual(['initApi', { method: 'post', url: '/api/test' }])
    expect(findDialog()).toBeNull()
    expect((inlineUrl() as HTMLInputElement).value).toBe('/api/test')

    setNativeValue(inlineUrl(), '/api/inline-2')
    await flush()
    expect(calls.at(-1)).toEqual(['initApi', { url: '/api/inline-2', method: 'post' }])
  })

  it('rejects invalid JSON without closing or writing, and cancel discards edits', async () => {
    const mounted = mountControl({
      component: ApiConfigControl,
      schema: apiConfigField('initApi', '初始化接口'),
      initialData: { initApi: '/api/original' },
    })
    const { hostEl, calls } = mounted

    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    let dialog = findDialog()
    expect(dialog).not.toBeNull()

    const httpTab = Array.from(dialog!.querySelectorAll<HTMLElement>('[role="tab"]')).find(
      (el) => el.textContent?.trim() === 'HTTP配置',
    )!
    httpTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flush()

    click(dialog!.querySelector('input[aria-label="请求头"]'))
    await flush()
    click(dialog!.querySelector('[data-mode-toggle="headers"]'))
    await flush()
    setNativeValue(dialog!.querySelector('textarea[data-json-field="headers"]'), '{bad')
    setNativeValue(dialog!.querySelector('input[data-field="url"]'), '/api/changed')
    await flush()

    click(findDialogButton('确认')!)
    await flush()

    expect(findDialog()).not.toBeNull()
    expect(dialog?.textContent).toContain('JSON 格式错误')
    expect(calls).toHaveLength(0)

    click(findDialogButton('取消')!)
    await flush()
    expect(findDialog()).toBeNull()
    expect(calls).toHaveLength(0)
    expect((hostEl.querySelector('input[data-field="url"]') as HTMLInputElement).value).toBe(
      '/api/original',
    )

    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    dialog = findDialog()
    setNativeValue(dialog!.querySelector('input[data-field="url"]'), '/api/clean-get')
    await flush()
    click(findDialogButton('确认')!)
    await flush()
    expect(calls.at(-1)).toEqual(['initApi', { method: 'get', url: '/api/clean-get' }])
    expect(findDialog()).toBeNull()
  })
})
