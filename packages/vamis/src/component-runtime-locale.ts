import {
  localeFormatter,
  makeTranslator,
  registerLocalePack,
  type LocaleConfig,
  type PlainObject,
  type RendererEnv,
} from '@maxid-open/vamis-core'

export type ComponentRuntimeLocalePack = Record<string, LocaleConfig>

export interface ComponentRuntimeTranslateOptions {
  data?: PlainObject
  fallbackKey?: string
  fallback?: string
}

export function registerComponentRuntimeLocales(pack: ComponentRuntimeLocalePack): void {
  registerLocalePack(pack)
}

export function translateComponentRuntime(
  env: Pick<RendererEnv, 'translate'> & Partial<Pick<RendererEnv, 'locale'>>,
  key: string,
  options: ComponentRuntimeTranslateOptions = {},
): string {
  const data = options.data
  const locale = env?.locale
  const lookup = (candidate: string): string | undefined => {
    if (!candidate) return undefined
    if (typeof env?.translate === 'function') {
      const translated = env.translate(candidate, data)
      if (typeof translated === 'string' && translated !== candidate) return localeFormatter(translated, data)
    }
    const fallbackTranslated = makeTranslator(locale)(candidate, data)
    if (fallbackTranslated !== candidate) return fallbackTranslated
    return undefined
  }

  return (
    lookup(key) ??
    (options.fallbackKey ? lookup(options.fallbackKey) : undefined) ??
    (options.fallback !== undefined ? localeFormatter(options.fallback, data) : key)
  )
}
