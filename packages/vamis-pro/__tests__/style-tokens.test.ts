// @vitest-environment node
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { normalizeRuntimeAppearance } from '../../vamis-core/src/runtime-appearance'
import { THEME_PACKS } from '../../vamis-core/src/theme-chrome'
import {
  PRO_STYLE_APPEARANCE_PRESETS,
  PRO_STYLE_TOKEN_GROUPS,
  PRO_STYLE_TOKEN_LAYERS,
  listProStyleTokens,
} from '@maxid-open/vamis-pro'

const here = dirname(fileURLToPath(import.meta.url))
const readRel = (rel: string) => readFileSync(join(here, rel), 'utf8')

/** 从 CSS 源文件中提取显式声明过的自定义属性名（--xxx: ...）。 */
function definedCssVars(css: string): Set<string> {
  const out = new Set<string>()
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of clean.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) out.add(m[1]!)
  return out
}

describe('Pro 样式设计规范 token 字典与预设（S0）', () => {
  const uiStyles = readRel('../../vamis-ui/src/styles.css')
  const uiThemes = readRel('../../vamis-ui/src/themes.css')
  const proStyles = readRel('../styles.css')
  const allCssVars = new Set([...definedCssVars(uiStyles), ...definedCssVars(uiThemes), ...definedCssVars(proStyles)])

  it('五层模型声明完整且顺序稳定', () => {
    expect(PRO_STYLE_TOKEN_LAYERS.map((l) => l.id)).toEqual(['seed', 'scale', 'semantic', 'shell', 'component'])
    const ids = new Set<string>()
    for (const layer of PRO_STYLE_TOKEN_LAYERS) {
      expect(layer.title.length).toBeGreaterThan(0)
      expect(layer.description.length).toBeGreaterThan(0)
      expect(ids.has(layer.id)).toBe(false)
      ids.add(layer.id)
    }
  })

  it('字典分组与条目名称唯一、字段齐全、深冻结且不含 hex 色值真源', () => {
    const groupIds = new Set<string>()
    const names = new Set<string>()
    const layers = new Set(PRO_STYLE_TOKEN_LAYERS.map((l) => l.id))
    for (const group of PRO_STYLE_TOKEN_GROUPS) {
      expect(group.id.length).toBeGreaterThan(0)
      expect(group.title.length).toBeGreaterThan(0)
      expect(groupIds.has(group.id)).toBe(false)
      groupIds.add(group.id)
      expect(Object.isFrozen(group)).toBe(true)
      expect(group.entries.length).toBeGreaterThan(0)
      for (const entry of group.entries) {
        expect(entry.name.startsWith('--')).toBe(true)
        expect(entry.name).not.toContain('var(')
        expect(names.has(entry.name)).toBe(false)
        names.add(entry.name)
        expect(layers.has(entry.layer)).toBe(true)
        expect(entry.description.length).toBeGreaterThan(0)
        expect(entry.definedIn.length).toBeGreaterThan(0)
        expect(entry.controlledBy.length).toBeGreaterThan(0)
        expect(Object.isFrozen(entry)).toBe(true)
      }
    }
    expect(Object.isFrozen(PRO_STYLE_TOKEN_GROUPS)).toBe(true)
    // 字典只写变量名与语义，绝不写 hex 色值成为第二真源
    expect(/#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?\b/.test(JSON.stringify(PRO_STYLE_TOKEN_GROUPS))).toBe(false)
  })

  it('字典中每个 token 都能在 vamis-ui / vamis-pro 的 CSS 真源中找到显式定义（防编造变量名）', () => {
    const all = listProStyleTokens()
    expect(all.length).toBeGreaterThan(50)
    const missing = all.filter((e) => !allCssVars.has(e.name)).map((e) => e.name)
    expect(missing).toEqual([])
  })

  it('listProStyleTokens 纯函数：按层过滤准确、各层并集不重不漏、返回值不污染常量', () => {
    const all = listProStyleTokens()
    const byLayer = PRO_STYLE_TOKEN_LAYERS.flatMap((l) => listProStyleTokens(l.id))
    expect(byLayer).toHaveLength(all.length)
    expect(new Set(byLayer.map((e) => e.name)).size).toBe(all.length)
    expect(listProStyleTokens('semantic').every((e) => e.layer === 'semantic')).toBe(true)

    const snapshot = JSON.stringify(PRO_STYLE_TOKEN_GROUPS)
    all[0]!.name = '--mutated'
    expect(JSON.stringify(PRO_STYLE_TOKEN_GROUPS)).toBe(snapshot)
    // 纯 JSON 可序列化
    expect(JSON.parse(JSON.stringify(PRO_STYLE_TOKEN_GROUPS))).toEqual(PRO_STYLE_TOKEN_GROUPS)
  })

  it('命名预设主题组合全部落在主题包白名单内，且与 normalizeRuntimeAppearance 归一一致', () => {
    const ids = new Set<string>()
    expect(PRO_STYLE_APPEARANCE_PRESETS.length).toBeGreaterThanOrEqual(4)
    for (const preset of PRO_STYLE_APPEARANCE_PRESETS) {
      expect(ids.has(preset.id)).toBe(false)
      ids.add(preset.id)
      expect(THEME_PACKS as readonly string[]).toContain(preset.appearance.theme)
      const normalized = normalizeRuntimeAppearance(preset.appearance)
      expect(normalized).toEqual({
        pack: preset.appearance.theme,
        dark: preset.appearance.dark,
        density: preset.appearance.density,
        chromeRadius: preset.appearance.chromeRadius,
      })
    }
  })

  it('文档站《Vamis Pro 样式设计规范》与字典同步，且不含品牌/禁词违规', () => {
    const doc = readRel('../../../website/src/pro/style-design.md')
    expect(doc.split('\n', 1)[0]).toBe('# Vamis Pro 样式设计规范')
    expect(doc).toContain('listProStyleTokens')
    expect(doc).toContain('PRO_STYLE_APPEARANCE_PRESETS')
    expect(doc).toContain('](/pro/demo)')
    for (const layer of PRO_STYLE_TOKEN_LAYERS) {
      expect(doc).toContain(`\`${layer.id}\``)
    }
    for (const token of ['--primary', '--text-color', '--panel-radius', '--app-header-height', '--app-sidebar-width', '--gap-md']) {
      expect(doc).toContain(token)
    }
    for (const banned of ['fex', 'amis.example', '/passport', 'ckey']) {
      expect(doc.toLowerCase()).not.toContain(banned.toLowerCase())
    }
  })
})
