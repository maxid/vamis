// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import type { ComponentStyleContract } from '@maxid-open/vamis/contracts'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { BasePlugin, type BuildPanelEventContext, type PanelItem } from './plugin'
import { EditorManager } from './manager'
import { CONTRACT_STYLE_REF_TYPE } from './style-contract'
import { panelBodyForType } from './panels'
import VamisEditor from './VamisEditor.vue'
import { createApp, defineComponent, h, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  return {
    ...actual,
    getComponentContract: (type: string) => {
      if (type.toLowerCase() === 'divider') {
        return {
          status: 'found' as const,
          requestedType: type,
          canonicalType: 'divider',
          contract: {
            protocol: 1 as const,
            type: 'divider',
            styles: [{ className: 'dividerExtraRegion', labelKey: 'Divider.style.extra', capabilities: ['font', 'padding'] }],
          },
        }
      }
      if (type.toLowerCase() === 'unsupported-style-type') {
        return {
          status: 'unsupported' as const,
          requestedType: type,
          canonicalType: 'isolated-unsupported-canonical',
          diagnostics: [{ type, path: 'contract.styles[0].className', reason: 'Style contract requires a non-empty string className' }],
        }
      }
      return actual.getComponentContract(type)
    },
  }
})

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []
afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

function styleRegionsIn(nodes: unknown): Array<{ kind: string; region: string }> {
  if (!Array.isArray(nodes)) return []
  const out: Array<{ kind: string; region: string }> = []
  for (const node of nodes as SchemaObject[]) {
    if (!node || typeof node !== 'object') continue
    if (typeof node.__editorStyleKind === 'string') out.push({ kind: node.__editorStyleKind, region: String(node.__editorStyleRegion) })
    out.push(...styleRegionsIn(node.body))
    if (Array.isArray(node.tabs)) for (const tab of node.tabs as SchemaObject[]) out.push(...styleRegionsIn(tab.body))
  }
  return out
}

function hasContractStyleReferencesForTest(nodes: unknown): boolean {
  if (!Array.isArray(nodes)) return false
  return (nodes as SchemaObject[]).some((n) => n && typeof n === 'object' && (n.type === CONTRACT_STYLE_REF_TYPE || hasContractStyleReferencesForTest(n.body) || (Array.isArray(n.tabs) && (n.tabs as SchemaObject[]).some((t) => hasContractStyleReferencesForTest(t.body)))))
}

function configPanelBody(manager: EditorManager): SchemaObject[] {
  const panel = manager.state.panels.find((item) => item.key === 'config')!
  return panel.body as SchemaObject[]
}

describe('EditorManager plugin styles metadata and index', () => {
  it('indexes plugin.styles (array/function/[]), resolves canonical host generically and deduplicates style diagnostics', () => {
    const canonicalStyles: ComponentStyleContract[] = [
      { className: 'canonicalTone', labelKey: 'Canonical.tone', capabilities: ['font'] },
    ]
    class CanonicalStylePlugin extends BasePlugin {
      rendererName = 'canonical-widget-style'
      styles = canonicalStyles
    }
    class FnStylePlugin extends BasePlugin {
      rendererName = 'fn-style-widget'
      styles = (schema: SchemaObject): readonly ComponentStyleContract[] => [
        { className: schema.useAlt ? 'altRegion' : 'mainRegion', labelKey: 'Fn.region', capabilities: ['font'] },
      ]
    }
    class EmptyStylePlugin extends BasePlugin {
      rendererName = 'empty-style-widget'
      styles: readonly ComponentStyleContract[] = []
    }
    class ActionHostStylePlugin extends BasePlugin {
      rendererName = 'action'
      styles: readonly ComponentStyleContract[] = [{ className: 'hostActionRegion', labelKey: 'Host.action.region', capabilities: ['font'] }]
    }
    const manager = new EditorManager(
      { autoFocus: false, plugins: [CanonicalStylePlugin, FnStylePlugin, EmptyStylePlugin, ActionHostStylePlugin] },
      { type: 'page' },
    )
    expect(manager.getPluginStyles('button')?.map((s) => s.className)).toEqual(['hostActionRegion'])
    expect(manager.pluginStyles['canonical-widget-style']).toBeDefined()
    expect(manager.getPluginStyles('canonical-widget-style')?.map((s) => s.className)).toEqual(['canonicalTone'])
    expect(manager.getPluginStyles('fn-style-widget')?.map((s) => s.className)).toEqual(['mainRegion'])
    expect(manager.getPluginStyles('fn-style-widget', { type: 'fn-style-widget', useAlt: true })?.map((s) => s.className)).toEqual(['altRegion'])
    expect(manager.getPluginStyles('empty-style-widget')).toEqual([])
    expect(manager.getPluginStyles('no-plugin-and-no-contract-xyz')).toBeUndefined()

    const bad1 = manager.getPluginStyles('unsupported-style-type')
    const bad2 = manager.getPluginStyles('unsupported-style-type')
    expect(bad1).toEqual([])
    expect(bad2).toEqual([])
    const diags = manager.getStyleContractDiagnostics().filter((d) => d.type === 'unsupported-style-type')
    expect(diags).toHaveLength(1)
    expect(diags[0]).toMatchObject({ type: 'unsupported-style-type', path: 'contract.styles[0].className' })
  })
})

  class FixtureStylePanelPlugin extends BasePlugin {
    declare panelBody?: SchemaObject[]
    buildEditorPanel(context: BuildPanelEventContext, panels: PanelItem[]) {
      if (context.schema.type !== this.rendererName || !this.panelBody) return
      panels.push({ key: 'config', title: '设置', body: this.panelBody })
    }
  }

