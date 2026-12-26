import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  ProCompileError,
  createMultiStepPanelTemplate,
  createPasswordChangeLogoutSequence,
  createStepTransitionAction,
} from '../src'

type Rec = Record<string, unknown>

function obj(v: unknown): Rec {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {}
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}
function walk(node: unknown, visit: (n: Rec) => void): void {
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit)
    return
  }
  if (!node || typeof node !== 'object') return
  const rec = node as Rec
  visit(rec)
  for (const value of Object.values(rec)) walk(value, visit)
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}

const baseSteps = () => [
  {
    value: 'verifyCode',
    panel: { type: 'tpl', tpl: '第一阶：输入校验码' },
  },
  {
    value: 'rotateSecret',
    panel: { type: 'form', wrapWithPanel: false, body: [{ type: 'input-text', name: 'nextSecret' }] },
    visibleOn: 'allowRotate === true',
  },
  {
    value: 'extraConfirm',
    panel: { type: 'tpl', tpl: '补充确认面板' },
  },
]

describe('§9.6.2 通用多步骤状态面板骨架与改密成功登出重登片段', () => {
  it('外层容器内存 data 状态键名可参数化，子面板按 visibleOn 组合且子树与外观容器解耦', () => {
    const panel = createMultiStepPanelTemplate({
      stateField: 'stageKey',
      hostName: 'secFlowHost',
      initialStep: 'rotateSecret',
      initialData: { allowRotate: true, hintText: '内存提示' },
      steps: baseSteps(),
    })
    const dump = JSON.stringify(panel)
    expect(panel.type).toBe('page')
    expect(panel.name).toBe('secFlowHost')
    expect(panel.data).toEqual({
      allowRotate: true,
      hintText: '内存提示',
      stageKey: 'rotateSecret',
    })
    expect(dump).not.toContain('flowStep')
    expect(dump).not.toContain('multiStepHost')
    expect(dump).not.toContain('localStorage')
    expect(dump).not.toContain('persistData')

    let hasId = false
    walk(panel, (n) => {
      if (n.id !== undefined) hasId = true
    })
    expect(hasId).toBe(false)

    const wrappers = [0, 1, 2].map((i) => obj(arr(panel.body)[i]))
    expect(wrappers.map((w) => w.type)).toEqual(['container', 'container', 'container'])
    expect(wrappers.map((w) => w.visibleOn)).toEqual([
      "stageKey === 'verifyCode'",
      "stageKey === 'rotateSecret' && (allowRotate === true)",
      "stageKey === 'extraConfirm'",
    ])
    expect(arr(wrappers[0].body)).toEqual([baseSteps()[0].panel])
    expect(arr(wrappers[1].body)).toEqual([baseSteps()[1].panel])
    expect(arr(wrappers[2].body)).toEqual([baseSteps()[2].panel])
  })

  it('默认参数（stateField/hostName/initialStep）合理且确定性生成；initialData 不覆盖状态键', () => {
    const opts = deepFreeze({
      steps: baseSteps(),
      initialData: { flowStep: 'shouldBeOverridden', extra: 1 },
    })
    const a = createMultiStepPanelTemplate(opts)
    const b = createMultiStepPanelTemplate(opts)
    expect(a.name).toBe('multiStepHost')
    expect(a.data).toEqual({ flowStep: 'verifyCode', extra: 1 })
    expect(a).toEqual(b)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(arr(obj(arr(a.body)[0]).body)).toHaveLength(1)

    // 修改首次输出不污染第二次与冻结入参
    const firstStepBody = arr(obj(arr(a.body)[1]).body)[0] as Rec
    firstStepBody['type'] = 'mutated'
    expect(createMultiStepPanelTemplate(opts)).toEqual(b)
    expect(baseSteps()[1].panel.type).toBe('form')
  })

  it('步骤切换动作辅助函数生成跨容器写外层 Scope 的 setValue 纯动作', () => {
    expect(
      createStepTransitionAction({ stateField: 'stageKey', step: 'rotateSecret', target: 'secFlowHost' }),
    ).toEqual({
      actionType: 'setValue',
      target: 'secFlowHost',
      args: { value: { stageKey: 'rotateSecret' } },
    })
    expect(createStepTransitionAction({ stateField: 'flowStep', step: 'verifyCode' })).toEqual({
      actionType: 'setValue',
      target: 'multiStepHost',
      args: { value: { flowStep: 'verifyCode' } },
    })
    expect(() =>
      createStepTransitionAction({ stateField: 'x y', step: 'a', target: 'hostA' }),
    ).toThrow(ProCompileError)
    expect(() =>
      createStepTransitionAction({ stateField: 'okKey', step: '', target: 'hostA' }),
    ).toThrow(ProCompileError)
  })

  it('「改密成功登出重登」动作序列片段：logout ajax 成功后串行 url 跳转，默认容错登出异常可配', () => {
    const seqDefault = createPasswordChangeLogoutSequence({
      logoutUrl: '/auth/session/drop',
      loginUrl: '/auth/sign-in#/after-rotate',
    })
    expect(seqDefault).toEqual({
      actionType: 'sequence',
      stopOnError: true,
      children: [
        {
          actionType: 'ajax',
          api: { method: 'post', url: '/auth/session/drop' },
          ignoreError: true,
        },
        { actionType: 'url', url: '/auth/sign-in#/after-rotate' },
      ],
    })

    const logoutData = deepFreeze({ tenantKey: '${tenantId}' })
    const seqCustom = createPasswordChangeLogoutSequence({
      logoutUrl: 'https://sso.example.com/logout',
      loginUrl: '/login?mode=password',
      logoutMethod: 'get',
      logoutData,
      continueOnLogoutError: false,
    })
    expect(seqCustom.actionType).toBe('sequence')
    expect(seqCustom.stopOnError).toBe(true)
    const kids = arr(seqCustom.children).map((k) => obj(k))
    expect(kids[0].actionType).toBe('ajax')
    expect(kids[0].ignoreError).toBeUndefined()
    expect(obj(kids[0].api)).toEqual({
      method: 'get',
      url: 'https://sso.example.com/logout',
      data: { tenantKey: '${tenantId}' },
    })
    expect(kids[1]).toEqual({ actionType: 'url', url: '/login?mode=password' })

    // 深拷贝不共享引用，且可直接嵌入 onEvent.submitSucc.actions 并 JSON 序列化往返
    obj(kids[0].api).data = { changed: true }
    expect(logoutData.tenantKey).toBe('${tenantId}')
    const embedded = {
      type: 'form',
      onEvent: { submitSucc: { actions: [createPasswordChangeLogoutSequence({ logoutUrl: '/out', loginUrl: '/in' })] } },
    }
    expect(JSON.parse(JSON.stringify(embedded))).toEqual(embedded)
  })

  it('非法状态键/步骤值/重复步骤/非 JSON 面板与不安全 URL 均抛 ProCompileError(INVALID_FIELDS)', () => {
    expect(() => createMultiStepPanelTemplate({ steps: [] })).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({
        steps: [
          { value: 'dup', panel: { type: 'tpl' } },
          { value: 'dup', panel: { type: 'tpl' } },
        ],
      }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({ steps: [{ value: '', panel: { type: 'tpl' } }] }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({
        steps: [{ value: 'ok', panel: { type: 'button', onClick: () => 1 } as never }],
      }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({ steps: [{ value: 'ok', panel: {} as never }] }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({ stateField: 'x.y', steps: baseSteps() }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({ hostName: 'bad host', steps: baseSteps() }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({ initialStep: 'missingStep', steps: baseSteps() }),
    ).toThrow(ProCompileError)
    expect(() =>
      createMultiStepPanelTemplate({
        steps: [{ value: 'a', panel: { type: 'tpl' }, visibleOn: '' }],
      }),
    ).toThrow(ProCompileError)

    for (const badUrl of ['javascript:alert(1)', 'data:text/plain,1', '//evil.com/x', '', '/bad url', 'http://u:p@h.com/x']) {
      for (const which of ['logoutUrl', 'loginUrl'] as const) {
        const base = { logoutUrl: '/logout', loginUrl: '/login' }
        try {
          createPasswordChangeLogoutSequence({ ...base, [which]: badUrl })
          throw new Error(`should have thrown for ${which}=${badUrl}`)
        } catch (e) {
          expect(e).toBeInstanceOf(ProCompileError)
          expect((e as ProCompileError).code).toBe('INVALID_FIELDS')
        }
      }
    }
  })

  it('模板源码静态守护：预设与共享辅助文件零业务接口/字段名、零加密算法绑定、零原生网络存储随机数', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const presetsDir = resolve(here, '../src/presets')
    const files = ['auth-login.ts', 'auth-multistep.ts', 'shared.ts']
    for (const file of files) {
      const text = readFileSync(resolve(presetsDir, file), 'utf8')
      expect(text, file).not.toMatch(/\/passport/i)
      expect(text, file).not.toMatch(/ckey/i)
      expect(text, file).not.toMatch(/enable/i)
      expect(text, file).not.toMatch(/\brsa\b/i)
      expect(text, file).not.toMatch(/\bsm2\b/i)
      expect(text, file).not.toMatch(/new Function|eval\s*\(/)
      expect(text, file).not.toMatch(/\bfetch\s*\(/)
      expect(text, file).not.toMatch(/localStorage|sessionStorage/)
      expect(text, file).not.toMatch(/Math\.random|Date\.now|new Date\s*\(/)
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(text, file).not.toContain('bg-white')
      expect(text, file).not.toContain('text-black')
      expect(text, file).not.toMatch(/\.vue['"]/)
      const withoutTypeImport = text.replace(/import type\s*\{[^}]*\}\s*from\s*['"]@maxid-open\/vamis-core['"]/g, '')
      expect(withoutTypeImport, file).not.toContain('@maxid-open/vamis-core')
    }
  })
})
