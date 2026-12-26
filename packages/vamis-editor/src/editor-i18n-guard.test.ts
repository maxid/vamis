import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  auditEditorI18n,
  collectEditorSourceFiles,
  countEditorChineseStrings,
  isProductionEditorSourcePath,
  scanEditorI18nFile,
} from '../../../scripts/editor-i18n-guard.mjs'

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)))

describe('G3D-c editor hardcoded Chinese AST audit', () => {
  it('excludes test, fixture, and locale pack files from production hardcoded-Chinese scope', () => {
    expect(isProductionEditorSourcePath('contract-upgrade-fixtures.ts')).toBe(false)
    expect(isProductionEditorSourcePath('style-upgrade-fixtures.ts')).toBe(false)
    expect(isProductionEditorSourcePath('foo.spec.ts')).toBe(false)
    expect(isProductionEditorSourcePath('Panel.test.ts')).toBe(false)
    expect(isProductionEditorSourcePath('panel-metadata.ts')).toBe(true)
    expect(isProductionEditorSourcePath('editor-i18n.ts')).toBe(true)
    expect(countEditorChineseStrings('editor-i18n.ts', "export const x = { a: '词包中文' }")).toBe(0)
  })

  it('counts UI string literals, template text and attributes while ignoring comments and business Schema values', () => {
    const source = `
<template>
  <!-- 模板注释中文 -->
  <div title="静态提示" :aria-label="t('动态提示')">正文文案<template v-if="ok">内层文案</template></div>
</template>
<script setup lang="ts">
// 行注释中文
/* 块注释中文 */
const label = '界面标题'
const cfg = { label: '分组标签', value: '业务枚举值', defaultValue: { tpl: '默认正文' }, name: '变量中文名' }
const s = \`模板\${cfg.label}中文\`
</script>
<style>.a::after { content: '样式中文不扫'; }</style>
`
    expect(countEditorChineseStrings('Fixture.vue', source)).toBe(7)
  })

  it('fails when a new production file introduces unregistered hardcoded Chinese', () => {
    const result = auditEditorI18n({
      files: { 'NewPanel.vue': '<template><p>新增界面提示</p></template>' },
      baseline: {},
      makeTranslatorAllowlist: {},
      extendLocaleAllowlist: {},
      provideEnvAllowlist: {},
    })
    expect(result.ok).toBe(false)
    expect(result.summary.newFilesWithChinese).toEqual(['NewPanel.vue'])
    expect(result.errors.join('\n')).toContain('NewPanel.vue')
  })

  it('fails when an existing file exceeds its baseline Chinese count and passes when count drops', () => {
    const baseOpts = {
      makeTranslatorAllowlist: {} as Record<string, number>,
      extendLocaleAllowlist: {} as Record<string, number>,
      provideEnvAllowlist: {} as Record<string, string[]>,
    }
    const increased = auditEditorI18n({
      ...baseOpts,
      files: { 'OldPanel.vue': '<template><p>第一句</p><span>第二句</span></template>' },
      baseline: { 'OldPanel.vue': 1 },
    })
    expect(increased.ok).toBe(false)
    expect(increased.summary.increasedFiles).toEqual([{ file: 'OldPanel.vue', count: 2, limit: 1 }])

    const decreased = auditEditorI18n({
      ...baseOpts,
      files: { 'OldPanel.vue': '<template><p>第一句</p></template>' },
      baseline: { 'OldPanel.vue': 3 },
    })
    expect(decreased.ok).toBe(true)
    expect(decreased.summary.reducedFiles).toBe(1)
  })
})

