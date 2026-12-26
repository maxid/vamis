import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
  type ComponentContract,
} from '@maxid-open/vamis/contracts'
import { ACTION_CONTRACT, ACTION_EVENT_LOCALES } from '@maxid-open/vamis/contracts'
import {
  buildPanelBody,
  hasDedicatedPanel,
  legacyFieldsForPanel,
} from './panel-metadata'
import {
  composePropertyContractPanel,
  resolveEditorProperties,
} from './property-contract'
import {
  composeStyleContractPanel,
  resolveEditorStyles,
} from './style-contract'
import {
  eventsForType,
  resolveEditorEvents,
} from './event-actions'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'
import { evaluateContractDrift } from '../../../scripts/component-contract-drift.mjs'

registerRenderer({ type: 'action', name: 'Action', component: { name: 'DriftGuardActionStub' } })
registerRenderer({ type: 'button', name: 'Button', component: { name: 'DriftGuardButtonStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    out.push(item as SchemaObject)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

function propertiesTabBodyOf(body: SchemaObject[]): SchemaObject[] {
  const tabsRoot = body.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))
  if (!tabsRoot) return body
  const tabs = tabsRoot.tabs as SchemaObject[]
  const propsTab = tabs.find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))
  return (propsTab?.body as SchemaObject[]) || []
}

function withExtraPropertyField(body: SchemaObject[], field: SchemaObject): SchemaObject[] {
  const copy = structuredClone(body)
  const tabRoot = copy.find((n: SchemaObject) => n.type === 'tabs')
  const tab = (tabRoot?.tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')
  const tabBody = tab?.body as SchemaObject[]
  tabBody.push(field)
  return copy
}

function buildPanelSnapshot(type: string) {
  const rawBody = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false }) || []
  const resolvedProps = resolveEditorProperties({ type })
  const propCompose = composePropertyContractPanel(rawBody, resolvedProps.properties, {
    type,
    autoCollect: true,
    enabled: resolvedProps.source === 'contract' || resolvedProps.source === 'host',
    strict: false,
  })
  const resolvedStyles = resolveEditorStyles({ type })
  const styleCompose = composeStyleContractPanel(propCompose.body, resolvedStyles.styles, {
    type,
    autoCollect: true,
    enabled: resolvedStyles.source === 'contract' || resolvedStyles.source === 'host',
    strict: false,
  })
  const buildBody = buildPanelBody(type) || []
  const manager = new EditorManager({ autoFocus: true }, { type, label: 'GuardProbe' })
  manager.buildPanels()
  const managerBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
  manager.getPluginEvents(type)

  return {
    type,
    rawBody,
    buildBody,
    buildError: undefined,
    propertyDiagnostics: propCompose.diagnostics,
    styleDiagnostics: styleCompose.diagnostics,
    styleConsumed: styleCompose.consumed,
    managerError: undefined,
    managerBody,
    managerPropertyDiagnostics: manager.getPropertyContractDiagnostics(),
    managerStyleDiagnostics: manager.getStyleContractDiagnostics(),
    managerEventDiagnostics: manager.getEventContractDiagnostics(),
    legacyFieldKeys: (legacyFieldsForPanel(type) || []).map((f) => f.key),
    typePropKeys: (typeProps[type] || []).map((f) => f.key),
    fieldsForTypeKeys: fieldsForType(type).map((f) => f.key),
  }
}

function buildRealCanonicalEntry() {
  const types = ['action', 'button']
  const lookupsByType: Record<string, ReturnType<typeof getComponentContract>> = {}
  for (const t of types) lookupsByType[t] = getComponentContract(t)
  const localeLookup = getComponentContractLocales('action')
  const panels = types.filter((t) => hasDedicatedPanel(t)).map(buildPanelSnapshot)
  const events = types.map((t) => {
    const resolved = resolveEditorEvents({ type: t, includeGeneric: true })
    const m = new EditorManager({ autoFocus: true }, { type: t, label: 'EventProbe' })
    return {
      type: t,
      source: resolved.source,
      eventNames: (resolved.events || []).map((e) => e.eventName),
      eventOptionNames: eventsForType(t).map((o) => o.name),
      managerEvents: m.getPluginEvents(t)?.map((e) => e.eventName),
    }
  })
  return {
    canonicalType: 'action',
    contract: ACTION_CONTRACT as ComponentContract,
    contractLookup: getComponentContract('action'),
    indexTypes: types,
    lookupsByType,
    localeStatus: localeLookup.status,
    localeDiagnostics: validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES),
    runtimeStyles: {
      files: ['Action.vue'],
      calls: 1,
      keys: ['className', 'iconClassName'],
      unresolved: false,
      canDetermine: true,
    },
    panels,
    events,
  }
}

function cloneInput<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function makeInput() {
  return { canonicals: [cloneInput(buildRealCanonicalEntry())] }
}

