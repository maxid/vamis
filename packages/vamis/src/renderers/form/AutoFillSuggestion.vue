<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Dialog, DialogCloseButton, DialogContent, DialogFooter, DialogHeader, DialogTitle, Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@maxid-open/vamis-ui'
import {
  autoFillConfig,
  dialogSizeClass,
  drawerSize,
  overlayFrameStyle,
  useEnv,
  type AutoFillMode,
  type OverlayContainer,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import AutoFillSuggestionPanel from './AutoFillSuggestionPanel.vue'

const props = defineProps<{
  schema: SchemaObject
  data: PlainObject
  mode: AutoFillMode
  target?: HTMLElement | null
  container?: OverlayContainer
  position?: string
  offset?: [number, number]
}>()

const emit = defineEmits<{
  confirm: [selection: unknown]
  cancel: []
}>()

const env = useEnv()
const config = computed(() => autoFillConfig(props.schema))
const panel = ref<InstanceType<typeof AutoFillSuggestionPanel> | null>(null)
const title = computed(() => env.translate('FormItem.autoFillSuggest'))
const dialogClass = computed(() => dialogSizeClass({ size: config.value?.size }))
const dialogStyle = computed(() => overlayFrameStyle({ size: config.value?.size }, 'dialog'))
const DRAWER_WIDTHS: Record<string, string> = {
  '': '400px',
  xs: '200px',
  sm: '300px',
  md: '500px',
  lg: '800px',
  xl: '90%',
}
const drawerStyle = computed(() => {
  const size = drawerSize({ size: config.value?.size })
  const width = DRAWER_WIDTHS[size] || '500px'
  return {
    ...overlayFrameStyle({ size: config.value?.size }, 'drawer'),
    width,
    maxWidth: width,
  }
})
const popOverClass = computed(() => ({
  'vamis-auto-fill-popover': true,
  'Autofill-popOver': true,
  [config.value?.popOverClassName || '']: !!config.value?.popOverClassName,
}))
const popOverStyle = computed(() => ({
  minWidth: props.target ? `${props.target.offsetWidth}px` : undefined,
}))

function confirm() {
  panel.value?.confirm()
}

function cancel() {
  emit('cancel')
}
</script>

<template>
  <Dialog
    v-if="mode === 'dialog'"
    :open="true"
    @update:open="(open) => !open && cancel()"
  >
    <DialogContent
      class="vamis-picker__dialog auto-fill-dialog"
      :class="dialogClass"
      :style="dialogStyle"
      :show-close-button="false"
    >
      <DialogHeader class="vamis-picker__dialog-header">
        <DialogTitle>{{ title }}</DialogTitle>
        <DialogCloseButton class="vamis-picker__dialog-close" :label="env.translate('Dialog.close')" />
      </DialogHeader>
      <div class="vamis-picker__dialog-body">
        <AutoFillSuggestionPanel
          ref="panel"
          :schema="schema"
          :data="data"
          @confirm="(value) => emit('confirm', value)"
          @cancel="cancel"
        />
      </div>
      <DialogFooter class="vamis-picker__dialog-footer">
        <Button type="button" variant="outline" @click="cancel">
          {{ env.translate('cancel') }}
        </Button>
        <Button type="button" @click="confirm">
          {{ env.translate('confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <Sheet
    v-else-if="mode === 'drawer'"
    :open="true"
    @update:open="(open) => !open && cancel()"
  >
    <SheetContent
      class="vamis-picker__drawer auto-fill-dialog"
      :style="drawerStyle"
      side="right"
      :show-close-button="false"
    >
      <SheetHeader class="vamis-picker__drawer-header">
        <SheetTitle class="vamis-picker__drawer-title">{{ title }}</SheetTitle>
          <DialogCloseButton class="vamis-picker__drawer-close" :label="env.translate('Dialog.close')" />
      </SheetHeader>
      <div class="vamis-picker__drawer-body">
        <AutoFillSuggestionPanel
          ref="panel"
          :schema="schema"
          :data="data"
          @confirm="(value) => emit('confirm', value)"
          @cancel="cancel"
        />
      </div>
      <SheetFooter class="vamis-picker__drawer-footer">
        <Button type="button" variant="outline" @click="cancel">
          {{ env.translate('cancel') }}
        </Button>
        <Button type="button" @click="confirm">
          {{ env.translate('confirm') }}
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
  <VamisOverlay
    v-else
    :show="true"
    :target="target"
    :container="container"
    :placement="position || 'auto'"
    :offset="offset"
    layer-class="vamis-auto-fill-popover-layer"
    @outside="cancel"
  >
    <div class="vamis-auto-fill-popover" :class="popOverClass" :style="popOverStyle">
      <div class="vamis-auto-fill-panel">
        <div class="vamis-auto-fill-panel__body">
          <AutoFillSuggestionPanel
            ref="panel"
            :schema="schema"
            :data="data"
            @confirm="(value) => emit('confirm', value)"
            @cancel="cancel"
          />
        </div>
        <div class="vamis-auto-fill-panel__footer">
          <Button type="button" variant="outline" @click="cancel">
            {{ env.translate('cancel') }}
          </Button>
          <Button type="button" @click="confirm">
            {{ env.translate('confirm') }}
          </Button>
        </div>
      </div>
    </div>
  </VamisOverlay>
</template>
