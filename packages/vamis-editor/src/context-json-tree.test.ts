// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import ContextJsonTree from './ContextJsonTree.vue'

let app: App | null = null
let host: HTMLElement | null = null

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
  document.body.innerHTML = ''
})

async function mountTree(data: unknown, collapsedDepth = 2) {
  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp({
    render: () => h(ContextJsonTree, { data, collapsedDepth }),
  })
  app.mount(host)
  await nextTick()
  return host
}

describe('ContextJsonTree', () => {
  it('collapses depth >= 2 by default, expands on square toggle click and stays read-only', async () => {
    const el = await mountTree({
      formVar: 'f-val',
      pageVar: 'p-val',
      deep: { a: { b: { c: 1 } } },
    })

    expect(el.querySelector('pre')).toBeNull()
    expect(el.querySelectorAll('input, textarea, [contenteditable="true"]').length).toBe(0)

    const keysBefore = Array.from(el.querySelectorAll('.vamis-json-tree-key')).map((n) => n.textContent)
    expect(keysBefore).toContain('formVar')
    expect(keysBefore).toContain('deep')
    expect(keysBefore).toContain('a')
    expect(keysBefore).not.toContain('b')
    expect(keysBefore).not.toContain('c')

    const collapsedToggle = el.querySelector<HTMLButtonElement>('.vamis-json-tree-toggle[aria-expanded="false"]')!
    expect(collapsedToggle).toBeTruthy()
    collapsedToggle.click()
    await nextTick()

    const keysAfterExpand = Array.from(el.querySelectorAll('.vamis-json-tree-key')).map((n) => n.textContent)
    expect(keysAfterExpand).toContain('b')
    expect(keysAfterExpand).not.toContain('c')

    const nestedToggle = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-json-tree-toggle[aria-expanded="false"]'))[0]!
    nestedToggle.click()
    await nextTick()
    const keysAfterDeepExpand = Array.from(el.querySelectorAll('.vamis-json-tree-key')).map((n) => n.textContent)
    expect(keysAfterDeepExpand).toContain('c')

    for (const btn of Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-json-tree-toggle[aria-expanded="true"]'))) {
      btn.click()
    }
    await nextTick()
    const keysCollapsedAgain = Array.from(el.querySelectorAll('.vamis-json-tree-key')).map((n) => n.textContent)
    expect(keysCollapsedAgain).not.toContain('c')

    const strNode = Array.from(el.querySelectorAll('.vamis-json-tree-value.is-string')).find((n) =>
      n.textContent?.includes('p-val'),
    )!
    strNode.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await nextTick()
    expect(el.querySelectorAll('input, textarea, [contenteditable="true"]').length).toBe(0)
  })
})