describe('G3 generic contract drift guard evaluator on real Action baseline', () => {
  it('accepts the current migrated Action/button canonical baseline with no errors and no pending false positives', () => {
    const result = evaluateContractDrift(makeInput())
    expect(result.errors).toEqual([])
    expect(result.pending).toEqual([])
    expect(result.stats.canonicalCount).toBe(1)
    expect(result.stats.panelTypeCount).toBe(2)
    expect(result.stats.propertyCount).toBe(48)
    expect(result.stats.styleCount).toBe(2)
    expect(result.stats.eventCount).toBe(3)
  })

  it('fails on a missing en-US locale key via real validateComponentContractLocales diagnostics', () => {
    const input = makeInput()
    const en = structuredClone(ACTION_EVENT_LOCALES['en-US'])
    delete en['Action.runtime.failed']
    delete en['Action.property.label']
    const packs = { 'zh-CN': ACTION_EVENT_LOCALES['zh-CN'], 'en-US': en }
    input.canonicals[0].localeDiagnostics = validateComponentContractLocales(ACTION_CONTRACT, packs)

    const result = evaluateContractDrift(input)
    expect(result.errors.some((e) => e.includes('[contract.locale]') && e.includes('Action.runtime.failed'))).toBe(true)
    expect(result.errors.some((e) => e.includes('Action.property.label'))).toBe(true)
  })

  it('fails on canonical/alias index conflict or missing alias resolution', () => {
    const input = makeInput()
    input.canonicals[0].lookupsByType.button = {
      status: 'unsupported',
      requestedType: 'button',
      diagnostics: [{ type: 'button', path: 'contract.index.button', reason: 'Conflicting component contract entries claim key button' }],
    }
    const result = evaluateContractDrift(input)
    expect(result.errors.some((e) => e.includes('[contract.index]') && e.includes('button'))).toBe(true)
  })

  it('fails on duplicate auto property fields in composed or Manager panel bodies and in duplicate panel field counts', () => {
    for (const which of ['buildBody', 'managerBody'] as const) {
      const input = makeInput()
      const target = input.canonicals[0].panels[0]
      target[which] = withExtraPropertyField(target[which], { type: 'input-text', name: 'label', label: '重复 label 字段' })
      const result = evaluateContractDrift(input)
      expect(result.errors.some((e) => e.includes('[panel.property.duplicate]') && e.includes('"label"')), `${which} duplicate`).toBe(true)
    }
  })

  it('fails on duplicate or missing contract-style references through compose and Manager diagnostics', () => {
    const dupInput = makeInput()
    const panel = dupInput.canonicals[0].panels[0]
    panel.rawBody = withExtraStyleRef(panel.rawBody, 'className')
    const recomposed = composeStyleContractPanel(panel.rawBody, ACTION_CONTRACT.styles!, { type: 'action', strict: false })
    panel.styleDiagnostics = recomposed.diagnostics
    const dupResult = evaluateContractDrift(dupInput)
    expect(dupResult.errors.some((e) => e.includes('[panel.style.ref]') && e.includes('Duplicate contract style reference'))).toBe(true)

    const missingInput = makeInput()
    const mPanel = missingInput.canonicals[0].panels[0]
    mPanel.rawBody = replaceFirstStyleRef(mPanel.rawBody, 'missingRegionXyz')
    const mRecomposed = composeStyleContractPanel(mPanel.rawBody, ACTION_CONTRACT.styles!, { type: 'action', strict: false })
    mPanel.styleDiagnostics = mRecomposed.diagnostics
    mPanel.styleConsumed = mRecomposed.consumed
    const missingResult = evaluateContractDrift(missingInput)
    expect(missingResult.errors.some((e) => e.includes('[panel.style.ref]') && e.includes('missingRegionXyz'))).toBe(true)

    const mgrInput = makeInput()
    mgrInput.canonicals[0].panels[0].managerStyleDiagnostics = [
      { type: 'action', path: 'panel.contract-style.missing', reason: 'Missing or unsupported contract style reference "missing"' },
    ]
    expect(evaluateContractDrift(mgrInput).errors.some((e) => e.includes('[manager.style.diagnostics]') && e.includes('missing'))).toBe(true)
  })

  it('fails with clear error when contract-style points to a runtime-unmounted className, and lists undetermined host/shared mounts as pending only', () => {
    const badInput = makeInput()
    const ghostStyle = { ...badInput.canonicals[0].contract.styles![0], className: 'ghostUnmountedRegion' }
    badInput.canonicals[0].contract = { ...badInput.canonicals[0].contract, styles: [ghostStyle] }
    const badResult = evaluateContractDrift(badInput)
    expect(badResult.errors.some((e) => e.includes('[style.runtime.mount]') && e.includes('ghostUnmountedRegion') && e.includes('className'))).toBe(true)

    const hostInput = makeInput()
    hostInput.canonicals[0].runtimeStyles.canDetermine = false
    const hostResult = evaluateContractDrift(hostInput)
    expect(hostResult.errors.filter((e) => e.includes('[style.runtime.mount]'))).toEqual([])
    expect(hostResult.pending.some((p) => p.includes('className') && p.includes('待核'))).toBe(true)
  })

  it('fails when events fall back to legacy/generic, duplicate or gain extra legacy menu options, or drift from Manager events', () => {
    const legacyInput = makeInput()
    legacyInput.canonicals[0].events[1].source = 'legacy'
    expect(evaluateContractDrift(legacyInput).errors.some((e) => e.includes('[event.source]') && e.includes('button') && e.includes('legacy'))).toBe(true)

    const genericInput = makeInput()
    genericInput.canonicals[0].events[0].source = 'generic'
    expect(evaluateContractDrift(genericInput).errors.some((e) => e.includes('[event.source]') && e.includes('generic'))).toBe(true)

    const extraMenuInput = makeInput()
    extraMenuInput.canonicals[0].events[0].eventOptionNames.push('legacyOnlyEvent')
    expect(evaluateContractDrift(extraMenuInput).errors.some((e) => e.includes('[event.options]') && e.includes('legacyOnlyEvent'))).toBe(true)

    const dupOptionInput = makeInput()
    dupOptionInput.canonicals[0].events[0].eventOptionNames.push('click')
    expect(evaluateContractDrift(dupOptionInput).errors.some((e) => e.includes('[event.duplicate]') && e.includes('click'))).toBe(true)

    const managerDriftInput = makeInput()
    managerDriftInput.canonicals[0].events[0].managerEvents = ['click', 'legacyExtra']
    expect(evaluateContractDrift(managerDriftInput).errors.some((e) => e.includes('[event.manager]') && e.includes('legacyExtra'))).toBe(true)
  })

  it('checks internal uniqueness of actions (not enforced by validateContract), properties, events and styles', () => {
    const input = makeInput()
    input.canonicals[0].contract = {
      ...input.canonicals[0].contract,
      actions: [
        { actionType: 'dupAction', actionLabel: 'A' },
        { actionType: 'dupAction', actionLabel: 'B' },
      ],
    }
    expect(evaluateContractDrift(input).errors.some((e) => e.includes('[contract.duplicate]') && e.includes('dupAction'))).toBe(true)

    const propInput = makeInput()
    propInput.canonicals[0].contract = {
      ...propInput.canonicals[0].contract,
      properties: [
        ...propInput.canonicals[0].contract.properties!,
        { ...propInput.canonicals[0].contract.properties![0] },
      ],
    }
    expect(evaluateContractDrift(propInput).errors.some((e) => e.includes('[contract.duplicate]') && e.includes(`"${propInput.canonicals[0].contract.properties![0].name}"`))).toBe(true)
  })
})

