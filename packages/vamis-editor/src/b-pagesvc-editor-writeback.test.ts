// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
  singleFieldItem,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { defaultRemarkValue } from './remark-control'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function textareaOf(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`Textarea field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, value: unknown) {
  await setTextareaValue(textareaOf(el, field), JSON.stringify(value))
}

async function writeTextarea(el: HTMLElement, field: string, value: string) {
  await setTextareaValue(textareaOf(el, field), value)
}

async function writeNumber(el: HTMLElement, field: string, value: number) {
  await setInputValue(fieldNumberInput(el, field), String(value))
}

async function writeAndUndoRedo(
  manager: {
    schema: SchemaObject
    undo: () => void
    redo: () => void
    canUndo: boolean
  },
  field: string,
  run: () => Promise<void>,
  expected: unknown,
  label: string,
) {
  const before = clone(cleanNodeSourceValue(manager.schema)) as SchemaObject
  await run()
  expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} write`).toEqual(expected)
  expect(manager.canUndo, `${label} undoable`).toBe(true)
  const after: SchemaObject = { ...before, [field]: expected }
  expect(clone(cleanNodeSourceValue(manager.schema)), `${label} only target`).toEqual(clone(after))
  if (shouldRunFullUndoRedo(manager)) {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo`).toEqual(before)
    manager.redo()
    await flush()
    expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} redo`).toEqual(expected)
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} redo schema`).toEqual(clone(after))
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  } else {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  }
}

async function clickOptionButton(el: HTMLElement, field: string, label: string) {
  const item = singleFieldItem(el, field)
  const button = Array.from(item.querySelectorAll<HTMLButtonElement>('button')).find(
    (node) => (node.textContent || '').trim() === label,
  )
  if (!button) {
    throw new Error(`Option button "${label}" not found in field ${field}: ${item.textContent}`)
  }
  button.click()
  await flush()
}

describe('B-PageSvc real VamisEditor writeback, undo/redo and defaultValue safety', () => {
  it('writes all 31 page properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'page',
      id: 'page-write-1',
      title: '旧页面标题',
      subTitle: '旧副标题',
      remarkPlacement: 'top',
      toolbar: [{ type: 'tpl', tpl: '旧工具栏' }],
      aside: [{ type: 'tpl', tpl: '旧边栏' }],
      body: [{ type: 'tpl', tpl: '旧正文' }],
      data: { old: 1 },
      regions: ['body', 'header', 'toolbar', 'aside'],
      asideResizor: true,
      asideMinWidth: 120,
      asideMaxWidth: 300,
      asideSticky: true,
      asidePosition: 'left',
      mobileUI: false,
      useMobileUI: true,
      initFetch: true,
      initFetchOn: '${allowOld}',
      interval: 5000,
      silentPolling: false,
      stopAutoRefreshWhen: '${stopOld}',
      pullRefresh: { disabled: true },
      loadingConfig: { delay: 1 },
      css: { '.old-page': { color: 'red' } },
      cssVars: { '--old-page': '1px' },
      headerClassName: 'old-header',
      toolbarClassName: 'old-toolbar',
      bodyClassName: 'old-body',
      asideClassName: 'old-aside',
      name: 'oldPage',
      unknownPage: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownPageEnum: 'legacy-page-value',
      themeCss: { unknownPageTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-page': { padding: '1px' } },
      onEvent: { customPageEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-PAGE' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'properties')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['title', () => setInputValue(fieldInput(el, 'title'), '新页面标题'), '新页面标题'],
      ['subTitle', () => setInputValue(fieldInput(el, 'subTitle'), '新副标题'), '新副标题'],
      [
        'remark',
        async () => {
          const sw = singleFieldItem(el, 'remark').querySelector<HTMLInputElement>(
            '.vamis-switch input[type="checkbox"]',
          )
          if (!sw) throw new Error('remark switch missing')
          sw.click()
          await flush()
        },
        defaultRemarkValue(),
      ],
      ['remarkPlacement', () => chooseSelectOption(el, 'remarkPlacement', '下方'), 'bottom'],
      ['toolbar', () => writeJson(el, 'toolbar', [{ type: 'tpl', tpl: '新工具栏' }]), [{ type: 'tpl', tpl: '新工具栏' }]],
      ['aside', () => writeJson(el, 'aside', [{ type: 'tpl', tpl: '新边栏' }]), [{ type: 'tpl', tpl: '新边栏' }]],
      ['body', () => writeJson(el, 'body', [{ type: 'tpl', tpl: '新正文' }]), [{ type: 'tpl', tpl: '新正文' }]],
      ['data', () => writeJson(el, 'data', { next: 2 }), { next: 2 }],
      ['asideResizor', () => clickSwitch(el, 'asideResizor'), false],
      ['asideMinWidth', () => writeNumber(el, 'asideMinWidth', 220), 220],
      ['asideMaxWidth', () => writeNumber(el, 'asideMaxWidth', 420), 420],
      ['asideSticky', () => clickSwitch(el, 'asideSticky'), false],
      ['asidePosition', () => clickOptionButton(el, 'asidePosition', '右侧'), 'right'],
      ['mobileUI', () => clickSwitch(el, 'mobileUI'), true],
      ['useMobileUI', () => clickSwitch(el, 'useMobileUI'), false],
      ['initApi', () => setInputValue(fieldInput(el, 'initApi'), '/api/page-next'), '/api/page-next'],
      ['initFetch', () => clickSwitch(el, 'initFetch'), false],
      ['initFetchOn', () => setInputValue(fieldInput(el, 'initFetchOn'), '${allowNext}'), '${allowNext}'],
      ['interval', () => writeNumber(el, 'interval', 3000), 3000],
      ['silentPolling', () => clickSwitch(el, 'silentPolling'), true],
      [
        'stopAutoRefreshWhen',
        () => setInputValue(fieldInput(el, 'stopAutoRefreshWhen'), '${stopNext}'),
        '${stopNext}',
      ],
      [
        'pullRefresh',
        () => writeJson(el, 'pullRefresh', { disabled: false, contentText: { pullingText: '下拉刷新' } }),
        { disabled: false, contentText: { pullingText: '下拉刷新' } },
      ],
      ['loadingConfig', () => writeJson(el, 'loadingConfig', { delay: 300 }), { delay: 300 }],
      [
        'css',
        () => writeJson(el, 'css', { '.next-page': { color: 'blue' } }),
        { '.next-page': { color: 'blue' } },
      ],
      ['cssVars', () => writeJson(el, 'cssVars', { '--next-page': '2px' }), { '--next-page': '2px' }],
      ['headerClassName', () => setInputValue(fieldInput(el, 'headerClassName'), 'next-header'), 'next-header'],
      ['toolbarClassName', () => setInputValue(fieldInput(el, 'toolbarClassName'), 'next-toolbar'), 'next-toolbar'],
      ['bodyClassName', () => setInputValue(fieldInput(el, 'bodyClassName'), 'next-body'), 'next-body'],
      ['asideClassName', () => setInputValue(fieldInput(el, 'asideClassName'), 'next-aside'), 'next-aside'],
      ['name', () => setInputValue(fieldInput(el, 'name'), 'nextPage'), 'nextPage'],
      [
        'regions',
        async () => {
          const item = singleFieldItem(el, 'regions')
          const option = Array.from(item.querySelectorAll<HTMLElement>('.vamis-checkbox-option')).find(
            (node) => (node.textContent || '').includes('标题栏'),
          )
          const input = option?.querySelector<HTMLInputElement>('input[type="checkbox"]')
          if (!input) throw new Error('regions header checkbox missing')
          input.click()
          await flush()
        },
        ['body', 'toolbar', 'aside'],
      ],
    ]
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(m, field, run, expected, `page.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 180000)

  it('writes all 25 app properties with exact undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'app',
      id: 'app-write-1',
      brandName: 'Old App',
      logo: '/old-logo.svg',
      pages: [{ label: 'Old', url: '/old', schema: { type: 'page', body: 'Old' } }],
      data: { old: 1 },
      layout: 'side',
      viewport: true,
      sidebarWidth: 240,
      headerHeight: 48,
      collapsibleSidebar: false,
      sidebarFolded: false,
      brandPlacement: 'header',
      breadcrumbPlacement: 'main',
      asideDark: false,
      showBreadcrumb: true,
      showFullBreadcrumbPath: false,
      showBreadcrumbHomePath: true,
      appearance: { theme: 'cxd', dark: false, density: 'comfortable' },
      header: [{ type: 'tpl', tpl: 'old-header' }],
      asideHeader: [{ type: 'tpl', tpl: 'old-aside-header' }],
      asideBefore: [{ type: 'tpl', tpl: 'old-before' }],
      asideAfter: [{ type: 'tpl', tpl: 'old-after' }],
      asideFooter: [{ type: 'tpl', tpl: 'old-aside-footer' }],
      footer: [{ type: 'tpl', tpl: 'old-footer' }],
      name: 'oldApp',
      unknownApp: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownAppEnum: 'legacy-app-value',
      themeCss: { unknownAppTheme: { color: 'navy' } },
      onEvent: { customAppEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-APP' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'properties')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['brandName', () => setInputValue(fieldInput(el, 'brandName'), 'New App'), 'New App'],
      ['logo', () => setInputValue(fieldInput(el, 'logo'), '/new-logo.svg'), '/new-logo.svg'],
      [
        'pages',
        () => writeJson(el, 'pages', [{ label: 'New', url: '/new', schema: { type: 'page', body: 'New' } }]),
        [{ label: 'New', url: '/new', schema: { type: 'page', body: 'New' } }],
      ],
      ['api', () => setInputValue(fieldInput(el, 'api'), '/api/app-menu'), '/api/app-menu'],
      ['data', () => writeJson(el, 'data', { next: 2 }), { next: 2 }],
      ['layout', () => chooseSelectOption(el, 'layout', '顶栏'), 'top'],
      ['viewport', () => clickSwitch(el, 'viewport'), false],
      ['sidebarWidth', () => writeNumber(el, 'sidebarWidth', 320), 320],
      ['headerHeight', () => writeNumber(el, 'headerHeight', 60), 60],
      ['collapsibleSidebar', () => clickSwitch(el, 'collapsibleSidebar'), true],
      ['sidebarFolded', () => clickSwitch(el, 'sidebarFolded'), true],
      ['brandPlacement', () => chooseSelectOption(el, 'brandPlacement', '侧栏'), 'aside'],
      ['breadcrumbPlacement', () => chooseSelectOption(el, 'breadcrumbPlacement', '顶栏'), 'header'],
      ['asideDark', () => clickSwitch(el, 'asideDark'), true],
      ['showBreadcrumb', () => clickSwitch(el, 'showBreadcrumb'), false],
      ['showFullBreadcrumbPath', () => clickSwitch(el, 'showFullBreadcrumbPath'), true],
      ['showBreadcrumbHomePath', () => clickSwitch(el, 'showBreadcrumbHomePath'), false],
      [
        'appearance',
        () => writeJson(el, 'appearance', { theme: 'antd', dark: true, density: 'compact' }),
        { theme: 'antd', dark: true, density: 'compact' },
      ],
      ['header', () => writeJson(el, 'header', [{ type: 'tpl', tpl: 'new-header' }]), [{ type: 'tpl', tpl: 'new-header' }]],
      [
        'asideHeader',
        () => writeJson(el, 'asideHeader', [{ type: 'tpl', tpl: 'new-aside-header' }]),
        [{ type: 'tpl', tpl: 'new-aside-header' }],
      ],
      [
        'asideBefore',
        () => writeJson(el, 'asideBefore', [{ type: 'tpl', tpl: 'new-before' }]),
        [{ type: 'tpl', tpl: 'new-before' }],
      ],
      [
        'asideAfter',
        () => writeJson(el, 'asideAfter', [{ type: 'tpl', tpl: 'new-after' }]),
        [{ type: 'tpl', tpl: 'new-after' }],
      ],
      [
        'asideFooter',
        () => writeJson(el, 'asideFooter', [{ type: 'tpl', tpl: 'new-aside-footer' }]),
        [{ type: 'tpl', tpl: 'new-aside-footer' }],
      ],
      ['footer', () => writeJson(el, 'footer', [{ type: 'tpl', tpl: 'new-footer' }]), [{ type: 'tpl', tpl: 'new-footer' }]],
      ['name', () => setInputValue(fieldInput(el, 'name'), 'newApp'), 'newApp'],
    ]
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(m, field, run, expected, `app.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 180000)

  it('writes all 15 service properties with exact undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'service',
      id: 'service-write-1',
      api: '/api/old-service',
      schemaApi: '/api/old-schema',
      ws: { url: 'wss://example.invalid/old', responseKey: 'old' },
      initFetch: true,
      initFetchSchema: true,
      interval: 3000,
      silentPolling: false,
      stopAutoRefreshWhen: '${stopOld}',
      dataProvider: 'setData({ old: true })',
      messages: { fetchSuccess: 'old-success' },
      showErrorMsg: true,
      loadingConfig: { delay: 1 },
      data: { old: 1 },
      body: [{ type: 'tpl', tpl: 'Old' }],
      name: 'oldSvc',
      unknownService: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownServiceEnum: 'legacy-service-value',
      themeCss: { unknownServiceTheme: { color: 'navy' } },
      onEvent: { customServiceEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-SERVICE' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'properties')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['api', () => setInputValue(fieldInput(el, 'api'), '/api/new-service'), '/api/new-service'],
      ['schemaApi', () => setInputValue(fieldInput(el, 'schemaApi'), '/api/new-schema'), '/api/new-schema'],
      [
        'ws',
        () => writeJson(el, 'ws', { url: 'wss://example.invalid/new', responseKey: 'new' }),
        { url: 'wss://example.invalid/new', responseKey: 'new' },
      ],
      ['initFetch', () => clickSwitch(el, 'initFetch'), false],
      ['initFetchSchema', () => clickSwitch(el, 'initFetchSchema'), false],
      ['interval', () => writeNumber(el, 'interval', 5000), 5000],
      ['silentPolling', () => clickSwitch(el, 'silentPolling'), true],
      [
        'stopAutoRefreshWhen',
        () => setInputValue(fieldInput(el, 'stopAutoRefreshWhen'), '${stopNext}'),
        '${stopNext}',
      ],
      ['dataProvider', () => writeTextarea(el, 'dataProvider', 'setData({ next: true })'), 'setData({ next: true })'],
      [
        'messages',
        () => writeJson(el, 'messages', { fetchSuccess: 'new-success', fetchFailed: 'new-failed' }),
        { fetchSuccess: 'new-success', fetchFailed: 'new-failed' },
      ],
      ['showErrorMsg', () => clickSwitch(el, 'showErrorMsg'), false],
      ['loadingConfig', () => writeJson(el, 'loadingConfig', { delay: 400 }), { delay: 400 }],
      ['data', () => writeJson(el, 'data', { next: 2 }), { next: 2 }],
      ['body', () => writeJson(el, 'body', [{ type: 'tpl', tpl: 'New' }]), [{ type: 'tpl', tpl: 'New' }]],
      ['name', () => setInputValue(fieldInput(el, 'name'), 'newSvc'), 'newSvc'],
    ]
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(m, field, run, expected, `service.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 180000)

  it('does not write dynamic defaults, keeps object/array schema values as readonly cards and preserves unknown enums', async () => {
    for (const type of ['page', 'app', 'service'] as const) {
      const bare = await mountBl01Editor({ type })
      const m = bare.manager()
      expect(clone(cleanNodeSourceValue(m.schema)), `${type} bare`).toEqual({ type })
      expect(m.canUndo, `${type} bare canUndo`).toBe(false)
      await switchRightTab(bare.el, 'appearance')
      await switchRightTab(bare.el, 'properties')
      expect(clone(cleanNodeSourceValue(m.schema)), `${type} tabs`).toEqual({ type })
      expect(m.canUndo, `${type} tabs canUndo`).toBe(false)
    }

    const pageInitial: SchemaObject = {
      type: 'page',
      title: { type: 'tpl', tpl: '对象标题' },
      body: [{ type: 'tpl', tpl: '数组正文' }],
      asideMinWidth: 0,
      asidePosition: 'legacy-position',
    }
    const page = await mountBl01Editor(pageInitial)
    const pm = page.manager()
    expect(clone(cleanNodeSourceValue(pm.schema))).toEqual(clone(pageInitial))
    expect(pm.canUndo).toBe(false)
    expect(page.el.querySelector('[data-contract-readonly][data-field-name="title"]')).toBeTruthy()
    expect(page.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="body"] textarea')).toBeTruthy()
    expect(page.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="asidePosition"] [data-vamis-button-group]')).toBeTruthy()
    pm.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(pm.schema))).toEqual(clone(pageInitial))

    const appInitial: SchemaObject = {
      type: 'app',
      pages: { label: 'Single object pages', url: '/single' },
      brandName: false,
      layout: 'legacy-layout',
    }
    const app = await mountBl01Editor(appInitial)
    const am = app.manager()
    expect(clone(cleanNodeSourceValue(am.schema))).toEqual(clone(appInitial))
    expect(am.canUndo).toBe(false)
    expect(app.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="pages"] textarea')).toBeTruthy()
    expect(app.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="layout"] .vamis-select__input')).toBeTruthy()
    am.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(am.schema))).toEqual(clone(appInitial))

    const serviceInitial: SchemaObject = {
      type: 'service',
      body: [{ type: 'tpl', tpl: 'object body' }],
      dataProvider: { inited: 'setData({ from: "provider" })' },
      api: { url: '/api/object', method: 'post' },
    }
    const service = await mountBl01Editor(serviceInitial)
    const sm = service.manager()
    expect(clone(cleanNodeSourceValue(sm.schema))).toEqual(clone(serviceInitial))
    expect(sm.canUndo).toBe(false)
    expect(service.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="body"] textarea')).toBeTruthy()
    expect(service.el.querySelector('[data-contract-readonly][data-field-name="dataProvider"]')).toBeTruthy()
    sm.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(sm.schema))).toEqual(clone(serviceInitial))
  }, 180000)
})
