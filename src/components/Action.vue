<script setup>
import { ref } from 'vue'
import { changerStatut } from '../lib/magasin.js'

const props = defineProps({
  id: { type: String, required: true },
  statut: { type: String, required: true },
  discret: Boolean,
})
const occupe = ref(false)

async function agir() {
  occupe.value = true
  await changerStatut(props.id, props.statut)
  occupe.value = false
}
</script>

<template>
  <button type="button" class="action" :class="{ discret }" :disabled="occupe" @click="agir"><slot /></button>
</template>

<style scoped>
.action {
  min-height: 40px;
  padding: 0 16px;
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
  font-weight: 600;
  font-size: 14.5px;
  white-space: nowrap;
}
.action:hover { background: color-mix(in srgb, var(--accent) 86%, #000); }
.discret { background: none; color: var(--encre); box-shadow: inset 0 0 0 1px var(--trait-fort); }
.discret:hover { background: var(--fond); }
.action:disabled { opacity: 0.55; cursor: progress; }
</style>
