import { computed, ref } from 'vue'
import {
  PRO_STYLE_URL_PARAM_KEYS,
  checkBrandColorContrast,
  parseProStyleUrlParams,
  serializeProStyleUrlParams,
  type ProPreferences,
} from '@maxid-open/vamis-pro'
import type { AdminStyleConfig } from '@maxid-open/vamis-pro'
import { createProPreferencesStore } from '@maxid-open/vamis-pro/runtime'
import { hydrateSiteChrome, parseThemePack, writeSiteChrome } from '../docs/site-chrome'
import { THEME_BRAND_COLOR, parseAppearanceConfig, PRO_APPEARANCE_KEY, themeBrandColor } from './appearance'

const STYLE_PERSIST_KEYS = [
  'layout',
  'brandPlacement',
  'breadcrumbPlacement',
  'asideDark',
  'sidebarWidth',
  'headerHeight',
  'sidebarFolded',
  'showFooter',
  'showAsideFooter',
  'appearance',
  'contentWidth',
  'contentMaxWidth',
  'showHeader',
  'showMenu',
  'menuHeader',
  'fixedHeader',
] as const

/** 预设品牌色板：色值直接来自 `THEME_BRAND_COLOR` 单一真源（不硬编码第二份 hex）。 */
export const BRAND_COLOR_PRESETS: readonly { theme: keyof typeof THEME_BRAND_COLOR; color: string }[] =
  (Object.keys(THEME_BRAND_COLOR) as Array<keyof typeof THEME_BRAND_COLOR>).map((theme) => ({
    theme,
    color: THEME_BRAND_COLOR[theme],
  }))

const URL_APPEARANCE_KEYS = ['theme', 'dark', 'density', 'chromeRadius', 'brandColor', 'colorWeak', 'grayMode'] as const

function splitUrlStyleParams(parsed: Partial<ProPreferences>): AdminStyleConfig {
  const shellPart: Record<string, unknown> = {}
  const appearancePart: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(parsed)) {
    if (value === undefined) continue
    if ((URL_APPEARANCE_KEYS as readonly string[]).includes(key)) appearancePart[key] = value
    else shellPart[key] = value
  }
  return parseAppearanceConfig({
    ...shellPart,
    ...(Object.keys(appearancePart).length ? { appearance: appearancePart } : {}),
  })
}

async function writeTextClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
  return false
}

function toStoredLayout(style: AdminStyleConfig): AdminStyleConfig {
  const appearance = { ...(style.appearance ?? {}) }
  delete appearance.theme
  delete appearance.dark
  delete appearance.density
  const stored: AdminStyleConfig = { ...style }
  if (Object.keys(appearance).length) stored.appearance = appearance
  else delete stored.appearance
  return stored
}

function syncSiteChrome(style: AdminStyleConfig): void {
  const appearance = style.appearance
  if (appearance && (appearance.theme !== undefined || appearance.dark !== undefined || appearance.density !== undefined)) {
    writeSiteChrome({
      pack: appearance.theme !== undefined ? parseThemePack(appearance.theme) : undefined,
      dark: appearance.dark,
      density: appearance.density,
    })
  }
}

