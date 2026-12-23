import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// xxxClassName 消费点守卫：Amis 6.13.0 schema 里会被渲染器真正消费的 `*ClassName`，
// Vamis 必须在对应渲染器文件里读取并落到子节点。口径见
// docs/superpowers/specs/2026-12-23-style-palette-classname-verify.md。
const here = dirname(fileURLToPath(import.meta.url))
const renderer = (rel: string) => readFileSync(resolve(here, '../../vamis/src', rel), 'utf8')

const WIRED: Record<string, string[]> = {
  'renderers/Progress.vue': ['progressClassName'],
  'renderers/display/QRCode.vue': ['qrcodeClassName'],
  'renderers/form/ButtonGroupSelect.vue': ['btnClassName', 'btnActiveClassName'],
  'renderers/form/FieldSet.vue': ['headingClassName', 'bodyClassName'],
  'renderers/form/InputCity.vue': ['itemClassName'],
  'renderers/form/InputRating.vue': ['charClassName', 'textClassName'],
  'renderers/form/NestedSelect.vue': ['menuClassName'],
  'renderers/rest/DropdownButton.vue': ['menuClassName'],
  'renderers/rest/Card2.vue': ['bodyClassName'],
  'renderers/form/InputSubForm.vue': ['addButtonClassName', 'itemClassName', 'itemsClassName'],
  'renderers/layout/Timeline.vue': ['timeClassName', 'titleClassName', 'detailClassName'],
  'renderers/Image.vue': [
    'imageControlClassName',
    'imageContentClassName',
    'titleControlClassName',
    'desControlClassName',
    'iconControlClassName',
    'imageGallaryClassName',
  ],
  'renderers/Images.vue': ['listClassName', 'imageGallaryClassName'],
  'renderers/form/InputFile.vue': ['btnClassName', 'btnUploadClassName'],
  'renderers/rest/Tasks.vue': ['btnClassName', 'retryBtnClassName', 'tableClassName'],
  'renderers/display/Video.vue': ['playerClassName'],
  'renderers/Wizard.vue': [
    'actionClassName',
    'stepsClassName',
    'stepClassName',
    'bodyClassName',
    'footerClassName',
  ],
  'renderers/form/InputTable.vue': ['toolbarClassName'],
  'renderers/data/CRUD2.vue': ['headerToolbarClassName', 'footerToolbarClassName'],
  'renderers/CRUD.vue': ['tableClassName', 'headerClassName', 'footerClassName', 'itemClassName'],
  'renderers/Dialog.vue': ['headerClassName', 'bodyClassName', 'footerClassName'],
  'renderers/Drawer.vue': ['headerClassName', 'bodyClassName', 'footerClassName'],
  'OverlayHost.vue': ['headerClassName', 'bodyClassName', 'footerClassName'],
  'renderers/form/Checkboxes.vue': ['itemClassName', 'labelClassName'],
  'renderers/form/Radios.vue': ['optionClassName', 'labelClassName'],
}

/** Amis 6.13.0 声明了字段但源码不消费 / Vamis 没有对应子 UI —— 记在验证规格差异表，不假装接线。 */
const NOT_APPLICABLE: Record<string, string[]> = {
  'renderers/Breadcrumb.vue': ['dropdownClassName', 'dropdownItemClassName', 'separatorClassName'],
  'renderers/Nav.vue': ['overflowListClassName', 'togglerClassName', 'popupClassName'],
  'renderers/form/Formula.vue': ['functionClassName', 'variableClassName'],
  'renderers/layout/Timeline.vue': ['iconClassName'],
  'renderers/display/Video.vue': ['framesClassName'],
}

describe('xxxClassName wiring', () => {
  it('consumes every schema field that Amis 6.13.0 actually applies', () => {
    for (const [file, fields] of Object.entries(WIRED)) {
      const text = renderer(file)
      for (const field of fields) {
        expect(text, `${file} should consume ${field}`).toContain(field)
      }
    }
  })

  it('TooltipWrapper forwards tooltipClassName / tooltipArrowClassName through the shared layer schema', () => {
    const core = readFileSync(resolve(here, '../../vamis-core/src/utils/tooltip-wrapper.ts'), 'utf8')
    expect(core).toContain('tooltipClassName: rec.tooltipClassName')
    expect(core).toContain('tooltipArrowClassName: rec.tooltipArrowClassName')
  })

  it('records fields that Amis does not consume (or Vamis has no target DOM) in the verify spec', () => {
    const spec = readFileSync(
      resolve(here, '../../../docs/superpowers/specs/2026-12-23-style-palette-classname-verify.md'),
      'utf8',
    )
    for (const [file, fields] of Object.entries(NOT_APPLICABLE)) {
      for (const field of fields) {
        expect(spec, `${file} -> ${field}`).toContain(field)
      }
    }
  })
})
