import { inject, onBeforeUnmount, provide, type InjectionKey } from 'vue'

/** 当前步骤 Form 暴露给 Wizard 的控制面（对齐 Amis Wizard `this.form`）。 */
export interface WizardFormController {
  validate?: () => boolean
  validateAsync?: (extraRequired?: string[]) => Promise<boolean>
  getData?: () => Record<string, unknown>
  getErrors?: () => Record<string, string>
  setErrors?: (errors: unknown) => void
  setData?: (values: Record<string, unknown>, replace?: boolean) => void
  reset?: () => void
  clear?: () => void
}

export interface WizardGate {
  register: (validate: () => boolean) => void
  unregister: (validate: () => boolean) => void
  validateCurrent: () => boolean
  registerForm: (form: WizardFormController) => void
  unregisterForm: (form: WizardFormController) => void
  getForm: () => WizardFormController | undefined
  /** Wizard 侧订阅当前步骤 Form 数据变化（对齐 Amis Form `onChange` 回流 Wizard store）。 */
  setValuesHandler: (handler: ((values: Record<string, unknown>) => void) | undefined) => void
  notifyValues: (values: Record<string, unknown>) => void
}

export const WizardGateKey: InjectionKey<WizardGate> = Symbol('vamis-wizard-gate')

export function provideWizardGate(): WizardGate {
  const validators = new Set<() => boolean>()
  const forms: WizardFormController[] = []
  let valuesHandler: ((values: Record<string, unknown>) => void) | undefined
  const api: WizardGate = {
    register(validate) {
      validators.add(validate)
    },
    unregister(validate) {
      validators.delete(validate)
    },
    validateCurrent() {
      let ok = true
      for (const validate of validators) {
        if (!validate()) ok = false
      }
      return ok
    },
    registerForm(form) {
      if (!forms.includes(form)) forms.push(form)
    },
    unregisterForm(form) {
      const index = forms.indexOf(form)
      if (index >= 0) forms.splice(index, 1)
    },
    getForm() {
      return forms[forms.length - 1]
    },
    setValuesHandler(handler) {
      valuesHandler = handler
    },
    notifyValues(values) {
      valuesHandler?.(values)
    },
  }
  provide(WizardGateKey, api)
  return api
}

export function useWizardGate(): WizardGate | undefined {
  return inject(WizardGateKey, undefined)
}

export function registerWizardValidate(validate: () => boolean) {
  const gate = useWizardGate()
  if (!gate) return
  gate.register(validate)
  onBeforeUnmount(() => gate.unregister(validate))
}

/** Form 在 Wizard 步骤内注册校验 + 取值 + 写入控制面。 */
export function registerWizardForm(form: WizardFormController) {
  const gate = useWizardGate()
  if (!gate) return
  gate.registerForm(form)
  onBeforeUnmount(() => gate.unregisterForm(form))
}
