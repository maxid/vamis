// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const PAGE_EVENTS = ['init', 'inited', 'pullRefresh', 'click', 'mouseenter', 'mouseleave']
const APP_EVENTS = ['init', 'click', 'mouseenter', 'mouseleave']
const SERVICE_EVENTS = ['init', 'fetchInited', 'fetchSchemaInited', 'click', 'mouseenter', 'mouseleave']

describe('B-PageSvc A/B and B->A->B fidelity', () => {
  it('page upgrades initFetchOn and pullRefresh only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'page',
      id: 'page-roundtrip-1',
      title: '旧页面',
      regions: ['body', 'toolbar', 'aside', 'header'],
      body: [{ type: 'tpl', tpl: '旧正文' }],
      initFetchOn: '${allowOld}',
      initFetch: true,
      headerClassName: 'old-header',
      unknownPage: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownPageEnum: 'legacy-page-value',
      themeCss: { unknownPageTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-page': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customPageEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-PAGE' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'page',
      initial,
      filter: { excludeProps: ['initFetchOn'], excludeEvents: ['pullRefresh'] },
      bEventNames: PAGE_EVENTS,
      bOnlyPropName: 'initFetchOn',
      bOnlyEventName: 'pullRefresh',
      bWrite: { kind: 'input', name: 'initFetchOn', value: '${allowNext}', expectValue: '${allowNext}' },
      aWrite: { kind: 'input', name: 'headerClassName', value: 'a-header', expectValue: 'a-header' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-page')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(31)
    expect(res.aPropNames).not.toContain('initFetchOn')
    expect(res.aEvents).not.toContain('pullRefresh')
    expect(res.b1Events).toEqual(PAGE_EVENTS)
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect(res.b1StyleNames).toEqual([
      'baseControlClassName',
      'bodyControlClassName',
      'headerControlClassName',
      'titleControlClassName',
      'toolbarControlClassName',
      'asideControlClassName',
    ])
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('page').status).toBe('found')
  }, 120000)

  it('app upgrades showFullBreadcrumbPath and mouseleave only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'app',
      id: 'app-roundtrip-1',
      brandName: 'Old App',
      pages: [{ label: 'Home', url: '/', schema: { type: 'page', body: 'Home' } }],
      layout: 'side',
      showFullBreadcrumbPath: false,
      showBreadcrumb: true,
      unknownApp: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownAppEnum: 'legacy-app-value',
      themeCss: { unknownAppTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-app': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customAppEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-APP' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'app',
      initial,
      filter: { excludeProps: ['showFullBreadcrumbPath'], excludeEvents: ['mouseleave'] },
      bEventNames: APP_EVENTS,
      bOnlyPropName: 'showFullBreadcrumbPath',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'switch', name: 'showFullBreadcrumbPath', expectValue: true },
      aWrite: { kind: 'input', name: 'brandName', value: 'A App', expectValue: 'A App' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] [data-vamis-app]')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(25)
    expect(res.aPropNames).not.toContain('showFullBreadcrumbPath')
    expect(res.aEvents).not.toContain('mouseleave')
    expect(res.b1Events).toEqual(APP_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('app').status).toBe('found')
  }, 120000)

  it('service upgrades silentPolling and fetchSchemaInited only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'service',
      id: 'service-roundtrip-1',
      name: 'oldSvc',
      body: [{ type: 'tpl', tpl: '旧服务内容' }],
      silentPolling: false,
      initFetch: true,
      data: { old: 1 },
      unknownService: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownServiceEnum: 'legacy-service-value',
      themeCss: { unknownServiceTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-service': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customServiceEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-SERVICE' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'service',
      initial,
      filter: { excludeProps: ['silentPolling'], excludeEvents: ['fetchSchemaInited'] },
      bEventNames: SERVICE_EVENTS,
      bOnlyPropName: 'silentPolling',
      bOnlyEventName: 'fetchSchemaInited',
      bWrite: { kind: 'switch', name: 'silentPolling', expectValue: true },
      aWrite: { kind: 'input', name: 'name', value: 'aSvc', expectValue: 'aSvc' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] [data-vamis-service]')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(15)
    expect(res.aPropNames).not.toContain('silentPolling')
    expect(res.aEvents).not.toContain('fetchSchemaInited')
    expect(res.b1Events).toEqual(SERVICE_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('service').status).toBe('found')
  }, 120000)
})
