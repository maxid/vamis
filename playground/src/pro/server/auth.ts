/** Pro 全站示例演示认证 Mock（纯内存，不校验真实生产口令强度；日志只记白名单元信息）。 */

import { jsonRaw, type MockRaw } from '../../mock/raw-response'
import type { MockPayload } from '../../mock/handler'

export interface ProAuthInput {
  method: string
  subPath: string
  query: Record<string, string>
  body: Record<string, unknown>
}

export interface ProAuthLogRecord {
  method: string
  path: string
  role: 'admin' | 'viewer'
  bodyFields: string[]
}

const authLog: ProAuthLogRecord[] = []
const firstLoginDone: Record<'admin' | 'viewer', boolean> = { admin: false, viewer: false }

export function resetProAuthLog(): void {
  authLog.length = 0
}

export function resetProFirstLogin(): void {
  firstLoginDone.admin = false
  firstLoginDone.viewer = false
}

function truthyFlag(value: unknown): boolean {
  return value === true || value === 'true' || value === 1 || value === '1'
}

function clientCompleted(body: Record<string, unknown>, account: 'admin' | 'viewer'): boolean {
  return account === 'viewer'
    ? truthyFlag(body.firstLoginCompletedViewer)
    : truthyFlag(body.firstLoginCompletedAdmin)
}

function firstLoginOf(body: Record<string, unknown>, account: 'admin' | 'viewer'): boolean {
  return !firstLoginDone[account] && !clientCompleted(body, account)
}

function accountOf(username: string, fallback: 'admin' | 'viewer'): 'admin' | 'viewer' {
  return username === 'viewer' ? 'viewer' : fallback
}

export function proAuthLogSnapshot(): ProAuthLogRecord[] {
  return JSON.parse(JSON.stringify(authLog)) as ProAuthLogRecord[]
}

function roleOf(input: ProAuthInput): 'admin' | 'viewer' {
  const raw = input.query.role || (typeof input.body.role === 'string' ? input.body.role : '')
  return raw === 'viewer' ? 'viewer' : 'admin'
}

function pushAuthLog(input: ProAuthInput, role: 'admin' | 'viewer'): void {
  authLog.push({
    method: input.method,
    path: `/api/pro-mock${input.subPath}`,
    role,
    bodyFields: Object.keys(input.body || {}).filter((k) => {
      const lower = k.toLowerCase()
      return !(lower.includes('password') || lower.includes('token') || lower.includes('secret') || lower.includes('cookie'))
    }),
  })
}

function okJson(data: unknown, msg = 'ok'): MockPayload {
  return { status: 0, msg, data }
}

export function handleProAuth(input: ProAuthInput): MockPayload | MockRaw | null {
  const sub = input.subPath.replace(/\/+$/, '')
  if (!sub.startsWith('/auth/')) return null

  const { method } = input
  const role = roleOf(input)

  if (sub === '/auth/login') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    const username = String(input.body.username || input.query.username || '')
    const password = String(input.body.password || '')
    const expected =
      username === 'admin' ? 'demo-admin-pwd' : username === 'viewer' ? 'demo-viewer-pwd' : ''
    if (!expected || password !== expected) {
      return { status: 4001, msg: '账号或密码错误（演示口令见指南）' }
    }
    const loginRole: 'admin' | 'viewer' = username === 'admin' ? 'admin' : 'viewer'
    return okJson({
      token: `pro-demo-token-${loginRole}`,
      role: loginRole,
      name: loginRole === 'admin' ? '系统管理员' : '访客用户',
      firstLogin: firstLoginOf(input.body, loginRole),
    })
  }

  if (sub === '/auth/logout') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    return okJson({})
  }

  if (sub === '/auth/profile') {
    if (method !== 'GET' && method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    return okJson({
      username: role,
      name: role === 'admin' ? '演示管理员' : '演示访客',
      email: role === 'admin' ? 'admin@vamis.local' : 'viewer@vamis.local',
      bio: '这是文档站 Mock 返回的演示简介（演示数据）',
      role,
      canApproveOrder: role === 'admin',
      canViewAdminReport: role === 'admin',
    })
  }

  if (sub === '/auth/password') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    const oldPassword = String(input.body.oldPassword || '')
    const newPassword = String(input.body.newPassword || '')
    if (!oldPassword || !newPassword) {
      return { status: 4002, msg: '原密码与新密码不能为空' }
    }
    return okJson({ ok: true }, '密码已更新（演示环境仅校验非空）')
  }

  if (sub === '/auth/sms/send') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    const phone = String(input.body.phone || input.query.phone || '').trim()
    if (!phone) return { status: 4005, msg: '请输入手机号' }
    return okJson({ cooldown: 30, devCode: '246810' }, '验证码已发送（演示验证码 246810）')
  }

  if (sub === '/auth/sms-login') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    const phone = String(input.body.phone || '').trim()
    const smsCode = String(input.body.smsCode || '').trim()
    if (!phone || smsCode !== '246810') {
      return { status: 4003, msg: '手机号或验证码错误（演示验证码为 246810）' }
    }
    return okJson({
      token: 'pro-demo-sms-token',
      role: 'admin',
      name: '系统管理员',
      firstLogin: firstLoginOf(input.body, 'admin'),
    })
  }

  if (sub === '/auth/slider/challenge') {
    if (method !== 'GET' && method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    return okJson({ challengeId: 'demo-challenge-001', targetX: 60 }, '')
  }

  if (sub === '/auth/slider/verify') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    const offsetX = Number(input.body.offsetX ?? 0)
    if (Number.isFinite(offsetX) && offsetX >= 40) {
      return okJson({ ticket: `slide-ticket-${String(input.body.challengeId || 'demo')}` }, '验证通过')
    }
    return { status: 4201, msg: '滑动距离不足，请向右拖动后再试' }
  }

  if (sub === '/auth/2fa/login') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    const username = String(input.body.username || '').trim()
    const otpCode = String(input.body.otpCode || '').trim()
    if (!username || otpCode !== '888888') {
      return { status: 4006, msg: '动态口令错误（演示动态口令为 888888）' }
    }
    const loginRole = accountOf(username, 'admin')
    return okJson({
      token: `pro-demo-2fa-token-${loginRole}`,
      role: loginRole,
      name: loginRole === 'admin' ? '系统管理员' : '访客用户',
      firstLogin: firstLoginOf(input.body, loginRole),
    })
  }

  if (sub === '/auth/first-password') {
    if (method !== 'POST') return jsonRaw(405, { status: 405, msg: 'Method Not Allowed' })
    pushAuthLog(input, role)
    const account = accountOf(String(input.body.account || input.query.account || role), role)
    if (!firstLoginOf(input.body, account)) {
      return { status: 4007, msg: '当前不是首次登录，无需修改初始密码' }
    }
    const newPassword = String(input.body.newPassword || '')
    const confirmPassword = String(input.body.confirmPassword || '')
    if (!newPassword || newPassword !== confirmPassword) {
      return { status: 4008, msg: '请填写并确认新密码（演示不会真正改密）' }
    }
    firstLoginDone[account] = true
    return okJson({ ok: true, account }, '演示环境不会真正修改密码')
  }

  return null
}
