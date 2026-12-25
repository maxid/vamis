export interface ShortcutDefinition {
  id: string
  title: string
  keys: { mac: string[]; other: string[] }
}

export const EDITOR_SHORTCUTS: ShortcutDefinition[] = [
  { id: 'copy', title: '复制', keys: { mac: ['⌘', 'c'], other: ['Ctrl', 'C'] } },
  { id: 'paste', title: '粘贴', keys: { mac: ['⌘', 'v'], other: ['Ctrl', 'V'] } },
  { id: 'cut', title: '剪切', keys: { mac: ['⌘', 'x'], other: ['Ctrl', 'X'] } },
  { id: 'undo', title: '撤销', keys: { mac: ['⌘', 'z'], other: ['Ctrl', 'Z'] } },
  { id: 'redo', title: '重做', keys: { mac: ['⌘', 'Shift', 'z'], other: ['Ctrl', 'Shift', 'Z'] } },
  { id: 'save', title: '保存', keys: { mac: ['⌘', 's'], other: ['Ctrl', 'S'] } },
  { id: 'preview', title: '预览/编辑', keys: { mac: ['⌘', 'p'], other: ['Ctrl', 'P'] } },
  { id: 'delete', title: '删除', keys: { mac: ['Delete'], other: ['Delete'] } },
  { id: 'backspace', title: '删除', keys: { mac: ['Backspace'], other: ['Backspace'] } },
  { id: 'move-up', title: '向上移动', keys: { mac: ['⌘', '↑'], other: ['Ctrl', '↑'] } },
  { id: 'move-down', title: '向下移动', keys: { mac: ['⌘', '↓'], other: ['Ctrl', '↓'] } },
]

export function isMacPlatform(platform?: string): boolean {
  return /Mac/i.test(platform ?? (typeof navigator !== 'undefined' ? navigator.platform : ''))
}

export function shortcutKeysFor(item: ShortcutDefinition, mac = isMacPlatform()): string[] {
  return mac ? item.keys.mac : item.keys.other
}