/** 演示站「样式设计」右侧抽屉的草稿、导入校验、即时样式补丁与本地持久化（复用包内偏好 store）。 */
export function createProDemoStyleDesigner() {
  const prefsStore = createProPreferencesStore({
    namespace: 'vamis-pro-demo',
    storageKey: PRO_APPEARANCE_KEY,
    persistKeys: STYLE_PERSIST_KEYS,
  })

  function readStoredStyle(): AdminStyleConfig {
    let stored: AdminStyleConfig
    try {
      stored = parseAppearanceConfig(prefsStore.load())
    } catch {
      stored = parseAppearanceConfig({})
    }
    const chrome = hydrateSiteChrome()
    return {
      ...stored,
      appearance: {
        ...stored.appearance,
        theme: chrome.pack,
        dark: chrome.dark,
        density: chrome.density,
      },
    }
  }

  const style = ref<AdminStyleConfig>(readStoredStyle())
  const designerOpen = ref(false)
  const styleDraft = ref(JSON.stringify(style.value, null, 2))
  const styleError = ref('')
  const styleNotice = ref('')
  const hasUrlPreview = ref(false)

  function persistStyle(next: AdminStyleConfig) {
    syncSiteChrome(next)
    prefsStore.clear()
    prefsStore.save(toStoredLayout(next) as Parameters<typeof prefsStore.save>[0])
    style.value = readStoredStyle()
    styleDraft.value = JSON.stringify(style.value, null, 2)
    styleError.value = ''
    hasUrlPreview.value = false
  }

  function openDesigner() {
    styleDraft.value = JSON.stringify(style.value, null, 2)
    styleError.value = ''
    designerOpen.value = true
  }

  function closeDesigner() {
    designerOpen.value = false
  }

  function applyStyleDraft() {
    try {
      persistStyle(parseAppearanceConfig(JSON.parse(styleDraft.value)))
    } catch (error) {
      styleError.value = error instanceof Error ? error.message : 'INVALID_STYLE'
    }
  }

  function patchStyle(partial: AdminStyleConfig) {
    styleNotice.value = ''
    persistStyle(parseAppearanceConfig({
      ...style.value,
      ...partial,
      appearance: { ...style.value.appearance, ...partial.appearance },
    }))
  }

  /** 恢复默认外观（清除自定义壳字段并回到云舍浅色紧凑），立即持久化。 */
  function resetStyle() {
    styleNotice.value = ''
    persistStyle(parseAppearanceConfig({ appearance: { theme: 'cxd', dark: false, density: 'compact' } }))
    styleNotice.value = '已恢复默认外观'
  }

  /** 保存当前（含 URL 预览中的）外观到持久化白名单存储。 */
  function saveStyleNow() {
    persistStyle(parseAppearanceConfig(style.value))
    styleNotice.value = '外观已保存'
  }

  /** 放弃 URL 预览，回退到本地已保存的外观。 */
  function discardUrlPreview() {
    hasUrlPreview.value = false
    style.value = readStoredStyle()
    styleDraft.value = JSON.stringify(style.value, null, 2)
    styleNotice.value = '已放弃预览，恢复已保存外观'
  }

  /**
   * 从 URL 参数载入外观**预览**（只改内存 `style.value` 触发壳响应式重渲染，不写 localStorage / 偏好 store）；
   * 用户需点击「保存外观」才会持久化。返回是否成功应用了非空预览。
   */
  function applyStyleFromUrl(search?: string): boolean {
    const rawSearch = search !== undefined ? search : (typeof window !== 'undefined' ? window.location.search : '')
    const parsed = parseProStyleUrlParams(rawSearch)
    if (Object.keys(parsed).length === 0) return false
    const patch = splitUrlStyleParams(parsed)
    const merged = parseAppearanceConfig({
      ...style.value,
      ...patch,
      appearance: { ...style.value.appearance, ...patch.appearance },
    })
    style.value = merged
    styleDraft.value = JSON.stringify(merged, null, 2)
    styleError.value = ''
    hasUrlPreview.value = true
    styleNotice.value = '已从 URL 载入外观预览（尚未写入本地存储）'
    return true
  }

  /** 生成带当前外观白名单参数的分享 URL（保留当前路径与既有非外观 query，不含会话信息）。 */
  function shareStyleUrl(): string {
    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/pro/demo'
    const url = new URL(base)
    for (const key of PRO_STYLE_URL_PARAM_KEYS) url.searchParams.delete(key)
    const flat = {
      ...style.value,
      ...(style.value.appearance ?? {}),
    } as ProPreferences & Record<string, unknown>
    const query = serializeProStyleUrlParams(flat)
    for (const [k, v] of new URLSearchParams(query).entries()) url.searchParams.set(k, v)
    return url.toString()
  }

  async function copyStyleConfig(): Promise<boolean> {
    const ok = await writeTextClipboard(JSON.stringify(style.value, null, 2))
    styleNotice.value = ok ? '已复制外观配置 JSON' : '复制不可用，请直接选中文本框内容复制'
    return ok
  }

  async function copyShareUrl(): Promise<boolean> {
    const ok = await writeTextClipboard(shareStyleUrl())
    styleNotice.value = ok ? '已复制分享链接（打开后可选择保存）' : '复制不可用，请点击地址栏或分享按钮旁链接手动复制'
    return ok
  }

  function clearBrandColor() {
    const appearanceNext = { ...(style.value.appearance ?? {}) }
    delete appearanceNext.brandColor
    persistStyle(parseAppearanceConfig({ ...style.value, appearance: appearanceNext }))
  }

  const appearance = computed(() => style.value.appearance ?? {})
  const brandPickerValue = computed(() => appearance.value.brandColor || themeBrandColor(appearance.value.theme))
  const brandContrastWarning = computed(() => {
    const color = appearance.value.brandColor
    if (!color) return ''
    const result = checkBrandColorContrast(color)
    return result.ok ? '' : result.message
  })

  function onDesignerKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && designerOpen.value) closeDesigner()
  }

  return {
    style,
    designerOpen,
    styleDraft,
    styleError,
    styleNotice,
    hasUrlPreview,
    appearance,
    brandPickerValue,
    brandPresets: BRAND_COLOR_PRESETS,
    brandContrastWarning,
    openDesigner,
    closeDesigner,
    applyStyleDraft,
    patchStyle,
    clearBrandColor,
    resetStyle,
    saveStyleNow,
    discardUrlPreview,
    applyStyleFromUrl,
    shareStyleUrl,
    copyStyleConfig,
    copyShareUrl,
    onDesignerKeydown,
  }
}
