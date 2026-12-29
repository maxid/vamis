import { computed, ref } from 'vue'
import type { AdminStyleConfig } from '@maxid-open/vamis-pro'
import { createProPreferencesStore } from '@maxid-open/vamis-pro/runtime'
import { hydrateSiteChrome, parseThemePack, writeSiteChrome } from '../docs/site-chrome'
import { parseAppearanceConfig, PRO_APPEARANCE_KEY, themeBrandColor } from './appearance'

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
] as const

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

  function persistStyle(next: AdminStyleConfig) {
    syncSiteChrome(next)
    prefsStore.clear()
    prefsStore.save(toStoredLayout(next) as Parameters<typeof prefsStore.save>[0])
    style.value = readStoredStyle()
    styleDraft.value = JSON.stringify(style.value, null, 2)
    styleError.value = ''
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
    persistStyle(parseAppearanceConfig({
      ...style.value,
      ...partial,
      appearance: { ...style.value.appearance, ...partial.appearance },
    }))
  }

  function clearBrandColor() {
    const appearanceNext = { ...(style.value.appearance ?? {}) }
    delete appearanceNext.brandColor
    persistStyle(parseAppearanceConfig({ ...style.value, appearance: appearanceNext }))
  }

  const appearance = computed(() => style.value.appearance ?? {})
  const brandPickerValue = computed(() => appearance.value.brandColor || themeBrandColor(appearance.value.theme))

  function onDesignerKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && designerOpen.value) closeDesigner()
  }

  return {
    style,
    designerOpen,
    styleDraft,
    styleError,
    appearance,
    brandPickerValue,
    openDesigner,
    closeDesigner,
    applyStyleDraft,
    patchStyle,
    clearBrandColor,
    onDesignerKeydown,
  }
}
