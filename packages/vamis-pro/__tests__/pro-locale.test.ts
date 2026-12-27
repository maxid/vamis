import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { makeTranslator, registerLocalePack } from '../../vamis-core/src/locale'
import { translateSchemaText } from '../../vamis-core/src/utils/schema-locale'
import { createAdminApp, proLocalePack } from '../src'
import { compileLoginPage } from '../src/layouts/login'
import { compilePageLayout } from '../src/layouts/page'
import {
  createExceptionPageTemplate,
  createProfilePageTemplate,
  createResultTemplate,
} from '../src/presets/profile-status'
import { createCredentialSmsPanelTemplate } from '../src/presets/auth-login'
import { putDisplay } from '../src/locale'
import { createOrderApp, createOrderCenterApp } from '../test-fixtures/order-templates'

registerLocalePack(proLocalePack)

function nodes(root: unknown, type: string): SchemaObject[] {
  if (Array.isArray(root)) return root.flatMap((item) => nodes(item, type))
  if (!root || typeof root !== 'object') return []
  const node = root as SchemaObject
  return [...(node.type === type ? [node] : []), ...nodes(node.body, type)]
}

function labeled(root: unknown, label: string): SchemaObject | undefined {
  if (Array.isArray(root)) {
    for (const item of root) {
      const hit = labeled(item, label)
      if (hit) return hit
    }
    return undefined
  }
  if (!root || typeof root !== 'object') return undefined
  const node = root as SchemaObject
  if (node.label === label || node.tpl === label || node.title === label) return node
  for (const value of Object.values(node)) {
    const hit = labeled(value, label)
    if (hit) return hit
  }
  return undefined
}

function zh<T>(schema: T): T {
  return translateSchemaText(schema, makeTranslator('zh-CN'))
}

function en<T>(schema: T): T {
  return translateSchemaText(schema, makeTranslator('en-US'))
}

