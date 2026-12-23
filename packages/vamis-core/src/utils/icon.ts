/** 图标识别。对齐 Amis `generateIcon` / `amis-ui` Icon：含 `.` 当图片；`<svg` 当内联；否则 class。 */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export type ResolvedIcon =
  | { kind: 'empty' }
  | { kind: 'url'; src: string }
  | { kind: 'svg'; html: string }
  | { kind: 'symbol'; id: string }
  | { kind: 'class'; className: string }
  | { kind: 'missing'; raw: unknown }

export function iconVendor(schema: unknown, fallback?: string): string | undefined {
  const rec = asRecord(schema)
  if (!Object.prototype.hasOwnProperty.call(rec, 'vendor')) return fallback
  if (rec.vendor == null) return fallback
  return String(rec.vendor)
}

function classNameFor(icon: string, vendor?: string): string {
  let effective = vendor
  if (vendor === 'fa' && /(^|\s)fa[srb]?(?:-|\s)/.test(icon)) effective = undefined
  let prefix = icon
  if (effective === 'iconfont') prefix = `iconfont icon-${icon}`
  else if (effective === 'fa') prefix = `fa fa-${icon}`
  return prefix && prefix !== icon ? `${icon} ${prefix}` : icon
}

/** Amis `amis-ui` `registerIcon('plus')`。`type: icon` 先走注册 SVG，不要 `vendor: fa` 编成 `fa fa-plus`。Action 的 `fa fa-plus` 仍走 class。 */
const ICON_PLUS_SVG =
  '<svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg" class="icon-plus" aria-hidden="true"><path d="M6.6 6.6V12H5.4V6.6H0V5.4h5.4V0h1.2v5.4H12v1.2z" fill="currentColor"/></svg>'

const BUILTIN_ICON_SVG: Record<string, string> = {
  plus: ICON_PLUS_SVG,
  add: ICON_PLUS_SVG,
}

export function iconBuiltinSvg(icon: unknown): string {
  return typeof icon === 'string' ? BUILTIN_ICON_SVG[icon] || '' : ''
}

export function resolveIcon(icon: unknown, options: { vendor?: string } = {}): ResolvedIcon {
  if (icon == null || icon === false || icon === '') return { kind: 'empty' }

  if (typeof icon === 'object' && !Array.isArray(icon)) {
    const rec = icon as Record<string, unknown>
    if (rec.type === 'icon' && rec.icon) return resolveIcon(rec.icon, options)
    if (typeof rec.id === 'string' && rec.id.startsWith('svg-')) {
      return { kind: 'symbol', id: rec.id.replace(/^svg-/, '') }
    }
    return { kind: 'missing', raw: icon }
  }

  if (typeof icon !== 'string') return { kind: 'missing', raw: icon }
  if (icon.startsWith('<svg')) return { kind: 'svg', html: icon }
  if (icon.includes('.')) return { kind: 'url', src: icon }
  return { kind: 'class', className: classNameFor(icon, options.vendor) }
}

/**
 * Amis 6.13.0 `amis-ui/src/components/icons.tsx` 的 registerIcon 组件表：
 * 图标名 → `packages/vamis-ui/src/ui/vamis-icons.ts` 中同源 SVG 文件键。
 * 由 Amis 的 109 条 registerIcon 调用折叠生成（103 个独立 SVG）。
 */
export const AMIS_REGISTERED_ICON_KEYS: Record<string, string> = {
  "close": "close",
  "close-small": "close-small",
  "status-close": "status-close",
  "undo": "undo",
  "undo-normal": "undo-normal",
  "full-screen": "fullscreen",
  "un-fullscreen": "unfullscreen",
  "redo": "redo",
  "enter": "enter",
  "volume": "volume",
  "mute": "mute",
  "play": "play",
  "pause": "pause",
  "left-arrow": "left-arrow",
  "right-arrow": "right-arrow",
  "prev": "left-arrow",
  "next": "right-arrow",
  "check": "check",
  "plus": "plus",
  "sub-plus": "sub-plus",
  "add": "plus",
  "minus": "minus",
  "pencil": "pencil",
  "view": "view",
  "remove": "remove",
  "retry": "retry",
  "upload": "upload",
  "download": "download",
  "file": "file",
  "success": "success",
  "fail": "fail",
  "warning": "warning",
  "warning-mark": "warning-mark",
  "search": "search",
  "back": "back",
  "move": "move",
  "info": "info",
  "info-circle": "info-circle",
  "location": "location",
  "drag-bar": "drag-bar",
  "reload": "reload",
  "exchange": "exchange",
  "columns": "columns",
  "calendar": "calendar",
  "clock": "clock",
  "copy": "copy",
  "filter": "filter",
  "column-filter": "column-filter",
  "caret": "caret",
  "right-arrow-bold": "right-arrow-bold",
  "down-arrow-bold": "down-arrow-bold",
  "zoom-in": "zoom-in",
  "zoom-out": "zoom-out",
  "question": "question",
  "question2": "question2",
  "question-mark": "question-mark",
  "window-restore": "window-restore",
  "schedule": "schedule",
  "home": "home",
  "folder": "folder",
  "sort-default": "sort-default",
  "sort-asc": "sort-asc",
  "sort-desc": "sort-desc",
  "setting": "setting",
  "plus-cicle": "plus-cicle",
  "ellipsis-v": "ellipsis-v",
  "expand-alt": "expand-alt",
  "compress-alt": "compress-alt",
  "transparent": "transparent",
  "loading-outline": "loading-outline",
  "star": "star",
  "alert-success": "alert-success",
  "alert-info": "alert-info",
  "alert-warning": "alert-warning",
  "alert-danger": "alert-danger",
  "alert-fail": "alert-danger",
  "tree-down": "tree-down",
  "function": "function",
  "input-clear": "input-clear",
  "slider-handle": "slider-handle-icon",
  "cloud-upload": "cloud-upload",
  "image": "image",
  "refresh": "refresh",
  "trash": "trash",
  "menu": "menu",
  "user-remove": "user-remove",
  "role": "role",
  "department": "department",
  "post": "post",
  "dot": "dot",
  "drag": "drag",
  "edit": "edit",
  "desk-empty": "desk-empty",
  "invisible": "invisible",
  "plus-fine": "plus-fine",
  "steps-finsh": "steps-finsh",
  "date": "date",
  "down": "down",
  "right-double-arrow": "right-double-arrow",
  "arrow-double-left": "arrow-double-left",
  "arrow-double-right": "arrow-double-right",
  "new-edit": "new-edit",
  "rotate-left": "rotate-left",
  "rotate-right": "rotate-right",
  "scale-origin": "scale-origin",
  "if": "if",
  "rotate-screen": "rotate-screen",
}

/** 查询 Amis registerIcon 注册的图标名对应的 SVG 文件键。 */
export function iconRegisteredKey(name: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(AMIS_REGISTERED_ICON_KEYS, name)
    ? AMIS_REGISTERED_ICON_KEYS[name]
    : undefined
}
