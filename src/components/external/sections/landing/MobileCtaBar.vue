<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiButton } from '@/ui'
import { publicMenuOpen } from '@/composables/usePublicMenu'

/**
 * Fixed bottom bar on phones. It only shows when it adds a button: it steps aside while any primary CTA of the page
 * (`[data-primary-cta]`: hero, each plan, the closing) is in view, while the header menu is open (it has its own
 * button) and while the footer is in view. Without IntersectionObserver it stays hidden rather than duplicate buttons.
 */
const { t } = useI18n()
const ctaVisible = ref(true)
const footerInView = ref(false)
const visible = computed(() => !ctaVisible.value && !footerInView.value && !publicMenuOpen.value)

let ctaObserver
let footerObserver

onMounted(() => {
  if (!('IntersectionObserver' in window)) return
  const inView = new Set()
  const targets = document.querySelectorAll('[data-primary-cta]')
  ctaObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) inView.add(entry.target)
      else inView.delete(entry.target)
    }
    ctaVisible.value = inView.size > 0
  })
  targets.forEach(el => ctaObserver.observe(el))
  if (!targets.length) ctaVisible.value = false

  const footer = document.querySelector('footer')
  if (footer) {
    footerObserver = new IntersectionObserver(([entry]) => {
      footerInView.value = entry.isIntersecting
    })
    footerObserver.observe(footer)
  }
})
onUnmounted(() => {
  ctaObserver?.disconnect()
  footerObserver?.disconnect()
})
</script>

<template>
  <div
    v-if="visible"
    class="ui-enter fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-cream-50/95 px-4 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur md:hidden"
    data-testid="mobile-cta-bar"
  >
    <span class="text-[0.95rem] font-medium leading-tight text-ink-900">{{ t('cta.bar.text') }}</span>
    <UiButton to="/sign-up?code=LANZAMIENTO79" class="min-h-12 shrink-0">{{ t('cta.bar.button') }}</UiButton>
  </div>
</template>
