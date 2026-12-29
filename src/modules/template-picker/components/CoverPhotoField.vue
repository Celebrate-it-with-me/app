<script setup>
/**
 * The cover photo of the invitation (field `cover_photo` of the editor): upload, replace, remove and choose which part
 * of the photo stays visible. Contract: docs/plans/template-stage5-contract-draft.md, 3.4, 4.7 and 7. The photo goes to its
 * own endpoint (multipart); only the focus travels through the generic field save.
 *
 *   <CoverPhotoField :event-id="id" :field="field" @changed="value => (field.value = value)" />
 *
 * `field` is the entry of GET invitation `fields[]`: `{ label, help, aspect, minWidth, value: { url, thumbUrl, focus, width, height } | null }`.
 * `changed` carries the new value, or null when the photo was removed.
 *
 * The same control serves the background photo of a section (any `image` field whose id is not `cover_photo`; plan:
 * docs/plans/section-photo-backgrounds-plan.md): it then talks to the by-field endpoints, waits for the API to process the
 * photo ("Procesando tu foto..."), asks for the rights box, shows the "N of 4" counter (`zoneCount`, from the editor) and, on the
 * free plan (`field.locked`), offers the upgrade (`unlock`) instead of the upload. "Remove" reads "Back to the template's background".
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ImagePlus, Move, Trash2, Upload } from 'lucide-vue-next'
import { UiButton, UiCheckbox, UiModal, useToast } from '@/ui'
import TemplatePickerService from '../services/TemplatePickerService'
import CoverFocusPicker from './CoverFocusPicker.vue'
import SegmentedControl from './SegmentedControl.vue'
import { COVER_ACCEPT, COVER_ERRORS, errorCode, parseAspect, readImageSize, validateCoverFile, validateCoverWidth, writeErrorCode } from '../utils/templatePicker'
import { ZONE_LIMIT, isCoverField, photoUrls, rightsAccepted, waitForPhoto } from '../utils/sectionPhoto'

const props = defineProps({
  eventId: { type: [Number, String], required: true },
  field: { type: Object, required: true },
  disabled: { type: Boolean, default: false },
  /** Section photos the event already has (all fields), for the "N of 4" counter; null hides it. */
  zoneCount: { type: Number, default: null },
  zoneMax: { type: Number, default: ZONE_LIMIT }
})
const emit = defineEmits(['changed', 'unlock'])

const { t, te, locale } = useI18n()
const toast = useToast()

/** The saved photo (with a url). A job that has no photo yet (`status: processing`, `url: null`) is not a photo: see `follow`. */
const value = ref(props.field.value && photoUrls(props.field.value).url ? props.field.value : null)
const input = ref(null)
const uploading = ref(false)
const removing = ref(false)
const savingFocus = ref(false)
const error = ref('')
const broken = ref(false)
const focusOpen = ref(false)
const focusDraft = ref('50% 50%')
const focusError = ref(false)
const focusMessage = ref('')
const removeOpen = ref(false)
const processing = ref(false)
const planRequired = ref(false)
/** The API answered 422 `rights_required`: the box stays visible (also when the field already has a photo) until it is ticked. */
const rightsAsked = ref(false)
let gone = false
onBeforeUnmount(() => (gone = true))

const isZone = computed(() => !isCoverField(props.field))
/** i18n namespace: the cover keeps its own texts. */
const ns = computed(() => (isZone.value ? 'sectionPhoto' : 'coverPhoto'))
const rights = computed({ get: () => rightsAccepted.value, set: v => (rightsAccepted.value = v) })
const zoneFull = computed(() => isZone.value && !value.value && props.zoneCount != null && props.zoneCount >= props.zoneMax)
const upsell = computed(() => isZone.value && props.field.locked && !value.value)

/** Takes the value the editor sends: the photo, and a running or failed job it may carry. */
function follow(next) {
  value.value = next && photoUrls(next).url ? next : null
  broken.value = false
  if (!isZone.value || !next) return
  if (next.status === 'processing' && !processing.value) awaitProcessing()
  else if (next.status === 'failed') error.value = message(typeof next.error === 'string' ? next.error : (next.error?.code ?? next.code ?? 'processing_failed'))
}
onMounted(() => follow(props.field.value))
watch(() => props.field.value, follow)

