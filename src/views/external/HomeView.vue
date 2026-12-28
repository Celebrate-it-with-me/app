<script setup>
import LandingHero from '@/components/external/sections/landing/LandingHero.vue'
import LandingDesigns from '@/components/external/sections/landing/LandingDesigns.vue'
import LandingFeatures from '@/components/external/sections/landing/LandingFeatures.vue'
import LandingHowItWorks from '@/components/external/sections/landing/LandingHowItWorks.vue'
import LandingVoices from '@/components/external/sections/landing/LandingVoices.vue'
import LandingPricing from '@/components/external/sections/landing/LandingPricing.vue'
import LandingFaq from '@/components/external/sections/landing/LandingFaq.vue'
import LandingCta from '@/components/external/sections/landing/LandingCta.vue'
import MobileCtaBar from '@/components/external/sections/landing/MobileCtaBar.vue'
import { SHOW_VOICES, VOICES } from '@/config/landing'
</script>

<template>
  <div>
    <LandingHero />
    <LandingDesigns />
    <LandingFeatures />
    <LandingHowItWorks />
    <LandingVoices v-if="SHOW_VOICES" :items="VOICES" />
    <LandingPricing />
    <LandingFaq />
    <LandingCta />
    <MobileCtaBar />
  </div>
</template>
