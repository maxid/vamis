import { computed, ref } from 'vue'
import type { AdminStyleConfig } from '@maxid-open/vamis-pro'
import { parseAppearanceConfig, readAppearanceConfig, themeBrandColor, writeAppearanceConfig } from './appearance'

/** 演示站「样式设计」右侧抽屉的草稿、导入校验、即时样式补丁与本地持久化。 */
export function createProDemoStyleDesigner() {
  const style = ref<AdminStyleConfig>(readAppearanceConfig())
  const designerOpen = ref(false)
  const styleDraft = ref(JSON.stringify(style.value, null, 2))
  const styleError = ref('')

  function persistStyle(next: AdminStyleConfig) {
    writeAppearanceConfig(next)
    style.value = readAppearanceConfig()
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
