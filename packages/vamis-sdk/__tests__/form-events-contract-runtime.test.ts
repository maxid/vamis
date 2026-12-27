// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'

interface CaptureRow {
  tag: string
  type: string
  data: Record<string, unknown>
  keys: string[]
  context: Record<string, unknown>
  rendererData: Record<string, unknown>
  trigger: unknown
  eventRef: VamisEvent
}

const captured: CaptureRow[] = []
const orderLog: string[] = []

registerAction('bFormCoreVerifyCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    tag: String(action.tag || event.type),
    type: event.type,
    data: { ...event.data },
    keys: Object.keys(event.data),
    context: event.context as Record<string, unknown>,
    rendererData: { ...((ctx.data as Record<string, unknown>).__rendererData as Record<string, unknown> || {}) },
    trigger: event.data.__trigger,
    eventRef: event,
  })
  orderLog.push(String(action.tag || event.type))
})

afterAll(() => {
  unregisterAction('bFormCoreVerifyCapture')
})

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  captured.length = 0
  orderLog.length = 0
  await nextTick()
  document.body.innerHTML = ''
})

function mountForm(schema: Record<string, unknown>, props?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const notify = vi.fn()
  const handle = embed(host, schema, { locale: 'zh-CN', ...props }, { notify, ...env } as never)
  mounts.push(handle)
  return { host, handle, notify }
}

function rows(tag?: string, type?: string) {
  return captured.filter((r) => (tag === undefined || r.tag === tag) && (type === undefined || r.type === type))
}

function formApiOf(handle: ReturnType<typeof embed>, name: string) {
  return handle.getComponentByName(name) as unknown as {
    setValue: (name: string, value: unknown) => void
    setData: (values: Record<string, unknown>) => void
    setValues: (values: Record<string, unknown>) => boolean
    getData: () => Record<string, unknown>
    getErrors: () => Record<string, string>
    validate: () => boolean
    validateAsync: () => Promise<boolean>
    validateItem: (name: string) => { error: string; value: unknown }
    submit: () => Promise<boolean>
    reload: () => Promise<unknown>
  }
}

function contractDataProps(eventName: string): Record<string, unknown> | undefined {
  const lookup = getComponentContract('form')
  if (lookup.status !== 'found') throw new Error('form contract missing')
  const ev = lookup.contract.events?.find((e) => e.eventName === eventName)
  const root = ev?.dataSchema?.[0] as { properties?: Record<string, { properties?: Record<string, unknown> }> } | undefined
  return root?.properties?.data?.properties
}

