import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as pro from '../src'
import {
  PRO_CAPABILITY_MANIFEST,
  type ProCapabilityItem,
} from '../src/capabilities'

const SAMPLE_PARAMS: Record<string, unknown[]> = {
  createLoginShellTemplate: [{ variant: 'center', panel: { type: 'tpl', tpl: '清单抽查槽位' } }],
  createCredentialSmsPanelTemplate: [
    { urls: { password: '/cap/p', sms: '/cap/s', sendCode: '/cap/c' }, countDownVar: 'sec' },
  ],
  createMultiStepPanelTemplate: [
    { steps: [{ value: 'one', panel: { type: 'tpl', tpl: '单步' } }] },
  ],
  createStepTransitionAction: [{ stateField: 'flowStep', step: 'two', target: 'capHost' }],
  createPasswordChangeLogoutSequence: [{ logoutUrl: '/cap/logout', loginUrl: '/cap/login' }],
  createSocialSsoButtonFragment: [[{ label: '入口A', url: 'https://sso-cap.example.org/start' }]],
  createProfilePageTemplate: [{ profile: { url: '/cap/prof' }, password: { url: '/cap/pwd' } }],
  createExceptionPageTemplate: [{ kind: '404' }],
  createResultTemplate: [{ kind: 'success' }],
  createAdminApp: [
    '清单抽查后台',
    [{ label: '首页', url: '/home', schema: { type: 'page', body: '正文' } }],
  ],
  compileResourcePage: [
    { pattern: 'resource-management', version: 1, resource: 'Device', list: { columns: ['serial'] } },
    {
      resource: 'Device',
      title: '设备',
      fields: { serial: '序列号' },
      labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
      operations: { list: { method: 'get', url: '/api/devices' } },
    },
  ],
}

function readRepoJson(rel: string): Record<string, unknown> {
  const raw = readFileSync(new URL(rel, import.meta.url), 'utf8')
  return JSON.parse(raw) as Record<string, unknown>
}

function sectionLines(planText: string, startPrefix: string, endPrefix: string): string[] {
  const lines = planText.split('\n')
  const s = lines.findIndex((l) => l.startsWith(startPrefix))
  const e = lines.findIndex((l, idx) => idx > s && l.startsWith(endPrefix))
  if (s < 0 || e < 0) throw new Error(`section not found: ${startPrefix}`)
  return lines.slice(s, e)
}

