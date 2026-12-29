import { describe, expect, it } from 'vitest'
import { transformWithEsbuild } from 'vite'
import * as proRoot from '@maxid-open/vamis-pro'
import * as coreRoot from '@maxid-open/vamis-core'
import menuTransitionDoc from '../../../website/src/pro/menu-transition.md?raw'
import configurationDoc from '../../../website/src/pro/configuration.md?raw'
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
