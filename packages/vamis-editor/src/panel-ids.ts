export function stablePanelGroupId(title: string, seed = ''): string {
  const input = `${title}\u0000${seed}`
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `grp-${hash.toString(36)}`
}

export function panelGroupEditorId(title: string, explicitId?: string): string {
  if (explicitId) return explicitId
  const commonIds: Record<string, string> = { '基本': 'basic', '状态': 'state', '校验': 'validation' }
  if (commonIds[title]) return commonIds[title]
  return stablePanelGroupId(title)
}