describe('B-FormCore Form runtime event payloads vs dataSchema', () => {
  it('fires inited, initApiFinished, change, formItemValidate*, validate* and 3 host mouse events once with matching dataSchema and hidden __trigger', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url || '').includes('/init')) return { status: 0, msg: 'init-msg', data: { fromInit: 'yes' } }
      return { status: 0, msg: '', data: {} }
    })
    const { host, handle } = mountForm(
      {
        type: 'form',
        name: 'evtFormA',
        wrapWithPanel: false,
        initApi: '/api/init-user',
        data: { age: 20 },
        body: [{ type: 'input-text', name: 'user', label: '用户', required: true }],
        onEvent: {
          inited: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'inited' }] },
          change: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'change' }] },
          formItemValidateSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'fivSucc' }] },
          formItemValidateError: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'fivErr' }] },
          validateSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'vSucc' }] },
          validateError: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'vErr' }] },
          initApiFinished: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'initApiFinished' }] },
          click: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'mouse:click' }] },
          mouseenter: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'mouse:mouseenter' }] },
          mouseleave: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'mouse:mouseleave' }] },
        },
      },
      undefined,
      { fetcher },
    )
    await vi.waitFor(() => expect(rows('inited')).toHaveLength(1), { timeout: 3000 })
    const initFin = rows('initApiFinished')
    expect(initFin).toHaveLength(1)
    const initedRow = rows('inited')[0]
    expect(initFin[0].keys).not.toContain('__trigger')
    expect(initFin[0].trigger).toBe('init')
    expect('__trigger' in initFin[0].eventRef.data).toBe(true)
    expect(initFin[0].data.fromInit).toBe('yes')
    expect(initedRow.data.error).toBe(false)
    expect(initedRow.data.responseStatus).toBe(0)
    expect(initedRow.data.responseMsg).toBe('init-msg')
    expect(initedRow.data.responseData).toEqual({ fromInit: 'yes' })
    expect(initedRow.context).toEqual({})
    expect(orderLog.indexOf('initApiFinished')).toBeLessThan(orderLog.indexOf('inited'))

    const api = formApiOf(handle, 'evtFormA')
    const changeBefore = rows('change').length
    api.setValue('user', 'alice')
    await nextTick()
    expect(rows('change')).toHaveLength(changeBefore + 1)
    expect(rows('change').at(-1)!.data.user).toBe('alice')
    expect(rows('change').at(-1)!.data.__formName).toBeUndefined()
    expect(contractDataProps('change')).toBeUndefined()

    api.setData({ user: 'valid-bob' })
    const itemOkBefore = rows('fivSucc').length
    const okRes = api.validateItem('user')
    expect(okRes.error).toBe('')
    expect(rows('fivSucc')).toHaveLength(itemOkBefore + 1)
    const okRow = rows('fivSucc').at(-1)!
    expect(okRow.data.__formName).toBe('user')
    expect(okRow.data.__formValue).toBe('valid-bob')
    expect(Object.keys(contractDataProps('formItemValidateSucc')!).sort()).toEqual(['__formName', '__formValue'])

    api.setData({ user: '' })
    const itemErrBefore = rows('fivErr').length
    const errRes = api.validateItem('user')
    expect(errRes.error).toBeTruthy()
    expect(rows('fivErr')).toHaveLength(itemErrBefore + 1)
    const errRow = rows('fivErr').at(-1)!
    expect(errRow.data.__formName).toBe('user')
    expect(errRow.data.__formValue).toBe('')
    expect(errRow.data.__errors).toBe(errRes.error)
    expect(typeof errRow.data.__errors).toBe('string')
    expect(Object.keys(contractDataProps('formItemValidateError')!).sort()).toEqual(['__errors', '__formName', '__formValue'])

    api.setData({ user: 'ok-again' })
    const vSuccBefore = rows('vSucc').length
    expect(api.validate()).toBe(true)
    expect(rows('vSucc')).toHaveLength(vSuccBefore + 1)
    api.setData({ user: '' })
    const vErrBefore = rows('vErr').length
    expect(api.validate()).toBe(false)
    expect(rows('vErr')).toHaveLength(vErrBefore + 1)
    expect(api.validate()).toBe(false)
    expect(rows('vErr')).toHaveLength(vErrBefore + 2)

    const outerNode = host.querySelector('.vamis-node')!
    for (const mouseType of ['click', 'mouseenter', 'mouseleave'] as const) {
      const before = rows(`mouse:${mouseType}`).length
      outerNode.dispatchEvent(new MouseEvent(mouseType, { bubbles: mouseType === 'click' }))
      await vi.waitFor(() => expect(rows(`mouse:${mouseType}`)).toHaveLength(before + 1), { timeout: 3000 })
      const mRow = rows(`mouse:${mouseType}`).at(-1)!
      expect((mRow.context.nativeEvent as { type?: string })?.type).toBe(mouseType)
      expect(mRow.data.user).toBeDefined()
      expect(mRow.data.__formName).toBeUndefined()
      await nextTick()
    }
    expect(rows('vErr')).toHaveLength(vErrBefore + 2)
    }, 20000)
})

