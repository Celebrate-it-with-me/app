<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowLeft, Download, Ellipsis, Plus, Trash2, X } from 'lucide-vue-next'
import { UiBottomSheet, UiButton, UiCard, UiDropdown, UiPage, UiPageHeader, UiTabs } from '@/ui'
import { useEventsStore } from '@/modules/events/stores/useEventsStore'
import { useSeatingController } from '@/modules/seating/composables/useSeatingController'
import ModuleTemplateNotice from '@/modules/template-picker/components/ModuleTemplateNotice.vue'
import ModuleTemplateGate from '@/modules/template-picker/components/ModuleTemplateGate.vue'
import SeatingSummary from '@/modules/seating/components/SeatingSummary.vue'
import SeatingAlertsBar from '@/modules/seating/components/SeatingAlertsBar.vue'
import SeatingPlan from '@/modules/seating/components/SeatingPlan.vue'
import SeatingPartyList from '@/modules/seating/components/SeatingPartyList.vue'
import SeatingReview from '@/modules/seating/components/SeatingReview.vue'
import SeatingTableDetails from '@/modules/seating/components/SeatingTableDetails.vue'
import SeatingTablePicker from '@/modules/seating/components/SeatingTablePicker.vue'
import SeatingTableFormModal from '@/modules/seating/components/SeatingTableFormModal.vue'
import SeatingDeleteTableModal from '@/modules/seating/components/SeatingDeleteTableModal.vue'
import SeatingClearTableModal from '@/modules/seating/components/SeatingClearTableModal.vue'
import SeatingRemoveGuestModal from '@/modules/seating/components/SeatingRemoveGuestModal.vue'
import SeatingExportModal from '@/modules/seating/components/SeatingExportModal.vue'
import SeatingClearAllModal from '@/modules/seating/components/SeatingClearAllModal.vue'

const { t } = useI18n()
const c = useSeatingController()
const eventsStore = useEventsStore()
const store = c.store

const showExport = ref(false)
const eventLocale = computed(() => (eventsStore.activeEvent?.locale === 'en' ? 'en' : 'es'))
const toSeatCount = computed(() => store.summary?.unseated ?? 0)
const tabs = computed(() => [
  { value: 'tables', label: t('app.seating.tabs.tables'), count: c.tables.value.length },
  { value: 'toSeat', label: t('app.seating.tabs.toSeat'), count: toSeatCount.value }
])
const declinedSeated = computed(() => store.notAttending.filter(p => p.seated))
const headerMenu = computed(() => [
  { label: t('app.seating.clearAll.open'), icon: Trash2, danger: true, onSelect: () => (c.showClearAll.value = true) }
])
const party = computed(() => c.selection.selectedParty.value)
const sheetParty = computed(() => c.seatSheet.value?.party ?? null)
const sheetMember = computed(() => c.seatSheet.value?.member ?? null)
const sheetTitle = computed(() =>
  sheetParty.value
    ? t('app.seating.sheet.seatTitle', { names: c.label(sheetParty.value) })
    : t('app.seating.sheet.moveTitle', { name: sheetMember.value?.name ?? '' })
)
const sheetSubtitle = computed(() =>
  sheetParty.value ? t('app.seating.sheet.need', { count: sheetParty.value.size }, sheetParty.value.size) : t('app.seating.sheet.moveText', { table: c.seatSheet.value?.from?.name ?? '' })
)
const showTabTables = computed(() => c.isDesktop.value || c.tab.value === 'tables')
const ghost = computed(() => c.drag.dragging.value)
const tableSheet = computed(() => store.selectedTable)
</script>

