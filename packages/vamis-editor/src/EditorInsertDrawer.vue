<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { cloneSchema, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { Input, ScrollArea, Sheet, SheetContent, SheetTitle, Tabs, TabsList, TabsTrigger } from '@maxid-open/vamis-ui'
import { primaryRegionKey, type EditorManager, type InsertPanelRequest, type ScaffoldRequest } from './manager'
import type { SubRendererInfo } from './plugin'
import { matchesPaletteKeyword, matchesPaletteScope, paletteGroups } from './palette'
import { buildDrawerGroups } from './drawer-order'
import EditorRendererIcon from './EditorRendererIcon.vue'
import { useEditorTranslate } from './editor-i18n'
import './editor.css'

const props = defineProps<{
  request: InsertPanelRequest | null
  manager: EditorManager
}>()
const emit = defineEmits<{ close: [] }>()
const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)

const scope = ref<'base' | 'custom'>('base')
const search = ref('')

watch(
  () => props.request,
  (req) => {
    if (req) {
      search.value = ''
      scope.value = 'base'
    }
  },
)

const groups = computed(() => {
  void props.manager.state.version
  const source = props.manager.state.availableRenderers
  const regionKey = props.request?.region || 'body'
  const base = props.request
    ? props.manager.getRenderersForRegion(props.request.targetId, regionKey)
    : source
  const filtered = base.filter((item) =>
    matchesPaletteScope(item, scope.value) && matchesPaletteKeyword(item, search.value),
  )
  const regions = props.request
    ? props.manager.getNodeById(props.request.targetId)?.info?.regions
    : undefined
  const regionConfig = regions?.find((region) => region.key === regionKey)
  const preferTag =
    regionConfig?.preferTag ||
    (regionKey === 'actions' || regionKey === 'buttons'
      ? '按钮'
      : regionKey === 'toolbar'
        ? '工具栏'
        : '')
  return buildDrawerGroups(filtered, paletteGroups, scope.value, { preferTag })
})

function onPick(item: SubRendererInfo) {
  const req = props.request
  if (!req) return
  const schema = cloneSchema((item.scaffold || { type: item.type || item.rendererName || 'tpl' }) as SchemaObject)
  if (item.type && !schema.type) schema.type = item.type
  if (item.scaffoldForm && !item.scaffoldForm.canSkip) {
    const scaffoldRequest: ScaffoldRequest = {
      form: item.scaffoldForm,
      value: schema,
      subRenderer: item,
      targetId: req.targetId,
      region: req.region || 'body',
      beforeId: req.beforeId,
      mode: req.mode,
    }
    props.manager.state.scaffoldRequest = scaffoldRequest
    emit('close')
    return
  }
  if (req.mode === 'replace') {
    const ok = props.manager.replaceChild(req.targetId, schema, item)
    if (ok) emit('close')
    return
  }
  const target = props.manager.getNodeById(req.targetId)
  const region = req.region || (target ? primaryRegionKey(target) : 'body')
  props.manager.addChild(req.targetId, region, schema, req.beforeId, item)
}
</script>

<template>
  <Sheet :open="!!request" @update:open="(open) => { if (!open) emit('close') }">
    <SheetContent
      side="left"
      :show-close-button="true"
      :close-label="t('Editor.insertDrawer.closeAria')"
      class="vamis-editor-insert-drawer flex w-[417px] max-w-[417px] flex-col gap-0 p-0 sm:max-w-[417px]"
    >
      <div class="vamis-editor-insert-drawer__header shrink-0 px-4 pt-4">
        <div class="pr-8">
          <SheetTitle class="text-base font-medium">{{ request?.mode === 'replace' ? t('Editor.insertDrawer.replaceTitle') : t('Editor.insertDrawer.insertTitle') }}</SheetTitle>
          <p class="mt-1 text-xs text-muted-foreground">{{ t('Editor.leftPanel.components') }}</p>
        </div>
        <Tabs v-model="scope" class="vamis-editor-insert-drawer__tabs mt-3 text-sm">
          <TabsList class="vamis-editor-insert-drawer__tabs-list">
            <TabsTrigger value="base" class="vamis-editor-insert-drawer__tabs-trigger" data-scope-tab="base">{{ t('Editor.palette.systemComponents') }}</TabsTrigger>
            <TabsTrigger value="custom" class="vamis-editor-insert-drawer__tabs-trigger" data-scope-tab="custom">{{ t('Editor.palette.customComponents') }}</TabsTrigger>
          </TabsList>
        </Tabs>
        <div class="py-3">
          <Input v-model="search" :placeholder="t('Editor.palette.searchPlaceholder')" :aria-label="t('Editor.insertDrawer.searchAria')" />
        </div>
      </div>
      <ScrollArea class="min-h-0 flex-1">
        <div class="px-4 pb-4">
          <section v-for="group in groups" :key="group.title" class="vamis-editor-insert-drawer__group">
            <h3 class="py-2 text-xs font-medium text-muted-foreground">{{ group.title }}</h3>
            <div class="vamis-editor-insert-drawer__grid">
              <button
                v-for="item in group.items"
                :key="`${group.title}:${item.id}`"
                type="button"
                class="vamis-editor-insert-drawer__item"
                :title="item.description || item.name"
                @click="onPick(item)"
              >
                <EditorRendererIcon :icon="item.pluginIcon || item.icon" :size="16" />
                <span class="truncate">{{ item.name }}</span>
              </button>
            </div>
          </section>
          <p v-if="!groups.length" class="py-8 text-center text-xs text-muted-foreground">{{ t('Editor.palette.noMatch') }}</p>
        </div>
      </ScrollArea>
    </SheetContent>
  </Sheet>
</template>