function withExtraStyleRef(rawBody: SchemaObject[], className: string): SchemaObject[] {
  const copy = structuredClone(rawBody)
  const all = allNodes(copy)
  const ref = all.find((n) => n.type === 'contract-style' && n.className === className)
  expect(ref).toBeTruthy()
  const group = all.find((n) => n.type === 'collapse' && n.title === '基本') || (copy[0] as SchemaObject)
  const groupBody = group.body as SchemaObject[]
  groupBody.push(structuredClone(ref!))
  return copy
}

function replaceFirstStyleRef(rawBody: SchemaObject[], className: string): SchemaObject[] {
  const copy = structuredClone(rawBody)
  const ref = allNodes(copy).find((n) => n.type === 'contract-style')
  expect(ref).toBeTruthy()
  ref!.className = className
  return copy
}

const repoRoot = path.resolve(__dirname, '../../..')
const planRel = 'docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md'
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vamis-contract-drift-test-'))

afterAll(() => {
  fs.rmSync(tempDir, { recursive: true, force: true })
})

describe('component-contract-plan --check CLI integration with drift guard', () => {
  it('passes on the real workspace with drift guard summary and exits 1 on a drifted temporary plan copy without touching repo sources', () => {
    const clean = spawnSync(process.execPath, ['scripts/component-contract-plan.mjs', '--check'], {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 60000,
    })
    expect(clean.status, clean.stderr || clean.stdout).toBe(0)
    expect(clean.stdout).toContain('漂移守卫')

    const tmpPlan = path.join(tempDir, 'drifted-plan.md')
    const realText = fs.readFileSync(path.join(repoRoot, planRel), 'utf8')
    const drifted = realText.replace('契P4(block/label/level/size)', '契P5(drifted)')
    expect(drifted).not.toBe(realText)
    fs.writeFileSync(tmpPlan, drifted, 'utf8')

    const bad = spawnSync(process.execPath, ['scripts/component-contract-plan.mjs', '--check', '--out', tmpPlan], {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 60000,
    })
    expect(bad.status).toBe(1)
    expect(`${bad.stderr}${bad.stdout}`).toContain('--check 未通过')
  }, 90000)
})
