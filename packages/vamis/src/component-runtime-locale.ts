import {
  extendLocale,
  localeFormatter,
  makeTranslator,
  normalizeLocale,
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

const registeredRuntimePacks = new WeakMap<ComponentRuntimeLocalePack, Set<string>>()

export function registerComponentRuntimeLocales(pack: ComponentRuntimeLocalePack): void {
  if (!pack || typeof pack !== 'object') return
  let registeredLocales = registeredRuntimePacks.get(pack)
  if (!registeredLocales) {
    registeredLocales = new Set<string>()
    registeredRuntimePacks.set(pack, registeredLocales)
  }
  for (const [name, messages] of Object.entries(pack)) {
    if (!messages || typeof messages !== 'object') continue
    const locale = normalizeLocale(name)
    if (registeredLocales.has(locale)) continue
    extendLocale(locale, messages, false)
    registeredLocales.add(locale)
  }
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
