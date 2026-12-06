<script setup lang="ts">
import { useEnv } from '@vamis/core'
import { Button, VamisIcon } from '@vamis/ui'

defineProps<{
  pending?: boolean
  canAdd?: boolean
  canAddChild?: boolean
  canCopy?: boolean
  canEdit?: boolean
  canRemove?: boolean
  disabled?: boolean
  editLabel?: string
  showEditIcon?: boolean
  copyLabel?: string
  showCopyIcon?: boolean
  subAddLabel?: string
  showSubAddIcon?: boolean
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
  add: []
  addChild: []
  copy: []
  edit: []
  remove: []
}>()

const env = useEnv()
</script>

<template>
  <div class="vamis-input-table-actions">
    <template v-if="pending">
      <Button
        class="vamis-input-table-confirm"
        type="button"
        size="icon-sm"
        variant="link"
        :disabled="disabled"
        :data-tooltip="env.translate('save')"
        data-position="top"
        :aria-label="env.translate('save')"
        @click="emit('confirm')"
      >
        <VamisIcon name="check" />
      </Button>
      <Button
        class="vamis-input-table-cancel"
        type="button"
        size="icon-sm"
        variant="link"
        :disabled="disabled"
        :data-tooltip="env.translate('cancel')"
        data-position="top"
        :aria-label="env.translate('cancel')"
        @click="emit('cancel')"
      >
        <VamisIcon name="close" />
      </Button>
    </template>
    <Button
      v-if="canAdd"
      class="vamis-input-table-add-row"
      type="button"
      size="icon-sm"
      variant="link"
      :disabled="disabled"
      :data-tooltip="env.translate('Table.addRow')"
      data-position="top"
      :aria-label="env.translate('Table.addRow')"
      @click="emit('add')"
    >
      <VamisIcon name="plus" />
    </Button>
    <Button
      v-if="canAddChild"
      class="vamis-input-table-sub-add"
      type="button"
      size="icon-sm"
      variant="link"
      :disabled="disabled"
      :data-tooltip="subAddLabel || env.translate('Table.subAddRow')"
      data-position="top"
      :aria-label="subAddLabel || env.translate('Table.subAddRow')"
      @click="emit('addChild')"
    >
      <VamisIcon v-if="showSubAddIcon !== false" name="sub-plus" />
      <span v-if="subAddLabel">{{ subAddLabel }}</span>
    </Button>
    <Button
      v-if="canCopy"
      class="vamis-input-table-copy"
      type="button"
      size="icon-sm"
      variant="link"
      :disabled="disabled"
      :data-tooltip="copyLabel || env.translate('Table.copyRow')"
      data-position="top"
      :aria-label="copyLabel || env.translate('Table.copyRow')"
      @click="emit('copy')"
    >
      <VamisIcon v-if="showCopyIcon !== false" name="copy" />
      <span v-if="copyLabel">{{ copyLabel }}</span>
    </Button>
    <Button
      v-if="canEdit"
      class="vamis-input-table-edit"
      type="button"
      size="icon-sm"
      variant="link"
      :disabled="disabled"
      :data-tooltip="editLabel || env.translate('Table.editRow')"
      data-position="top"
      :aria-label="editLabel || env.translate('Table.editRow')"
      @click="emit('edit')"
    >
      <VamisIcon v-if="showEditIcon !== false" name="pencil" />
      <span v-if="editLabel">{{ editLabel }}</span>
    </Button>
    <Button
      v-if="canRemove"
      class="vamis-input-table-del"
      type="button"
      size="icon-sm"
      variant="link"
      :disabled="disabled"
      :data-tooltip="env.translate('Table.deleteRow')"
      data-position="top"
      :aria-label="env.translate('Table.deleteRow')"
      @click="emit('remove')"
    >
      <VamisIcon name="minus" />
    </Button>
  </div>
</template>
