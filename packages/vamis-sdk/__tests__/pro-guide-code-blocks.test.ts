import { describe, expect, it } from 'vitest'
import { transformWithEsbuild } from 'vite'
import * as proRoot from '@maxid-open/vamis-pro'
import * as coreRoot from '@maxid-open/vamis-core'
import menuTransitionDoc from '../../../website/src/pro/menu-transition.md?raw'
import accessControlDoc from '../../../website/src/pro/access-control.md?raw'
import configurationDoc from '../../../website/src/pro/configuration.md?raw'
import styleDesignDoc from '../../../website/src/pro/style-design.md?raw'
import protocolDoc from '../../../website/src/pro/protocol-integration.md?raw'
import gettingStartedDoc from '../../../website/src/pro/getting-started.md?raw'

const deps: Record<string, Record<string, unknown>> = {
  '@maxid-open/vamis-pro': { ...proRoot },
  '@maxid-open/vamis-core': { ...coreRoot },
}

function cleanNamedImports(names: string): string {
  return names
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('type '))
    .map((s) => s.split(/\s+as\s+/)[0].trim())
    .filter(Boolean)
    .join(', ')
}

function transformImports(code: string): string {
  return code
    .replace(/^\s*import\s+type\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"];?\s*$/gm, (_m, names: string, mod: string) => {
      const clean = cleanNamedImports(names)
      if (!clean) return ''
      if (!(mod in deps)) throw new Error(`测试未提供模块依赖：${mod}`)
      return `const { ${clean} } = __deps[${JSON.stringify(mod)}]`
    })
    .replace(/^\s*export\s+(?=(?:async\s+)?function\s|const\s|let\s|class\s)/gm, '')
}

async function loadTsExports<T extends Record<string, unknown>>(doc: string, marker: string, exportNames: string[]): Promise<T> {
  const blocks = [...doc.matchAll(/```ts\n([\s\S]*?)```/g)].map((m) => m[1])
  const code = blocks.find((b) => b.includes(marker))
  expect(code, `Markdown 中应存在包含 ${marker} 的 ts 代码块`).toBeTruthy()
  const out = await transformWithEsbuild(transformImports(code!), 'pro-guide-snippet.ts', { loader: 'ts', format: 'esm' })
  const factory = new Function('__deps', `'use strict';\n${out.code}\nreturn { ${exportNames.join(', ')} };`)
  return factory(deps) as T
}

type Rec = Record<string, unknown>

function findByType(node: unknown, type: string): Rec | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findByType(item, type)
      if (hit) return hit
    }
    return null
  }
  if (!node || typeof node !== 'object') return null
  const rec = node as Rec
  if (rec.type === type) return rec
  for (const value of Object.values(rec)) {
    const hit = findByType(value, type)
    if (hit) return hit
  }
  return null
}

