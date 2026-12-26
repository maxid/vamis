import { describe, expect, it } from 'vitest'
import {
  ACTION_CONTRACT,
  ACTION_EVENT_LOCALES,
  getComponentContract,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { panelBodyForType } from './panels'
import { resolveEditorProperties } from './property-contract'

export const EXPECTED_NEW_AUTO_FIELDS = [
  { name: 'primary', valueType: 'boolean' },
  { name: 'active', valueType: 'boolean' },
  { name: 'activeClassName', valueType: 'string' },
  { name: 'countDown', valueType: 'number' },
  { name: 'countDownTpl', valueType: 'string' },
  { name: 'hotKey', valueType: 'string' },
  { name: 'loading', valueType: 'boolean' },
  { name: 'loadingOn', valueType: 'string' },
  { name: 'redirect', valueType: 'string' },
  { name: 'downloadFileName', valueType: 'string' },
  { name: 'fileName', valueType: 'string' },
  { name: 'blank', valueType: 'boolean' },
  { name: 'copyFormat', valueType: 'string' },
  { name: 'title', valueType: 'string' },
  { name: 'iconOnly', valueType: 'boolean' },
  { name: 'tooltipRootClose', valueType: 'boolean' },
  { name: 'vendor', valueType: 'string' },
  { name: 'popOverContainerSelector', valueType: 'string' },
] as const

function allNodes(nodes: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(nodes)) return []
  return (nodes as Array<Record<string, unknown>>).flatMap((node) => [
    node,
    ...allNodes(node.body),
    ...((node.tabs as Array<Record<string, unknown>> | undefined) || []).flatMap((tab) => allNodes(tab.body)),
  ])
}

describe('P-ACT remaining auto Action properties contract and auto collection', () => {
  it('declares 18 lossless top-level auto fields without dynamic/false defaults and with complete zh/en labels', () => {
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])
    expect(getComponentContract('action').status).toBe('found')
    const byName = new Map((ACTION_CONTRACT.properties || []).map((p) => [p.name, p]))
    for (const expected of EXPECTED_NEW_AUTO_FIELDS) {
      const prop = byName.get(expected.name)
      expect(prop, expected.name).toBeTruthy()
      expect(prop).toMatchObject({
        labelKey: `Action.property.${expected.name}`,
        valueType: expected.valueType,
        edit: 'auto',
      })
      expect(prop?.defaultValue).toBeUndefined()
      expect(ACTION_EVENT_LOCALES['zh-CN'][prop!.labelKey]).toBeTruthy()
      expect(ACTION_EVENT_LOCALES['en-US'][prop!.labelKey]).toBeTruthy()
      expect(ACTION_EVENT_LOCALES['zh-CN'][prop!.labelKey]).not.toBe(ACTION_EVENT_LOCALES['en-US'][prop!.labelKey])
    }
  })

  it('auto-collects unreferenced auto fields once in contract order into other-properties with expected control types and localized labels', () => {
    const resolved = resolveEditorProperties({ type: 'action' })
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.source).toBe('contract')

    const body = panelBodyForType('button')!
    const tabs = (body.find((n) => n.type === 'tabs')!.tabs) as Array<{ __editorId: string; body: unknown[] }>
    const propsTab = tabs.find((t) => t.__editorId === 'properties')!
    const otherGroups = (propsTab.body as Array<{ __editorId?: string }>).filter((n) => n.__editorId === 'other-properties')
    expect(otherGroups).toHaveLength(1)
    const otherBody = (otherGroups[0] as { body: Array<{ name?: string; type: string }> }).body
    const autoNodes = otherBody.filter((n) => typeof n.name === 'string')
    const newAutoNames = EXPECTED_NEW_AUTO_FIELDS.map((f) => f.name)
    for (const name of newAutoNames) {
      expect(autoNodes.filter((n) => n.name === name), `auto ${name}`).toHaveLength(1)
      const node = autoNodes.find((n) => n.name === name)!
      if (EXPECTED_NEW_AUTO_FIELDS.find((f) => f.name === name)!.valueType === 'boolean') {
        expect(node.type).toBe('switch')
      } else if (name === 'countDown') {
        expect(node.type).toBe('input-number')
      } else {
        expect(node.type).toBe('input-text')
      }
    }
    const expectedNewOrder = EXPECTED_NEW_AUTO_FIELDS.map((f) => f.name)
    const actualNewOrder = autoNodes.map((n) => n.name).filter((name) => newAutoNames.includes(name as never))
    expect(actualNewOrder).toEqual(expectedNewOrder)
    expect(allNodes(body).filter((n) => n.name === 'countDown')).toHaveLength(1)
  })
})