const minWidth = computed(() => props.field.minWidth || 0)
const aspect = computed(() => parseAspect(props.field.aspect) ?? 0.8)
const label = computed(() => textOf(props.field.label) || t(`${ns.value}.title`))
const help = computed(() => textOf(props.field.help) || (minWidth.value ? t(`${ns.value}.help`, { min: minWidth.value }) : t(`${ns.value}.helpNoMin`)))
const urls = computed(() => photoUrls(value.value))
const shownUrl = computed(() => (value.value && !broken.value ? urls.value.thumbUrl : null))
const busy = computed(() => uploading.value || processing.value || removing.value || savingFocus.value)

function textOf(text) {
  if (!text) return ''
  return typeof text === 'string' ? text : text[locale.value] || text.es || text.en || ''
}

function message(code) {
  const own = isZone.value && te(`sectionPhoto.errors.${code}`) ? `sectionPhoto.errors.${code}` : null
  const known = COVER_ERRORS.includes(code) || ['package_no_cover_field', 'too_many_attempts', 'required', 'event_archived', 'forbidden', 'invalid_focus', 'template_locked'].includes(code)
  const key = own ?? `coverPhoto.errors.${known ? code : 'generic'}`
  const params = { min: minWidth.value || 960, max: props.zoneMax }
  return te(key) ? t(key, params) : t(`${ns.value}.errors.generic`)
}

/**
 * The API's reason for a failed write: 422 `photo` / `focus` code, `event_archived`, 409 code, 403, 429 or the proxy's
 * 413 (too big for the server).
 */
function uploadCode(e) {
  const status = e?.response?.status
  if (status === 413) return 'too_large'
  return writeErrorCode(e, 'photo') ?? errorCode(e, 'focus')
}

function choose() {
  error.value = ''
  planRequired.value = false
  if (isZone.value && !value.value && !rights.value) return void (error.value = message('rights_required'))
  input.value?.click()
}

/** The photo of this field is ready: shows it, tells the editor and opens the focus picker. */
function ready(next) {
  value.value = next
  broken.value = false
  emit('changed', next)
  toast.success(t(`${ns.value}.saved`))
  openFocus()
}

/** The API took the photo (202) and is making the variants: waits, with a short polling, until it is ready or failed. */
async function awaitProcessing() {
  processing.value = true
  try {
    const result = await waitForPhoto(() => TemplatePickerService.fieldImageStatus(props.eventId, props.field.id), { cancelled: () => gone })
    if (result.status === 'ready') ready(result.value)
    else if (result.status === 'failed') error.value = message(result.code || 'processing_failed')
    else if (result.status === 'timeout') error.value = message('processing_timeout')
  } finally {
    processing.value = false
  }
}

async function onPick(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  error.value = ''
  const invalid = validateCoverFile(file)
  if (invalid) return void (error.value = message(invalid))
  const size = await readImageSize(file)
  const small = validateCoverWidth(size?.width, minWidth.value)
  if (small) return void (error.value = message(small))

  uploading.value = true
  try {
    if (isZone.value) {
      const answer = await TemplatePickerService.uploadFieldImage(props.eventId, props.field.id, file, { focus: '50% 50%', rights: rights.value })
      uploading.value = false
      if (answer?.status === 'processing') await awaitProcessing()
      else ready(answer?.value ?? answer)
    } else {
      ready(await TemplatePickerService.uploadCover(props.eventId, file, '50% 50%'))
    }
  } catch (e) {
    const code = uploadCode(e)
    planRequired.value = code === 'plan_required'
    if (code === 'rights_required') {
      rights.value = false
      rightsAsked.value = true
    }
    error.value = message(code)
  } finally {
    uploading.value = false
  }
}

function openFocus() {
  focusDraft.value = value.value?.focus || '50% 50%'
  focusError.value = false
  focusMessage.value = ''
  focusOpen.value = true
}