<template>
  <UiPage>
    <UiPageHeader :title="t('app.seating.title')" :subtitle="t('app.seating.subtitle')">
      <template #actions>
        <div class="flex flex-wrap items-center gap-2">
          <UiButton variant="secondary" @click="showExport = true">
            <Download class="h-4 w-4" aria-hidden="true" />
            {{ t('app.seating.export.button') }}
          </UiButton>
          <UiButton v-if="c.canEdit.value" @click="c.openCreate()">
            <Plus class="h-4 w-4" aria-hidden="true" />
            {{ t('app.seating.newTable') }}
          </UiButton>
          <UiDropdown v-if="c.canEdit.value && (store.summary?.seated ?? 0) > 0" :items="headerMenu">
            <template #trigger>
              <UiButton variant="secondary" icon :aria-label="t('app.seating.moreActions')">
                <Ellipsis class="h-5 w-5" aria-hidden="true" />
              </UiButton>
            </template>
          </UiDropdown>
        </div>
      </template>
    </UiPageHeader>
    <ModuleTemplateGate module="seating" />

    <p v-if="store.board && !c.canEdit.value" class="mb-4 rounded-lg bg-cream-200 p-3 text-sm text-ink-700" data-testid="read-only">
      {{ t('app.seating.readOnly') }}
    </p>

    <div class="fab-safe space-y-3">
      <SeatingSummary :summary="store.summary" />
      <SeatingAlertsBar
        :warnings="store.warningsSummary"
        :not-attending="store.notAttending"
        :can-edit="c.canEdit.value"
        @review="c.openReview()"
        @remove="c.askRemove"
      />
    </div>

    <UiTabs
      class="mt-4 lg:hidden"
      fill
      :model-value="c.tab.value"
      :tabs="tabs"
      @update:model-value="val => (c.tab.value = val)"
    />

    <div class="mt-4 grid grid-cols-1 gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:pb-8">
      <section v-if="showTabTables" aria-labelledby="seating-plan-title">
        <h2 id="seating-plan-title" class="mb-3 hidden font-heading text-xl text-ink-900 lg:block">{{ t('app.seating.plan.title') }}</h2>
        <div
          v-if="party && c.isDesktop.value"
          class="mb-3 flex flex-col gap-2 rounded-xl bg-rose-50 px-4 py-3 text-base text-rose-800 xl:flex-row xl:items-center xl:justify-between"
          role="status"
          data-testid="seating-banner"
        >
          <span>{{ t('app.seating.plan.banner', { names: c.label(party), count: party.size }, party.size) }}</span>
          <UiButton class="self-start" variant="ghost" size="sm" @click="c.cancelSelection()">
            <X class="h-4 w-4" aria-hidden="true" />{{ t('app.seating.cancel') }}
          </UiButton>
        </div>
        <div class="fab-safe">
          <SeatingPlan
            :tables="c.tables.value"
            :selected-id="store.selectedTableId"
            :state-of="c.selection.tableState"
            :over-id="c.drag.overTableId.value"
            :can-edit="c.canEdit.value"
            :loading="c.loading.value"
            :failed="c.loadFailed.value"
            :highlight-ids="c.highlightIds.value"
            :dimmed-of="c.dimmedOf"
            @activate="c.activateTable"
            @edit="c.openEdit"
            @clear="t => (c.tableToClear.value = t)"
            @delete="t => (c.tableToDelete.value = t)"
            @create="c.openCreate()"
            @retry="c.load()"
          />
        </div>
      </section>

      <aside
        v-if="c.isDesktop.value"
        class="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:pr-1"
        data-testid="seating-side-panel"
      >
        <template v-if="c.panel.value !== 'parties'">
          <UiButton class="mb-2 -ml-3" size="sm" variant="ghost" @click="c.closeReview(); c.closeTable()">
            <ArrowLeft class="h-4 w-4" aria-hidden="true" />
            {{ t('app.seating.panel.back') }}
          </UiButton>
        </template>
        <UiCard v-if="c.panel.value === 'table' && tableSheet" :title="tableSheet.name" heading-level="h2" :subtitle="t('app.seating.details.title')">
          <SeatingTableDetails
            :table="tableSheet"
            :can-edit="c.canEdit.value"
            :busy="c.saving.value"
            @remove-guest="c.askRemove"
            @move-guest="c.openMove"
          />
        </UiCard>
        <UiCard v-else-if="c.panel.value === 'review'" :title="t('app.seating.review.title')" heading-level="h2">
          <SeatingReview
            :split-parties="store.splitParties"
            :declined-seated="declinedSeated"
            :guests="store.guests"
            :table-by-id="c.tableById"
            :can-edit="c.canEdit.value"
            :busy="c.saving.value"
            @reunite="c.reuniteParty"
            @remove="c.askRemove"
            @highlight="c.setHighlight"
          />
        </UiCard>
        <SeatingPartyList
          v-else
          :parties="store.parties"
          :unseated="toSeatCount"
          :declined="store.notAttending"
          :selected-id="c.selection.selectedPartyId.value"
          :can-edit="c.canEdit.value"
          :busy="c.saving.value"
          :guests="store.guests"
          :table-by-id="c.tableById"
          :has-tables="c.tables.value.length > 0"
          @toggle="c.selectParty"
          @press="c.drag.start"
          @view-table="c.viewTable"
          @remove-guest="c.askRemoveById"
          @cancel="c.cancelSelection()"
        />
      </aside>

      <section v-else-if="c.tab.value === 'toSeat'" class="fab-safe" aria-labelledby="seating-toseat-title">
        <SeatingPartyList
          :parties="store.parties"
          :unseated="toSeatCount"
          :declined="store.notAttending"
          mobile
          :can-edit="c.canEdit.value"
          :busy="c.saving.value"
          :guests="store.guests"
          :table-by-id="c.tableById"
          :has-tables="c.tables.value.length > 0"
          @seat="c.openSeatSheet"
          @view-table="c.viewTable"
          @remove-guest="c.askRemoveById"
        />
      </section>
    </div>

    <p class="sr-only" role="status" aria-live="polite" data-testid="seating-live">{{ c.selection.announcement.value }}</p>

    <div
      v-if="ghost"
      class="pointer-events-none fixed left-0 top-0 z-[60] max-w-60 rounded-xl border border-rose-600 bg-white px-3 py-2 text-sm font-medium text-ink-900 shadow-pop"
      :style="{ transform: `translate(${c.drag.point.value.x + 12}px, ${c.drag.point.value.y + 12}px)` }"
      data-testid="drag-ghost"
    >
      {{ c.label(ghost) }}
    </div>

    <UiBottomSheet :open="!c.isDesktop.value && c.detailSheet.value && !!tableSheet" :title="tableSheet?.name ?? ''" :subtitle="t('app.seating.details.title')" @update:open="val => !val && c.closeTable()">
      <SeatingTableDetails :table="tableSheet" :can-edit="c.canEdit.value" :busy="c.saving.value" @remove-guest="c.askRemove" @move-guest="c.openMove" />
      <UiButton v-if="c.canEdit.value && tableSheet && tableSheet.free > 0" class="mt-4" block variant="secondary" @click="c.goSeat()">
        {{ t('app.seating.details.assignGuests') }}
      </UiButton>
    </UiBottomSheet>

    <UiBottomSheet :open="!c.isDesktop.value && c.reviewSheet.value" :title="t('app.seating.review.title')" @update:open="val => !val && c.closeReview()">
      <SeatingReview
        :split-parties="store.splitParties"
        :declined-seated="declinedSeated"
        :guests="store.guests"
        :table-by-id="c.tableById"
        :can-edit="c.canEdit.value"
        :busy="c.saving.value"
        @reunite="c.reuniteParty"
        @remove="c.askRemove"
        @highlight="c.setHighlight"
      />
    </UiBottomSheet>

    <UiBottomSheet :open="!!c.seatSheet.value" :title="sheetTitle" :subtitle="sheetSubtitle" @update:open="val => !val && c.closeSeatSheet()">
      <SeatingTablePicker
        :tables="c.tables.value"
        :need="sheetParty ? sheetParty.size : 1"
        :suggested-id="sheetParty?.suggested_table_id ?? null"
        :exclude-id="c.seatSheet.value?.from?.id ?? null"
        :busy="c.saving.value"
        @pick="c.pickInSheet"
      />
    </UiBottomSheet>

    <SeatingExportModal
      v-model:open="showExport"
      :event-id="eventsStore.activeEvent?.id ?? 0"
      :event-locale="eventLocale"
      :has-menu="!!eventsStore.activeEventHasMenu"
    />
    <SeatingClearAllModal
      :open="c.showClearAll.value"
      :count="store.summary?.seated ?? 0"
      :saving="c.saving.value"
      @close="c.showClearAll.value = false"
      @confirm="c.confirmClearAll()"
    />
    <SeatingClearTableModal :table="c.tableToClear.value" :saving="c.saving.value" @close="c.tableToClear.value = null" @confirm="c.confirmClearTable()" />
    <SeatingTableFormModal
      :open="c.showFormModal.value"
      :table="c.editingTable.value"
      :saving="c.formSaving.value"
      @update:open="val => (c.showFormModal.value = val)"
      @save="c.saveTable"
    >
      <template #notice>
        <ModuleTemplateNotice v-if="c.blocked.value" class="mb-4" :event-id="eventsStore.activeEvent?.id" module="seating" :template-name="c.blocked.value.templateName" />
      </template>
    </SeatingTableFormModal>
    <SeatingDeleteTableModal :table="c.tableToDelete.value" :saving="c.saving.value" @close="c.tableToDelete.value = null" @confirm="c.confirmDelete()" />
    <SeatingRemoveGuestModal
      :guest="c.guestToRemove.value"
      :table="c.guestToRemove.value?.table ?? null"
      :saving="c.saving.value"
      @close="c.guestToRemove.value = null"
      @confirm="c.confirmRemoveGuest()"
    />
  </UiPage>
</template>
