export function orderLikePaletteGroups<T extends { name?: string; tags?: string | string[] }>(
  items: T[],
  groupsMeta: Array<{ title: string; items: Array<{ label: string }> }>,
  scope: 'base' | 'custom',
): T[] {
  if (scope === 'custom') return [...items]

  const rankByKey = new Map<string, number>()
  let rank = 0
  for (const group of groupsMeta) {
    for (const item of group.items) {
      const key = `${group.title}::${item.label}`
      if (!rankByKey.has(key)) rankByKey.set(key, rank)
      rank++
    }
  }
  const fallbackRank = rank

  return items
    .map((item, index) => {
      const tags = Array.isArray(item.tags) ? item.tags : item.tags ? [item.tags] : []
      const firstTag = tags[0] ? String(tags[0]).trim() : ''
      const key = `${firstTag}::${item.name ?? ''}`
      return { item, index, rank: rankByKey.get(key) ?? fallbackRank }
    })
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.item)
}

export interface DrawerGroupOptions {
  preferTag?: string
}

function normalizeDrawerTags(tags?: string | string[]): string[] {
  const raw = Array.isArray(tags) ? tags : tags ? [tags] : []
  const list = raw.map((tag) => String(tag).trim()).filter(Boolean)
  return list.length ? Array.from(new Set(list)) : ['自定义']
}

export function buildDrawerGroups<T extends { id?: string; name?: string; tags?: string | string[] }>(
  items: T[],
  groupsMeta: Array<{ title: string; items: Array<{ label: string }> }>,
  scope: 'base' | 'custom',
  options?: DrawerGroupOptions,
): Array<{ title: string; items: T[]; prefer?: boolean }> {
  const ordered = orderLikePaletteGroups(items, groupsMeta, scope)
  const buckets = new Map<string, T[]>()
  for (const item of ordered) {
    for (const tag of normalizeDrawerTags(item.tags)) {
      if (!buckets.has(tag)) buckets.set(tag, [])
      const bucket = buckets.get(tag)!
      if (!bucket.includes(item)) bucket.push(item)
    }
  }

  const groups: Array<{ title: string; items: T[]; prefer?: boolean }> = Array.from(
    buckets,
    ([title, groupItems]) => ({ title, items: groupItems }),
  )

  if (scope === 'base') {
    const metaRank = new Map<string, number>()
    groupsMeta.forEach((group, index) => {
      if (!metaRank.has(group.title)) metaRank.set(group.title, index)
    })
    groups.sort(
      (a, b) => (metaRank.get(a.title) ?? Number.MAX_SAFE_INTEGER) - (metaRank.get(b.title) ?? Number.MAX_SAFE_INTEGER),
    )
  }

  const preferTag = options?.preferTag?.trim()
  if (!preferTag) return groups

  const matchIndex = groups.findIndex((group) => group.title === preferTag)
  if (matchIndex >= 0) {
    const [matched] = groups.splice(matchIndex, 1)
    return [{ ...matched, prefer: true }, ...groups]
  }

  const preferItems: T[] = []
  for (const item of ordered) {
    if ((normalizeDrawerTags(item.tags).includes(preferTag) || item.name === preferTag) && !preferItems.includes(item)) {
      preferItems.push(item)
    }
  }
  return preferItems.length ? [{ title: preferTag, items: preferItems, prefer: true }, ...groups] : groups
}
