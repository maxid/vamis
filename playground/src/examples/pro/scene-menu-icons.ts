/**
 * 低码菜单转场演示共享的图标映射约定（纯 TS 常量与纯函数，前后端模拟与宿主配置共用同一映射源）。
 * 后端在 `extend.icon` 可下发展示类名（如 `fa fa-microchip`），也可下发业务图标枚举 key（如 `icon-project`）。
 */
export const SCENE_MENU_ICON_MAP: Record<string, string> = {
  'icon-project': 'fa fa-layer-group',
}

export function resolveSceneMenuIcon(icon: unknown, isDir = false): string {
  const raw = typeof icon === 'string' ? icon.trim() : ''
  if (raw && Object.prototype.hasOwnProperty.call(SCENE_MENU_ICON_MAP, raw)) return SCENE_MENU_ICON_MAP[raw] || ''
  if (raw) return raw
  return isDir ? 'fa fa-folder' : 'fa fa-file'
}
