<script setup lang="ts">
import { computed, inject } from 'vue'
import { EnvKey, VamisRoot, cloneSchema, createDefaultEnv, getDefaultLocale, normalizeLocale, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { Button, HoverCard, HoverCardContent, HoverCardTrigger } from '@maxid-open/vamis-ui'
import type { SubRendererInfo } from './plugin'
import EditorRendererIcon from './EditorRendererIcon.vue'
import { useEditorTranslate } from './editor-i18n'

const props = defineProps<{
  item: SubRendererInfo
}>()

const emit = defineEmits<{
  insert: [item: SubRendererInfo]
  dragstart: [event: DragEvent, item: SubRendererInfo]
  dragend: [event: DragEvent]
}>()

const translator = useEditorTranslate()
const ancestorEnv = inject(EnvKey, undefined)
const previewLocale = computed(() => normalizeLocale(ancestorEnv?.locale || getDefaultLocale()))
const previewTranslate: TranslateFn = (key, data) => translator.value(key, data)
const t: TranslateFn = (key, data) => translator.value(key, data)

const previewEnv = createDefaultEnv({ parseLocation: false })
previewEnv.jumpTo = () => {}

const docHref = computed(() => {
  const link = props.item.docLink || `/components/${props.item.type || props.item.rendererName || ''}`
  try {
    return new URL(link, window.location.origin).href
  } catch {
    return link
  }
})

const previewSchema = computed<SchemaObject | undefined>(() => {
  const source = props.item.previewSchema
  if (!source || typeof source !== 'object' || !source.type) return undefined
  const cloned = cloneSchema(source) as Record<string, unknown>
  delete cloned.api
  delete cloned.initApi
  delete cloned.onEvent
  return cloned as SchemaObject
})
</script>

<template>
  <div
    class="vamis-editor-palette-item"
    :data-palette-id="item.id"
    :data-palette-type="item.type || item.rendererName"
  >
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="vamis-editor-palette-main justify-start text-left"
      draggable="true"
      :aria-label="t('Editor.palette.addAria', { name: item.name })"
      @click="emit('insert', item)"
      @dragstart="emit('dragstart', $event, item)"
      @dragend="emit('dragend', $event)"
    >
      <EditorRendererIcon
        class="vamis-editor-palette-icon"
        :icon="item.pluginIcon || item.icon"
        :size="16"
      />
      <span class="vamis-editor-palette-label truncate">{{ item.name }}</span>
    </Button>

    <HoverCard :open-delay="40" :close-delay="200">
      <HoverCardTrigger as-child>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          class="vamis-editor-palette-help ae-RendererIcon"
          :data-help-icon="item.name"
          :aria-label="t('Editor.palette.detailAria', { name: item.name })"
          @click.stop.prevent
          @mousedown.stop
          @dragstart.stop.prevent
        >
          <EditorRendererIcon icon="editor-help" :size="16" />
        </Button>
      </HoverCardTrigger>
      <HoverCardContent
        side="right"
        align="center"
        :side-offset="8"
        class="vamis-editor-renderer-thumb z-[2600]"
      >
        <div class="vamis-editor-renderer-title">{{ item.name }}</div>
        <div v-if="item.description" class="vamis-editor-renderer-desc">{{ item.description }}</div>
        <a
          class="vamis-editor-renderer-link"
          :href="docHref"
          target="_blank"
          rel="noopener noreferrer"
        >{{ t('Editor.palette.detail') }}</a>
        <div v-if="previewSchema" class="vamis-editor-renderer-preview">
          <div class="vamis-editor-renderer-preview-inner" inert>
            <VamisRoot :schema="previewSchema" :env="previewEnv" :locale="previewLocale" :translate="previewTranslate" />
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  </div>
</template>
