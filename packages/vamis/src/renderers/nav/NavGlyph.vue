<script setup lang="ts">
import { computed } from 'vue'
import { VAMIS_ICONS, VamisIcon, type VamisIconName } from '@maxid-open/vamis-ui'
import type { ResolvedIcon } from '@maxid-open/vamis-core'
import IconMark from '../IconMark.vue'

const props = defineProps<{
  icon: ResolvedIcon | null
  raw?: string
}>()

/** Vamis 内置 chrome 字形名直接走 VamisIcon；其余（fa / 图片 / svg）仍走 IconMark。 */
const vamisName = computed<VamisIconName | ''>(() => {
  const raw = props.raw
  if (raw && Object.prototype.hasOwnProperty.call(VAMIS_ICONS, raw)) {
    return raw as VamisIconName
  }
  if (props.icon?.kind === 'class' && !props.icon.className.includes(' ')) {
    const name = props.icon.className
    if (Object.prototype.hasOwnProperty.call(VAMIS_ICONS, name)) return name as VamisIconName
  }
  return ''
})
</script>

<template>
  <VamisIcon v-if="vamisName" :name="vamisName" class="vamis-nav__svg" />
  <IconMark v-else-if="icon" :icon="icon" />
</template>
