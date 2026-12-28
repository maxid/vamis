import {
  applySchemaEnv,
  replaceSchemaText,
  schemaEnvIsMobile,
  translateSchemaText,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'

/**
 * 与 `VamisRoot` 根 Schema 本地化完全一致的管线：
 * 环境变体（locale / 移动端覆盖）→ 词包翻译（含编译器生成的 `Pro.*` 回退词包键）→ 宿主 `replaceText` 替换。
 * 在 computed 内调用时会读取 `env.locale`，语言切换自动重新计算。
 */
export function localizeProCompiledSchema<T extends SchemaObject>(
  schema: T,
  env: Partial<RendererEnv>,
  mobile = schemaEnvIsMobile(),
): T {
  const localized = applySchemaEnv(schema, env.locale, mobile)
  const translated = translateSchemaText(localized, env.translate)
  return replaceSchemaText(translated, env.replaceText, env.replaceTextIgnoreKeys)
}
