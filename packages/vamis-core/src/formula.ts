/**
 * 表达式层对外门面：统一求值在 `./expr`（D2），这里只保留公式函数注册与
 * `@maxid-open/vamis-formula` 的兼容再导出，老调用方继续从 `@maxid-open/vamis-core` 取同一套入口。
 */
import { registerFunction, type Evaluator } from '@maxid-open/vamis-formula'
import { getByPath } from './scope'

export {
  evaluate,
  evaluateForAsync,
  parse,
  lexer,
  Evaluator,
  AsyncEvaluator,
  filters,
  getFilters,
  registerFilter,
  registerFunction,
  registerFormula,
  extendsFilters,
  getFunctionsDoc,
} from '@maxid-open/vamis-formula'

export {
  expr,
  evalExpression,
  evalCondition,
  evalFormula,
  evalValue,
  tryEvalFormula,
  tryEvalValue,
  tryFilterTpl,
  filterTpl,
  evalTemplate,
  resolveValue,
  isVisible,
  isDisabled,
  formulaData,
} from './expr'
export type {
  ExprApi,
  ExprEvalOptions,
  ExprError,
  ExprOutcome,
  ExprErrorPhase,
  TemplateOptions,
  TemplateResult,
} from './expr'

registerFunction('GETRENDERERDATA', function (this: Evaluator, id: string, path?: string) {
  const scoped = this.context?.__scoped
  const component = scoped?.getComponentById?.(id) || scoped?.getComponentByName?.(id)
  const data = component?.getData?.()
  return path ? getByPath(data, path) : data
})

registerFunction('GETRENDERERPROP', function (this: Evaluator, id: string, path: string) {
  const scoped = this.context?.__scoped
  const component = scoped?.getComponentById?.(id) || scoped?.getComponentByName?.(id)
  return getByPath(component?.schema || component, path)
})
