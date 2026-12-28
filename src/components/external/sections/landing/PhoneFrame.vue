<script setup>
/** A phone bezel around whatever the slot holds (a screenshot or a drawn screen). Decorative framing only. */
defineProps({
  /** Accessible name of the whole phone; omit when the content is described elsewhere. */
  label: { type: String, default: '' }
})
</script>

<template>
  <div
    class="box-border overflow-hidden rounded-[2.4rem] border-8 border-ink-900 bg-ink-900 shadow-[0_24px_50px_rgba(43,20,24,0.32)]"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
  >
    <div class="overflow-hidden rounded-[1.75rem] bg-cream-50">
      <slot />
    </div>
  </div>
</template>