describe('EditorManager buildPanels style composition', () => {
  const s1: ComponentStyleContract = { className: 's1', labelKey: 'M.s1', capabilities: ['font'] }
  const s2: ComponentStyleContract = { className: 's2', labelKey: 'M.s2', capabilities: ['background'] }

  it('resolves explicit refs and conditionally auto-collects on manager panels without coupling properties and styles takeover', () => {
    class HostCustomNoAuto extends FixtureStylePanelPlugin {
      rendererName = 'manager-style-widget'
      name = '宿主自定义无自动'
      styles: readonly ComponentStyleContract[] = [s1, s2]
      panelBody: SchemaObject[] = [
        {
          type: 'tabs',
          tabs: [
            { __editorId: 'properties', title: '属性', body: [{ type: 'input-text', name: 'title', label: '标题' }] },
            { __editorId: 'appearance', title: '外观', body: [{ type: CONTRACT_STYLE_REF_TYPE, className: 's1' }] },
          ],
        },
      ]
    }
    class HostLayoutAuto extends FixtureStylePanelPlugin {
      rendererName = 'manager-style-auto'
      name = '宿主契约布局'
      contractPanelLayout = true
      styles: readonly ComponentStyleContract[] = [s1, s2]
      panelBody: SchemaObject[] = [
        {
          type: 'tabs',
          tabs: [
            { __editorId: 'properties', title: '属性', body: [] },
            {
              __editorId: 'appearance',
              title: '外观',
              body: [
                { type: CONTRACT_STYLE_REF_TYPE, className: 's1' },
                { type: CONTRACT_STYLE_REF_TYPE, className: 's1' },
              ],
            },
          ],
        },
      ]
    }
    class HostIndependentTakeover extends FixtureStylePanelPlugin {
      rendererName = 'manager-style-independent'
      name = '属性空接管样式保留'
      contractPanelLayout = true
      properties = [] as const
      styles: readonly ComponentStyleContract[] = [s1]
      panelBody: SchemaObject[] = [
        {
          type: 'tabs',
          tabs: [
            { __editorId: 'properties', title: '属性', body: [{ type: 'contract-property', name: 'contractOnlyProp' }] },
            { __editorId: 'appearance', title: '外观', body: [{ type: CONTRACT_STYLE_REF_TYPE, className: 's1' }] },
          ],
        },
      ]
    }

    const noAutoManager = new EditorManager({ autoFocus: true, plugins: [HostCustomNoAuto] }, { type: 'manager-style-widget' })
    const noAutoRegions = styleRegionsIn(configPanelBody(noAutoManager))
    expect(noAutoRegions.filter((r) => r.kind === 'base')).toEqual([{ kind: 'base', region: 's1' }])
    expect(hasContractStyleReferencesForTest(configPanelBody(noAutoManager))).toBe(false)

    const autoManager = new EditorManager({ autoFocus: true, plugins: [HostLayoutAuto] }, { type: 'manager-style-auto' })
    const autoRegions = styleRegionsIn(configPanelBody(autoManager))
    expect(autoRegions.filter((r) => r.kind === 'base')).toEqual([
      { kind: 'base', region: 's1' },
      { kind: 'base', region: 's2' },
    ])
    const dupDiags = autoManager.getStyleContractDiagnostics().filter((d) => d.type === 'manager-style-auto' && d.reason.includes('Duplicate'))
    expect(dupDiags).toHaveLength(1)

    const indepManager = new EditorManager({ autoFocus: true, plugins: [HostIndependentTakeover] }, { type: 'manager-style-independent' })
    expect(indepManager.getPluginProperties('manager-style-independent')).toEqual([])
    expect(indepManager.getPluginStyles('manager-style-independent')?.map((s) => s.className)).toEqual(['s1'])
    expect(styleRegionsIn(configPanelBody(indepManager))).toEqual([{ kind: 'base', region: 's1' }])
    expect(JSON.stringify(configPanelBody(indepManager))).not.toContain('contractOnlyProp')
  })
})

