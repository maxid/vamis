import { isUnsafeCss } from '@maxid-open/vamis-core'
import { splitTopLevel } from './theme-color'

function plainRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

/** 旧 JSON 对象 css（{selector:{prop:val}}）转标准 CSS 文本供 Monaco 展示。 */
export function objectToCssString(obj: Record<string, unknown>): string {
  const blocks: string[] = []
  for (const [selector, decl] of Object.entries(obj)) {
    if (selector === '$$id' || isUnsafeCss(selector)) continue
    const rec = plainRecord(decl)
    if (!rec) continue
    const lines: string[] = []
    for (const [prop, raw] of Object.entries(rec)) {
      if (isUnsafeCss(prop) || isUnsafeCss(String(raw))) continue
      const nested = plainRecord(raw)
      if (nested) {
        const inner = Object.entries(nested)
          .filter(([p, v]) => !isUnsafeCss(p) && !isUnsafeCss(String(v)) && v != null)
          .map(([p, v]) => `  ${p}: ${String(v)};`)
          .join('\n')
        if (inner) lines.push(`  ${prop} {\n${inner}\n  }`)
      } else if (raw != null && raw !== '' && !String(raw).includes(';')) {
        lines.push(`  ${prop}: ${String(raw)};`)
      }
    }
    if (lines.length) blocks.push(`${selector} {\n${lines.join('\n')}\n}`)
  }
  return blocks.join('\n\n')
}

export function cssEditorText(value: unknown): string {
  if (typeof value === 'string') return value
  if (plainRecord(value)) return objectToCssString(plainRecord(value)!)
  return ''
}

function findColonOutsideParens(text: string): number {
  let depth = 0
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === '(') depth += 1
    else if (ch === ')') depth = Math.max(0, depth - 1)
    else if (ch === ':' && depth === 0) return i
  }
  return -1
}

/** 把一段声明文本解析为安全 { prop: value }；遇到危险片段返回 undefined。 */
export function parseCssDeclarations(text: string): Record<string, string> | undefined {
  if (typeof text !== 'string' || isUnsafeCss(text)) return undefined
  const withoutComments = text.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: Record<string, string> = {}
  for (const part of splitTopLevel(withoutComments, ';')) {
    const piece = part.trim()
    if (!piece) continue
    const colon = findColonOutsideParens(piece)
    if (colon <= 0) return undefined
    const prop = piece.slice(0, colon).trim()
    const value = piece.slice(colon + 1).trim()
    if (!prop || !value || !/^(?:--[A-Za-z0-9_-]+|[A-Za-z-]+)$/.test(prop)) return undefined
    if (value.includes('{') || value.includes('}') || isUnsafeCss(value)) return undefined
    out[prop] = value
  }
  return out
}

/** wrapperCustomStyle 模式：按单个 selector 合并回已有对象，保留其它 selector 块。 */
export function buildWrapperCustomStylePatch(
  current: unknown,
  selector: string,
  declarationsText: string,
): Record<string, unknown> | undefined {
  const cleanSelector = selector.trim() || 'root'
  if (isUnsafeCss(cleanSelector)) return undefined
  const parsed = parseCssDeclarations(declarationsText)
  if (!parsed) return undefined
  const base = plainRecord(current) ? { ...plainRecord(current)! } : {}
  if (Object.keys(parsed).length === 0) delete base[cleanSelector]
  else base[cleanSelector] = parsed
  return base
}

export function wrapperSelectorText(wrapper: unknown, selector: string): string {
  const rec = plainRecord(wrapper)
  const block = rec ? plainRecord(rec[selector.trim() || 'root']) : undefined
  if (!block) return ''
  return Object.entries(block)
    .filter(([k]) => k !== '$$id')
    .map(([k, v]) => `${k}: ${String(v)};`)
    .join('\n')
}

/** Page 带选择器输入框：选择器非空且编辑器只写声明时包装成标准规则。 */
export function wrapSelectorCss(selector: string, text: string): string {
  const clean = selector.trim()
  if (!clean || text.includes('{')) return text
  return `${clean} {\n${text}\n}`
}
