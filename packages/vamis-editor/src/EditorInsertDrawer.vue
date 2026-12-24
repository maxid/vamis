<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'
import { Input, ScrollArea, Sheet, SheetContent, SheetTitle } from '@maxid-open/vamis-ui'
import { primaryRegionKey, type EditorManager, type InsertPanelRequest, type ScaffoldRequest } from './manager'
import type { SubRendererInfo } from './plugin'
import { matchesPaletteKeyword, matchesPaletteScope, paletteGroups } from './palette'
import { buildDrawerGroups } from './drawer-order'
import EditorRendererIcon from './EditorRendererIcon.vue'
import './editor.css'

const props = defineProps<{
  request: InsertPanelRequest | null
  manager: EditorManager
}>()
const emit = defineEmits<{ close: [] }>()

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
      close-label="关闭插入组件面板"
      class="vamis-editor-insert-drawer flex w-[417px] max-w-[417px] flex-col gap-0 p-0 sm:max-w-[417px]"
    >
      <div class="vamis-editor-insert-drawer__header shrink-0 px-4 pt-4">
        <div class="pr-8">
          <SheetTitle class="text-base font-medium">{{ request?.mode === 'replace' ? '替换组件面板' : '插入组件面板' }}</SheetTitle>
          <p class="mt-1 text-xs text-muted-foreground">组件</p>
        </div>
        <div class="mt-3 grid grid-cols-2 text-sm" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="scope === 'base'"
            class="border-b-2 py-2"
            :class="scope === 'base' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'"
            @click="scope = 'base'"
          >系统组件</button>
          <button
            type="button"
            role="tab"
            :aria-selected="scope === 'custom'"
            class="border-b-2 py-2"
            :class="scope === 'custom' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'"
            @click="scope = 'custom'"
          >自定义组件</button>
        </div>
        <div class="py-3">
          <Input v-model="search" placeholder="输入关键字查询组件" aria-label="搜索插入组件" />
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
          <p v-if="!groups.length" class="py-8 text-center text-xs text-muted-foreground">没有匹配的组件</p>
        </div>
      </ScrollArea>
    </SheetContent>
  </Sheet>
</template>