describe('Pro 默认 i18n：词包 key 匹配', () => {
  it('缺省文案写入词包 key，宿主字面量原样保留', () => {
    const node = putDisplay({ type: 'input-text', name: 'username' }, 'label', undefined, 'login.username')
    expect(node).toMatchObject({ name: 'username', label: 'Pro.login.username' })
    expect(zh(node).label).toBe('账号')
    expect(en(node).label).toBe('Username')
    expect(putDisplay({ type: 'input-text' }, 'label', '用户名').label).toBe('用户名')
    expect(() => putDisplay({ type: 'input-text' }, 'label', { 'zh-CN': '工号', 'en-US': 'Staff ID' })).toThrow(/INVALID_FIELDS/)
  })

  it('密码登录默认标签是词包 key，字段名与提交键不变', () => {
    const page = compileLoginPage({ mode: 'password', api: '/api/login' })
    const username = nodes(page, 'input-text').find((field) => field.name === 'username')!
    expect(username.label).toBe('Pro.login.username')
    const submit = nodes(page, 'submit')[0]!
    expect(submit.label).toBe('Pro.login.submit')
    const zhPage = zh(page)
    const zhUser = nodes(zhPage, 'input-text').find((field) => field.name === 'username')!
    expect(zhUser.label).toBe('账号')
    expect(zhUser.name).toBe('username')
    const enPage = en(page)
    const enUser = nodes(enPage, 'input-text').find((field) => field.name === 'username')!
    expect(enUser.label).toBe('Username')
    expect(nodes(enPage, 'submit')[0]!.label).toBe('Sign in')
    expect(nodes(enPage, 'form')[0]!.api).toEqual(nodes(page, 'form')[0]!.api)
  })

  it('宿主只给字符串时原样保留，给 key 才走词包', () => {
    const host = compileLoginPage({
      mode: 'password',
      api: '/api/login',
      labels: { username: '用户名' },
    })
    const username = nodes(host, 'input-text').find((field) => field.name === 'username')!
    expect(username.label).toBe('用户名')
    expect(nodes(en(host), 'input-text').find((field) => field.name === 'username')!.label).toBe('用户名')

    const keyed = compileLoginPage({
      mode: 'password',
      api: '/api/login',
      labels: { username: 'Pro.login.username' },
    })
    const keyedUser = nodes(keyed, 'input-text').find((field) => field.name === 'username')!
    expect(keyedUser.label).toBe('Pro.login.username')
    expect(nodes(zh(keyed), 'input-text').find((field) => field.name === 'username')!.label).toBe('账号')
    expect(nodes(en(keyed), 'input-text').find((field) => field.name === 'username')!.label).toBe('Username')
  })

  it('表单底栏、详情返回与资源默认操作词走词包，枚举仍提交原值', () => {
    const form = compilePageLayout({
      layout: 'form',
      body: [{ type: 'input-text', name: 'code' }],
    })
    const cancel = (form.body as SchemaObject).actions[0] as SchemaObject
    const submit = (form.body as SchemaObject).actions[1] as SchemaObject
    expect(cancel.label).toBe('Pro.form.cancel')
    expect(submit.label).toBe('Pro.form.submit')
    const formEn = en(form)
    expect(((formEn.body as SchemaObject).actions[0] as SchemaObject).label).toBe('Cancel')
    expect(nodes(formEn, 'input-text')[0]!.name).toBe('code')

    const detail = compilePageLayout({
      layout: 'detail',
      items: [{ label: '编号', content: '${code}' }],
    })
    const back = (detail.toolbar as SchemaObject[])[0]!
    expect(back.label).toBe('Pro.detail.back')
    expect((en(detail) as SchemaObject).toolbar).toMatchObject([{ label: 'Back' }])

    const page = compilePageLayout({
      mode: 'resource',
      resource: 'Device',
      title: '设备',
      fields: { serial: '序列号', status: '状态' },
      list: { columns: ['serial', 'status'], filters: ['status'], url: '/api/devices' },
      detail: { presentation: 'drawer' },
      enums: { status: ['pending'] },
      enumLabels: { status: { pending: '待审核' } },
    })
    const crud = page.body as SchemaObject
    const search = ((crud.filter as SchemaObject).actions as SchemaObject[])[0]!
    expect(search.label).toBe('Pro.resource.search')
    const operation = (crud.columns as SchemaObject[]).at(-1)!
    expect(operation).toMatchObject({ type: 'operation', label: 'Pro.resource.operation' })
    const status = ((crud.filter as SchemaObject).body as SchemaObject[]).find((item) => item.name === 'status')!
    expect((status.options as SchemaObject[])[0]).toMatchObject({ label: '待审核', value: 'pending' })
    const enPage = en(page) as SchemaObject
    expect((((enPage.body as SchemaObject).filter as SchemaObject).actions as SchemaObject[])[0]!.label).toBe('Search')
    const enStatus = (((enPage.body as SchemaObject).filter as SchemaObject).body as SchemaObject[])
      .find((item) => item.name === 'status')!
    expect((enStatus.options as SchemaObject[])[0]!.value).toBe('pending')
    expect((enStatus.options as SchemaObject[])[0]!.label).toBe('待审核')

    const app = createAdminApp({
      brandName: '工作台',
      pages: [{ label: '首页', url: '/home', schema: { body: '开始' } }],
    })
    const fallback = app.pages.find((item: SchemaObject) => item.url === '/404')!
    expect(fallback.label).toBe('404')
    expect(JSON.stringify(fallback.schema)).toContain('Pro.exception.404.title')
    expect(labeled(zh(fallback.schema), '页面不存在')).toBeTruthy()
    expect(labeled(en(fallback.schema), 'Page not found')).toBeTruthy()
  })

  it('登录面板、个人中心、异常和结果页省略文案时写入词包 key', () => {
    const panel = createCredentialSmsPanelTemplate({
      urls: { password: '/login', sms: '/sms', sendCode: '/send' },
      countDownVar: 'cooldown',
    })
    expect(labeled(panel, 'Pro.login.modePassword')).toBeTruthy()
    expect(labeled(en(panel), 'Password')).toBeTruthy()

    const profile = createProfilePageTemplate({
      profile: { url: '/profile' },
      password: { url: '/password' },
    })
    expect(labeled(profile, 'Pro.profile.title')).toBeTruthy()
    expect(nodes(profile, 'input-text').find((field) => field.name === 'displayName')!.label).toBe('Pro.profile.displayName')
    expect(nodes(en(profile), 'input-text').find((field) => field.name === 'displayName')!.label).toBe('Nickname')
    expect(nodes(en(profile), 'input-password').map((field) => field.name))
      .toEqual(nodes(profile, 'input-password').map((field) => field.name))

    const missing = createExceptionPageTemplate({ kind: '404' })
    expect(labeled(missing, 'Pro.exception.404.title')).toBeTruthy()
    expect(labeled(en(missing), 'Page not found')).toBeTruthy()

    const result = createResultTemplate({ kind: 'success' })
    expect(labeled(result, 'Pro.result.success')).toBeTruthy()
    expect(labeled(en(result), 'Success')).toBeTruthy()
  })

  it('订单示例一次生成词包 key，切 locale 只改展示文案', () => {
    const zhApp = createOrderApp({ listUrl: '/api/orders' })
    const enApp = createOrderApp({ listUrl: '/api/orders', locale: 'en-US' })
    expect(enApp).toEqual(zhApp)
    const list = (zhApp.pages as SchemaObject[]).find((page) => page.url === '/orders')!.schema as SchemaObject
    const crud = list.body as SchemaObject
    expect((crud.filter as SchemaObject).actions).toMatchObject([{ label: 'Order.labels.search' }])
    expect((crud.columns as SchemaObject[])[0]).toMatchObject({ name: 'orderNo', label: 'Order.fields.orderNo' })
    const zhList = zh(list) as SchemaObject
    const zhCrud = zhList.body as SchemaObject
    expect((zhCrud.filter as SchemaObject).actions).toMatchObject([{ label: '查询' }])
    const enList = en(list) as SchemaObject
    const enCrud = enList.body as SchemaObject
    expect((enCrud.filter as SchemaObject).actions).toMatchObject([{ label: 'Search' }])
    expect((enCrud.columns as SchemaObject[])[0]).toMatchObject({ name: 'orderNo', label: 'Order number' })
    expect((enCrud.filter as SchemaObject).body).toMatchObject([{ name: 'orderNo' }])

    const center = createOrderCenterApp({ listUrl: '/api/orders', locale: 'zh-CN', role: 'admin', perPage: 2, enableApprove: true })
    const again = createOrderCenterApp({ listUrl: '/api/orders', locale: 'en-US', role: 'admin', perPage: 2, enableApprove: true })
    expect(again).toEqual(center)
    const orders = (center.pages as SchemaObject[]).find((page) => page.url === '/orders')!.schema as SchemaObject
    const status = ((orders.body as SchemaObject).filter as SchemaObject).body as SchemaObject[]
    const statusField = status.find((item) => item.name === 'status')!
    expect((statusField.options as SchemaObject[]).map((item) => item.value)).toEqual(['pending', 'approved'])
    expect((statusField.options as SchemaObject[]).map((item) => item.label)).toEqual([
      'OrderCenter.enum.status.pending',
      'OrderCenter.enum.status.approved',
    ])
    const enOrders = en(orders) as SchemaObject
    const enStatus = (((enOrders.body as SchemaObject).filter as SchemaObject).body as SchemaObject[])
      .find((item) => item.name === 'status')!
    expect((enStatus.options as SchemaObject[]).map((item) => item.value)).toEqual(['pending', 'approved'])
    expect((enStatus.options as SchemaObject[]).map((item) => item.label)).toEqual(['Pending review', 'Approved'])
  })
})
