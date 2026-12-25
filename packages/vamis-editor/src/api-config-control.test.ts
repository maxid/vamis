// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import {
  provideData,
  provideValueHost,
  registerRenderer,
  resolveRenderer,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import ApiConfigControl from './ApiConfigControl.vue'
import { apiConfigField } from './panel-special-controls'
import { EditorManager } from './manager'
import {
  API_DIALOG_TABS,
  API_METHOD_OPTIONS,
  DATA_TYPE_OPTIONS,
  HTTP_TAB_FIELDS,
  INTERFACE_TAB_FIELDS,
  MESSAGES_TAB_FIELDS,
  buildConfirmedApi,
  cacheSwitchPipeIn,
  cacheSwitchPipeOut,
  createApiDialogDraft,
  dataTypeDescription,
  deepMergeApi,
  kvRowsFromObject,
  kvRowsToObject,
  mappingSwitchPipeOut,
  normalizeApiObjectBase,
  parseKvJsonValue,
  responseTypePipeIn,
  responseTypePipeOut,
  toggleKvGroupDraft,
} from './api-config'

const cleanups: Array<() => void> = []

beforeAll(() => {
  if (!resolveRenderer('page')) {
    registerRenderer({ type: 'page', component: { render: () => null } })
  }
})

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

function setNativeValue(el: Element | null, value: string, eventName = 'input') {
  if (!el) throw new Error('Target element not found')
  const input = el as HTMLInputElement | HTMLTextAreaElement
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

function switchToTab(label: string) {
  const dialog = findDialog()!
  const tab = Array.from(dialog.querySelectorAll<HTMLElement>('[role="tab"]')).find(
    (el) => el.textContent?.trim() === label,
  )
  if (!tab) throw new Error(`Tab not found: ${label}`)
  tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
}

function mountControl(options: {
  initialData: SchemaObject
  externalData?: Ref<SchemaObject>
  onHostValue?: (name: string, value: unknown, calls: Array<[string, unknown]>) => void
}) {
  const hostEl = document.createElement('div')
  document.body.appendChild(hostEl)
  const calls: Array<[string, unknown]> = []
  const data: Ref<SchemaObject> = options.externalData || ref({ ...options.initialData })
  const schema = ref<SchemaObject>(apiConfigField('initApi', '初始化接口'))

  const app: App = createApp(
    defineComponent({
      setup() {
        provideData(data)
        provideValueHost({
          setValue(name, value) {
            calls.push([name, value])
            if (options.onHostValue) {
              options.onHostValue(name, value, calls)
              return
            }
            const next = { ...data.value }
            if (value === undefined) delete next[name]
            else next[name] = value
            data.value = next
          },
        })
        return () => h(ApiConfigControl, { schema: schema.value })
      },
    }),
  )
  app.mount(hostEl)
  cleanups.push(() => {
    app.unmount()
    hostEl.remove()
  })
  return { hostEl, calls, data }
}

describe('api-config pure helpers', () => {
  it('defines Amis-aligned tab and field schemas with real runtime keys only', () => {
    expect(API_DIALOG_TABS.map((t) => t.label)).toEqual(['接口设置', 'HTTP配置', '提示信息'])
    expect(INTERFACE_TAB_FIELDS.map((f) => f.name)).toEqual([
      'method',
      'url',
      'sendOn',
      'dataType',
      'silent',
      'cache',
      'responseType',
      'replaceData',
    ])
    expect(HTTP_TAB_FIELDS.slice(0, 5).map((f) => f.label)).toEqual([
      '请求头',
      '发送数据',
      '发送适配器',
      '返回数据',
      '返回适配器',
    ])
    expect(HTTP_TAB_FIELDS.map((f) => f.name)).toContain('query')
    expect(HTTP_TAB_FIELDS.map((f) => f.name)).not.toContain('qs')
    expect(MESSAGES_TAB_FIELDS.map((f) => f.name)).toEqual(['messages.success', 'messages.failed'])

    const allNames = [
      ...INTERFACE_TAB_FIELDS.map((f) => f.name),
      ...HTTP_TAB_FIELDS.map((f) => f.name),
    ]
    for (const forbidden of ['qs', 'interval', 'silentPolling', 'stopAutoRefreshWhen']) {
      expect(allNames).not.toContain(forbidden)
    }

    expect(API_METHOD_OPTIONS.map((o) => o.value)).toEqual([
      'get',
      'post',
      'put',
      'patch',
      'delete',
    ])
    expect(DATA_TYPE_OPTIONS.map((o) => o.value)).toEqual(['json', 'form-data', 'form'])
    expect(dataTypeDescription('')).toBe(
      '发送体格式为：，当发送内容中存在文件时会自动使用 form-data 格式。',
    )
    expect(dataTypeDescription('json')).toContain('application/json')
    expect(dataTypeDescription('form-data')).toBe(
      '发送体格式为：multipart/form-data，当发送内容中存在文件时会自动使用 form-data 格式。',
    )
    expect(dataTypeDescription('form')).toContain('application/x-www-form-urlencoded')
  })

  it('matches pipeIn / pipeOut switch semantics for cache, responseType and mappings', () => {
    expect(cacheSwitchPipeIn(5000)).toBe(true)
    expect(cacheSwitchPipeIn(undefined)).toBe(false)
    expect(cacheSwitchPipeOut(true)).toBe(3000)
    expect(cacheSwitchPipeOut(false)).toBeUndefined()

    expect(responseTypePipeIn('blob')).toBe(true)
    expect(responseTypePipeIn('json')).toBe(false)
    expect(responseTypePipeOut(true)).toBe('blob')
    expect(responseTypePipeOut(false)).toBeUndefined()

    expect(mappingSwitchPipeOut(true)).toEqual({ '&': '$$' })
    expect(mappingSwitchPipeOut(false)).toBeNull()
  })

  it('normalizes string shorthand and migrates legacy qs into query with query priority', () => {
    expect(normalizeApiObjectBase('post:/api/foo')).toEqual({ method: 'post', url: '/api/foo' })
    expect(normalizeApiObjectBase('/api/bar')).toEqual({ method: 'get', url: '/api/bar' })
    const normalized = normalizeApiObjectBase({
      url: '/api/a',
      qs: { a: '1', b: 'old' },
      query: { b: 'keep', c: 3 },
    })
    expect(normalized.qs).toBeUndefined()
    expect(normalized.query).toEqual({ a: '1', b: 'keep', c: 3 })
  })

  it('converts kv rows to plain objects with JSON.parse fallback and string preservation', () => {
    expect(parseKvJsonValue('123')).toBe(123)
    expect(parseKvJsonValue('true')).toBe(true)
    expect(parseKvJsonValue('abc')).toBe('abc')
    expect(parseKvJsonValue('${a}')).toBe('${a}')
    expect(parseKvJsonValue('{"x":1}')).toEqual({ x: 1 })

    const rows = kvRowsFromObject({ 'X-A': 1, 'X-B': 'keep', 'X-C': { ok: true } })
    expect(rows).toEqual([
      { key: 'X-A', value: '1' },
      { key: 'X-B', value: 'keep' },
      { key: 'X-C', value: '{"ok":true}' },
    ])
    const obj = kvRowsToObject([
      { key: 'n', value: '123' },
      { key: 's', value: 'abc' },
      { key: 'tpl', value: '${a}' },
      { key: '', value: 'skip-empty-key' },
      { key: '__proto__', value: 'polluted' },
    ])
    expect(Array.isArray(obj)).toBe(false)
    expect(obj).toEqual({ n: 123, s: 'abc', tpl: '${a}' })
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()

    expect(kvRowsToObject([{ key: 'a', value: '1' }], { parseValue: false })).toEqual({ a: '1' })
  })

  it('deep merges objects, replaces mapping keys, and deletes keys on explicit undefined/null', () => {
    const merged = deepMergeApi(
      {
        url: '/api/old',
        cache: 3000,
        sendOn: 'a == 1',
        headers: { 'X-Old': '1', 'X-Keep': '2' },
        extra: { nested: { a: 1 } },
      },
      {
        url: '/api/new',
        cache: undefined,
        sendOn: null,
        headers: { 'X-New': '3' },
        extra: { nested: { b: 2 } },
      },
    )
    expect(merged).toEqual({
      url: '/api/new',
      headers: { 'X-New': '3' },
      extra: { nested: { a: 1, b: 2 } },
    })
  })

  it('buildConfirmedApi merges onto original, deletes managed disabled keys and never mutates original', () => {
    const original = {
      url: '/api/init',
      method: 'GET',
      query: { page: 1 },
      convertKeyToPath: true,
      headers: { 'X-Old': 'keep', 'X-Drop': '1' },
      data: { old: '1' },
      cache: 2000,
      responseType: 'blob',
      replaceData: true,
      sendOn: 'oldExpr',
      requestAdaptor: 'return api;',
      silent: true,
      customNested: { keep: true },
      messages: { success: '旧成功', failed: '旧失败' },
    }
    const snapshot = JSON.parse(JSON.stringify(original))
    const draft = createApiDialogDraft(original)
    draft.url = '/api/new'
    draft.method = 'PATCH'
    draft.dataType = 'form-data'
    draft.silent = false
    draft.cacheEnabled = false
    draft.responseBlob = false
    draft.replaceData = false
    draft.sendOn = ''
    draft.requestAdaptor.enabled = false
    toggleKvGroupDraft(draft.headers, 'headers', true)
    draft.headers.rows = [{ key: 'X-Old', value: 'changed' }]
    draft.messagesSuccess = '新成功'
    draft.messagesFailed = ''

    const result = buildConfirmedApi(original, draft)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value).toMatchObject({
      url: '/api/new',
      method: 'patch',
      dataType: 'form-data',
      headers: { 'X-Old': 'changed' },
      messages: { success: '新成功' },
      customNested: { keep: true },
      convertKeyToPath: true,
    })
    for (const removed of ['cache', 'responseType', 'replaceData', 'sendOn', 'silent', 'requestAdaptor', 'qs']) {
      expect(removed in result.value).toBe(false)
    }
    expect(result.value.data).toEqual({ old: '1' })
    expect('failed' in (result.value.messages as Record<string, unknown>)).toBe(false)

    draft.messagesSuccess = ''
    const cleared = buildConfirmedApi(original, draft)
    expect(cleared.ok && 'messages' in cleared.value).toBe(false)
    expect(original).toEqual(snapshot)
  })

  it('buildConfirmedApi rejects empty url and invalid JSON without touching original', () => {
    const original = { url: '/api/a', method: 'get' }
    const draft = createApiDialogDraft(original)
    draft.url = '   '
    const noUrl = buildConfirmedApi(original, draft)
    expect(noUrl.ok).toBe(false)
    if (!noUrl.ok) expect(noUrl.errors.url).toBeTruthy()

    const draft2 = createApiDialogDraft(original)
    toggleKvGroupDraft(draft2.headers, 'headers', true)
    draft2.headers.mode = 'json'
    draft2.headers.jsonText = '{bad'
    const badJson = buildConfirmedApi(original, draft2)
    expect(badJson.ok).toBe(false)
    if (!badJson.ok) expect(badJson.errors.headers).toContain('JSON 格式错误')
    expect(original).toEqual({ url: '/api/a', method: 'get' })
  })
})

