<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { PhCaretLeft } from '@phosphor-icons/vue'
import { magasin } from '../lib/magasin.js'
import { nomContact, quand } from '../lib/format.js'
import Bulle from '../components/Bulle.vue'

const choisie = ref(null)
const ouverteMobile = ref(false)
const fil = ref(null)

// Sans choix, on suit la conversation la plus récente : idéal pendant une démo.
const active = computed(
  () => magasin.conversations.find((c) => c.id === choisie.value) ?? magasin.conversations[0],
)
function nom(c) {
  const dossier = [...magasin.commandes, ...magasin.rendezVous].find((d) => d.conversation_id === c.id)
  return dossier?.nom ?? nomContact(c)
}
function choisir(id) {
  choisie.value = id
  ouverteMobile.value = true
}
watch(() => `${active.value?.id}/${active.value?.messages.length}/${ouverteMobile.value}`, async () => {
  await nextTick()
  if (fil.value) fil.value.scrollTop = fil.value.scrollHeight
}, { immediate: true })
</script>

<template>
  <div class="tete"><h1>Conversations</h1></div>

  <p v-if="!magasin.conversations.length" class="vide">
    Aucun échange pour l'instant. Les messages WhatsApp et ceux du simulateur s'affichent ici.
  </p>

  <div v-else class="cadre" :class="{ ouverte: ouverteMobile }">
    <ul>
      <li v-for="c in magasin.conversations" :key="c.id">
        <button type="button" :aria-current="c.id === active.id" @click="choisir(c.id)">
          <span class="haut"><b>{{ nom(c) }}</b><small>{{ quand(c.maj_le) }}</small></span>
          <span class="apercu">{{ c.messages.at(-1)?.contenu.replace(/\*/g, '') }}</span>
          <small>{{ c.canal === 'whatsapp' ? 'WhatsApp' : 'Simulateur' }}</small>
        </button>
      </li>
    </ul>
    <section :aria-label="`Échange avec ${nom(active)}`">
      <header>
        <button type="button" class="retour" aria-label="Retour à la liste" @click="ouverteMobile = false"><PhCaretLeft :size="22" /></button>
        <div><b>{{ nom(active) }}</b><small>{{ nomContact(active) }}</small></div>
      </header>
      <div ref="fil" class="fil">
        <Bulle v-for="m in active.messages" :key="m.id" :message="m" vue="agent" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.cadre {
  display: grid;
  grid-template-columns: minmax(210px, 300px) minmax(0, 1fr);
  height: calc(100dvh - 180px);
  min-height: 380px;
  border-radius: 12px;
  overflow: hidden;
  background: var(--carte);
  box-shadow: 0 0 0 1px var(--trait);
}
ul { margin: 0; padding: 0; list-style: none; overflow-y: auto; border-right: 1px solid var(--trait); }
li + li { border-top: 1px solid var(--trait); }
li button { display: grid; gap: 2px; width: 100%; padding: 13px 16px; text-align: left; outline-offset: -3px; }
li button:hover { background: var(--fond); }
li button[aria-current='true'] { background: color-mix(in srgb, var(--accent) 9%, #fff); }
.haut { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; min-width: 0; }
.haut b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.haut small { white-space: nowrap; }
.apercu { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--encre-douce); font-size: 14px; }
section { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
header { display: flex; align-items: center; gap: 8px; padding: 11px 18px; border-bottom: 1px solid var(--trait); }
header b, header small { display: block; }
.retour { display: none; }
.fil { flex: 1; display: flex; flex-direction: column; gap: 6px; overflow-y: auto; padding: 18px; background: #efeae2; }
@container liste (max-width: 640px) {
  .cadre { grid-template-columns: minmax(0, 1fr); }
  .cadre section, .cadre.ouverte ul { display: none; }
  .cadre.ouverte section { display: flex; }
  ul { border-right: 0; }
  .retour { display: grid; place-items: center; width: 40px; height: 40px; margin-left: -12px; }
}
</style>
