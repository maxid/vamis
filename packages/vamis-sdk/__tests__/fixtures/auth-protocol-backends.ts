import { createProtocolFetcher } from '@maxid-open/vamis-core'

type Rec = Record<string, unknown>

export interface BackendCall {
  url: string
  method: string
  body: Rec
}

export interface SimulatedBackend {
  fetcher: ReturnType<typeof createProtocolFetcher>
  calls: BackendCall[]
  stats: { logoutCount: number; kickCount: number; rotatedCount: number }
}

function okResponse(body: unknown, httpStatus = 200): Response {
  return new Response(JSON.stringify(body), {
    status: httpStatus,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

/**
 * 协议 A：参考 frontend-passport 的多 API 风格。
 * - 信封 { code: 'OK', msg, data }（字符串成功码 'OK'），失败码为字符串 'E_*'；
 * - 多步链：precheck -> 分支 SMS(resend/verify) 或直接 -> token/issue 换 token 与滚动 formKey -> session/form 建会话 -> 首次改密 -> 登出 / kick 互踢。
 */
export function createPassportRefBackend(): SimulatedBackend {
  interface FlowRec {
    needSms: boolean
    firstFlag: number
    token?: string
    formKey?: string
    smsVerified: boolean
  }
  const flows = new Map<string, FlowRec>()
  const sessions = new Map<string, FlowRec>()
  const stats = { logoutCount: 0, kickCount: 0, rotatedCount: 0 }
  const calls: BackendCall[] = []
  let flowSeq = 1000
  let sessSeq = 1000

  const fail = (code: string, msg: string) => ({ code, msg, data: {} })

  async function transport(url: string, init: RequestInit): Promise<Response> {
    const method = String(init.method || 'POST').toUpperCase()
    const body = init.body ? (JSON.parse(String(init.body)) as Rec) : {}
    calls.push({ url, method, body })

    if (method !== 'POST') return okResponse(fail('E_METHOD', '仅接受 POST'), 405)

    switch (url) {
      case '/identity-portal/pre-check': {
        const acct = body.userAcct
        if (typeof acct !== 'string' || typeof body.userSecret !== 'string' || !body.userSecret || acct === 'bad.user') {
          return okResponse(fail('E_CRED', '模拟门户：账号或口令错误'))
        }
        const flowKey = `FK-${++flowSeq}`
        const needSms = acct === 'sms.first.user'
        const otherSession = acct === 'multi.device.user'
        const firstFlag = needSms ? 1 : 0
        flows.set(flowKey, { needSms, firstFlag, smsVerified: false })
        return okResponse({
          code: 'OK',
          msg: '',
          data: { needSms, otherSession, firstFlag, flowKey, hintSeconds: 60 },
        })
      }
      case '/identity-portal/sms/resend': {
        const fk = String(body.flowKey || '')
        if (!flows.has(fk)) return okResponse(fail('E_KEY', '模拟门户：短信 key 无效'))
        return okResponse({ code: 'OK', msg: '', data: { flowKey: fk, cooldown_left: 33, phoneMask: '138****0001' } })
      }
      case '/identity-portal/sms/verify': {
        const fk = String(body.flowKey || '')
        const rec = flows.get(fk)
        if (!rec || body.otpCode !== '246810') return okResponse(fail('E_OTP', '模拟门户：短信码不符'))
        rec.smsVerified = true
        return okResponse({ code: 'OK', msg: '', data: { verified: true } })
      }
      case '/identity-portal/token/issue': {
        const fk = String(body.flowKey || '')
        const rec = flows.get(fk)
        if (!rec || (rec.needSms && !rec.smsVerified)) {
          return okResponse(fail('E_STATE', '模拟门户：未完成前置短信核验'))
        }
        rec.token = `TOK-${fk}`
        rec.formKey = `FMK-${fk}`
        return okResponse({ code: 'OK', msg: '', data: { token: rec.token, formKey: rec.formKey } })
      }
      case '/identity-portal/session/form': {
        const rec = [...flows.values()].find(
          (item) => item.token === body.token && item.formKey === body.formKey,
        )
        if (!rec) return okResponse(fail('E_SESSION', '模拟门户：formKey 或 token 不匹配'))
        const sessionId = `SID-${++sessSeq}`
        sessions.set(sessionId, rec)
        return okResponse({
          code: 'OK',
          msg: '',
          data: { sessionId, firstFlag: rec.firstFlag, entryLabel: '门户工作区A' },
        })
      }
      case '/identity-portal/password/rotate': {
        const sid = String(body.sessionId || '')
        if (!sessions.has(sid) || typeof body.newSecret !== 'string' || body.newSecret.length < 6) {
          return okResponse(fail('E_PWD', '模拟门户：改密参数非法'))
        }
        stats.rotatedCount += 1
        return okResponse({ code: 'OK', msg: '', data: { rotated: true } })
      }
      case '/identity-portal/session/end': {
        stats.logoutCount += 1
        return okResponse({ code: 'OK', msg: '', data: { ended: true } })
      }
      case '/identity-portal/session/kick': {
        stats.kickCount += 1
        return okResponse({ code: 'OK', msg: '', data: { kicked: true } })
      }
      default:
        return okResponse(fail('E_404', `模拟门户未知路径 ${url}`), 404)
    }
  }

  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'code-msg-data',
      successCode: 'OK',
      codeField: 'code',
      msgField: 'msg',
      dataField: 'data',
    },
    timeoutMs: 3000,
    transport,
  })

  return { fetcher, calls, stats }
}