describe('Pro 文档站新增指南 ts 代码块从 Markdown 原样提取实跑', () => {
  it('style-design.md：buildProStyleConfigExamples 实调 createAdminApp / compilePageLayout / checkBrandColorContrast 结果一致', async () => {
    const { buildProStyleConfigExamples } = await loadTsExports<{
      buildProStyleConfigExamples: () => {
        shellContentWidth: string
        shellContentMaxWidth: number
        shellFixedHeader: boolean
        pageClassName: string
        pageBodyFirstType: string
        pageFooterClass?: string
        contrastLevel: string
        contrastOnBrandText: string
      }
    }>(styleDesignDoc, 'export function buildProStyleConfigExamples', ['buildProStyleConfigExamples'])

    const res = buildProStyleConfigExamples()
    expect(res.shellContentWidth).toBe('fixed')
    expect(res.shellContentMaxWidth).toBe(1280)
    expect(res.shellFixedHeader).toBe(true)
    expect(res.pageBodyFirstType).toBe('tabs')
    expect(res.pageFooterClass).toBe('vamis-pro-page-footer')
    for (const cls of [
      'vamis-pro-page', 'vamis-pro-page--fixed-header', 'vamis-pro-page--card-borderless',
      'vamis-pro-page--card-gutter-lg', 'vamis-pro-page--card-header-bordered', 'vamis-pro-page--card-hoverable',
    ]) {
      expect(res.pageClassName.split(' ')).toContain(cls)
    }
    expect(res.contrastLevel).toBe('warning')
    expect(res.contrastOnBrandText).toBe('#182230')
  })

  it('style-design.md：listProStyleExamples 消费分层 token 字典、预设主题与局部 cssVars 并返回一致结果', async () => {
    const { listProStyleExamples } = await loadTsExports<{
      listProStyleExamples: () => {
        groupIds: string[]
        groupCount: number
        totalCount: number
        semanticCount: number
        primaryDefinedIn?: string
        presetPack?: string
        localCssVars: Record<string, string>
      }
    }>(styleDesignDoc, 'export function listProStyleExamples', ['listProStyleExamples'])

    const res = listProStyleExamples()
    expect(res.groupCount).toBeGreaterThanOrEqual(5)
    expect(res.groupIds).toContain('brand-color')
    expect(res.groupIds).toContain('page-chrome')
    expect(res.totalCount).toBeGreaterThan(50)
    expect(res.semanticCount).toBeGreaterThan(10)
    expect(res.semanticCount).toBeLessThan(res.totalCount)
    expect(res.primaryDefinedIn).toContain('vamis-ui/src/styles.css')
    expect(res.presetPack).toBe('antd')
    expect(res.localCssVars['--colors-brand-5']).toBe('#2468f2')
    expect(res.localCssVars['--panel-radius']).toBe('10px')
  })

  it('menu-transition.md：compileBusinessMenuTree + resolveMenuTransition + applyMenuTransitionToPages 示例行为与文档描述一致', async () => {
    const { buildSceneTransitionPreview } = await loadTsExports<{
      buildSceneTransitionPreview: (path: string, query?: Record<string, unknown>) => {
        pages: Rec[]
        activeState: Rec
        activePages: Rec[]
        outsideState: Rec
        outsidePages: Rec[]
      }
    }>(menuTransitionDoc, 'export function buildSceneTransitionPreview', ['buildSceneTransitionPreview'])

    const r = buildSceneTransitionPreview('/iot/project/device', { projectName: '华东工厂' })

    expect(r.pages).toHaveLength(2)
    const rootProject = r.pages[0]!
    expect(rootProject.label).toBe('项目管理')
    expect(rootProject.url).toBe('/iot/project')
    expect(rootProject.icon).toBe('fa fa-project-diagram')

    const rootChildren = rootProject.children as Rec[]
    expect(rootChildren).toHaveLength(1)
    expect(rootChildren.some((n) => n.label === '新建项目')).toBe(false)

    const scenePage = rootChildren[0]!
    expect(scenePage.label).toBe('项目工作区')
    expect(scenePage.url).toBeUndefined()
    expect(scenePage.icon).toBe('fa fa-folder-open')

    const sceneChildren = scenePage.children as Rec[]
    expect(sceneChildren).toHaveLength(1)
    const devicePage = sceneChildren[0]!
    expect(devicePage.label).toBe('设备管理')
    expect(devicePage.url).toBe('/iot/project/device')
    expect(devicePage.icon).toBe('fa fa-microchip')
    expect(devicePage.schemaApi).toBe('/api/page-schema?code=DEV')
    expect('extend' in devicePage).toBe(false)

    expect(r.activeState.active).toBe(true)
    expect(r.activeState.sceneTitle).toBe('华东工厂')
    expect(r.activeState.backPath).toBe('/iot/project')

    const activeRootProject = r.activePages[0]!
    expect(activeRootProject.hideInMenu).toBe(true)
    const activeScene = (activeRootProject.children as Rec[])[0]!
    expect(activeScene.hideInMenu).toBe(true)
    const activeDevice = (activeScene.children as Rec[])[0]!
    expect(activeDevice.hideInMenu).toBeUndefined()
    expect(activeDevice.hideInBreadcrumb).toBeUndefined()
    const activeSys = r.activePages[1]!
    expect(activeSys.visible).toBe(false)
    expect(activeSys.hideInBreadcrumb).toBe(true)

    expect(r.outsideState.active).toBe(false)
    const outsideScene = (r.outsidePages[0]!.children as Rec[])[0]!
    expect(outsideScene.visible).toBe(false)
    expect(r.outsidePages[1]!.visible).toBeUndefined()

    const deepOnly = buildSceneTransitionPreview('/iot/project/device')
    expect(deepOnly.activeState.active).toBe(true)
    expect(deepOnly.activeState.sceneTitle).toBe('项目工作区')
  })

  it('configuration.md：buildOrderCrudPage 与 buildOrderCrudFromTemplate 可原样执行并产出合法 Schema', async () => {
    const { buildOrderCrudPage, buildOrderCrudFromTemplate } = await loadTsExports<{
      buildOrderCrudPage: () => Rec
      buildOrderCrudFromTemplate: () => Rec
    }>(configurationDoc, 'export function buildOrderCrudPage', ['buildOrderCrudPage', 'buildOrderCrudFromTemplate'])

    const crudSchema = buildOrderCrudPage()
    const crud = findByType(crudSchema, 'crud')
    expect(crud, 'compileResourceCrud 输出中应包含 crud 节点').toBeTruthy()
    const columns = (crud!.columns || []) as Rec[]
    expect(columns.map((c) => c.name)).toEqual(expect.arrayContaining(['orderNo', 'status']))

    const tplSchema = buildOrderCrudFromTemplate()
    expect(tplSchema && typeof tplSchema === 'object').toBe(true)
    const tplCrud = findByType(tplSchema, 'crud')
    expect(tplCrud).toBeTruthy()
  })

  it('protocol-integration.md：createEnvelopeEnv 产出带 apiEnvelope 的默认环境；getting-started.md 登录预填示例写 form.data', async () => {
    const { createEnvelopeEnv } = await loadTsExports<{
      createEnvelopeEnv: () => { apiEnvelope?: Record<string, unknown>; fetcher?: unknown }
    }>(protocolDoc, 'export function createEnvelopeEnv', ['createEnvelopeEnv'])
    const env = createEnvelopeEnv()
    expect(env.apiEnvelope).toEqual({
      codeField: 'errNo',
      successCode: 0,
      msgField: 'errMsg',
      dataField: 'payload',
    })
    expect(typeof env.fetcher).toBe('function')

    const blocks = [...gettingStartedDoc.matchAll(/```ts\n([\s\S]*?)```/g)].map((m) => m[1])
    const code = blocks.find((b) => b.includes("form.data = { username: 'admin'"))
    expect(code).toBeTruthy()
    const out = await transformWithEsbuild(transformImports(code!), 'login-prefill.ts', { loader: 'ts', format: 'esm' })
    const factory = new Function('__deps', `'use strict';\n${out.code}\nreturn { form };`)
    const { form } = factory(deps) as { form: Rec }
    expect(form.data).toEqual({ username: 'admin', password: 'demo-admin-pwd', agreement: true })
    expect(form.type).toBe('form')
  })
})

