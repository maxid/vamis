/** 演示站首次登录改密：完成标记在 localStorage；进行中标记在 sessionStorage，避免种子会话误进改密页。 */

export type DemoAccount = 'admin' | 'viewer'

const DONE_KEY = 'vamis-pro-demo-first-login'
const PENDING_KEY = 'vamis-pro-demo-first-password-pending'

export function demoAccountOf(role: unknown): DemoAccount {
  return role === 'viewer' ? 'viewer' : 'admin'
}

function readDone(): Partial<Record<DemoAccount, boolean>> {
  try {
    const raw = JSON.parse(localStorage.getItem(DONE_KEY) || '{}') as unknown
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<Record<DemoAccount, boolean>>) : {}
  } catch {
    return {}
  }
}

export function isFirstLoginCompleted(account: DemoAccount): boolean {
  return readDone()[account] === true
}

export function markFirstLoginCompleted(account: DemoAccount): void {
  const next = { ...readDone(), [account]: true }
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(next))
  } catch {
    /* 存储不可用时仍靠 Mock 内存判断 */
  }
}

export function clearFirstLoginState(): void {
  try {
    localStorage.removeItem(DONE_KEY)
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
  }
}

export function setFirstPasswordPending(pending: boolean): void {
  try {
    if (pending) sessionStorage.setItem(PENDING_KEY, '1')
    else sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
  }
}

export function isFirstPasswordPending(): boolean {
  try {
    return sessionStorage.getItem(PENDING_KEY) === '1'
  } catch {
    return false
  }
}

export function firstLoginRequestFlags(): {
  firstLoginCompletedAdmin: boolean
  firstLoginCompletedViewer: boolean
} {
  return {
    firstLoginCompletedAdmin: isFirstLoginCompleted('admin'),
    firstLoginCompletedViewer: isFirstLoginCompleted('viewer'),
  }
}
