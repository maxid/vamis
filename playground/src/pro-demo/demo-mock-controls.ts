import { ref } from 'vue'
import { clearFirstLoginState } from './first-login'

async function postControl(path: string, body: Record<string, unknown>) {
  await window.fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** 演示站顶部控制条的 Mock 延时、故障注入与数据重置逻辑。 */
export function createProDemoMockControls(options: { onResetRevision: () => void }) {
  const delayInput = ref(0)
  const scenarioInput = ref('normal')

  async function applyDelay() {
    const ms = Math.max(0, Math.min(10000, Number(delayInput.value) || 0))
    delayInput.value = ms
    await postControl('/api/pro-mock/control/delay', { delayMs: ms })
  }

  async function applyScenario() {
    await postControl('/api/pro-mock/control/scenario', { scenario: scenarioInput.value })
  }

  async function resetDemoData() {
    delayInput.value = 0
    scenarioInput.value = 'normal'
    clearFirstLoginState()
    await postControl('/api/pro-mock/control/reset', {})
    options.onResetRevision()
  }

  return { delayInput, scenarioInput, applyDelay, applyScenario, resetDemoData }
}
