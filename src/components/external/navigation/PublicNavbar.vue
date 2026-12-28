<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Menu, X } from 'lucide-vue-next'
import QuinviteLogo from '@/components/brand/QuinviteLogo.vue'
import LocaleSwitch from './LocaleSwitch.vue'
import { UiButton } from '@/ui'
import { publicMenuOpen as open } from '@/composables/usePublicMenu'

const { t } = useI18n()
const route = useRoute()
const menuButton = ref(null)
// Only the landing carries the launch offer; other public pages sign up without a code.
const signUpTo = computed(() => (route.path === '/' ? '/sign-up?code=LANZAMIENTO79' : '/sign-up'))

function closeMenu() {
  if (!open.value) return
  open.value = false
  nextTick(() => menuButton.value?.focus())
}

const links = [
  { label: 'nav.designs', to: { path: '/', hash: '#disenos' } },
  { label: 'nav.party', to: { path: '/', hash: '#fiesta' } },
  { label: 'nav.pricing', to: { path: '/', hash: '#precios' } },
  { label: 'nav.faq', to: { path: '/', hash: '#preguntas' } }
]

watch(() => route.fullPath, () => (open.value = false))
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-line/70 bg-cream-100/90 backdrop-blur" @keydown.esc="closeMenu">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 max-[360px]:gap-1 max-[360px]:px-3 sm:px-6">
      <router-link to="/" class="flex min-h-11 items-center text-ink-900" aria-label="Quinvite" translate="no">
        <QuinviteLogo class="h-8" />
      </router-link>

      <nav class="hidden items-center gap-6 lg:flex" :aria-label="t('nav.primary')">
        <router-link
          v-for="link in links"
          :key="link.label"
          :to="link.to"
          class="inline-flex min-h-11 items-center text-sm font-medium text-ink-700 transition-colors hover:text-ink-900"
        >
          {{ t(link.label) }}
        </router-link>
      </nav>

      <div class="flex items-center gap-2">
        <!-- Always visible, also on phones: many families read better in English. -->
        <LocaleSwitch />
        <UiButton variant="ghost" to="/sign-in" class="max-lg:hidden">{{ t('common.signIn') }}</UiButton>
        <UiButton :to="signUpTo" class="max-lg:hidden">{{ t('nav.startFree') }}</UiButton>
        <button
          ref="menuButton"
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-cream-200 focus-visible:outline-2 focus-visible:outline-rose-400 lg:hidden"
          :aria-label="t('nav.menu')"
          :aria-expanded="open"
          aria-controls="public-mobile-menu"
          @click="open = !open"
        >
          <X v-if="open" class="h-6 w-6" aria-hidden="true" />
          <Menu v-else class="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div v-if="open" id="public-mobile-menu" class="ui-enter border-t border-line bg-cream-50 px-4 py-4 lg:hidden">
      <nav class="flex flex-col" :aria-label="t('nav.mobile')">
        <router-link
          v-for="link in links"
          :key="link.label"
          :to="link.to"
          class="rounded-lg px-3 py-3 text-base font-medium text-ink-900 hover:bg-cream-200"
          @click="open = false"
        >
          {{ t(link.label) }}
        </router-link>
      </nav>
      <div class="mt-3 flex flex-col gap-2 border-t border-line pt-4">
        <UiButton block :to="signUpTo" @click="open = false">{{ t('nav.startFree') }}</UiButton>
        <UiButton block variant="secondary" to="/sign-in" @click="open = false">{{ t('common.signIn') }}</UiButton>
      </div>
    </div>
  </header>
</template>
