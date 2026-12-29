<script setup>
/**
 * Photos of sections the current template does not use (the API keeps them, and they still count towards the 4 background
 * photos). A plain list with "Quitar". `remove(section)` must reject when it fails.
 */
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiButton } from '@/ui'
import { photoUrls } from '@/modules/template-picker/utils/sectionPhoto'

const props = defineProps({
  /** `[{ section, url, thumbUrl, ... }]` from GET invitation `images.orphans`. */
  orphans: { type: Array, default: () => [] },
  max: { type: Number, default: 4 },
  disabled: { type: Boolean, default: false },
  remove: { type: Function, required: true }
})
const { t, te } = useI18n()
const busy = ref('')
const failed = ref(false)

const name = section => (te(`sectionPhoto.orphans.sections.${section}`) ? t(`sectionPhoto.orphans.sections.${section}`) : section)

async function drop(section) {
  busy.value = section
  failed.value = false
  try {
    await props.remove(section)
  } catch {
    failed.value = true
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <section v-if="orphans.length" class="flex flex-col gap-3 rounded-xl border border-line bg-white p-4" data-testid="orphan-photos">
    <div>
      <h2 class="text-base font-semibold text-ink-900">{{ t('sectionPhoto.orphans.title') }}</h2>
      <p class="text-sm text-ink-500">{{ t('sectionPhoto.orphans.help', { max }) }}</p>
    </div>
    <ul class="flex flex-col gap-2">
      <li v-for="o in orphans" :key="o.section" class="flex items-center gap-3" :data-orphan="o.section">
        <img v-if="photoUrls(o).thumbUrl" :src="photoUrls(o).thumbUrl" alt="" class="h-12 w-16 shrink-0 rounded-md object-cover ring-1 ring-line" />
        <span class="min-w-0 flex-1 truncate text-sm font-medium text-ink-800">{{ name(o.section) }}</span>
        <UiButton variant="ghost" :loading="busy === o.section" :disabled="disabled || Boolean(busy)" :aria-label="t('sectionPhoto.orphans.removeFor', { section: name(o.section) })" @click="drop(o.section)">
          {{ t('sectionPhoto.orphans.remove') }}
        </UiButton>
      </li>
    </ul>
    <p v-if="failed" class="text-sm text-danger-700" role="alert">{{ t('sectionPhoto.orphans.failed') }}</p>
  </section>
</template>
