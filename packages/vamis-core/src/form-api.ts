import { inject, provide, type InjectionKey } from 'vue'
import type { ChangeReason } from './scope'
import type { PlainObject } from './types'

export interface FormItemValidateResult {
  error: string
  value: unknown
}

export interface FormApiLike {
  getValue?(name: string): unknown
  setValue?(name: string, value: unknown): void
  setData?(values: PlainObject, replace?: boolean, reason?: ChangeReason): void
  getData?(): PlainObject
  getErrors?(): Record<string, string>
  submit?(closeDialog?: boolean): Promise<boolean | void> | boolean | void
  reset?(): void
  clear?(): void
  clearErrors?(): void
  validate?(extraRequired?: string[]): boolean
  /** 独立异步校验契约：await 自定义 validate / onValidate / pending。sync `validate()` 仍返回 boolean。 */
  validateAsync?(extraRequired?: string[]): Promise<boolean>
  validateItem?(name: string): FormItemValidateResult
  doAction?(action: unknown, ctx?: PlainObject): Promise<void> | void
  /** 表单级 static（含 actions static/nonstatic 覆盖）。FormItem staticClassName 用。 */
  isStatic?(): boolean
}

export const FormApiKey: InjectionKey<FormApiLike> = Symbol('vamis-form-api')

export function provideFormApi(api: FormApiLike) {
  provide(FormApiKey, api)
}

export function useFormApi(): FormApiLike | undefined {
  return inject(FormApiKey, undefined)
}
