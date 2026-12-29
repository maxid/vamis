import { ref } from 'vue'

export type LoginExpiredMode = 'page' | 'modal'

async function postControl(path: string, body: Record<string, unknown>) {
  await window.fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** 演示站顶部控制条的 Mock 延时、故障注入、登录过期处理策略与数据重置逻辑。 */
export function createProDemoMockControls(options: { onResetRevision: () => void }) {
  const delayInput = ref(0)
  const scenarioInput = ref('normal')
  /** 登录过期处理模式：'page' 跳登录页（默认，底座原行为）；'modal' 弹窗续登保留草稿。 */
  const loginExpiredMode = ref<LoginExpiredMode>('page')

  function setLoginExpiredMode(mode: LoginExpiredMode) {
    loginExpiredMode.value = mode === 'modal' ? 'modal' : 'page'
  }

  async function applyDelay() {
    const ms = Math.max(0, Math.min(10000, Number(delayInput.value) || 0))
    delayInput.value = ms
    await postControl('/api/pro-mock/control/delay', { delayMs: ms })
  }

  async function applyScenario() {
    await postControl('/api/pro-mock/control/scenario', { scenario: scenarioInput.value })
  }

  /** 重置演示数据：同时把登录过期模式复位为默认的 'page'。 */
  async function resetDemoData() {
    delayInput.value = 0
    scenarioInput.value = 'normal'
    loginExpiredMode.value = 'page'
    await postControl('/api/pro-mock/control/reset', {})
    options.onResetRevision()
  }

  return {
    delayInput,
    scenarioInput,
    loginExpiredMode,
    setLoginExpiredMode,
    applyDelay,
    applyScenario,
    resetDemoData,
  }
}
