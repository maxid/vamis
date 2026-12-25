export const LEFT_RAIL_WIDTH = 48

export interface LeftPanelLayoutState {
  width: number
  floating: boolean
  collapsed: boolean
  floatingRect: { left: number; top: number; height: number }
}

export function buildLeftPanelStyle(state: LeftPanelLayoutState): Record<string, string> {
  const style: Record<string, string> = { width: `${state.width}px` }
  if (state.floating && !state.collapsed) {
    style.left = `${state.floatingRect.left}px`
    style.top = `${state.floatingRect.top}px`
    style.height = `${state.floatingRect.height}px`
    style.position = 'fixed'
  } else {
    style.position = 'relative'
  }
  return style
}

export function buildLeftPanelHandleStyle(state: LeftPanelLayoutState): Record<string, string> {
  if (state.floating && !state.collapsed) {
    return {
      position: 'fixed',
      left: `${state.floatingRect.left + state.width - 1}px`,
      top: `${state.floatingRect.top + state.floatingRect.height / 2}px`,
    }
  }
  return {
    position: 'absolute',
    left: `${LEFT_RAIL_WIDTH + (state.collapsed ? 0 : state.width) - 1}px`,
  }
}
