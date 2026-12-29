const FORBIDDEN_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'LINK',
  'META',
  'BASE',
  'FORM',
])

/** 静态富文本展示的轻量 XSS 过滤（移除脚本/嵌入标签、事件属性与 javascript: 协议）。 */
export function sanitizeRichHtml(input: string): string {
  const raw = String(input ?? '')
  if (!raw) return ''
  if (typeof document === 'undefined') {
    return raw
      .replace(/<\s*(script|style|iframe|object|embed|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s(href|src)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '')
  }
  const box = document.createElement('div')
  box.innerHTML = raw
  const elements = Array.from(box.querySelectorAll('*'))
  for (const el of elements) {
    if (!el.parentNode) continue
    if (FORBIDDEN_TAGS.has(el.tagName)) {
      el.remove()
      continue
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on') || name === 'srcdoc') {
        el.removeAttribute(attr.name)
        continue
      }
      if (name === 'href' || name === 'src' || name === 'xlink:href') {
        const value = String(attr.value || '').trim().toLowerCase()
        if (value.startsWith('javascript:')) el.removeAttribute(attr.name)
      }
    }
  }
  return box.innerHTML
}
