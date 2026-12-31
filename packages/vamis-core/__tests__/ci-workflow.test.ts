import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'

type MatrixEntry = Record<string, unknown>

type Job = {
  uses?: string
  needs?: string | string[]
  if?: string
  with?: Record<string, unknown>
  strategy?: {
    'fail-fast'?: boolean
    matrix?: { include?: MatrixEntry[] }
  }
  steps?: Array<{
    name?: string
    run?: string
    uses?: string
    if?: string
    with?: Record<string, unknown>
  }>
}

type Workflow = {
  on?: Record<string, unknown> | string | string[]
  jobs: Record<string, Job>
}

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const read = (rel: string) => readFileSync(resolve(repo, rel), 'utf8')
const readWorkflow = (rel: string) => parse(read(rel)) as Workflow

function needsList(job: Job | undefined): string[] {
  if (!job?.needs) return []
  return Array.isArray(job.needs) ? job.needs : [job.needs]
}

function packageTestFilters(): string[] {
  const packagesRoot = join(repo, 'packages')
  const filters: string[] = []
  for (const entry of readdirSync(packagesRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const manifestPath = join(packagesRoot, entry.name, 'package.json')
    if (!existsSync(manifestPath)) continue
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      name?: string
      scripts?: Record<string, string>
    }
    if (manifest.scripts?.test && manifest.name) filters.push(manifest.name)
  }
  return filters.sort()
}

