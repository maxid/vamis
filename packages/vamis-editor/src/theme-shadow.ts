import type { TranslateFn } from '@maxid-open/vamis-core'
import { splitTopLevel } from './theme-color'
import { pxValue } from './theme-box-model'

export interface ShadowLayer {
  inset: boolean
  x: string
  y: string
  blur: string
  spread: string
  color: string
}

export function defaultShadowLayer(): ShadowLayer {
  return {
    inset: false,
    x: '0px',
    y: '8px',
    blur: '16px',
    spread: '0px',
    color: 'rgba(0, 0, 0, 0.15)',
  }
}

function splitLayerTokens(layer: string): string[] {
  const tokens: string[] = []
  let current = ''
  let depth = 0
  for (let i = 0; i < layer.length; i += 1) {
    const ch = layer[i]
    if (ch === '(') depth += 1
    if (ch === ')') depth = Math.max(0, depth - 1)
    if (/\s/.test(ch) && depth === 0) {
      if (current) {
        tokens.push(current)
        current = ''
      }
    } else {
      current += ch
    }
  }
  if (current) tokens.push(current)
  return tokens
}

function isLengthToken(token: string): boolean {
  return /^-?\d*\.?\d+(px|rem|em|%|vh|vw|pt)?$/i.test(token)
}

function isColorToken(token: string): boolean {
  return /^(#|rgba?\(|hsla?\(|oklch\(|var\()/i.test(token)
}

export function parseShadowValue(value?: unknown): ShadowLayer[] {
  if (typeof value !== 'string' || !value.trim() || value.trim() === 'none') return []
  const layers: ShadowLayer[] = []
  for (const rawLayer of splitTopLevel(value, ',')) {
    if (!rawLayer) continue
    let inset = false
    const lengths: string[] = []
    let color = ''
    for (const token of splitLayerTokens(rawLayer)) {
      if (token.toLowerCase() === 'inset') {
        inset = true
      } else if (isLengthToken(token)) {
        lengths.push(pxValue(token) || '0px')
      } else if (isColorToken(token)) {
        color = token
      } else if (!color && token) {
        color = token
      }
    }
    if (!lengths.length && !color && !inset) continue
    layers.push({
      inset,
      x: lengths[0] || '0px',
      y: lengths[1] || '0px',
      blur: lengths[2] || '0px',
      spread: lengths[3] || '0px',
      color: color || 'rgba(0, 0, 0, 0.15)',
    })
  }
  return layers
}

export function formatShadowValue(layers?: ShadowLayer[] | null): string | undefined {
  if (!layers || layers.length === 0) return undefined
  return layers
    .map((layer) => {
      const parts = [
        pxValue(layer.x) || '0px',
        pxValue(layer.y) || '0px',
        pxValue(layer.blur) || '0px',
        pxValue(layer.spread) || '0px',
        layer.color || 'rgba(0, 0, 0, 0.15)',
      ]
      return `${layer.inset ? 'inset ' : ''}${parts.join(' ')}`
    })
    .join(', ')
}

export const SHADOW_PRESETS: Array<{ label: string; value: string; shadow?: string }> = [
  { label: '无阴影', value: 'none' },
  {
    label: '浅阴影',
    value: 'light',
    shadow: formatShadowValue([
      { inset: false, x: '0px', y: '2px', blur: '8px', spread: '0px', color: 'rgba(0, 0, 0, 0.12)' },
    ]),
  },
  {
    label: '中阴影',
    value: 'medium',
    shadow: formatShadowValue([defaultShadowLayer()]),
  },
  {
    label: '深阴影',
    value: 'strong',
    shadow: formatShadowValue([
      { inset: false, x: '0px', y: '12px', blur: '28px', spread: '0px', color: 'rgba(0, 0, 0, 0.2)' },
    ]),
  },
  { label: '自定义', value: 'custom' },
]

const SHADOW_LABEL_KEYS: Record<string, string> = {
  '无阴影': 'Editor.shadow.presetNone',
  '阴影sm': 'Editor.shadow.presetSm',
  '阴影': 'Editor.shadow.presetNormal',
  '阴影md': 'Editor.shadow.presetMd',
  '阴影lg': 'Editor.shadow.presetLg',
  '阴影xl': 'Editor.shadow.presetXl',
  '阴影2xl': 'Editor.shadow.preset2xl',
  '浅阴影': 'Editor.shadow.presetLight',
  '中阴影': 'Editor.shadow.presetMedium',
  '深阴影': 'Editor.shadow.presetStrong',
  '自定义': 'Editor.shadow.custom',
}

export function localizeShadowPresetLabel(label: string, translate: TranslateFn): string {
  const key = SHADOW_LABEL_KEYS[label]
  return key ? translate(key) : label
}

export function localizeShadowPresets(
  translate: TranslateFn,
): Array<{ label: string; value: string; shadow?: string }> {
  return SHADOW_PRESETS.map((item) => ({ ...item, label: localizeShadowPresetLabel(item.label, translate) }))
}
