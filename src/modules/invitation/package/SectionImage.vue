<script setup>
/**
 * `q-section-image`: the photo of a section. Loads without blocking the first screen and without moving the layout:
 *   1. the ThumbHash placeholder (a ~25 byte blur) is painted at once and reserves the space (`aspect-ratio` from the real size);
 *   2. the real `<img>` gets its `src` only when the section is within one screen of the viewport (IntersectionObserver),
 *      unless `priority` (a `<picture>` with an AVIF source when the API sends `srcsetAvif`); it keeps `loading="lazy"` and `decoding="async"` as well;
 *   3. it fades in over 250 ms (no fade with `prefers-reduced-motion`);
 *   4. if it fails to load nothing is drawn and the section is told (`data-inv-has-image="false"`).
 * Hooks for the template and the engine: `.inv-sec-img` (root, `data-mode="flow|bg"`), `.inv-sec-img__frame` (clips),
 * `.inv-sec-img__layer` (holds the photo; the parallax moves it), `.inv-sec-img__thumb`, `.inv-sec-img__photo` and, in `bg`
 * mode only, `.inv-sec-img__veil` (the engine's veil, see engine.css); state in `data-state="pending|loaded"` on the root.
 * The photo is always an `<img>` (never a CSS background) so the engine can lay the veil over it.
 */
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SECTION_IMAGE_FAILED } from './sectionImageKey'
import { thumbDataUrl } from './sectionImage'

const props = defineProps({
  image: { type: Object, required: true },
  aspect: { type: String, default: undefined },
  fit: { type: String, default: 'cover' },
  priority: { type: Boolean, default: false },
  /** `flow` (in the page, like any block) or `bg` (behind the section's content, edge to edge, with the engine's veil on top). */
  mode: { type: String, default: 'flow' }
})

// Phones ask for a 960 px file at most (330 px x 3), tablets for 1440.
const SIZES = '(max-width: 640px) 330px, (max-width: 1024px) 640px, 1440px'
// Edge to edge behind a section: about the viewport width, a bit less on phones (the veil hides the detail anyway).
const SIZES_BG = '(max-width: 640px) 70vw, 100vw'

const failed = inject(SECTION_IMAGE_FAILED, ref(false))
const root = ref(null)
const near = ref(props.priority || typeof IntersectionObserver === 'undefined')
const loaded = ref(false)
let observer = null

const thumb = computed(() => thumbDataUrl(props.image.thumbhash))
const ratio = computed(() => {
  if (props.aspect) return props.aspect.replace(':', ' / ')
  return props.image.width && props.image.height ? `${props.image.width} / ${props.image.height}` : undefined
})
const fit = computed(() => (props.fit === 'contain' ? 'contain' : 'cover'))
const bg = computed(() => props.mode === 'bg')
const sizes = computed(() => (bg.value ? SIZES_BG : SIZES))

onMounted(() => {
  if (near.value || !root.value) return
  observer = new IntersectionObserver(
    entries => {
      if (entries.some(e => e.isIntersecting)) {
        near.value = true
        observer?.disconnect()
      }
    },
    { rootMargin: '100% 0px' }
  )
  observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())

watch(
  () => props.image.srcset,
  () => {
    loaded.value = false
    failed.value = false
  }
)

function onLoad() {
  loaded.value = true
}
function onError() {
  failed.value = true
}
</script>

<template>
  <div v-if="!failed" ref="root" class="inv-q inv-q--section-image inv-sec-img" data-q="section-image" :data-mode="bg ? 'bg' : 'flow'" :data-state="loaded ? 'loaded' : 'pending'">
    <div class="inv-sec-img__frame" :style="{ '--inv-sec-img-ratio': ratio }">
      <div class="inv-sec-img__layer">
        <img v-if="thumb" class="inv-sec-img__thumb" :src="thumb" alt="" aria-hidden="true" decoding="async" :style="{ objectPosition: image.focus, objectFit: fit }" />
        <picture v-if="near" class="inv-sec-img__picture">
          <source v-if="image.srcsetAvif" type="image/avif" :srcset="image.srcsetAvif" :sizes="sizes" />
          <img
            class="inv-sec-img__photo"
            :src="image.src"
            :srcset="image.srcset"
            :sizes="sizes"
            :width="image.width"
            :height="image.height"
            alt=""
            decoding="async"
            :loading="priority ? 'eager' : 'lazy'"
            :fetchpriority="priority ? 'high' : 'auto'"
            :style="{ objectPosition: image.focus, objectFit: fit }"
            @load="onLoad"
            @error="onError"
          />
        </picture>
      </div>
      <span v-if="bg" class="inv-sec-img__veil" aria-hidden="true"></span>
    </div>
  </div>
</template>

<style>
/* Own box only: placement behind the section's content, the veil and the parallax belong to the engine. */
.inv-sec-img__frame {
  position: relative;
  overflow: hidden;
  width: 100%;
  aspect-ratio: var(--inv-sec-img-ratio, auto);
}
.inv-sec-img__layer {
  position: absolute;
  inset: 0;
}
.inv-sec-img__picture {
  display: contents;
}
.inv-sec-img__thumb,
.inv-sec-img__photo {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.inv-sec-img__photo {
  opacity: 0;
  transition: opacity 250ms ease-out;
}
.inv-sec-img[data-state='loaded'] .inv-sec-img__photo {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .inv-sec-img__photo {
    transition: none;
  }
}
</style>
