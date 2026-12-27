const REMEMBER_KEY = 'vamis-pro-demo-remember-account'

export type RememberedAccount = {
  username?: string
  phone?: string
}

export function readRememberedAccount(): RememberedAccount {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as RememberedAccount
    return {
      ...(typeof parsed.username === 'string' && parsed.username ? { username: parsed.username } : {}),
      ...(typeof parsed.phone === 'string' && parsed.phone ? { phone: parsed.phone } : {}),
    }
  } catch {
    return {}
  }
}

function rememberBox(): HTMLInputElement | null {
  const item = [...document.querySelectorAll('.vamis-form-item')].find((el) => {
    const text = el.textContent || ''
    return text.includes('记住账号') || text.includes('Remember account')
  })
  return item?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? null
}

export function persistRememberedAccount(endpoint: string) {
  const remember = rememberBox()
  if (!remember) return
  const current = readRememberedAccount()
  const username = document.querySelector<HTMLInputElement>('input[name="username"]')?.value.trim()
  const phone = document.querySelector<HTMLInputElement>('input[name="phone"]')?.value.trim()
  if (!remember.checked) {
    if (endpoint.includes('sms')) delete current.phone
    else delete current.username
    if (!current.username && !current.phone) localStorage.removeItem(REMEMBER_KEY)
    else localStorage.setItem(REMEMBER_KEY, JSON.stringify(current))
    return
  }
  const next = {
    ...current,
    ...(endpoint.includes('sms')
      ? (phone ? { phone } : {})
      : (username ? { username } : {})),
  }
  localStorage.setItem(REMEMBER_KEY, JSON.stringify(next))
}