describe('B-FormCore Form submit, submitSucc, asyncApiFinished timing and prevented matrix', () => {
  it('emits submit->submitSucc->asyncApiFinished once in order with result and __rendererData excluding result; submitSucc prevented suppresses only toast; submit prevented ignored', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url || '').includes('/save-ok')) return { status: 0, msg: '保存成功消息', data: { savedId: 77 } }
      if (String(api.url || '').includes('/async-check')) return { status: 0, msg: '', data: { finished: true, polledCount: 1 } }
      return { status: 0, msg: '', data: {} }
    })
    const first = mountForm(
      {
        type: 'form',
        name: 'submitFormOk',
        wrapWithPanel: false,
        api: '/api/save-ok',
        asyncApi: '/api/async-check',
        checkInterval: 30,
        data: { user: 'u0' },
        body: [{ type: 'input-text', name: 'user' }],
        onEvent: {
          validateSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'preValidateSucc' }] },
          submit: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'submit' }] },
          submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'submitSucc' }] },
          asyncApiFinished: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'asyncApiFinished' }] },
          submitFail: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'unexpectedFail' }] },
        },
      },
      undefined,
      { fetcher },
    )
    await nextTick()
    const apiOk = formApiOf(first.handle, 'submitFormOk')
    const ok = await apiOk.submit()
    expect(ok).toBe(true)
    expect(rows('submit')).toHaveLength(1)
    expect(rows('submitSucc')).toHaveLength(1)
    expect(rows('asyncApiFinished')).toHaveLength(1)
    expect(rows('unexpectedFail')).toHaveLength(0)
    expect(rows('preValidateSucc')).toHaveLength(1)
    expect(orderLog.indexOf('preValidateSucc')).toBeLessThan(orderLog.indexOf('submit'))
    expect(orderLog.indexOf('submit')).toBeLessThan(orderLog.indexOf('submitSucc'))
    expect(orderLog.indexOf('submitSucc')).toBeLessThan(orderLog.indexOf('asyncApiFinished'))
    expect(rows('submit')[0].data.user).toBe('u0')
    expect('result' in rows('submit')[0].data).toBe(false)
    expect(rows('submitSucc')[0].data.result).toEqual({ savedId: 77 })
    expect(rows('submitSucc')[0].rendererData.user).toBe('u0')
    expect('result' in rows('submitSucc')[0].rendererData).toBe(false)
    expect(rows('asyncApiFinished')[0].data.finished).toBe(true)
    expect(rows('asyncApiFinished')[0].data.polledCount).toBe(1)
    expect(contractDataProps('submitSucc')).toHaveProperty('result')
    expect(contractDataProps('submit')).toBeUndefined()
    expect(contractDataProps('asyncApiFinished')).toBeUndefined()
    expect(first.notify.mock.calls.filter((c) => c[0] === 'success' && c[1] === '保存成功消息')).toHaveLength(1)

    captured.length = 0
    orderLog.length = 0
    const second = mountForm(
      {
        type: 'form',
        name: 'submitFormPreventSucc',
        wrapWithPanel: false,
        api: '/api/save-ok',
        body: [{ type: 'input-text', name: 'user' }],
        data: { user: 'u1' },
        onEvent: {
          submitSucc: {
            actions: [
              { actionType: 'bFormCoreVerifyCapture', tag: 'succPrevented' },
              { actionType: 'preventDefault' },
            ],
          },
        },
      },
      undefined,
      { fetcher },
    )
    await nextTick()
    const apiPrevSucc = formApiOf(second.handle, 'submitFormPreventSucc')
    expect(await apiPrevSucc.submit()).toBe(true)
    expect(rows('succPrevented')).toHaveLength(1)
    expect(rows('succPrevented')[0].eventRef.prevented).toBe(true)
    expect(second.notify.mock.calls.filter((c) => c[0] === 'success')).toHaveLength(0)
    expect(apiPrevSucc.getData().savedId).toBe(77)

    const third = mountForm(
      {
        type: 'form',
        name: 'submitFormPreventSubmit',
        wrapWithPanel: false,
        api: '/api/save-ok',
        body: [{ type: 'input-text', name: 'user' }],
        data: { user: 'u2' },
        onEvent: {
          submit: {
            actions: [
              { actionType: 'bFormCoreVerifyCapture', tag: 'submitPrevented' },
              { actionType: 'preventDefault' },
            ],
          },
          submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'succAfterPreventedSubmit' }] },
        },
      },
      undefined,
      { fetcher },
    )
    await nextTick()
    const apiPrevSubmit = formApiOf(third.handle, 'submitFormPreventSubmit')
    expect(await apiPrevSubmit.submit()).toBe(true)
    expect(rows('submitPrevented')).toHaveLength(1)
    expect(rows('submitPrevented')[0].eventRef.prevented).toBe(true)
    expect(rows('succAfterPreventedSubmit')).toHaveLength(1)
    expect(third.notify.mock.calls.filter((c) => c[0] === 'success' && c[1] === '保存成功消息')).toHaveLength(1)
  }, 30000)
})

