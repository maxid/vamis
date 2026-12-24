/**
 * Core 的 dayjs 实例：补区域数据、随 locale 切换，并给日历提供按 locale 取名的纯函数。
 *
 * 对齐 Amis `localeable` 的 `moment.locale(momentLocaleMap[locale] ?? locale)`：
 * 当前语言 → 默认语言 → zh-CN → 原 key 的文案回退链在 locale.ts；
 * 这里只负责日期区域名，未加载的区域回退到默认语言，再回退到内置 zh-cn / en。
 */
import { dayjs, isDayjs, parseDate, type Dayjs, type ParseDateOptions } from '@maxid-open/vamis-formula'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/zh-tw'
import 'dayjs/locale/zh-hk'
import 'dayjs/locale/de'
import 'dayjs/locale/ja'
import 'dayjs/locale/ko'
import 'dayjs/locale/fr'
import 'dayjs/locale/es'
import 'dayjs/locale/it'
import 'dayjs/locale/ru'
import 'dayjs/locale/pt-br'
import 'dayjs/locale/pt'
import 'dayjs/locale/nl'
import 'dayjs/locale/pl'
import 'dayjs/locale/tr'
import 'dayjs/locale/ar'
import 'dayjs/locale/hi'
import 'dayjs/locale/vi'
import 'dayjs/locale/th'
import 'dayjs/locale/id'
import relativeTime from 'dayjs/plugin/relativeTime'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(relativeTime)
dayjs.extend(utc)
dayjs.extend(timezone)

export { dayjs, isDayjs, parseDate }
export type { Dayjs, ParseDateOptions }

export type DayjsLocaleInfo = {
  /** 实际使用的 dayjs 区域名，如 zh-cn / en。 */
  name: string
  /** 0=周日，1=周一；未配置的 dayjs 区域按 0 处理（与 moment 一致）。 */
  weekStart: number
  /** 周日起的 12 个月短名，来自当前 dayjs 区域的 MMM。 */
  monthsShort: string[]
  /** 周日起的 7 个星期短名，来自当前 dayjs 区域的 dd。 */
  weekdaysMin: string[]
}

type DayjsLocaleEntry = { weekStart?: number }
const dayjsWithLocales = dayjs as unknown as { Ls?: Record<string, DayjsLocaleEntry> }

/** Amis `momentLocaleMap` 与常见区域别名；不在表里的区域会尝试原样或语言前缀。 */
const DAYJS_LOCALE_ALIASES: Record<string, string> = {
  zh: 'zh-cn',
  cn: 'zh-cn',
  'zh-cn': 'zh-cn',
  'zh-sg': 'zh-cn',
  'zh-tw': 'zh-tw',
  'zh-hk': 'zh-hk',
  'zh-mo': 'zh-hk',
  en: 'en',
  'en-us': 'en',
  'en-gb': 'en',
  de: 'de',
  ja: 'ja',
  ko: 'ko',
  fr: 'fr',
  es: 'es',
  it: 'it',
  ru: 'ru',
  pt: 'pt',
  'pt-br': 'pt-br',
  nl: 'nl',
  pl: 'pl',
  tr: 'tr',
  ar: 'ar',
  hi: 'hi',
  vi: 'vi',
  th: 'th',
  id: 'id',
}

function hasDayjsLocale(name: string): boolean {
  return !!dayjsWithLocales.Ls?.[name]
}

function requestedCandidates(locale?: string): string[] {
  const out: string[] = []
  const add = (value?: string) => {
    if (!value) return
    const lower = String(value).trim().replace(/_/g, '-').toLowerCase()
    if (!lower) return
    const mapped = DAYJS_LOCALE_ALIASES[lower] ?? lower
    if (!out.includes(mapped)) out.push(mapped)
    const base = lower.split('-')[0]
    if (base && !out.includes(base)) out.push(base)
  }
  add(locale)
  return out
}

/** app locale 是否已有对应的 dayjs 区域数据（不含默认回退）。 */
export function hasDayjsLocaleData(locale?: string): boolean {
  return requestedCandidates(locale).some(hasDayjsLocale)
}

function localeCandidates(locale?: string, fallbackLocale?: string): string[] {
  const out = requestedCandidates(locale)
  for (const candidate of requestedCandidates(fallbackLocale)) {
    if (!out.includes(candidate)) out.push(candidate)
  }
  if (!out.includes('zh-cn')) out.push('zh-cn')
  if (!out.includes('en')) out.push('en')
  return out
}

/**
 * 解析 app locale 对应的 dayjs 区域名。已加载的自定义 dayjs locale 可直接命中；
 * 未加载时回退到默认语言（例如 ja-JP 未引数据时回退 zh-cn），最后回退 en。
 */
export function resolveDayjsLocale(locale?: string, fallbackLocale = 'zh-CN'): string {
  const candidates = localeCandidates(locale, fallbackLocale)
  return candidates.find(hasDayjsLocale) ?? 'en'
}

/** 切换全局 dayjs 区域（对齐 Amis localeable 的 moment.locale 全局切换）。 */
export function syncDayjsLocale(locale?: string, fallbackLocale = 'zh-CN'): string {
  const resolved = resolveDayjsLocale(locale, fallbackLocale)
  dayjs.locale(resolved)
  return resolved
}

/** 不切全局，按指定 locale 取星期短名 / 月短名 / 周首，供日历和滚轮按调用方 locale 渲染。 */
export function dayjsLocaleData(locale?: string, fallbackLocale = 'zh-CN'): DayjsLocaleInfo {
  const name = resolveDayjsLocale(locale, fallbackLocale)
  const entry = dayjsWithLocales.Ls?.[name]
  const weekStart = typeof entry?.weekStart === 'number' && entry.weekStart >= 0 && entry.weekStart <= 6 ? entry.weekStart : 0
  const monthsShort = Array.from({ length: 12 }, (_, month) => dayjs().locale(name).month(month).format('MMM'))
  const sunday = dayjs('2023-01-01').locale(name)
  const weekdaysMin = Array.from({ length: 7 }, (_, day) => sunday.add(day, 'day').format('dd'))
  return { name, weekStart, monthsShort, weekdaysMin }
}

/** 按指定 locale 格式化日期；未传 locale 时沿用当前全局 dayjs 区域。 */
export function formatDayjsDate(
  value: Dayjs | Date | string | number,
  format: string,
  locale?: string,
  fallbackLocale = 'zh-CN',
): string {
  const name = locale ? resolveDayjsLocale(locale, fallbackLocale) : undefined
  const date = dayjs(value)
  return (name ? date.locale(name) : date).format(format)
}

/** dayjs core 不内置 quarter 单位；这里统一按自然季度换算，供公式/日历/范围共用。 */
export function dayjsQuarter(value: Dayjs): number {
  return Math.floor(value.month() / 3) + 1
}

export function dayjsStartOfQuarter(value: Dayjs): Dayjs {
  return value.month(Math.floor(value.month() / 3) * 3).startOf('month')
}

export function dayjsEndOfQuarter(value: Dayjs): Dayjs {
  return dayjsStartOfQuarter(value).add(2, 'month').endOf('month')
}

export function dayjsAddQuarters(value: Dayjs, amount: number): Dayjs {
  return value.add(amount * 3, 'month')
}

// 默认沿用原实现的 zh-cn，直到 VamisRoot / SDK 按 locale 调用 syncDayjsLocale。
dayjs.locale('zh-cn')
