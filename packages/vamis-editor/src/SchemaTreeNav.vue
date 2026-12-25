<script setup lang="ts">
import { Badge } from '@maxid-open/vamis-ui'
import type { OutlineNode, SchemaTreeNode } from './tree'
import { PALETTE_MIME, TREE_MIME } from './palette'

type NavNode = SchemaTreeNode | OutlineNode

const props = defineProps<{
  nodes: NavNode[]
  selectedPath: string
  depth?: number
  hideTypeBadge?: boolean
  selectedRegionPath?: string
}>()

const emit = defineEmits<{
  select: [path: string]
  'select-region': [parentPath: string, regionKey: string]
  drop: [path: string, type: string]
  move: [fromPath: string, toPath: string]
  contextmenu: [path: string, event: MouseEvent, region?: string]
}>()

function isRegionNode(node: NavNode): node is OutlineNode {
  return (node as OutlineNode).isRegion === true
}

function isRowSelected(node: NavNode): boolean {
  return isRegionNode(node)
    ? !!props.selectedRegionPath && props.selectedRegionPath === node.path
    : props.selectedPath === node.path
}

function rowClass(node: NavNode): string {
  const classes: string[] = []
  if (isRowSelected(node)) classes.push('bg-primary/10 text-primary')
  if (isRegionNode(node)) classes.push('vamis-editor-outline-region')
  return classes.join(' ')
}

function onRowClick(node: NavNode) {
  if (isRegionNode(node)) {
    emit('select-region', node.parentPath ?? '', node.regionKey || '')
    return
  }
  emit('select', node.path)
}

function onRowContextMenu(node: NavNode, event: MouseEvent) {
  if (isRegionNode(node)) {
    emit('contextmenu', node.parentPath ?? '', event, node.regionKey || '')
    return
  }
  emit('contextmenu', node.path, event)
}

function onRowDragStart(event: DragEvent, node: NavNode) {
  if (isRegionNode(node)) return
  onDragStart(event, node.path)
}

function onRowDrop(event: DragEvent, node: NavNode) {
  if (isRegionNode(node)) return
  onDrop(event, node.path)
}

function onDragOver(event: DragEvent) {
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
}

function onDragStart(event: DragEvent, path: string) {
  event.dataTransfer?.setData(TREE_MIME, path)
  event.dataTransfer?.setData('text/plain', path)
}

function onDrop(event: DragEvent, path: string) {
  event.preventDefault()
  event.stopPropagation()
  const from = event.dataTransfer?.getData(TREE_MIME) || ''
  if (from && from !== path) {
    emit('move', from, path)
    return
  }
  const type = event.dataTransfer?.getData(PALETTE_MIME) || event.dataTransfer?.getData('text/plain') || ''
  if (type && type !== from) emit('drop', path, type)
}
</script>

<template>
  <div>
    <div v-for="node in nodes" :key="node.id" class="space-y-0.5">
      <button
        type="button"
        :draggable="!isRegionNode(node)"
        class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/70"
        :class="rowClass(node)"
        :style="{ paddingLeft: `${8 + (depth || 0) * 12}px` }"
        :data-outline-path="node.path"
        :data-region-key="isRegionNode(node) ? node.regionKey : undefined"
        :data-node-region="isRegionNode(node) ? node.regionKey : undefined"
        @click="onRowClick(node)"
        @contextmenu.prevent="onRowContextMenu(node, $event)"
        @dragstart="onRowDragStart($event, node)"
        @dragover="onDragOver"
        @drop="onRowDrop($event, node)"
      >
        <span v-if="isRegionNode(node)" class="vamis-editor-outline-region-marker" aria-hidden="true" />
        <Badge
          v-else-if="!hideTypeBadge"
          variant="outline"
          class="border-sidebar-border bg-sidebar-accent/40 font-mono text-[10px] text-sidebar-foreground/80"
          >{{ node.type }}</Badge
        >
        <span class="truncate">{{ node.label }}</span>
      </button>
      <SchemaTreeNav
        v-if="node.children.length"
        :nodes="node.children"
        :selected-path="selectedPath"
        :selected-region-path="selectedRegionPath"
        :hide-type-badge="hideTypeBadge"
        :depth="(depth || 0) + 1"
        @select="emit('select', $event)"
        @select-region="(parentPath, regionKey) => emit('select-region', parentPath, regionKey)"
        @drop="(childPath, type) => emit('drop', childPath, type)"
        @move="(from, to) => emit('move', from, to)"
        @contextmenu="(path, event, region) => emit('contextmenu', path, event, region)"
      />
    </div>
  </div>
</template>
