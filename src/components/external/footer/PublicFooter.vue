<script setup>
import { useI18n } from 'vue-i18n'
import QuinviteLogo from '@/components/brand/QuinviteLogo.vue'
import LocaleSwitch from '@/components/external/navigation/LocaleSwitch.vue'
import { SUPPORT_EMAIL } from '@/config/brand'

const { t } = useI18n()
const year = new Date().getFullYear()

const product = [
  { label: 'nav.howItWorks', to: { path: '/', hash: '#como-funciona' } },
  { label: 'nav.pricing', to: { path: '/', hash: '#precios' } },
  { label: 'nav.help', to: '/help' }
]
const legal = [
  { label: 'nav.terms', to: '/terms' },
  { label: 'nav.privacy', to: '/privacy' },
  { label: 'nav.cookies', to: '/cookies' },
  { label: 'nav.dataDeletion', to: '/data-deletion' }
]
</script>

<template>
  <footer class="border-t border-line bg-cream-50">
    <div class="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div class="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div class="lg:col-span-2">
          <QuinviteLogo class="h-8 text-ink-900" translate="no" />
          <p class="mt-3 max-w-sm text-sm text-ink-500">{{ t('footer.tagline') }}</p>
          <p class="mt-3 text-sm text-ink-500">
            {{ t('footer.contact') }}:
            <a :href="`mailto:${SUPPORT_EMAIL}`" class="inline-flex min-h-11 items-center font-semibold text-rose-700 hover:underline">{{ SUPPORT_EMAIL }}</a>
          </p>
          <div class="mt-4"><LocaleSwitch /></div>
        </div>
        <div>
          <h2 class="font-body text-sm font-semibold text-ink-900">{{ t('footer.product') }}</h2>
          <ul class="mt-2 flex flex-col">
            <li v-for="link in product" :key="link.label">
              <router-link :to="link.to" class="inline-flex min-h-11 min-w-11 items-center text-sm text-ink-500 hover:text-ink-900">
                {{ t(link.label) }}
              </router-link>
            </li>
          </ul>
        </div>
        <div>
          <h2 class="font-body text-sm font-semibold text-ink-900">{{ t('footer.legal') }}</h2>
          <ul class="mt-2 flex flex-col">
            <li v-for="link in legal" :key="link.label">
              <router-link :to="link.to" class="inline-flex min-h-11 min-w-11 items-center text-sm text-ink-500 hover:text-ink-900">
                {{ t(link.label) }}
              </router-link>
            </li>
          </ul>
        </div>
      </div>
      <p class="mt-10 border-t border-line pt-6 text-xs text-ink-500">
        © {{ year }} {{ t('common.company') }} · {{ t('common.brand') }}. {{ t('footer.rights') }}
      </p>
    </div>
  </footer>
</template>