describe('权限管理指南（access-control.md）ts 与 json 示例实跑核验', () => {
  it('runProAccessRuleDemo：命名规则、对象规则、按钮/字段 access 编译产出的公式用 core evalExpression 真值求值一致', async () => {
    const { runProAccessRuleDemo } = await loadTsExports<{
      runProAccessRuleDemo: () => {
        adminCanApprove: boolean
        staffCanApprove: boolean
        combinedExpr: string
        compiled: { body: Array<Record<string, unknown>> }
      }
    }>(accessControlDoc, 'export function runProAccessRuleDemo', ['runProAccessRuleDemo'])

    const r = runProAccessRuleDemo()
    expect(r.adminCanApprove).toBe(false)
    expect(r.staffCanApprove).toBe(true)

    // combinedExpr: codes order:approve AND role admin
    expect(coreRoot.evalExpression(r.combinedExpr, { accessSubject: { roles: ['admin'], codes: ['order:approve'] } })).toBe(true)
    expect(coreRoot.evalExpression(r.combinedExpr, { accessSubject: { roles: ['admin'], codes: [] } })).toBe(false)
    expect(coreRoot.evalExpression(r.combinedExpr, { accessSubject: { roles: ['staff'], codes: ['order:approve'] } })).toBe(false)

    const [approveBtn, deleteBtn, remarkField] = r.compiled.body
    expect('access' in approveBtn).toBe(false)
    expect('accessOnDeny' in approveBtn).toBe(false)
    expect(approveBtn.disabledOn).toBeTruthy()
    expect(approveBtn.visibleOn).toBeUndefined()
    expect(deleteBtn.visibleOn).toBeTruthy()
    expect(remarkField.visibleOn).toBe('(ownerId == accessSubject.userId)')

    const adminData = { ownerId: 'u9', accessSubject: { roles: ['admin'], codes: [], userId: 'u1' } }
    const staffOwnRow = { ownerId: 'u2', accessSubject: { roles: ['staff'], codes: ['order:approve'], userId: 'u2' } }
    expect(coreRoot.evalExpression(approveBtn.disabledOn as string, adminData)).toBe(true)
    expect(coreRoot.evalExpression(approveBtn.disabledOn as string, staffOwnRow)).toBe(false)
    expect(coreRoot.evalExpression(deleteBtn.visibleOn as string, staffOwnRow)).toBe(true)
    expect(coreRoot.evalExpression(remarkField.visibleOn as string, staffOwnRow)).toBe(true)
    expect(coreRoot.evalExpression(remarkField.visibleOn as string, { ownerId: 'u8', accessSubject: staffOwnRow.accessSubject })).toBe(false)

    // accessExpr 危险赋值被 ProAccess 拒绝
    expect(() => proRoot.compileNodeAccessInSchema(
      { type: 'button', accessExpr: 'ownerId = accessSubject.userId' },
    )).toThrowError(/INVALID_ACCESS_RULE|accessExpr/)
  })

  it('buildProtectedCrudSpec：动作按钮 access 生效位置、敏感字段不进筛选、表格列不消费 field.access 均与文档一致', async () => {
    const { buildProtectedCrudSpec } = await loadTsExports<{
      buildProtectedCrudSpec: () => Record<string, unknown>
    }>(accessControlDoc, 'export function buildProtectedCrudSpec', ['buildProtectedCrudSpec'])

    const crud = buildProtectedCrudSpec()
    expect(crud.type).toBe('crud')

    const filter = crud.filter as Record<string, unknown>
    const filterNames = ((filter.body as Array<Record<string, unknown>>) || []).map((f) => f.name)
    expect(filterNames).toContain('orderNo')
    expect(filterNames).not.toContain('secretNote')

    const columns = crud.columns as Array<Record<string, unknown>>
    const amountCol = columns.find((c) => c.name === 'amount')!
    expect(amountCol).toBeTruthy()
    expect(amountCol.visibleOn).toBeUndefined()

    const opCol = columns.find((c) => c.type === 'operation')!
    const rowBtns = opCol.buttons as Array<Record<string, unknown>>
    const updateBtn = rowBtns.find((b) => typeof b.visibleOn === 'string' && (b.visibleOn as string).includes('ownerId == accessSubject.userId'))!
    const removeBtn = rowBtns.find((b) => typeof b.visibleOn === 'string' && (b.visibleOn as string).includes("order:delete"))!
    expect(updateBtn).toBeTruthy()
    expect(removeBtn).toBeTruthy()

    const ownPending = { status: 'pending', ownerId: 'u2', accessSubject: { roles: ['staff'], codes: [], userId: 'u2' } }
    const otherPending = { status: 'pending', ownerId: 'u9', accessSubject: { roles: ['staff'], codes: [], userId: 'u2' } }
    const adminOther = { status: 'pending', ownerId: 'u9', accessSubject: { roles: ['admin'], codes: [], userId: 'u1' } }
    expect(coreRoot.evalExpression(updateBtn.visibleOn as string, ownPending)).toBe(true)
    expect(coreRoot.evalExpression(updateBtn.visibleOn as string, otherPending)).toBe(false)
    expect(coreRoot.evalExpression(updateBtn.visibleOn as string, adminOther)).toBe(true)

    const headerToolbar = crud.headerToolbar as Array<Record<string, unknown> | string>
    const createBtn = headerToolbar.find((b) => typeof b === 'object' && b.disabledOn) as Record<string, unknown>
    expect(createBtn).toBeTruthy()
    expect(coreRoot.evalExpression(createBtn.disabledOn as string, { accessSubject: { codes: [] } })).toBe(true)
    expect(coreRoot.evalExpression(createBtn.disabledOn as string, { accessSubject: { codes: ['order:create'] } })).toBe(false)

    // crudSpec 对象 codes 含 '/' 会按文档拒绝（字符集不含 /）
    expect(() => proRoot.compileResourceCrud({
      resource: 'x',
      fields: [{ name: 'a', access: { codes: ['menu:/x'] } }],
      actions: { list: { url: '/api/x', method: 'get' } },
    })).toThrowError()
  })

  it('权限管理表单 json 围栏可解析且关键字段与文档约定一致', () => {
    const blocks = [...accessControlDoc.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]))
    const form = blocks.find((b) => b && b.name === 'roleMenuForm' && b.type === 'form') as Record<string, unknown>
    expect(form).toBeTruthy()
    const tree = ((form.body as Array<Record<string, unknown>>).find((n) => n.type === 'input-tree'))!
    expect(tree.joinValues).toBe(false)
    expect(tree.extractValue).toBe(true)
    expect(tree.name).toBe('menuIds')
    const actions = ((form.onEvent as Record<string, unknown>).submitSucc as Record<string, unknown>).actions as Array<Record<string, unknown>>
    expect(actions.some((a) => a.actionType === 'proReloadMenus')).toBe(true)
  })
})
