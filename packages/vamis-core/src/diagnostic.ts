import type { RendererEnv } from './types'
import { pushDebugLog } from './debug'
import { sanitizeDebugText, sanitizeDebugValue } from './debug-sanitize'

export type VamisDiagnostic = {
  type: 'api' | 'expression' | 'renderer' | 'action'
  message: string
  path?: string
  detail?: unknown
  error?: unknown
}

export function isVamisDebugEnabled(env: RendererEnv): boolean {
  if (env.debug === true || env.enableVamisDebug === true) return true
  if (typeof window === 'undefined') return false
  if ((window as unknown as { enableVamisDebug?: boolean }).enableVamisDebug === true) return true
  return new URLSearchParams(window.location.search).get('vamisDebug') === '1'
}

export function reportDiagnostic(env: RendererEnv | undefined, diagnostic: VamisDiagnostic): void {
  if (!env) return
  // 默认脱敏投递与控制台打印（不修改调用方传入的原 diagnostic 对象）；rawDiagnosticDetail === true 显式恢复原文。
  const raw = env.rawDiagnosticDetail === true
  const message = raw ? diagnostic.message : sanitizeDebugText(diagnostic.message)
  const delivered: VamisDiagnostic = { ...diagnostic, message }
  if (diagnostic.path !== undefined) {
    delivered.path = raw ? diagnostic.path : sanitizeDebugText(diagnostic.path)
  }
  if (diagnostic.detail !== undefined) {
    delivered.detail = raw ? diagnostic.detail : sanitizeDebugValue(diagnostic.detail)
  }
  if (diagnostic.error !== undefined) {
    delivered.error = raw ? diagnostic.error : sanitizeDebugValue(diagnostic.error)
  }
  env.onDiagnostic?.(delivered)
  if (!isVamisDebugEnabled(env)) return
  const logData: Record<string, unknown> = {}
  if (diagnostic.path !== undefined) logData.path = delivered.path
  if (diagnostic.detail !== undefined) logData.detail = delivered.detail
  if (diagnostic.error !== undefined) logData.error = delivered.error
  pushDebugLog(
    diagnostic.type,
    message,
    Object.keys(logData).length ? logData : undefined,
  )
  if (typeof console === 'undefined') return
  console.groupCollapsed?.(`[vamis diagnostic] ${diagnostic.type}: ${message}`)
  console.debug('detail', delivered.detail)
  if (diagnostic.error !== undefined) console.debug('error', delivered.error)
  console.groupEnd?.()
}
