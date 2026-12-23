<script setup lang="ts">
import { computed } from 'vue'
import {
  taskBtnText,
  taskCanOperate,
  taskCanRetry,
  taskItems,
  taskLabel,
  taskNameLabel,
  taskOperationLabel,
  taskRemark,
  taskRemarkLabel,
  taskRetryBtnText,
  taskStatus,
  taskStatusLabelClass,
  taskStatusLabel,
  taskStatusText,
  resolveClassName,
  useData,
  type SchemaObject,
} from '@vamis/core'
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@vamis/ui'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, unknown>
  disabled?: boolean
}>()
const data = useData()
const items = computed(() => taskItems(props.schema, data.value))
const nameCol = computed(() => taskNameLabel(props.schema))
const statusCol = computed(() => taskStatusLabel(props.schema))
const remarkCol = computed(() => taskRemarkLabel(props.schema))
const opCol = computed(() => taskOperationLabel(props.schema))
const goText = computed(() => taskBtnText(props.schema))
const retryText = computed(() => taskRetryBtnText(props.schema))

</script>

<template>
  <div data-vamis-tasks :name="typeof schema.name === 'string' ? schema.name : undefined">
    <Table :class="resolveClassName(schema.tableClassName, data)">
      <TableHeader>
        <TableRow>
          <TableHead>{{ nameCol }}</TableHead>
          <TableHead>{{ opCol }}</TableHead>
          <TableHead>{{ statusCol }}</TableHead>
          <TableHead>{{ remarkCol }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="(item, i) in items" :key="i">
          <TableCell>{{ taskLabel(item, data) }}</TableCell>
          <TableCell>
            <Button
              v-if="taskCanRetry(item)"
              size="sm"
              variant="destructive"
              type="button"
              :class="resolveClassName(schema.retryBtnClassName || schema.btnClassName, data)"
            >{{ retryText }}</Button>
            <Button
              v-else-if="taskStatus(item) !== 2"
              size="sm"
              variant="outline"
              type="button"
              :class="resolveClassName(schema.btnClassName, data)"
              :disabled="!taskCanOperate(item)"
            >{{ goText }}</Button>
          </TableCell>
          <TableCell>
            <span class="label" :class="taskStatusLabelClass(item)">{{ taskStatusText(schema, item) }}</span>
          </TableCell>
          <TableCell class="vamis-tasks__remark">{{ taskRemark(item, data) }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
</template>
