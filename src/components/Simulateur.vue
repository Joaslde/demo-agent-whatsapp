<script setup>
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { PhArrowsClockwise, PhPaperPlaneRight, PhX } from '@phosphor-icons/vue'
import { entreprise } from '../../config/entreprise.js'
import { appeler, magasin, rafraichir } from '../lib/magasin.js'
import Bulle from './Bulle.vue'

defineEmits(['fermer'])

const CLE = 'demo-agent-contact'
const contact = ref(localStorage.getItem(CLE) || nouveauContact())
const saisie = ref('')
const enAttente = shallowRef(null)
const erreur = ref('')
const fil = ref(null)
const champ = ref(null)

function nouveauContact() {
  const id = crypto.randomUUID?.() ?? Math.random().toString(16).slice(2)
  localStorage.setItem(CLE, id)
  return id
}

const recus = computed(
  () => magasin.conversations.find((c) => c.canal === 'simulateur' && c.contact === contact.value)?.messages ?? [],
)

// Le message envoyé s'affiche tout de suite, puis laisse la place à celui de la base.
const messages = computed(() => {
  const a = enAttente.value
  const dejaLa = a && recus.value.some((m) => m.id > a.apres && m.auteur === 'client')
  return a && !dejaLa ? [...recus.value, { id: 'attente', auteur: 'client', contenu: a.texte }] : recus.value
})
const ecrit = computed(() => Boolean(enAttente.value) && messages.value.at(-1)?.auteur === 'client')

async function envoyer(texte = saisie.value) {
  texte = texte.trim()
  if (!texte || ecrit.value) return
  saisie.value = ''
  erreur.value = ''
  const envoi = { texte, apres: recus.value.at(-1)?.id ?? 0 }
  enAttente.value = envoi
  try {
    await appeler('message', { contact: contact.value, texte })
    await rafraichir()
  } catch (e) {
    if (enAttente.value === envoi) {
      erreur.value = e.message
      saisie.value ||= texte
    }
  }
  if (enAttente.value === envoi) enAttente.value = null
}

function recommencer() {
  contact.value = nouveauContact()
  enAttente.value = null
  erreur.value = ''
  champ.value?.focus()
}

async function descendre(behavior) {
  await nextTick()
  fil.value?.scrollTo({ top: fil.value.scrollHeight, behavior })
}
onMounted(() => descendre('instant'))
watch([() => messages.value.length, ecrit, erreur], () => descendre('smooth'))
</script>

<template>
  <section class="simulateur" aria-label="Simulateur de conversation WhatsApp">
    <header>
      <span class="pastille" aria-hidden="true">{{ entreprise.nom[0] }}</span>
      <div>
        <strong>{{ entreprise.nom }}</strong>
        <small>{{ ecrit ? 'écrit...' : 'Simulateur : vous êtes le client' }}</small>
      </div>
      <button type="button" title="Nouvelle conversation" aria-label="Nouvelle conversation" @click="recommencer">
        <PhArrowsClockwise :size="20" />
      </button>
      <button type="button" title="Fermer" aria-label="Fermer le simulateur" @click="$emit('fermer')">
        <PhX :size="20" />
      </button>
    </header>

    <div ref="fil" class="fil" aria-live="polite">
      <div v-if="!messages.length" class="exemples">
        <p>Écrivez comme un client, ou commencez par :</p>
        <button v-for="e in entreprise.exemples" :key="e" type="button" @click="envoyer(e)">{{ e }}</button>
      </div>
      <Bulle v-for="m in messages" :key="m.id" :message="m" vue="client" />
      <div v-if="ecrit" class="points" aria-label="L'agent écrit"><i /><i /><i /></div>
      <p v-if="erreur" class="erreur" role="alert">{{ erreur }}</p>
    </div>

    <form @submit.prevent="envoyer()">
      <input ref="champ" v-model="saisie" aria-label="Votre message" placeholder="Message" maxlength="1500" autocomplete="off" enterkeyhint="send" />
      <button type="submit" aria-label="Envoyer" :disabled="!saisie.trim() || ecrit">
        <PhPaperPlaneRight :size="20" weight="fill" />
      </button>
    </form>
  </section>
</template>

<style scoped>
.simulateur {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #efeae2;
}
header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 10px 12px 16px;
  background: #075e54;
  color: #fff;
}
header div { flex: 1; min-width: 0; margin-left: 4px; }
header strong, header small { display: block; line-height: 1.3; }
header small { font-size: 12.5px; color: #d3e8e4; }
.pastille {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--accent);
  font-family: var(--titre);
  font-weight: 700;
}
header button {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}
header button:hover { background: rgb(255 255 255 / 14%); }
header button:focus-visible { outline-color: #fff; }
.fil {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  padding: 16px 14px;
}
.exemples {
  margin: auto 0;
  display: grid;
  gap: 8px;
  justify-items: center;
  text-align: center;
}
.exemples p { margin: 0 0 6px; color: #4b5a61; font-size: 14px; }
.exemples button {
  min-height: 42px;
  padding: 8px 16px;
  border-radius: 21px;
  background: #fff;
  color: #075e54;
  font-weight: 600;
  font-size: 14px;
}
.exemples button:hover { box-shadow: 0 0 0 1.5px #075e54; }
.points {
  align-self: flex-start;
  display: flex;
  gap: 4px;
  padding: 12px;
  border-radius: 3px 10px 10px 10px;
  background: #fff;
}
.points i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #8696a0;
  animation: point 1.2s infinite;
}
.points i:nth-child(2) { animation-delay: 0.15s; }
.points i:nth-child(3) { animation-delay: 0.3s; }
@keyframes point { 0%, 60%, 100% { opacity: 0.35; } 30% { opacity: 1; } }
.erreur {
  align-self: center;
  margin: 6px 0;
  padding: 6px 12px;
  border-radius: 8px;
  background: #fdecea;
  color: #8c1d13;
  font-size: 13.5px;
}
form {
  display: flex;
  gap: 8px;
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
}
input {
  flex: 1;
  min-width: 0;
  height: 44px;
  padding: 0 16px;
  border: 0;
  border-radius: 22px;
  background: #fff;
  color: #111b21;
  font: inherit;
}
input:focus-visible { outline-color: #00796b; outline-offset: 0; }
form button {
  display: grid;
  place-items: center;
  flex: 0 0 44px;
  height: 44px;
  border-radius: 50%;
  background: #00796b;
  color: #fff;
}
form button:disabled { background: #8fa8a3; cursor: default; }
</style>