describe('B-FormCore Form submitFail, blocked submit, no-api and init polling edge matrix', () => {
  it('verifies submitFail payload variants, early returns without submit/submitFail, no-api behavior, setValues change and reload __trigger', async () => {
    const initUrls: string[] = []
    let initCount = 0
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = String(api.url || '')
      const path = url.split('?')[0]
      if (url.includes('/save-fail-500')) {
        return { status: 500, msg: '保存失败原因X', data: { reason: 'quota', httpStatus: 503 }, errors: { user: '服务端字段错误' } }
      }
      if (url.includes('/save-throw')) throw new Error('网络异常原文')
      if (url.includes('/validate-api-fail')) return { status: 422, msg: '', data: {} }
      if (path === '/api/init-a') {
        initCount += 1
        return { status: 0, msg: '', data: { counter: initCount } }
      }
      if (path === '/api/init-async') {
        initUrls.push(url)
        return { status: 0, msg: '', data: { finished: true } }
      }
      return { status: 0, msg: 'OK-MSG', data: { savedId: 1 } }
    })

    // A. HTTP 500 submitFail
    const a = mountForm({
      type: 'form', name: 'edgeFailA', wrapWithPanel: false, api: '/api/save-fail-500', data: { user: 'ok' },
      body: [{ type: 'input-text', name: 'user' }],
      onEvent: {
        submit: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'aSub' }] },
        submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'aSucc' }] },
        submitFail: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'aFail' }] },
        validateError: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'aValErr' }] },
      },
    }, undefined, { fetcher })
    await nextTick()
    expect(await formApiOf(a.handle, 'edgeFailA').submit()).toBe(false)
    await vi.waitFor(() => expect(rows('aFail')).toHaveLength(1))
    const aFail = rows('aFail')[0]
    expect(rows('aSub')).toHaveLength(0)
    expect(rows('aSucc')).toHaveLength(0)
    expect(rows('aValErr')).toHaveLength(0)
    expect(aFail.data.responseStatus).toBe(500)
    expect(aFail.data.responseMsg).toBe('保存失败原因X')
    expect(aFail.data.result).toEqual({ reason: 'quota', httpStatus: 503 })
    expect(aFail.data.responseData).toEqual(aFail.data.result)
    expect(aFail.data.error).toBeInstanceOf(Error)
    expect((aFail.data.errorInfo as Record<string, unknown>).status).toBe(500)
    expect(typeof (aFail.data.errorInfo as Record<string, unknown>).message).toBe('string')
    expect(Object.keys(contractDataProps('submitFail')!).sort()).toEqual(['error', 'errorInfo', 'responseData', 'responseMsg', 'responseStatus', 'result'].sort())
    expect(formApiOf(a.handle, 'edgeFailA').getErrors().user).toBe('服务端字段错误')

    // B. thrown network error submitFail -> responseStatus -1, empty objects, Error.message preserved
    const b = mountForm({
      type: 'form', name: 'edgeThrowB', wrapWithPanel: false, api: '/api/save-throw', data: { x: 1 },
      body: [{ type: 'input-text', name: 'x' }],
      onEvent: { submitFail: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'bFail' }] } },
    }, undefined, { fetcher })
    await nextTick()
    expect(await formApiOf(b.handle, 'edgeThrowB').submit()).toBe(false)
    await vi.waitFor(() => expect(rows('bFail')).toHaveLength(1))
    const bFail = rows('bFail')[0]
    expect(bFail.data.responseStatus).toBe(-1)
    expect(bFail.data.result).toEqual({})
    expect(bFail.data.responseData).toEqual({})
    expect(bFail.data.responseMsg).toBe('网络异常原文')
    expect((bFail.data.error as Error).message).toBe('网络异常原文')
    expect(b.notify.mock.calls.some((c) => c[0] === 'error' && c[1] === '网络异常原文')).toBe(true)

    // C. static validation failure -> validateError + formItemValidateError, no submit/submitFail/submitSucc/validateFail
    const c = mountForm({
      type: 'form', name: 'edgeValC', wrapWithPanel: false, api: '/api/save-should-not-run', data: { user: '' },
      body: [{ type: 'input-text', name: 'user', required: true }],
      onEvent: {
        submit: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'cSub' }] },
        submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'cSucc' }] },
        submitFail: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'cFail' }] },
        validateError: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'cValErr' }] },
        formItemValidateError: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'cItemErr' }] },
        validateFail: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'cLegacyValidateFail' }] },
      },
    }, undefined, { fetcher })
    await nextTick()
    expect(await formApiOf(c.handle, 'edgeValC').submit()).toBe(false)
    await nextTick()
    expect(rows('cValErr')).toHaveLength(1)
    expect(rows('cItemErr')).toHaveLength(1)
    expect(rows('cSub')).toHaveLength(0)
    expect(rows('cSucc')).toHaveLength(0)
    expect(rows('cFail')).toHaveLength(0)
    expect(rows('cLegacyValidateFail')).toHaveLength(0)
    expect(c.notify.mock.calls.some((n) => n[0] === 'error' && n[1] === '依赖的部分字段没有通过验证')).toBe(true)

    // D. validateApi failure blocks submit after validateSucc, with no submit / submitFail
    const d = mountForm({
      type: 'form', name: 'edgeRemoteValD', wrapWithPanel: false, api: '/api/save-should-not-run', data: { code: 'bad' },
      body: [{ type: 'input-text', name: 'code', validateApi: '/validate-api-fail' }],
      onEvent: {
        validateSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'dValSucc' }] },
        submit: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'dSub' }] },
        submitFail: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'dFail' }] },
        submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'dSucc' }] },
      },
    }, undefined, { fetcher })
    await nextTick()
    expect(await formApiOf(d.handle, 'edgeRemoteValD').submit()).toBe(false)
    await nextTick()
    expect(rows('dValSucc')).toHaveLength(1)
    expect(rows('dSub')).toHaveLength(0)
    expect(rows('dFail')).toHaveLength(0)
    expect(rows('dSucc')).toHaveLength(0)
    expect(formApiOf(d.handle, 'edgeRemoteValD').getErrors().code).toBe('表单项「code」校验失败')
    expect(fetcher.mock.calls.some((call) => String(call[0]?.url || '').includes('/save-should-not-run'))).toBe(false)

    // E. no-api path emits submit only (no submitSucc), submitWithoutApi core toast, setValues change only on actual change
    const e = mountForm({
      type: 'form', name: 'edgeNoApiE', wrapWithPanel: false, data: { v: 'old' },
      body: [{ type: 'input-text', name: 'v' }],
      onEvent: {
        submit: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'eSub' }] },
        submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'eSucc' }] },
        change: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'eChange' }] },
      },
    }, undefined, { fetcher })
    await nextTick()
    expect(await formApiOf(e.handle, 'edgeNoApiE').submit()).toBe(true)
    await vi.waitFor(() => expect(rows('eSub')).toHaveLength(1))
    expect(rows('eSucc')).toHaveLength(0)
    expect(e.notify.mock.calls.some((n) => n[0] === 'success' && n[1] === '已提交（未配置 api）')).toBe(true)
    const eApi = formApiOf(e.handle, 'edgeNoApiE')
    expect(eApi.setValues({ v: 'old' })).toBe(false)
    expect(rows('eChange')).toHaveLength(0)
    expect(eApi.setValues({ v: 'new-value' })).toBe(true)
    await vi.waitFor(() => expect(rows('eChange')).toHaveLength(1))

    // F. initAsyncApi polling runs without asyncApiFinished; reload emits initApiFinished __trigger reload; inited once
    const f = mountForm({
      type: 'form', name: 'edgeInitF', wrapWithPanel: false, actions: [],
      initApi: '/api/init-a', initAsyncApi: '/api/init-async', initCheckInterval: 30,
      body: [{ type: 'input-text', name: 'counter' }],
      onEvent: {
        initApiFinished: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'fInitFin' }] },
        inited: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'fInited' }] },
        asyncApiFinished: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'fAsyncFin' }] },
      },
    }, undefined, { fetcher })
    await vi.waitFor(() => expect(rows('fInited')).toHaveLength(1), { timeout: 3000 })
    expect(rows('fInitFin')).toHaveLength(1)
    expect(rows('fInitFin')[0].trigger).toBe('init')
    expect(rows('fAsyncFin')).toHaveLength(0)
    expect(initUrls.length).toBeGreaterThanOrEqual(1)

    await formApiOf(f.handle, 'edgeInitF').reload()
    await vi.waitFor(() => expect(rows('fInitFin')).toHaveLength(2), { timeout: 3000 })
    expect(rows('fInitFin').map((r) => r.trigger)).toEqual(['init', 'reload'])
    expect(rows('fInited')).toHaveLength(1)
    expect(rows('fAsyncFin')).toHaveLength(0)
  }, 40000)
})

