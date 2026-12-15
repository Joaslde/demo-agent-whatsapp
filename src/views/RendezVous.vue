<script setup>
import { computed } from 'vue'
import { magasin } from '../lib/magasin.js'
import { aujourdhui, jourLisible, libelleChamp, quand } from '../lib/format.js'
import Action from '../components/Action.vue'

const LIBELLES = { confirme: 'Confirmé', termine: 'Terminé', annule: 'Annulé' }

// Les prochains jours d'abord, puis les jours passés.
const jours = computed(() => {
  const parJour = {}
  for (const r of magasin.rendezVous) (parJour[r.jour] ??= []).push(r)
  const tries = Object.entries(parJour).sort(([a], [b]) => a.localeCompare(b))
  const ici = aujourdhui()
  return [...tries.filter(([j]) => j >= ici), ...tries.filter(([j]) => j < ici).reverse()]
})
const aVenir = computed(
  () => magasin.rendezVous.filter((r) => r.statut === 'confirme' && r.jour >= aujourdhui()).length,
)
</script>

<template>
  <div class="tete">
    <h1>Rendez-vous</h1>
    <p v-if="magasin.rendezVous.length" class="compte">
      <span class="point confirme"><span><b>{{ aVenir }}</b> à venir</span></span>
    </p>
  </div>

  <p v-if="!magasin.rendezVous.length" class="vide">
    Aucun rendez-vous pour l'instant. Dès qu'un client confirme un créneau avec l'agent, il s'affiche ici.
  </p>

  <section v-for="[jour, liste] in jours" :key="jour">
    <h2>{{ jourLisible(jour) }}</h2>
    <TransitionGroup tag="ul" name="arrivee" class="lignes" appear>
      <li v-for="r in liste" :key="r.id" class="rdv" :class="{ neuve: magasin.nouveaux.has(r.id), close: r.statut !== 'confirme', annule: r.statut === 'annule' }">
        <b class="heure">{{ r.heure }}h</b>
        <div class="quoi">
          <b>{{ r.type }}</b>
          <span v-if="r.remarque">Remarque : {{ r.remarque }}</span>
          <span v-for="(v, k) in r.infos" :key="k">{{ libelleChamp(k) }} : {{ v }}</span>
          <small>Réservé : {{ quand(r.cree_le) }}</small>
        </div>
        <div class="client">
          <b>{{ r.nom }}</b>
          <span>{{ r.telephone }}</span>
        </div>
        <div class="suivi">
          <span class="point" :class="r.statut">{{ LIBELLES[r.statut] }}</span>
          <div v-if="r.statut === 'confirme'" class="boutons">
            <Action :id="r.id" statut="termine">Terminer</Action>
            <Action :id="r.id" statut="annule" discret>Annuler</Action>
          </div>
        </div>
      </li>
    </TransitionGroup>
  </section>
</template>

<style scoped>
h2 { margin: 28px 0 10px; font-size: 17px; }
.tete + section h2 { margin-top: 0; }
.rdv {
  display: grid;
  grid-template-columns: 64px minmax(0, 1.4fr) minmax(0, 1fr) 208px;
  gap: 8px 24px;
  align-items: start;
}
.heure { font-family: var(--titre); font-size: 27px; line-height: 1.05; }
.annule .heure { text-decoration: line-through; text-decoration-thickness: 2px; }
.quoi, .client { display: grid; gap: 2px; overflow-wrap: anywhere; }
.suivi { display: grid; gap: 10px; justify-items: start; }
.boutons { display: flex; gap: 8px; }
@container liste (max-width: 760px) {
  .rdv { grid-template-columns: 52px minmax(0, 1fr) auto; gap: 8px 12px; }
  .client { grid-column: 2 / -1; }
  .suivi { display: contents; }
  .suivi .point { grid-row: 1; grid-column: 3; }
  .boutons { grid-column: 2 / -1; margin-top: 6px; }
}
</style>
