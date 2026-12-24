const iconModules = import.meta.glob('./icons/**/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function normalizeKey(icon: string): string {
  return icon.trim().replace(/^\.\/icons\//, '').replace(/^\//, '').replace(/\.svg$/, '')
}

export function resolveRendererIconSvg(icon?: string, svg?: string): string {
  if (svg && svg.trim().startsWith('<svg')) {
    return sanitizeSvg(svg)
  }
  if (!icon || icon.includes('<')) return ''
  const key = normalizeKey(icon)
  const candidates = [key]
  if (key.endsWith('-plugin')) candidates.push(key.slice(0, -'-plugin'.length))

  for (const candidate of candidates) {
    const raw = iconModules[`./icons/${candidate}.svg`]
    if (!raw) continue
    const content = candidate.startsWith('toolbar/')
      ? raw.replace(/fill="#(?:[fF]{3}|[fF]{6})"/g, 'fill="currentColor"')
      : raw
    return sanitizeSvg(content)
  }
  return ''
}

function sanitizeSvg(svg: string): string {
  return svg
    .replace(/<\s*(script|iframe|object|embed|foreignObject)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|foreignObject)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*(["'])\s*javascript:[\s\S]*?\1/gi, '')
}
