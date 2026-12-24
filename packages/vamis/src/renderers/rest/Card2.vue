<script setup lang="ts">
import { computed } from 'vue'
import { SchemaRenderer, asArray, resolveClassName, useData, type SchemaObject } from '@maxid-open/vamis-core'
import { Card, CardContent } from '@maxid-open/vamis-ui'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const body = computed(() => asArray(props.schema.body))
</script>

<template>
  <Card>
    <CardContent :class="[resolveClassName(schema.bodyClassName, data), 'space-y-2 p-4']">
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </CardContent>
  </Card>
</template>
