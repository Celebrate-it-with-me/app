<script setup>
import { useI18n } from 'vue-i18n'
import { UiButton, UiModal } from '@/ui'

defineProps({
  table: { type: Object, default: null },
  saving: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'confirm'])
const { t } = useI18n()
</script>

<template>
  <UiModal
    :open="!!table"
    :title="t('app.seating.clearTable.title')"
    :description="table ? t('app.seating.clearTable.text', { table: table.name, count: table.occupied }, table.occupied) : ''"
    size="sm"
    @update:open="val => !val && emit('close')"
  >
    <p class="rounded-lg bg-warning-50 p-3 text-sm text-warning-700">{{ t('app.seating.clearTable.note') }}</p>
    <template #footer>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <UiButton variant="secondary" :disabled="saving" @click="emit('close')">{{ t('app.seating.cancel') }}</UiButton>
        <UiButton variant="danger" :loading="saving" @click="emit('confirm')">{{ t('app.seating.clearTable.confirm') }}</UiButton>
      </div>
    </template>
  </UiModal>
</template>
