import { ProCompileError } from '../error'

export const ACCESS_TOKEN_RE = /^[A-Za-z0-9_:.\-\/]+$/

const SUBJECT_VAR_RE = /^[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*$/

const DANGEROUS_ACCESS_EXPR_RE =
  /\beval\b|\bfunction\b|\bimport\s*\(|\bconstructor\b|__proto__|\bprototype\b/i

export function assertAccessToken(value: unknown, path: string): string {
  if (typeof value !== 'string' || !ACCESS_TOKEN_RE.test(value)) {
    throw new ProCompileError('INVALID_ACCESS_RULE', path)
  }
  return value
}

export function assertSubjectVar(value: unknown, path: string): string {
  if (typeof value !== 'string' || !SUBJECT_VAR_RE.test(value) || DANGEROUS_ACCESS_EXPR_RE.test(value)) {
    throw new ProCompileError('INVALID_ACCESS_RULE', path)
  }
  return value
}

/**
 * 行级 accessExpr 静态结构检查：只拦截脚本逃逸与赋值/分号注入，
 * 真实求值交给 Vamis 原生表达式引擎。
 */
export function assertSafeAccessExpr(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new ProCompileError('INVALID_ACCESS_RULE', path)
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2000) throw new ProCompileError('INVALID_ACCESS_RULE', path)
  if (DANGEROUS_ACCESS_EXPR_RE.test(trimmed)) throw new ProCompileError('INVALID_ACCESS_RULE', path)
  if (trimmed.includes(';') || trimmed.includes('`')) {
    throw new ProCompileError('INVALID_ACCESS_RULE', path)
  }
  const withoutComparison = trimmed.replace(/===|!==|==|!=|>=|<=/g, '')
  if (withoutComparison.includes('=')) throw new ProCompileError('INVALID_ACCESS_RULE', path)
  return trimmed
}
