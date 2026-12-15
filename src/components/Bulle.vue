<script setup>
import { computed } from 'vue'
import { heureDe } from '../lib/format.js'

const props = defineProps({ message: { type: Object, required: true }, vue: { type: String, required: true } })

// WhatsApp écrit le gras entre étoiles : *texte*
const morceaux = computed(() =>
  props.message.contenu.replace(/ (?=[!?:;]|FCFA|\d{3}\b)/g, '\u00a0').split(/(\*[^*\n]+\*)/).filter(Boolean).map((m) =>
    /^\*[^*\n]+\*$/.test(m) ? { gras: true, texte: m.slice(1, -1) } : { texte: m },
  ),
)
</script>

<template>
  <div class="bulle" :class="{ envoyee: message.auteur === vue }"><template v-for="(m, i) in morceaux" :key="i"><strong v-if="m.gras">{{ m.texte }}</strong><template v-else>{{ m.texte }}</template></template><time v-if="message.cree_le">{{ heureDe(message.cree_le) }}</time></div>
</template>

<style scoped>
.bulle {
  align-self: flex-start;
  flex-shrink: 0;
  max-width: 84%;
  padding: 7px 10px 6px;
  border-radius: 3px 10px 10px 10px;
  background: #fff;
  color: #111b21;
  font-size: 14.5px;
  line-height: 1.4;
  white-space: pre-line;
  overflow-wrap: anywhere;
  box-shadow: 0 1px 0.5px rgb(11 20 26 / 13%);
}
.envoyee {
  align-self: flex-end;
  border-radius: 10px 3px 10px 10px;
  background: #d9fdd3;
}
time {
  float: right;
  margin: 6px 0 -2px 10px;
  font-size: 11px;
  color: #5b6b73;
}
</style>