describe('§9.6.3 第 3 项（315）：宣传口径「已支持/规划中」能力清单单一真源与规范一致性', () => {
  it('清单结构合法、深冻结纯 JSON、ID 唯一、状态仅 supported/planned 两态', () => {
    expect(Array.isArray(PRO_CAPABILITY_MANIFEST)).toBe(true)
    expect(PRO_CAPABILITY_MANIFEST.length).toBeGreaterThanOrEqual(20)
    expect(Object.isFrozen(PRO_CAPABILITY_MANIFEST)).toBe(true)

    const ids = new Set<string>()
    for (const item of PRO_CAPABILITY_MANIFEST as readonly ProCapabilityItem[]) {
      expect(item.id).toMatch(/^[a-z0-9-]+$/)
      expect(ids.has(item.id)).toBe(false)
      ids.add(item.id)
      expect(item.label.trim().length).toBeGreaterThan(0)
      expect(item.note.trim().length).toBeGreaterThan(0)
      expect(['supported', 'planned']).toContain(item.status)
      expect(Object.isFrozen(item)).toBe(true)
    }
    const round = JSON.parse(JSON.stringify(PRO_CAPABILITY_MANIFEST)) as unknown
    expect(round).toEqual(PRO_CAPABILITY_MANIFEST)
  })

  it('所有标 supported 且声明 presetExports 的能力项，其导出在包根真实存在并可按样本实调产出纯 JSON', () => {
    const proRecord = pro as unknown as Record<string, (...args: never[]) => unknown>
    let exercisedExports = 0
    for (const item of PRO_CAPABILITY_MANIFEST) {
      if (item.status !== 'supported' || !item.presetExports?.length) continue
      for (const name of item.presetExports) {
        expect(typeof proRecord[name], `export ${name} on item ${item.id}`).toBe('function')
        const sampleArgs = SAMPLE_PARAMS[name]
        expect(sampleArgs, `sample args registered for ${name}`).toBeTruthy()
        const produced = proRecord[name]!(...(sampleArgs as never[]))
        expect(produced).toBeTruthy()
        expect(JSON.parse(JSON.stringify(produced))).toBeTruthy()
        exercisedExports += 1
      }
    }
    // 至少覆盖全部 9 个预置函数及 createAdminApp/compileResourcePage 两个通用编译器
    expect(exercisedExports).toBeGreaterThanOrEqual(11)
  })

  it('「规划中」项与真实未交付状态双向同步锁定：npm private 未发布、§9.1～§9.3 未勾、§9.4 文档站示例交付进度', () => {
    const byId = new Map(PRO_CAPABILITY_MANIFEST.map((item) => [item.id, item]))
    const proPkg = readRepoJson('../package.json')
    const cryptoPkg = readRepoJson('../../vamis-crypto/package.json')

    // 公开 npm 未发布状态必须与包 private 字段严格一致
    const npmPlanned = byId.get('npm-public-publish')
    expect(npmPlanned).toBeTruthy()
    expect(npmPlanned!.status === 'planned').toBe(proPkg.private === true && cryptoPkg.private === true)

    // §9.1～§9.3 路线项状态必须与 plan 勾选情况一致（当前全部未勾，因此必须为 planned）
    const planText = readFileSync(
      new URL('../../../docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md', import.meta.url),
      'utf8',
    )
    const roadmapSections = [
      sectionLines(planText, '### 9.1 ', '### 9.2 '),
      sectionLines(planText, '### 9.2 ', '### 9.3 '),
      sectionLines(planText, '### 9.3 ', '### 9.4 '),
    ]
    const roadmapHasChecked = roadmapSections.some((seg) => seg.some((l) => l.startsWith('- [x]')))
    const roadmapItem = byId.get('pro-02-03-04-roadmap')
    expect(roadmapItem).toBeTruthy()
    expect(roadmapItem!.status === 'supported').toBe(roadmapHasChecked)

    // 文档站 /pro 与 /pro/demo 载体交付项与 §9.4 是否全部勾选双向一致（§9.4 交付后须同步翻为 supported，否则本测试强制提醒）
    const seg94 = sectionLines(planText, '### 9.4 ', '### 9.5 ')
    const all94Done = seg94.every((l) => !l.startsWith('- [ ]'))
    const docsItem = byId.get('docs-pro-landing-demo')
    expect(docsItem).toBeTruthy()
    expect(docsItem!.status === 'supported').toBe(all94Done)
  })

  it('Pro 规范 §5.3 内的「已支持/规划中」Markdown 清单表与常量逐项 ID、名称、状态文字一致', () => {
    const specText = readFileSync(
      new URL('../../../docs/superpowers/specs/2026-12-26-vamis-pro-design.md', import.meta.url),
      'utf8',
    )
    const start = specText.indexOf('<!-- PRO_CAPABILITY_TABLE_START -->')
    const end = specText.indexOf('<!-- PRO_CAPABILITY_TABLE_END -->')
    expect(start).toBeGreaterThanOrEqual(0)
    expect(end).toBeGreaterThan(start)

    const tableBlock = specText.slice(start, end)
    const lines = tableBlock.split('\n').filter((l) => l.startsWith('|'))
    // 表头 + 分隔行 + N 项
    expect(lines.length).toBe(PRO_CAPABILITY_MANIFEST.length + 2)

    for (const item of PRO_CAPABILITY_MANIFEST) {
      const expectedStatusText = item.status === 'supported' ? '已支持' : '规划中'
      const matchedRows = lines.filter((l) => l.startsWith(`| \`${item.id}\` |`))
      expect(matchedRows, `row for ${item.id}`).toHaveLength(1)
      const cells = matchedRows[0]!.split('|').map((c) => c.trim())
      // ['', '`id`', 'label', 'statusText', 'note', '']
      expect(cells[2]).toBe(item.label)
      expect(cells[3]).toBe(expectedStatusText)
      expect(cells[4]).toBe(item.note)
    }
  })
})