/**
 * 协议 B：完全不同的异构风格。
 * - 信封 { errNo: 1000, msgInfo, body }（数字成功码 1000，自定义字段名），失败数字码 44xx；
 * - 分支字段用字符串枚举 flowMode（'OTP'/'DIRECT'/'CONFLICT'），步骤数更少：precheck -> 2FA(otp-push/otp-verify) 或直接 -> 一步 session-mint -> 口令过期改密 -> 登出重登。
 */
export function createHeteroBackend(): SimulatedBackend {
  interface ChallengeRec {
    stageCode: 'DONE' | 'MUST_ROTATE'
    needOtp: boolean
    otpVerified: boolean
  }
  const challenges = new Map<string, ChallengeRec>()
  const sessionRecs = new Set<string>()
  const stats = { logoutCount: 0, kickCount: 0, rotatedCount: 0 }
  const calls: BackendCall[] = []

  const fail = (errNo: number, msgInfo: string) => ({ errNo, msgInfo, body: {} })

  async function transport(url: string, init: RequestInit): Promise<Response> {
    const method = String(init.method || 'POST').toUpperCase()
    const body = init.body ? (JSON.parse(String(init.body)) as Rec) : {}
    calls.push({ url, method, body })

    if (method !== 'POST') return okResponse(fail(4405, '方法不符'), 405)

    switch (url) {
      case '/v2-gateway/entry-inspect': {
        const acct = body.mobileAccount
        if (typeof acct !== 'string' || typeof body.secretCode !== 'string' || !body.secretCode || acct === '13000000000') {
          return okResponse(fail(4401, '异构网关：凭证拒绝'))
        }
        let flowMode = 'DIRECT'
        let stageCode: 'DONE' | 'MUST_ROTATE' = 'DONE'
        if (acct === '13800000002') flowMode = 'OTP'
        if (acct === '13900000003') stageCode = 'MUST_ROTATE'
        if (acct === '13800000004') flowMode = 'CONFLICT'
        const challengeId = `CH-${acct.slice(-4)}`
        challenges.set(challengeId, { stageCode, needOtp: flowMode === 'OTP', otpVerified: false })
        return okResponse({
          errNo: 1000,
          msgInfo: '',
          body: { flowMode, challengeId, noticeText: '异构网关预检通过' },
        })
      }
      case '/v2-gateway/otp-push': {
        const cid = String(body.challengeId || '')
        const rec = challenges.get(cid)
        if (!rec) return okResponse(fail(4402, '异构网关：挑战标识不存在'))
        const nextId = cid.endsWith('-R') ? cid : `${cid}-R`
        rec.otpVerified = false
        challenges.set(nextId, rec)
        return okResponse({
          errNo: 1000,
          msgInfo: '',
          body: { challengeId: nextId, cooldownSeconds: 25 },
        })
      }
      case '/v2-gateway/otp-verify': {
        const cid = String(body.challengeId || '')
        const rec = challenges.get(cid)
        if (!rec || body.otpDigits !== '135790') return okResponse(fail(4403, '异构网关：动态码错误'))
        rec.otpVerified = true
        return okResponse({ errNo: 1000, msgInfo: '', body: { passTicket: `PT-${cid}` } })
      }
      case '/v2-gateway/session-mint': {
        const cid = String(body.challengeId || '')
        const rec = challenges.get(cid)
        if (!rec || (rec.needOtp && !rec.otpVerified)) {
          return okResponse(fail(4404, '异构网关：缺少二次核验'))
        }
        const authId = `AUTH-${cid}`
        sessionRecs.add(authId)
        return okResponse({
          errNo: 1000,
          msgInfo: '',
          body: { authId, stageCode: rec.stageCode },
        })
      }
      case '/v2-gateway/secret-reset': {
        const authId = String(body.authId || '')
        if (!sessionRecs.has(authId) || typeof body.plainNext !== 'string' || body.plainNext.length < 6) {
          return okResponse(fail(4410, '异构网关：重置口令参数无效'))
        }
        stats.rotatedCount += 1
        return okResponse({ errNo: 1000, msgInfo: '', body: { resetDone: true } })
      }
      case '/v2-gateway/session-close': {
        stats.logoutCount += 1
        return okResponse({ errNo: 1000, msgInfo: '', body: { closed: true } })
      }
      case '/v2-gateway/peer-revoke': {
        stats.kickCount += 1
        return okResponse({ errNo: 1000, msgInfo: '', body: { revoked: true } })
      }
      default:
        return okResponse(fail(4404, `异构网关未知路径 ${url}`), 404)
    }
  }

  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'code-msg-data',
      successCode: 1000,
      codeField: 'errNo',
      msgField: 'msgInfo',
      dataField: 'body',
    },
    timeoutMs: 3000,
    transport,
  })

  return { fetcher, calls, stats }
}