async function saveFocus() {
  if (!value.value || focusDraft.value === (value.value.focus || '50% 50%')) {
    focusOpen.value = false
    return
  }
  savingFocus.value = true
  focusError.value = false
  try {
    if (isZone.value) await TemplatePickerService.saveFieldImage(props.eventId, props.field.id, { focus: focusDraft.value })
    else await TemplatePickerService.saveFocus(props.eventId, focusDraft.value)
    value.value = { ...value.value, focus: focusDraft.value }
    emit('changed', value.value)
    focusOpen.value = false
  } catch (e) {
    focusError.value = true
    const code = uploadCode(e)
    focusMessage.value = ['event_archived', 'forbidden', 'invalid_focus', 'template_locked', 'too_many_attempts'].includes(code) ? message(code) : ''
  } finally {
    savingFocus.value = false
  }
}

const VEILS = ['', 'soft', 'medium', 'strong']
const veilOptions = computed(() => VEILS.map(v => ({ value: v, label: t(`sectionPhoto.veil.${v || 'template'}`) })))
const veilError = ref('')

/** Intensity of the veil over the photo (the template decides the colour; the engine keeps a minimum). '' = the template's own. */
async function saveVeil(next) {
  if (!value.value || (value.value.veil ?? '') === next) return
  savingFocus.value = true
  veilError.value = ''
  try {
    await TemplatePickerService.saveFieldImage(props.eventId, props.field.id, { veil: next || null })
    value.value = { ...value.value, veil: next || null }
    emit('changed', value.value)
  } catch (e) {
    veilError.value = message(uploadCode(e))
  } finally {
    savingFocus.value = false
  }
}