describe('no-Manager buildPanelBody / panelBodyForType style composition', () => {
  it('composes builtin contract styles by default and keeps raw base layout when composeContractProperties is false', () => {
    const countAutoStyleGroups = (nodes: unknown): number => {
      if (!Array.isArray(nodes)) return 0
      return (nodes as SchemaObject[]).reduce((sum, n) => {
        if (!n || typeof n !== 'object') return sum
        const self = n.__editorStyleGroup === true ? 1 : 0
        return sum + self + countAutoStyleGroups(n.body) + (Array.isArray(n.tabs) ? (n.tabs as SchemaObject[]).reduce((s, t) => s + countAutoStyleGroups(t.body), 0) : 0)
      }, 0)
    }
    const composed = panelBodyForType('divider')!
    expect(countAutoStyleGroups(composed)).toBe(1)
    const rawBase = panelBodyForType('divider', { composeContractProperties: false })!
    expect(countAutoStyleGroups(rawBase)).toBe(0)
    expect(styleRegionsIn(composed).filter((r) => r.kind === 'base')).toEqual([{ kind: 'base', region: 'dividerExtraRegion' }])
    expect(styleRegionsIn(rawBase).some((r) => r.region === 'dividerExtraRegion')).toBe(false)
    expect(countAutoStyleGroups(panelBodyForType('divider', { composeContractStyles: false })!)).toBe(0)
  })
})