describe('CI / GitHub Pages workflows', () => {
  it('covers every test package in both root pnpm test and the parallel CI matrix', () => {
    const expectedFilters = packageTestFilters()
    expect(expectedFilters).toEqual([
      '@maxid-open/vamis-core',
      '@maxid-open/vamis-crypto',
      '@maxid-open/vamis-editor',
      '@maxid-open/vamis-formula',
      '@maxid-open/vamis-pro',
      '@maxid-open/vamis-sdk',
    ])

    const rootScript = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts.test
    for (const filter of expectedFilters) {
      expect(rootScript).toContain(`pnpm --filter ${filter} test`)
    }

    const ci = readWorkflow('.github/workflows/ci.yml')
    const entries = ci.jobs.test.strategy?.matrix?.include ?? []
    expect(entries.length).toBeGreaterThan(0)
    const matrixFilters = new Set(entries.map((row) => String(row.filter)))
    expect([...matrixFilters].sort()).toEqual(expectedFilters)
  })

  it('uses complete, non-overlapping vitest shards with bounded workers per runner', () => {
    const ci = readWorkflow('.github/workflows/ci.yml')
    expect(ci.jobs.test.strategy?.['fail-fast']).toBe(false)
    expect(ci.jobs.test.needs).toBe('guards')

    const entries = ci.jobs.test.strategy?.matrix?.include ?? []
    const byFilter = new Map<string, MatrixEntry[]>()
    for (const row of entries) {
      const filter = String(row.filter)
      byFilter.set(filter, [...(byFilter.get(filter) ?? []), row])
    }
    for (const [filter, rows] of byFilter) {
      const shardedFlags = rows.map((row) => /--shard=(\d+)\/(\d+)/.exec(String(row.args)))
      expect(
        shardedFlags.every(Boolean) || shardedFlags.every((flag) => !flag),
        `${filter} must not mix sharded and unsharded runs`,
      ).toBe(true)
      if (!shardedFlags.every(Boolean)) continue
      const count = Number(shardedFlags[0]![2])
      expect(count, `${filter} shard count`).toBeGreaterThan(1)
      const indices = shardedFlags.map((flag) => Number(flag![1])).sort((a, b) => a - b)
      expect(indices, `${filter} shard indices`).toEqual(
        Array.from({ length: count }, (_, i) => i + 1),
      )
    }
    for (const row of entries) {
      const workers = Number(/--maxWorkers=(\d+)/.exec(String(row.args))?.[1])
      expect(workers, `${row.label} maxWorkers`).toBeGreaterThanOrEqual(1)
      expect(workers, `${row.label} maxWorkers bounded`).toBeLessThanOrEqual(4)
    }

    const testSteps = (ci.jobs.test.steps ?? []).map((step) => step.run ?? '').join('\n')
    expect(testSteps).toContain('--silent=passed-only')
    expect(testSteps).toContain('--reporter=dot')
    expect(testSteps).toContain('${{ matrix.filter }}')
    expect(testSteps).toContain('${{ matrix.args }}')
  })

  it('reuses one CI gate for Pages and keeps typecheck / build concurrent with tests', () => {
    const ci = readWorkflow('.github/workflows/ci.yml')
    expect(ci.on && typeof ci.on === 'object' && !Array.isArray(ci.on)).toBe(true)
    const triggers = ci.on as Record<string, unknown>
    expect(triggers).toHaveProperty('pull_request')
    expect(triggers).toHaveProperty('workflow_call')
    expect(triggers).toHaveProperty('workflow_dispatch')
    // main push 只走 pages.yml -> workflow_call，避免 CI 与 Pages 同时各跑一遍全量测试
    expect(triggers).not.toHaveProperty('push')

    const jobs = ci.jobs
    for (const id of ['guards', 'test', 'typecheck', 'build', 'check']) {
      expect(jobs[id], `ci job ${id}`).toBeDefined()
    }
    expect(needsList(jobs.guards)).toEqual([])
    expect(needsList(jobs.typecheck)).not.toContain('test')
    expect(needsList(jobs.build)).not.toContain('test')

    const guardRuns = (jobs.guards.steps ?? []).map((step) => step.run ?? '').join('\n')
    expect(guardRuns).toContain('pnpm version:check')
    expect(guardRuns).toContain('gen-renderer-defs.mjs --check')

    const buildRuns = (jobs.build.steps ?? []).map((step) => step.run ?? '').join('\n')
    expect(buildRuns).toContain('pnpm build')
    const upload = (jobs.build.steps ?? []).find((step) => step.uses?.startsWith('actions/upload-pages-artifact@'))
    expect(upload).toBeDefined()
    expect(upload?.if).toBe('inputs.upload_pages == true')
    expect(upload?.with?.path).toBe('playground/dist')

    expect(jobs.check.if).toContain('always()')
    expect(needsList(jobs.check).sort()).toEqual(['build', 'guards', 'test', 'typecheck'])
    const checkRun = (jobs.check.steps ?? []).map((step) => step.run ?? '').join('\n')
    for (const dep of ['guards', 'test', 'typecheck', 'build']) {
      expect(checkRun).toContain(`needs.${dep}.result`)
    }

    const pages = readWorkflow('.github/workflows/pages.yml')
    expect(pages.on && typeof pages.on === 'object' && !Array.isArray(pages.on)).toBe(true)
    const pagesTriggers = pages.on as Record<string, unknown>
    expect(pagesTriggers).toHaveProperty('push')
    expect(pagesTriggers).toHaveProperty('workflow_dispatch')
    const pagesPush = pagesTriggers.push as { branches?: string[] }
    expect(pagesPush.branches).toEqual(['main'])
    expect(pages.jobs.build.uses).toBe('./.github/workflows/ci.yml')
    expect(pages.jobs.build.with?.upload_pages).toBe(true)
    expect(pages.jobs.build.with?.site_base).toBe('/${{ github.event.repository.name }}/')
    expect(needsList(pages.jobs.deploy)).toContain('build')
    const deploySteps = (pages.jobs.deploy.steps ?? []).map((step) => step.uses ?? '').join('\n')
    expect(deploySteps).toContain('actions/deploy-pages@v4')
    const pagesRuns = Object.values(pages.jobs)
      .flatMap((job) => (job.steps ?? []).map((step) => step.run ?? ''))
      .join('\n')
    expect(pagesRuns).not.toContain('pnpm test')
  })
})