describe('B-FormCore Form real DOM input and submit button behavior with core locale labels', () => {
  it('renders core Form.submit/Submit button labels, honors submitText empty string hiding button, and submits typed value once on real button click', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url || '').includes('/dom-save')) return { status: 0, msg: '', data: { savedOk: true } }
      return { status: 0, msg: '', data: {} }
    })
    const a = mountForm({
      type: 'form', name: 'domFormA', wrapWithPanel: true, title: undefined,
      api: '/api/dom-save',
      body: [{ type: 'input-text', name: 'city', label: '城市' }],
      onEvent: {
        change: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'domChange' }] },
        submit: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'domSubmit' }] },
        submitSucc: { actions: [{ actionType: 'bFormCoreVerifyCapture', tag: 'domSubmitSucc' }] },
      },
    }, undefined, { fetcher })
    await nextTick()
    await nextTick()
    const titleEl = a.host.querySelector('[data-slot="card-title"]')
    expect(titleEl?.textContent?.trim()).toBe('表单') // core Form.title single source
    const btn = a.host.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(btn).toBeTruthy()
    expect(btn.textContent?.trim()).toBe('提交') // core Form.submit single source

    const input = a.host.querySelector<HTMLInputElement>('input[name="city"]')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '北京')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(rows('domChange')).toHaveLength(1), { timeout: 3000 })
    await new Promise((r) => setTimeout(r, 320))
    expect(rows('domChange')).toHaveLength(1)
    expect(rows('domChange')[0].data.city).toBe('北京')

    btn.click()
    await vi.waitFor(() => expect(rows('domSubmit')).toHaveLength(1), { timeout: 3000 })
    await vi.waitFor(() => expect(rows('domSubmitSucc')).toHaveLength(1), { timeout: 3000 })
    expect(fetcher.mock.calls.some((c) => String(c[0]?.url || '').includes('/dom-save'))).toBe(true)
    expect(rows('domSubmitSucc')[0].data.result).toEqual({ savedOk: true })

    const b = mountForm({
      type: 'form', name: 'domFormB', wrapWithPanel: true, submitText: '', reset: true,
      body: [{ type: 'input-text', name: 'city', label: '城市' }],
    }, { locale: 'en-US' }, { fetcher })
    await nextTick()
    await nextTick()
    expect(b.host.querySelector('button[type="submit"]')).toBeNull()
    expect(b.host.querySelectorAll('button[type="button"]').length).toBe(1)
    expect(b.host.querySelector('input[name="city"]')).toBeTruthy()

    const c = mountForm({
      type: 'form', name: 'domFormC', wrapWithPanel: true,
      body: [{ type: 'input-text', name: 'city', label: 'City' }],
    }, { locale: 'en-US' }, { fetcher })
    await nextTick()
    await nextTick()
    expect(c.host.querySelector('[data-slot="card-title"]')?.textContent?.trim()).toBe('Form')
    expect(c.host.querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Submit')
  }, 20000)
})
