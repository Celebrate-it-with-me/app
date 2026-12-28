<script setup>
import { useI18n } from 'vue-i18n'
import { UiButton } from '@/ui'
import tiara480 from '@/assets/images/brand/tiara-blush-roses-480.webp'
import tiara800 from '@/assets/images/brand/tiara-blush-roses-800.webp'
import tiara1120 from '@/assets/images/brand/tiara-blush-roses.webp'

/**
 * Closing call to action for both of them. A full-bleed wine field with a tiara photo (no envelope: nothing here
 * opens or animates). Phones put the photo on top; lg+ puts it on the right.
 */
const { t } = useI18n()
</script>

<template>
  <section class="bg-wine-900 text-white">
    <div class="grid lg:grid-cols-2">
      <div class="px-5 pb-11 pt-9 sm:px-8 lg:self-center lg:py-[4.5rem] lg:pl-[max(2rem,calc((100vw-71.25rem)/2))] lg:pr-16">
        <h2 class="font-heading text-[2.2rem] leading-[1.06] tracking-[-0.01em] sm:text-5xl text-balance">{{ t('cta.title') }}</h2>
        <p class="mt-4 max-w-[28em] text-lg text-rose-100 text-pretty">{{ t('cta.text') }}</p>
        <UiButton variant="ivory" size="lg" to="/sign-up?code=LANZAMIENTO79" class="mt-6 w-full lg:w-auto" data-primary-cta>
          {{ t('cta.button') }}
        </UiButton>
        <p class="mt-3 text-[0.95rem] text-rose-100">{{ t('cta.note') }}</p>
      </div>
      <img
        :srcset="`${tiara480} 480w, ${tiara800} 640w, ${tiara1120} 1120w`"
        sizes="(min-width: 1024px) 50vw, 100vw"
        :src="tiara800"
        width="640"
        height="800"
        loading="lazy"
        decoding="async"
        :alt="t('cta.photoAlt')"
        class="order-first block h-[15.6rem] w-full object-cover object-[40%_62%] lg:order-last lg:h-[32.5rem]"
      />
    </div>
  </section>
</template>
