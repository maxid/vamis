// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { getRenderers } from '@maxid-open/vamis'
import { RENDERER_DEFS } from '../../vamis/src/renderer-defs'
import { RENDERER_LOADERS } from '../../vamis/src/renderer-loaders'

const here = path.dirname(fileURLToPath(import.meta.url))
const renderersDir = path.resolve(here, '../../vamis/src/renderers')

describe('preview on-demand renderer registry', () => {
  it('mirrors the eager register.ts metadata (types / aliases / options) without drift', () => {
    const eager = getRenderers()
    expect(RENDERER_DEFS.length).toBe(eager.length)
    for (const def of RENDERER_DEFS) {
      const full = eager.find((item) => item.type === def.type)
      expect(full, `eager registry missing ${def.type}`).toBeTruthy()
      expect({
        type: def.type,
        alias: def.alias,
        isFormItem: def.isFormItem,
        scope: def.scope,
        weight: def.weight ?? 0,
        wrap: def.wrap,
        styleToComponent: def.styleToComponent,
        test: def.test?.toString(),
      }).toEqual({
        type: full!.type,
        alias: full!.alias,
        isFormItem: full!.isFormItem,
        scope: full!.scope,
        weight: full!.weight,
        wrap: full!.wrap,
        styleToComponent: full!.styleToComponent,
        test: full!.test?.toString(),
      })
    }
  })

  it('has one dynamic loader per renderer file and every file exists', () => {
    const files = [...new Set(RENDERER_DEFS.map((def) => def.file))].sort()
    expect(Object.keys(RENDERER_LOADERS).sort()).toEqual(files)
    for (const file of files) {
      expect(fs.existsSync(path.join(renderersDir, file)), `missing renderer file ${file}`).toBe(true)
      expect(typeof RENDERER_LOADERS[file]).toBe('function')
    }
  })

  it('keeps the lazy entry free of static renderer imports (only dynamic chunks)', () => {
    const source = fs.readFileSync(path.join(here, '../../vamis/src/renderer-loaders.ts'), 'utf8')
    expect(source).not.toMatch(/^import\s+\w+\s+from\s+['"]\.\/renderers\//m)
    expect(source).toContain('() => import(')
  })
})