describe('ApiConfigControl advanced dialog', () => {
  it('renders 800px shell with 3 line tabs and edits all interface tab fields with merge preservation', async () => {
    const mounted = mountControl({
      initialData: {
        initApi: {
          url: '/api/old',
          method: 'get',
          query: { from: '1' },
          headers: { 'X-Keep': 'yes' },
          customKey: { nested: 'keep' },
        },
      },
    })
    const { hostEl, calls } = mounted
    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()

    const dialog = findDialog()!
    expect(dialog).not.toBeNull()
    expect(dialog.classList.contains('vamis-editor-api-dialog')).toBe(true)
    expect(dialog.textContent).toContain('高级设置')

    const tabs = Array.from(dialog.querySelectorAll('[role="tab"]'))
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['接口设置', 'HTTP配置', '提示信息'])
    expect(tabs[0].getAttribute('data-state')).toBe('active')
    expect(findDialogButton('取消')).toBeTruthy()
    expect(findDialogButton('确认')).toBeTruthy()

    expect(dialog.querySelector('[data-field="qs"]')).toBeNull()
    expect(dialog.textContent).not.toContain('URL参数 qs')

    const panel = dialog.querySelector('[data-tab-panel="interface"]')!
    const fieldOrder = Array.from(panel.querySelectorAll('[data-api-field]'))
      .filter((el) => el.getAttribute('data-api-field') !== 'cacheMs')
      .map((el) => el.getAttribute('data-api-field'))
    expect(fieldOrder).toEqual([
      'method',
      'url',
      'sendOn',
      'dataType',
      'silent',
      'cache',
      'responseType',
      'replaceData',
    ])

    const methodButtons = Array.from(panel.querySelectorAll<HTMLButtonElement>('button[data-field="method"]'))
    expect(methodButtons.map((b) => b.textContent?.trim())).toEqual(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
    expect(methodButtons[0].getAttribute('aria-pressed')).toBe('true')
    expect(methodButtons[3].getAttribute('aria-pressed')).toBe('false')

    const dataTypeButtons = Array.from(panel.querySelectorAll<HTMLButtonElement>('button[data-field="dataType"]'))
    expect(dataTypeButtons.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
    expect(panel.querySelector('[data-description-for="dataType"]')?.textContent).toBe(
      '发送体格式为：，当发送内容中存在文件时会自动使用 form-data 格式。',
    )

    setNativeValue(panel.querySelector('input[data-field="url"]'), '/api/mock2/demo-api')
    click(methodButtons[3])
    await flush()
    expect(panel.querySelector('button[data-field="method"][data-value="patch"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(methodButtons[3].classList.contains('is-active')).toBe(true)
    expect(dialog.getAttribute('data-state') || '').not.toBe('closed')
    expect(findDialog()).not.toBeNull()
    expect(calls).toHaveLength(0)

    setNativeValue(panel.querySelector('input[data-field="sendOn"]'), 'type == "1"')
    click(dataTypeButtons[1])
    await flush()
    expect(panel.querySelector('[data-description-for="dataType"]')?.textContent).toBe(
      '发送体格式为：multipart/form-data，当发送内容中存在文件时会自动使用 form-data 格式。',
    )

    expect(panel.querySelector('input[data-field="cache"]')).toBeNull()
    click(panel.querySelector('input[aria-label="是否设置缓存"]'))
    await flush()
    const cacheInput = panel.querySelector('input[data-field="cache"]')!
    expect((cacheInput as HTMLInputElement).value).toBe('3000')
    setNativeValue(cacheInput, '5000')

    click(panel.querySelector('input[aria-label="文件下载"]'))
    click(panel.querySelector('input[aria-label="数据替换"]'))
    await flush()

    click(findDialogButton('确认')!)
    await flush()

    expect(findDialog()).toBeNull()
    expect(calls).toHaveLength(1)
    const output = calls[0][1] as Record<string, unknown>
    expect(output.url).toBe('/api/mock2/demo-api')
    expect(output.method).toBe('patch')
    expect(output.sendOn).toBe('type == "1"')
    expect(output.dataType).toBe('form-data')
    expect(output.cache).toBe(5000)
    expect(typeof output.cache).toBe('number')
    expect(output.responseType).toBe('blob')
    expect(output.replaceData).toBe(true)
    expect(output.headers).toEqual({ 'X-Keep': 'yes' })
    expect(output.query).toEqual({ from: '1' })
    expect(output.customKey).toEqual({ nested: 'keep' })
    expect('qs' in output).toBe(false)
    expect('interval' in output).toBe(false)
    expect('silentPolling' in output).toBe(false)

    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    const dialog2 = findDialog()!
    expect(dialog2.querySelector('button[data-field="method"][data-value="patch"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(dialog2.querySelector('button[data-field="dataType"][data-value="form-data"]')?.getAttribute('aria-pressed')).toBe('true')
    expect((dialog2.querySelector('input[data-field="cache"]') as HTMLInputElement).value).toBe('5000')

    click(dialog2.querySelector('input[aria-label="是否设置缓存"]'))
    click(dialog2.querySelector('input[aria-label="文件下载"]'))
    click(dialog2.querySelector('input[aria-label="数据替换"]'))
    setNativeValue(dialog2.querySelector('input[data-field="sendOn"]'), '')
    click(dialog2.querySelector('button[data-field="dataType"][data-value="form-data"]'))
    await flush()

    click(findDialogButton('确认')!)
    await flush()
    const output2 = calls.at(-1)![1] as Record<string, unknown>
    expect('cache' in output2).toBe(false)
    expect('responseType' in output2).toBe(false)
    expect('replaceData' in output2).toBe(false)
    expect('sendOn' in output2).toBe(false)
    expect('dataType' in output2).toBe(false)
    expect(output2.headers).toEqual({ 'X-Keep': 'yes' })
    expect(output2.query).toEqual({ from: '1' })
    expect('interval' in output2).toBe(false)
  })

  it('validates required url without closing, converts legacy qs to query and supports shorthand string', async () => {
    const qsMounted = mountControl({
      initialData: { initApi: { url: '/api/q', qs: { a: '1' }, query: { b: 2 } } },
    })
    click(qsMounted.hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    let dialog = findDialog()!
    setNativeValue(dialog.querySelector('input[data-field="url"]'), '   ')
    await flush()
    click(findDialogButton('确认')!)
    await flush()
    expect(findDialog()).not.toBeNull()
    expect(dialog.querySelector('[data-error-for="url"]')?.textContent).toBeTruthy()
    expect(qsMounted.calls).toHaveLength(0)

    setNativeValue(dialog.querySelector('input[data-field="url"]'), '/api/q2')
    await flush()
    expect(dialog.querySelector('[data-error-for="url"]')).toBeNull()
    click(findDialogButton('确认')!)
    await flush()
    const migrated = qsMounted.calls.at(-1)![1] as Record<string, unknown>
    expect(migrated.qs).toBeUndefined()
    expect((migrated.query as Record<string, unknown>).a).toBe('1')
    expect((migrated.query as Record<string, unknown>).b).toBe(2)

    const shortMounted = mountControl({ initialData: { initApi: 'post:/api/get-list' } })
    click(shortMounted.hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    dialog = findDialog()!
    expect((dialog.querySelector('input[data-field="url"]') as HTMLInputElement).value).toBe('/api/get-list')
    expect(dialog.querySelector('button[data-field="method"][data-value="post"]')?.getAttribute('aria-pressed')).toBe('true')
    click(dialog.querySelector('button[data-field="method"][data-value="patch"]'))
    click(findDialogButton('确认')!)
    await flush()
    const converted = shortMounted.calls.at(-1)![1] as Record<string, unknown>
    expect(converted.url).toBe('/api/get-list')
    expect(converted.method).toBe('patch')
  })

  it('edits HTTP kv groups, adaptors and messages, deletes on switch off, and discards on Escape', async () => {
    const mounted = mountControl({
      initialData: {
        initApi: {
          url: '/api/init',
          method: 'get',
          query: { page: 1 },
          convertKeyToPath: true,
          headers: { 'X-Old': 'keep' },
        },
      },
    })
    const { hostEl, calls } = mounted
    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    let dialog = findDialog()!

    switchToTab('HTTP配置')
    await flush()
    const httpPanel = dialog.querySelector<HTMLElement>('[data-tab-panel="http"]')!
    expect((httpPanel.style.display || '')).toBe('')
    const ifacePanel = dialog.querySelector<HTMLElement>('[data-tab-panel="interface"]')!
    expect(ifacePanel.style.display).toBe('none')

    const groupLabels = Array.from(httpPanel.querySelectorAll('[data-field-group] > .vamis-api-field > .vamis-api-field__label')).map(
      (el) => el.textContent?.trim(),
    )
    expect(groupLabels.slice(0, 5)).toEqual(['请求头', '发送数据', '发送适配器', '返回数据', '返回适配器'])

    const isSwitchChecked = (label: string) =>
      (httpPanel.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement).checked
    expect(isSwitchChecked('请求头')).toBe(true)
    for (const label of ['发送数据', '发送适配器', '返回数据', '返回适配器']) {
      expect(isSwitchChecked(label)).toBe(false)
    }

    const headerGroup = httpPanel.querySelector('[data-field-group="headers"]')!
    click(headerGroup.querySelector('button[data-add-kv="headers"]'))
    await flush()
    const headerRows = headerGroup.querySelectorAll('.vamis-api-kv__row')
    expect(headerRows).toHaveLength(2)
    setNativeValue(headerRows[1].querySelector('input[data-field="key"]'), 'X-Test')
    setNativeValue(headerRows[1].querySelector('input[data-field="value"]'), '123')

    click(httpPanel.querySelector('input[aria-label="发送数据"]'))
    await flush()
    const dataGroup = httpPanel.querySelector('[data-field-group="data"]')!
    let dataRows = dataGroup.querySelectorAll('.vamis-api-kv__row')
    expect(dataRows).toHaveLength(1)
    expect((dataRows[0].querySelector('input[data-field="key"]') as HTMLInputElement).value).toBe('&')
    expect((dataRows[0].querySelector('input[data-field="value"]') as HTMLInputElement).value).toBe('$$')
    click(dataGroup.querySelector('button[data-add-kv="data"]'))
    await flush()
    dataRows = dataGroup.querySelectorAll('.vamis-api-kv__row')
    setNativeValue(dataRows[1].querySelector('input[data-field="key"]'), 'a')
    setNativeValue(dataRows[1].querySelector('input[data-field="value"]'), '${a}')

    click(httpPanel.querySelector('input[aria-label="发送适配器"]'))
    await flush()
    const requestCode = httpPanel.querySelector('textarea[data-field="requestAdaptor"]')!
    expect((requestCode as HTMLTextAreaElement).value).toContain('return api')
    expect(httpPanel.querySelector('[data-trusted-tip="requestAdaptor"]')?.textContent).toContain('env.trusted === true')
    setNativeValue(requestCode, 'api.headers["X-Adapt"] = "1"; return api;')

    click(httpPanel.querySelector('input[aria-label="返回数据"]'))
    await flush()
    const responseGroup = httpPanel.querySelector('[data-field-group="responseData"]')!
    const respRows = responseGroup.querySelectorAll('.vamis-api-kv__row')
    setNativeValue(respRows[0].querySelector('input[data-field="key"]'), 'res')
    setNativeValue(respRows[0].querySelector('input[data-field="value"]'), '${id}')

    switchToTab('提示信息')
    await flush()
    setNativeValue(dialog.querySelector('input[name="success"]'), '成功啦')
    setNativeValue(dialog.querySelector('input[name="failed"]'), '失败啦:${msg}')

    switchToTab('接口设置')
    await flush()
    click(dialog.querySelector('input[aria-label="静默请求"]'))
    await flush()
    expect((dialog.querySelector('input[aria-label="静默请求"]') as HTMLInputElement).checked).toBe(true)
    click(dialog.querySelector('input[aria-label="静默请求"]'))
    await flush()
    expect((dialog.querySelector('input[aria-label="静默请求"]') as HTMLInputElement).checked).toBe(false)

    click(findDialogButton('确认')!)
    await flush()
    expect(findDialog()).toBeNull()

    const saved = calls.at(-1)![1] as Record<string, unknown>
    expect(Array.isArray(saved.headers)).toBe(false)
    expect(saved.headers).toEqual({ 'X-Old': 'keep', 'X-Test': 123 })
    expect((saved.headers as Record<string, unknown>)['X-Test']).toBe(123)
    expect(saved.data).toEqual({ '&': '$$', a: '${a}' })
    expect(saved.responseData).toEqual({ res: '${id}' })
    expect(String(saved.requestAdaptor)).toContain('X-Adapt')
    expect(saved.messages).toEqual({ success: '成功啦', failed: '失败啦:${msg}' })
    expect(saved.query).toEqual({ page: 1 })
    expect(saved.convertKeyToPath).toBe(true)
    expect(saved.url).toBe('/api/init')
    expect(saved.method).toBe('get')
    expect('silent' in saved).toBe(false)

    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    dialog = findDialog()!
    switchToTab('HTTP配置')
    await flush()
    click(dialog.querySelector('input[aria-label="请求头"]'))
    click(dialog.querySelector('input[aria-label="发送数据"]'))
    click(dialog.querySelector('input[aria-label="发送适配器"]'))
    await flush()
    click(findDialogButton('确认')!)
    await flush()
    const second = calls.at(-1)![1] as Record<string, unknown>
    expect('headers' in second).toBe(false)
    expect('data' in second).toBe(false)
    expect('requestAdaptor' in second).toBe(false)
    expect(second.messages).toEqual({ success: '成功啦', failed: '失败啦:${msg}' })
    expect(second.query).toEqual({ page: 1 })

    const beforeCount = calls.length
    click(hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    dialog = findDialog()!
    switchToTab('提示信息')
    await flush()
    setNativeValue(dialog.querySelector('input[name="success"]'), '改动后取消')
    await flush()
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(findDialog()).toBeNull()
    expect(calls.length).toBe(beforeCount)
  })

  it('supports undo and redo through EditorManager including deleted keys restored by undo', async () => {
    const initialSchema: SchemaObject = {
      type: 'page',
      initApi: {
        url: '/api/old',
        method: 'get',
        headers: { 'X-Keep': '1' },
      },
      body: [],
    }
    let manager!: EditorManager
    const dataRef = ref<SchemaObject>({ initApi: initialSchema.initApi })
    manager = new EditorManager(
      {
        disableBultinPlugin: true,
        onChange(schema) {
          const nextInitApi = (schema as SchemaObject).initApi
          dataRef.value = { initApi: nextInitApi }
        },
      },
      initialSchema,
    )
    const rootId = manager.state.schema.$$id || manager.activeNode?.id || ''
    const rootNode = rootId ? manager.getNodeById(rootId) : manager.activeNode
    expect(rootNode).toBeTruthy()
    const nodeId = rootNode!.id

    const mounted = mountControl({
      initialData: dataRef.value,
      externalData: dataRef,
      onHostValue(name, value) {
        manager.updateField(nodeId, name, value)
      },
    })

    click(mounted.hostEl.querySelector('button[aria-label="配置接口"]'))
    await flush()
    let dialog = findDialog()!
    setNativeValue(dialog.querySelector('input[data-field="url"]'), '/api/new')
    click(dialog.querySelector('button[data-field="method"][data-value="post"]'))
    switchToTab('HTTP配置')
    await flush()
    click(dialog.querySelector('input[aria-label="请求头"]'))
    click(findDialogButton('确认')!)
    await flush()

    let currentInit = (manager.getSchema(nodeId) as SchemaObject).initApi as Record<string, unknown>
    expect(currentInit).toMatchObject({ url: '/api/new', method: 'post' })
    expect('headers' in currentInit).toBe(false)

    manager.undo()
    currentInit = (manager.getSchema(nodeId) as SchemaObject).initApi as Record<string, unknown>
    expect(currentInit).toMatchObject({ url: '/api/old', method: 'get', headers: { 'X-Keep': '1' } })
    expect(currentInit.method).toBe('get')

    manager.redo()
    currentInit = (manager.getSchema(nodeId) as SchemaObject).initApi as Record<string, unknown>
    expect(currentInit.url).toBe('/api/new')
    expect('headers' in currentInit).toBe(false)
  })
})
