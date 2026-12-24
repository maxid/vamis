/**
 * 作者 schema 的 icon 字段共用解析：内联 SVG / URL / FA / iconfont，
 * 以及 Amis 6.13.0 `amis-ui` 的 registerIcon 表（`icon: success`、`icon: plus` …）。
 * 组件表在 `@maxid-open/vamis-ui`（唯一 SVG 资产处），映射键在 `@maxid-open/vamis-core`，这里只拼 HTML。
 */
import { iconRegisteredKey, resolveIcon, type ResolvedIcon } from '@maxid-open/vamis-core'
import { VAMIS_ICONS, type VamisIconName } from '@maxid-open/vamis-ui'

export type VamisResolvedIcon = ResolvedIcon & { registered?: true }

export function registeredIconSvg(name: string): string | undefined {
  const key = iconRegisteredKey(name) as VamisIconName | undefined
  if (!key) return undefined
  const icon = VAMIS_ICONS[key]
  if (!icon) return undefined
  return `<svg viewBox="${icon.viewBox}" xmlns="http://www.w3.org/2000/svg" class="icon icon-${name}" aria-hidden="true">${icon.body}</svg>`
}

/** 命名图标先查 registerIcon 表，其余沿用 core `resolveIcon`（vendor / URL / 内联 SVG）。 */
export function resolveVamisIcon(
  icon: unknown,
  options: { vendor?: string } = {},
): VamisResolvedIcon {
  if (typeof icon === 'string') {
    const name = icon.trim()
    if (name && !name.startsWith('<svg') && !name.includes('.') && !/\s/.test(name)) {
      const svg = registeredIconSvg(name)
      if (svg) return { kind: 'svg', html: svg, registered: true }
    }
  }
  return resolveIcon(icon, options)
}
