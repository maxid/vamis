import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const proDir = resolve(here, '..')
const repoRoot = resolve(proDir, '..', '..')

async function loadViteBuild(): Promise<(config: Record<string, unknown>) => Promise<unknown>> {
  const rootRequire = createRequire(import.meta.url)
  const requireFromVitest = createRequire(rootRequire.resolve('vitest/package.json'))
  const vitePath = requireFromVitest.resolve('vite')
  const mod = (await import(pathToFileURL(vitePath).href)) as {
    build: (config: Record<string, unknown>) => Promise<unknown>
  }
  return mod.build
}

describe('私有 CodeGen 地基：纯 Node 子进程经公开包出口端到端闭环', () => {
  it('无 .vue 插件、无 DOM 的纯 Node 中：包名/子路径导入 → YAML 解析 → 前置校验 → compileProNode 展开 → YAML 往返恒等', async () => {
    const build = await loadViteBuild()
    const entryFile = join(proDir, `.tmp-codegen-node-${process.pid}-${Date.now()}.mjs`)
    const outDir = mkdtempSync(join(tmpdir(), 'vamis-codegen-node-'))

    const entryCode = `
import { compileProNode, compileProResourceNode, compileProPageNode, validateProCrudSpec, PRO_CRUD_SPEC_JSON_SCHEMA, ProCompileError } from '@maxid-open/vamis-pro';
import { parseSchemaText, stringifyYaml, isIrDocument, documentToWidget } from '@maxid-open/vamis-core/authoring';

const yamlText = \`
type: pro-resource
title: 资产管理
crudSpec:
  resource: asset
  presentation: drawer
  fields:
    - { name: code, label: 编码, type: input-text, required: true }
    - { name: enabledFlag, label: 是否启用, type: switch }
  actions:
    list: /api/assets
    create:
      url: /api/assets
      method: post
\`;

const node = parseSchemaText(yamlText);
const diags = validateProCrudSpec(node.crudSpec);
const expanded = compileProNode(node);
const viaDedicated = compileProResourceNode(node);
const yamlOut = stringifyYaml(expanded);
const roundTripped = parseSchemaText(yamlOut);

const badYaml = \`
resource: asset
presentation: page
fields:
  - { name: status, label: 状态, type: input-selekt }
actions:
  list: /api/assets
\`;
const badDiags = validateProCrudSpec(parseSchemaText(badYaml), { basePath: '/crudSpec' })
  .filter((d) => d.level === 'error')
  .map((d) => ({ path: d.path, code: d.code }));

const pageOut = compileProPageNode({ type: 'pro-page', layout: 'form', title: '表单', fields: [{ name: 'nick', label: '昵称', type: 'input-text' }] });

const irDoc = parseSchemaText('apiVersion: lcdp.ir/v1\\nkind: UiPage\\nmetadata: { name: p1 }\\nspec:\\n  type: page\\n  title: IR页\\n  body: []\\n');
const irWidget = isIrDocument(irDoc) ? documentToWidget(irDoc) : null;

let typeErrorCode = '';
try {
  compileProNode({ type: 'pro-admin' });
} catch (err) {
  if (err instanceof ProCompileError) typeErrorCode = err.code;
}

const summary = {
  hasDocument: typeof document !== 'undefined',
  hasWindow: typeof window !== 'undefined',
  diags,
  expandedType: expanded.type,
  sameAsDedicated: JSON.stringify(expanded) === JSON.stringify(viaDedicated),
  roundTripEqual: JSON.stringify(roundTripped) === JSON.stringify(expanded),
  yamlHasTitle: yamlOut.includes('title:'),
  badDiags,
  pageOutType: pageOut.type,
  pageOutJsonHasInput: JSON.stringify(pageOut).includes('input-text'),
  irWidgetType: irWidget && irWidget.type,
  schemaTitle: PRO_CRUD_SPEC_JSON_SCHEMA.title,
  schemaRequired: PRO_CRUD_SPEC_JSON_SCHEMA.required,
  typeErrorCode,
};
console.log('SUMMARY:' + JSON.stringify(summary));
`

    try {
      writeFileSync(entryFile, entryCode, 'utf8')
      await build({
        configFile: false,
        root: proDir,
        logLevel: 'silent',
        ssr: { noExternal: true },
        build: {
          ssr: entryFile,
          target: 'node20',
          outDir,
          emptyOutDir: true,
          minify: false,
          rollupOptions: {
            output: { entryFileNames: 'bundle.mjs', format: 'esm' },
            external: [],
          },
        },
      })

      const bundleFile = join(outDir, 'bundle.mjs')
      expect(existsSync(bundleFile)).toBe(true)
      expect(readFileSync(bundleFile, 'utf8')).not.toContain('.vue')

      // 在仓库目录之外、清空 NODE_OPTIONS/loader 钩子的干净子 node 中执行
      const child = spawnSync(process.execPath, [bundleFile], {
        cwd: tmpdir(),
        env: { PATH: process.env.PATH || '' },
        encoding: 'utf8',
        timeout: 20_000,
      })
      expect(child.status, `child stderr: ${child.stderr}`).toBe(0)
      const line = child.stdout.split('\n').find((l) => l.startsWith('SUMMARY:'))
      expect(line, child.stdout).toBeTruthy()
      const summary = JSON.parse(line!.slice('SUMMARY:'.length))

      expect(summary.hasDocument).toBe(false)
      expect(summary.hasWindow).toBe(false)
      expect(summary.diags).toEqual([])
      expect(summary.expandedType).toBe('crud')
      expect(summary.sameAsDedicated).toBe(true)
      expect(summary.roundTripEqual).toBe(true)
      expect(summary.yamlHasTitle).toBe(true)
      expect(summary.badDiags).toEqual(
        expect.arrayContaining([
          { path: '/crudSpec/presentation', code: 'UNSUPPORTED_PATTERN' },
          { path: '/crudSpec/fields/0/type', code: 'INVALID_RESOURCE_SPEC' },
        ]),
      )
      expect(summary.pageOutType).toBe('page')
      expect(summary.pageOutJsonHasInput).toBe(true)
      expect(summary.irWidgetType).toBe('page')
      expect(summary.schemaTitle).toBe('ProCrudSpec')
      expect(summary.schemaRequired).toEqual(['resource', 'fields', 'actions'])
      expect(summary.typeErrorCode).toBe('UNSUPPORTED_PATTERN')
      expect(existsSync(repoRoot)).toBe(true)
    } finally {
      rmSync(entryFile, { force: true })
      rmSync(outDir, { recursive: true, force: true })
    }
  }, 30_000)
})
