<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { cloneSchema, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { Button, Input, Sheet, SheetContent, SheetTitle } from '@maxid-open/vamis-ui'
import type { EditorManager, SubRendererPanelRequest } from './manager'
import type { SubRendererInfo } from './plugin'
import { matchesPaletteKeyword } from './palette'
import EditorRendererIcon from './EditorRendererIcon.vue'
import { useEditorTranslate } from './editor-i18n'
import './editor.css'

const props = defineProps<{
  request: SubRendererPanelRequest | null
  manager: EditorManager
}>()
const emit = defineEmits<{ close: [] }>()
const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)

const search = ref('')
const activeTag = ref('全部')
const selectedId = ref('')

watch(
  () => props.request,
  () => {
    search.value = ''
    activeTag.value = '全部'
    selectedId.value = ''
  },
)

function itemTags(item: SubRendererInfo): string[] {
  const tags = (Array.isArray(item.tags) ? item.tags : item.tags ? [item.tags] : [])
    .map((tag) => String(tag).trim())
    .filter(Boolean)
  return tags.length ? tags : ['自定义']
}

const baseRenderers = computed(() => {
  void props.manager.state.version
  const source = props.manager.state.availableRenderers
  return props.request
    ? props.manager.getRenderersForRegion(props.request.targetId, props.request.region || 'body')
    : source
})

const matchedRenderers = computed(() =>
  baseRenderers.value.filter((item) => matchesPaletteKeyword(item, search.value)),
)

watch(search, () => {
  if (selectedId.value && !matchedRenderers.value.some((item) => item.id === selectedId.value)) {
    selectedId.value = ''
  }
})

const tagKeys = computed(() => {
  const keys = new Set<string>()
  for (const item of matchedRenderers.value) {
    for (const tag of itemTags(item)) keys.add(tag)
  }
  return ['全部', ...keys]
})

const currentTag = computed(() =>
  tagKeys.value.includes(activeTag.value) ? activeTag.value : '全部',
)

const visibleItems = computed(() =>
  currentTag.value === '全部'
    ? matchedRenderers.value
    : matchedRenderers.value.filter((item) => itemTags(item).includes(currentTag.value)),
)

const selectedRenderer = computed(
  () =>
    baseRenderers.value.find((item) => item.id === selectedId.value) ||
    props.manager.state.availableRenderers.find((item) => item.id === selectedId.value),
)

const targetNode = computed(() =>
  props.manager.getNodeById(props.request?.targetId || ''),
)
const targetName = computed(
  () => targetNode.value?.info?.name || targetNode.value?.label || t('Editor.subPicker.containerFallback'),
)
const regionLabel = computed(() => {
  const region = props.request?.region || ''
  return (
    (targetNode.value?.info?.regions || []).find((item) => item.key === region)?.label || region
  )
})

function confirmSelected() {
  const item = selectedRenderer.value
  if (item) confirmWith(item)
}

function confirmWith(item: SubRendererInfo) {
  const req = props.request
  if (!req) return
  const schema = cloneSchema(
    (item.scaffold || { type: item.type || item.rendererName || 'tpl' }) as SchemaObject,
  )
  if (item.type && !schema.type) schema.type = item.type

  if (item.scaffoldForm) {
    props.manager.state.scaffoldRequest = {
      form: item.scaffoldForm,
      value: schema,
      subRenderer: item,
      targetId: req.mode === 'replace' ? req.originId || req.targetId : req.targetId,
      region: req.region,
      beforeId: req.beforeId,
      mode: req.mode,
    }
    emit('close')
    return
  }

  if (req.mode === 'replace') {
    const ok = props.manager.replaceChild(req.originId || req.targetId, schema, item)
    if (ok) emit('close')
    return
  }

  const child = props.manager.addChild(req.targetId, req.region || 'body', schema, req.beforeId, item)
  if (child) {
    props.manager.setActiveId(child.id)
    emit('close')
  }
}
</script>

<template>
  <Sheet :open="!!request" @update:open="(open) => { if (!open) emit('close') }">
    <SheetContent
      side="left"
      :show-close-button="true"
      :close-label="t('Editor.dialog.close')"
      class="vamis-editor-sub-picker flex w-[500px] max-w-[500px] flex-col gap-0 p-0 sm:max-w-[500px]"
      data-testid="sub-renderer-picker"
    >
      <div class="vamis-editor-sub-picker__header">
        <SheetTitle class="text-base font-medium">
          <template v-if="request?.mode === 'replace'">{{ t('Editor.subPicker.changeTypeTitle') }}</template>
          <template v-else>
            {{ t('Editor.subPicker.insertToPrefix') }} <code class="vamis-editor-sub-picker__target">{{ targetName }} &gt; {{ regionLabel }}</code>
          </template>
        </SheetTitle>
      </div>

      <div class="vamis-editor-sub-picker__search">
        <Input v-model="search" :placeholder="t('Editor.subPicker.searchPlaceholder')" :aria-label="t('Editor.subPicker.searchAria')" />
      </div>

      <div class="vamis-editor-sub-picker__body">
        <ul class="vamis-editor-sub-picker__tags">
          <li v-for="tag in tagKeys" :key="tag">
            <button
              type="button"
              :class="{ 'is-active': currentTag === tag }"
              :data-tag="tag"
              @click="activeTag = tag"
            >{{ tag === '全部' ? t('Editor.subPicker.allTags') : tag }}</button>
          </li>
        </ul>

        <div class="vamis-editor-sub-picker__list">
          <ul v-if="visibleItems.length">
            <li
              v-for="item in visibleItems"
              :key="item.id"
              class="vamis-editor-sub-picker__card"
              :class="{ 'is-active': selectedId === item.id }"
              :data-renderer-id="item.id"
              @click="selectedId = item.id"
              @dblclick="confirmWith(item)"
            >
              <div class="vamis-editor-sub-picker__thumb">
                <EditorRendererIcon :icon="item.pluginIcon || item.icon" :size="24" />
              </div>
              <div class="vamis-editor-sub-picker__info">
                <h4>{{ item.name }}</h4>
                <p>{{ item.description || item.name }}</p>
                <a
                  v-if="item.docLink"
                  :href="item.docLink"
                  target="_blank"
                  rel="noreferrer"
                  class="vamis-editor-sub-picker__doc-link"
                  @click.stop
                  @dblclick.stop
                >{{ t('Editor.palette.detail') }}</a>
              </div>
            </li>
          </ul>
          <p v-else class="vamis-editor-sub-picker__empty">{{ t('Editor.subPicker.empty') }}</p>
        </div>
      </div>

      <div class="vamis-editor-sub-picker__footer">
        <Button :disabled="!selectedRenderer" @click="confirmSelected">
          {{ request?.mode === 'replace' ? t('Editor.subPicker.replace') : t('Editor.subPicker.insert') }}
        </Button>
        <Button variant="outline" @click="emit('close')">{{ t('Editor.action.cancel') }}</Button>
      </div>
    </SheetContent>
  </Sheet>
</template>