describe('G3D-c editor private i18n and default env channel guards', () => {
  const cleanBaseline = { 'X.ts': 0 }

  it('rejects makeTranslator outside explicit fallback allowlist and disallows allowlisted count growth', () => {
    const allowed = { 'event-actions.ts': 1 }
    const outside = auditEditorI18n({
      files: { 'NewWidget.ts': "import { makeTranslator } from 'x'; export const t = makeTranslator('zh-CN')" },
      baseline: cleanBaseline,
      makeTranslatorAllowlist: allowed,
      extendLocaleAllowlist: {},
      provideEnvAllowlist: {},
    })
    expect(outside.ok).toBe(false)
    expect(outside.violations.some((v) => v.rule === 'private-translator' && v.file === 'NewWidget.ts')).toBe(true)

    const grown = auditEditorI18n({
      files: {
        'event-actions.ts': "import { makeTranslator } from 'x'; const a = makeTranslator(); const b = makeTranslator('zh-CN')",
      },
      baseline: {},
      makeTranslatorAllowlist: allowed,
      extendLocaleAllowlist: {},
      provideEnvAllowlist: {},
    })
    expect(grown.ok).toBe(false)
    expect(grown.violations.filter((v) => v.rule === 'private-translator')).toHaveLength(2)
  })

  it('rejects direct extendLocale calls in editor production code including cleaned style/panel-special modules', () => {
    for (const file of ['style-contract.ts', 'panel-special-controls.ts', 'brand-new-panel.ts']) {
      const result = scanEditorI18nFile(file, `extendLocale('zh-CN', { key: '值' }, false)`)
      expect(result.violations.some((v) => v.rule === 'private-locale-extend')).toBe(true)
    }
  })

  it('rejects direct provideEnv(createDefaultEnv(...)) and unlisted EnvKey / provideEnv overrides while accepting verified allowlist', () => {
    const allowEnv = { 'editor-i18n.ts': ['provideEnv(env)'] }
    const direct = auditEditorI18n({
      files: { 'editor-i18n.ts': 'provideEnv(createDefaultEnv({ locale: "zh-CN" }))' },
      baseline: cleanBaseline,
      makeTranslatorAllowlist: {},
      extendLocaleAllowlist: {},
      provideEnvAllowlist: allowEnv,
    })
    expect(direct.ok).toBe(false)
    expect(direct.violations.some((v) => v.rule === 'default-env-override')).toBe(true)

    const unlisted = auditEditorI18n({
      files: {
        'StandalonePanel.vue': 'const env = createDefaultEnv({ parseLocation: false }); provideEnv(env); app.provide(EnvKey, env)',
      },
      baseline: cleanBaseline,
      makeTranslatorAllowlist: {},
      extendLocaleAllowlist: {},
      provideEnvAllowlist: allowEnv,
    })
    expect(unlisted.ok).toBe(false)
    expect(unlisted.violations.filter((v) => v.rule === 'default-env-override')).toHaveLength(2)

    const verified = auditEditorI18n({
      files: { 'editor-i18n.ts': 'const env = createDefaultEnv({ parseLocation: false }); provideEnv(env)' },
      baseline: cleanBaseline,
      makeTranslatorAllowlist: {},
      extendLocaleAllowlist: {},
      provideEnvAllowlist: allowEnv,
    })
    expect(verified.ok).toBe(true)
  })
})

describe('G3D-c real editor workspace i18n guard baseline', () => {
  it('rejects in-memory mutations of real source copies without touching disk files', async () => {
    const fs = await import('node:fs')
    const baseline = JSON.parse(
      fs.readFileSync(path.resolve(srcDir, '../test-fixtures/editor-i18n-baseline.json'), 'utf8'),
    ) as { chinese: Record<string, number> }
    const files = collectEditorSourceFiles(srcDir)
    const beforeDisk = fs.readFileSync(path.join(srcDir, 'style-contract.ts'), 'utf8')

    const injectedLocale = { ...files, 'style-contract.ts': `${files['style-contract.ts']}\nextendLocale('zh-CN', {})\n` }
    const r1 = auditEditorI18n({ files: injectedLocale, baseline: baseline.chinese })
    expect(r1.ok).toBe(false)
    expect(r1.violations.some((v) => v.file === 'style-contract.ts' && v.rule === 'private-locale-extend')).toBe(true)

    const injectedEnv = {
      ...files,
      'panel-special-controls.ts': `${files['panel-special-controls.ts']}\nprovideEnv(createDefaultEnv({ locale: 'zh-CN' }))\n`,
    }
    const r2 = auditEditorI18n({ files: injectedEnv, baseline: baseline.chinese })
    expect(r2.ok).toBe(false)
    expect(r2.violations.some((v) => v.file === 'panel-special-controls.ts' && v.rule === 'default-env-override')).toBe(true)

    const injectedChinese = { ...files, 'event-actions.ts': `${files['event-actions.ts']}\nconst extraUiCopy = '新增未翻译按钮提示'\n` }
    const r3 = auditEditorI18n({ files: injectedChinese, baseline: baseline.chinese })
    expect(r3.ok).toBe(false)
    expect(r3.summary.increasedFiles.some((item) => item.file === 'event-actions.ts')).toBe(true)

    expect(fs.readFileSync(path.join(srcDir, 'style-contract.ts'), 'utf8')).toBe(beforeDisk)
  })

  it('passes against committed per-file baseline with decreasing totals and reports remaining summary', async () => {
    const fs = await import('node:fs')
    const baselinePath = path.resolve(srcDir, '../test-fixtures/editor-i18n-baseline.json')
    const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')) as { chinese: Record<string, number> }
    const result = auditEditorI18n({
      files: collectEditorSourceFiles(srcDir),
      baseline: baseline.chinese,
    })
    expect(result.errors).toEqual([])
    expect(result.ok).toBe(true)
    expect(result.summary.totalChineseCount).toBeLessThanOrEqual(result.summary.baselineChineseCount)
  })
})
