import { ref } from 'vue'

/** Is the public header's mobile menu open? Shared so the landing's fixed bar can step aside while it is. */
export const publicMenuOpen = ref(false)
