<script setup lang="ts">
import { computed } from 'vue'
import { ScrollArea } from '@maxid-open/vamis-ui'
import type { EditorManager } from './manager'
import { buildDropRegionRows } from './interactions'
import { useEditorTranslate } from './editor-i18n'

const translator = useEditorTranslate()

const props = defineProps<{
  manager: EditorManager
  sourceId?: string | null
  sourcePath?: string | null
  activeRowKey?: string | null
}>()

const emit = defineEmits<{
  rowDragover: [event: DragEvent, rowKey: string, nodeId: string, region: string]
  rowDragleave: [event: DragEvent, rowKey: string]
  rowDrop: [event: DragEvent, rowKey: string, nodeId: string, region: string]
}>()

const rows = computed(() => {
  void props.manager.state.version
  const root = props.manager.getNodeByPath('')
  return buildDropRegionRows(root, {
    excludeId: props.sourceId || undefined,
    excludePath: props.sourcePath ?? undefined,
  })
})
</script>

<template>
  <div class="vamis-editor-outline-drop-wrap">
    <div class="vamis-editor-outline-drop-tip" data-outline-drop-tip>{{ translator('Editor.outlineDrop.tip') }}</div>
    <ScrollArea class="min-h-0 flex-1">
      <div class="vamis-editor-outline-drop" data-outline-drop-list>
        <div
          v-for="row in rows"
          :key="row.key"
          class="vamis-editor-outline-drop-node"
          :class="{ 'is-active': activeRowKey === row.key }"
          :data-node-id="row.nodeId"
          :data-node-region="row.region"
          :data-row-key="row.key"
          data-drop-row="true"
          @dragover.prevent="emit('rowDragover', $event, row.key, row.nodeId, row.region)"
          @dragleave="emit('rowDragleave', $event, row.key)"
          @drop.stop.prevent="emit('rowDrop', $event, row.key, row.nodeId, row.region)"
        >{{ row.label }}</div>
      </div>
    </ScrollArea>
  </div>
</template>
