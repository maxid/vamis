<script setup lang="ts">
import { useEnv } from '@vamis/core'
import { Button, VamisIcon } from '@vamis/ui'

defineProps<{
  pending?: boolean
  canAdd?: boolean
  canEdit?: boolean
  canRemove?: boolean
  disabled?: boolean
  editLabel?: string
  showEditIcon?: boolean
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
  add: []
  edit: []
  remove: []
}>()

const env = useEnv()
</script>

<template>
  <div class="flex flex-wrap items-center gap-1">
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