async function remove() {
  removing.value = true
  try {
    if (isZone.value) await TemplatePickerService.removeFieldImage(props.eventId, props.field.id)
    else await TemplatePickerService.removeCover(props.eventId)
    value.value = null
    emit('changed', null)
    removeOpen.value = false
    toast.success(t(`${ns.value}.removed`))
  } catch (e) {
    toast.error(message(uploadCode(e)))
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <div>
    <p class="text-base font-semibold text-ink-900">{{ label }}</p>
    <p :id="`cover-help-${eventId}-${field.id}`" class="mt-0.5 text-sm text-ink-500">{{ help }}</p>
    <p v-if="isZone && zoneCount != null" class="mt-1 text-sm font-medium text-ink-700" data-testid="zone-counter">
      {{ t('sectionPhoto.counter', { n: Math.min(zoneCount, zoneMax), max: zoneMax }) }}
    </p>

    <!-- Free plan: the background photos are part of the paid plan. -->
    <div v-if="upsell" class="mt-3 flex flex-col items-start gap-2 rounded-xl bg-cream-100 p-4 text-sm text-ink-700" data-testid="zone-upsell">
      <p class="font-semibold text-ink-900">{{ t('sectionPhoto.lockedTitle') }}</p>
      <p>{{ t('sectionPhoto.lockedText') }}</p>
      <UiButton variant="primary" @click="emit('unlock')">{{ t('sectionPhoto.upgrade') }}</UiButton>
    </div>

    <template v-else>

    <div class="mt-3 flex items-start gap-4">
      <div
        class="relative w-32 shrink-0 overflow-hidden rounded-xl bg-cream-200 ring-1 ring-line sm:w-40"
        :style="{ aspectRatio: String(aspect) }"
      >
        <img
          v-if="shownUrl"
          :src="shownUrl"
          alt=""
          class="h-full w-full object-cover"
          :style="{ objectPosition: value.focus || '50% 50%' }"
          @error="broken = true"
        />
        <div v-else class="flex h-full w-full flex-col items-center justify-center gap-1.5 border-2 border-dashed border-line-strong px-2 text-center text-ink-500">
          <ImagePlus class="h-6 w-6" aria-hidden="true" />
          <span class="text-sm font-medium">{{ t(`${ns}.empty`) }}</span>
        </div>
        <div v-if="uploading || processing" class="absolute inset-0 flex items-center justify-center bg-white/75 px-2 text-center text-sm font-medium text-ink-700" role="status">
          {{ processing ? t('sectionPhoto.processing') : t(`${ns}.uploading`) }}
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-col items-stretch gap-2">
        <p v-if="!value" class="text-sm text-ink-600">{{ t(`${ns}.emptyHint`) }}</p>
        <UiCheckbox v-if="isZone && (!value || rightsAsked)" v-model="rights" :disabled="disabled || busy" :label="t('sectionPhoto.rights')" :description="t('sectionPhoto.rightsRequired')" data-testid="zone-rights" />
        <p v-if="zoneFull" class="text-sm text-ink-600" data-testid="zone-full">{{ t('sectionPhoto.errors.zone_limit', { max: zoneMax }) }}</p>
        <UiButton :variant="value ? 'secondary' : 'primary'" :loading="uploading" :disabled="disabled || busy || zoneFull" :aria-describedby="`cover-help-${eventId}-${field.id}`" @click="choose">
          <Upload class="h-4 w-4" aria-hidden="true" />
          {{ value ? t(`${ns}.change`) : t(`${ns}.upload`) }}
        </UiButton>
        <div v-if="isZone && value" class="flex flex-col gap-1" data-testid="zone-veil">
          <p id="veil-label" class="text-sm font-medium text-ink-700">{{ t('sectionPhoto.veil.title') }}</p>
          <SegmentedControl :model-value="value.veil ?? ''" :options="veilOptions" :label="t('sectionPhoto.veil.title')" @update:model-value="saveVeil" />
          <p class="text-xs text-ink-500">{{ t('sectionPhoto.veil.help') }}</p>
          <p v-if="veilError" class="text-sm text-danger-700" role="alert">{{ veilError }}</p>
        </div>
        <template v-if="value">
          <UiButton variant="ghost" :disabled="disabled || busy || !shownUrl" @click="openFocus">
            <Move class="h-4 w-4" aria-hidden="true" />
            {{ t(`${ns}.adjust`) }}
          </UiButton>
          <UiButton variant="ghost" :disabled="disabled || busy" @click="removeOpen = true">
            <Trash2 class="h-4 w-4" aria-hidden="true" />
            {{ t(`${ns}.remove`) }}
          </UiButton>
        </template>
        <input ref="input" type="file" class="sr-only" tabindex="-1" aria-hidden="true" :accept="COVER_ACCEPT" @change="onPick" />
      </div>
    </div>

    <div v-if="error" class="mt-3 flex flex-col items-start gap-2 rounded-xl bg-danger-50 p-3 text-sm text-danger-700" role="alert">
      <p>{{ error }}</p>
      <UiButton v-if="planRequired" variant="secondary" data-testid="zone-upgrade" @click="emit('unlock')">{{ t('sectionPhoto.upgrade') }}</UiButton>
    </div>
    </template>

    <UiModal v-model:open="focusOpen" :title="t('coverPhoto.focus.title')" :description="isZone ? t('sectionPhoto.focusHelp') : t('coverPhoto.focus.help')" size="md">
      <CoverFocusPicker v-if="value" v-model="focusDraft" :src="urls.url" :width="value.width" :height="value.height" :aspect="field.aspect || '4:5'" />
      <p class="mt-3 text-center text-xs text-ink-500">{{ t('coverPhoto.focus.keyboard') }}</p>
      <p v-if="focusError" class="mt-3 rounded-xl bg-danger-50 p-3 text-sm text-danger-700" role="alert">{{ focusMessage || t('coverPhoto.focus.failed') }}</p>
      <template #footer>
        <UiButton variant="ghost" :disabled="savingFocus" @click="focusOpen = false">{{ t('coverPhoto.focus.cancel') }}</UiButton>
        <UiButton :loading="savingFocus" @click="saveFocus">{{ t('coverPhoto.focus.done') }}</UiButton>
      </template>
    </UiModal>

    <UiModal v-model:open="removeOpen" :title="t(`${ns}.removeTitle`)" :description="t(`${ns}.removeText`)" size="sm">
      <template #footer>
        <UiButton variant="ghost" :disabled="removing" @click="removeOpen = false">{{ t('coverPhoto.focus.cancel') }}</UiButton>
        <UiButton variant="danger" :loading="removing" @click="remove">{{ t(`${ns}.removeConfirm`) }}</UiButton>
      </template>
    </UiModal>
  </div>
</template>