describe('VamisEditor same-instance locale switching for contract style panel', () => {
  it('updates style group/selector/capability titles on locale switch while keeping rightTab, selection, collapse, schema and undo', async () => {
    const { registerRenderer } = await import('@maxid-open/vamis-core')
    const { extendLocale } = await import('@maxid-open/vamis-core')
    const FixtureComp = defineComponent({
      props: { schema: { type: Object, required: true } },
      setup(props) {
        return () => h('div', { class: 'style-locale-fixture-canvas' }, String((props.schema as SchemaObject).title || ''))
      },
    })
    registerRenderer({ type: 'style-locale-editor-fixture', name: 'StyleLocaleFixture', component: FixtureComp })

    extendLocale('zh-CN', {
      'StyleEditor.main': '主区域样式',
      'StyleEditor.main.root': '主按钮样式',
      'StyleEditor.main.text': '内容文字样式',
      'StyleEditor.extra': '附加区域样式',
    }, false)
    extendLocale('en-US', {
      'StyleEditor.main': 'Main region style',
      'StyleEditor.main.root': 'Main button style',
      'StyleEditor.main.text': 'Content text style',
      'StyleEditor.extra': 'Extra region style',
    }, false)

    class LocaleStylePanelPlugin extends FixtureStylePanelPlugin {
      rendererName = 'style-locale-editor-fixture'
      name = '样式双语夹具'
      contractPanelLayout = true
      styles: readonly ComponentStyleContract[] = [
        {
          className: 'mainRegion',
          labelKey: 'StyleEditor.main',
          states: ['default', 'hover'],
          capabilities: ['font', 'background'],
          selectors: [
            { labelKey: 'StyleEditor.main.root', selector: '.fixture-btn', isRoot: true },
            { labelKey: 'StyleEditor.main.text', selector: 'span' },
          ],
        },
        { className: 'extraRegion', labelKey: 'StyleEditor.extra', capabilities: ['radius'] },
      ]
      panelBody: SchemaObject[] = [
        {
          type: 'tabs',
          tabs: [
            { __editorId: 'properties', title: '属性', body: [{ type: 'input-text', name: 'title', label: '标题' }] },
            {
              __editorId: 'appearance',
              title: '外观',
              body: [
                { type: CONTRACT_STYLE_REF_TYPE, className: 'mainRegion' },
                { type: CONTRACT_STYLE_REF_TYPE, className: 'mainRegion' },
              ],
            },
          ],
        },
      ]
    }

    const onChange = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN' })
    let exposed: { manager: EditorManager } | null = null
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => {
            exposed = instance as { manager: EditorManager } | null
          },
          value: { type: 'style-locale-editor-fixture', title: '初始标题' },
          autoFocus: true,
          plugins: [LocaleStylePanelPlugin],
          vamisEnv,
          onChange,
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    const flush = async () => {
      for (let i = 0; i < 6; i += 1) await nextTick()
      await new Promise((resolve) => setTimeout(resolve, 0))
      await nextTick()
    }
    await flush()

    const manager = exposed!.manager
    const appearanceBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
      (b) => b.classList.contains('border-b-2') && b.textContent?.trim() === '外观',
    )!
    appearanceBtn.click()
    await flush()

    const groupByTitle = (title: string) =>
      Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-collapse')).find(
        (g) => g.querySelector('.vamis-collapse__title')?.textContent?.trim() === title,
      )
    const mainGroupZh = groupByTitle('主区域样式')!
    expect(mainGroupZh).toBeTruthy()
    expect(groupByTitle('附加区域样式')).toBeTruthy()
    const header = mainGroupZh.querySelector<HTMLButtonElement>('button[aria-expanded]')!
    expect(header.getAttribute('aria-expanded')).toBe('true')
    header.click()
    await flush()
    expect(header.getAttribute('aria-expanded')).toBe('false')

    manager.updateField(manager.activeId, 'title', '已修改标题')
    await flush()
    expect(manager.schema.title).toBe('已修改标题')
    expect(manager.canUndo).toBe(true)
    const changesBeforeLocale = onChange.mock.calls.length
    const selectedIdBefore = manager.activeId
    const activeIdBefore = manager.state.activeId

    vamisEnv.locale = 'en-US'
    await flush()

    const activeTabEn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button.border-b-2')).find(
      (b) => b.classList.contains('text-primary'),
    )
    expect(activeTabEn?.textContent?.trim()).toBe('Appearance')
    expect(manager.activeId).toBe(selectedIdBefore)
    expect(manager.state.activeId).toBe(activeIdBefore)
    const mainGroupEn = groupByTitle('Main region style')!
    expect(mainGroupEn).toBeTruthy()
    expect(groupByTitle('Extra region style')).toBeTruthy()
    expect(mainGroupEn.querySelector('button[aria-expanded]')?.getAttribute('aria-expanded')).toBe('false')
    const cssGroupEn = groupByTitle('Custom CSS')!
    expect(cssGroupEn).toBeTruthy()
    expect(cssGroupEn.textContent).toContain('Main button style')
    expect(cssGroupEn.textContent).toContain('Content text style')
    const extraGroupEn = groupByTitle('Extra region style')!
    expect(extraGroupEn).toBeTruthy()
    expect(extraGroupEn.textContent).toContain('Radius')
    expect(extraGroupEn.textContent).toContain('State')
    expect(manager.schema.title).toBe('已修改标题')
    expect(onChange.mock.calls.length).toBe(changesBeforeLocale)

    manager.undo()
    await flush()
    expect(manager.schema.title).toBe('初始标题')
    manager.redo()
    await flush()
    expect(manager.schema.title).toBe('已修改标题')
    const changesAfterRedo = onChange.mock.calls.length

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(groupByTitle('主区域样式')).toBeTruthy()
    expect(groupByTitle('附加区域样式')).toBeTruthy()
    expect(groupByTitle('主区域样式')!.querySelector('button[aria-expanded]')?.getAttribute('aria-expanded')).toBe('false')
    expect(manager.schema.title).toBe('已修改标题')
    expect(onChange.mock.calls.length).toBe(changesAfterRedo)
  })
})

describe('editor package public style contract API', () => {
  it('re-exports style contract resolver, composer, reference type and localizer from package index', async () => {
    const api = await import('./index')
    expect(api.CONTRACT_STYLE_REF_TYPE).toBe('contract-style')
    expect(typeof api.resolveEditorStyles).toBe('function')
    expect(typeof api.composeStyleContractPanel).toBe('function')
    expect(typeof api.hasContractStyleReferences).toBe('function')
    expect(typeof api.localizeStyleContractPanel).toBe('function')
  })
})
