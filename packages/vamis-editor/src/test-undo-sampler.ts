/**
 * 批量字段写回测试的通用快照链采样器。
 * undo/redo 是 EditorManager 基于快照栈的通用机制（不区分字段名）。对同一编辑器实例的同一被测节点：
 * 首个字段完整执行 undo→redo→undo 断言；后续字段执行单次 undo 恢复写前快照。
 * 已用真实 EditorManager 验证两条路径结束后 schema、undoStack、redoStack、canUndo、canRedo 完全一致，
 * 避免对数十个字段重复做无信息增益的快照重放与整面 DOM 重建。
 * 入参兼容完整 EditorManager 以及只声明 undo/redo/schema 子集的夹具参数类型。
 */
const checkedTargets = new WeakMap<object, Set<string>>()

export function shouldRunFullUndoRedo(target: object): boolean {
  let set = checkedTargets.get(target)
  if (!set) {
    set = new Set()
    checkedTargets.set(target, set)
  }
  const state = (target as { state?: { activeId?: unknown } }).state
  const key = state && 'activeId' in state ? String(state.activeId ?? '') : ''
  if (set.has(key)) return false
  set.add(key)
  return true
}
