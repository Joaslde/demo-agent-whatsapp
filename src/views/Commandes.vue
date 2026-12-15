<script setup>
import { computed } from 'vue'
import { magasin } from '../lib/magasin.js'
import { libelleChamp, prix, quand } from '../lib/format.js'
import Action from '../components/Action.vue'

const compte = computed(() => {
  const n = (s) => magasin.commandes.filter((c) => c.statut === s).length
  return [
    ['nouvelle', n('nouvelle'), 'à traiter'],
    ['en_preparation', n('en_preparation'), 'en préparation'],
    ['livree', n('livree'), n('livree') > 1 ? 'livrées' : 'livrée'],
  ]
})
const libelle = (c) =>
  ({ nouvelle: 'Nouvelle', en_preparation: 'En préparation', livree: c.mode === 'retrait' ? 'Retirée' : 'Livrée' })[c.statut]
</script>

<template>
  <div class="tete">
    <h1>Commandes</h1>
    <p v-if="magasin.commandes.length" class="compte">
      <span v-for="[cle, n, mot] in compte" :key="cle" class="point" :class="cle"><span><b>{{ n }}</b> {{ mot }}</span></span>
    </p>
  </div>

  <p v-if="!magasin.commandes.length" class="vide">
    Aucune commande pour l'instant. Dès qu'un client confirme sa commande avec l'agent, elle s'affiche ici.
  </p>

  <TransitionGroup v-else tag="ul" name="arrivee" class="lignes">
    <li v-for="c in magasin.commandes" :key="c.id" class="commande" :class="{ neuve: magasin.nouveaux.has(c.id), close: c.statut === 'livree' }">
      <div class="numero">
        <b>n°{{ c.numero }}</b>
        <small>{{ quand(c.cree_le) }}</small>
      </div>

      <div class="articles">
        <p v-for="a in c.articles" :key="a.nom">
          <span><b>{{ a.quantite }} ×</b> {{ a.nom }} <small>{{ a.format }}</small></span>
          <span class="montant">{{ prix(a.prix * a.quantite) }}</span>
        </p>
        <p class="total"><span>Total</span><span class="montant">{{ prix(c.total) }}</span></p>
      </div>

      <div class="client">
        <b>{{ c.nom }}</b>
        <span>{{ c.telephone }}</span>
        <span>{{ c.mode === 'livraison' ? `Livraison : ${c.adresse}` : 'Retrait en boutique' }}</span>
        <span v-for="(v, k) in c.infos" :key="k">{{ libelleChamp(k) }} : {{ v }}</span>
      </div>

      <div class="suivi">
        <span class="point" :class="c.statut">{{ libelle(c) }}</span>
        <Action v-if="c.statut === 'nouvelle'" :id="c.id" key="preparer" statut="en_preparation">Préparer</Action>
        <Action v-if="c.statut === 'en_preparation'" :id="c.id" key="livrer" statut="livree">
          {{ c.mode === 'retrait' ? 'Valider le retrait' : 'Valider la livraison' }}
        </Action>
      </div>
    </li>
  </TransitionGroup>
</template>

<style scoped>
.commande {
  display: grid;
  grid-template-columns: 118px minmax(0, 1.5fr) minmax(0, 1fr) 168px;
  gap: 8px 28px;
  align-items: start;
}
.numero b { display: block; font-family: var(--titre); font-size: 21px; line-height: 1.2; }
.articles p { display: flex; justify-content: space-between; gap: 16px; margin: 0 0 4px; }
.articles .total { margin: 8px 0 0; padding-top: 8px; border-top: 1px solid var(--trait); font-weight: 700; }
.montant { white-space: nowrap; font-variant-numeric: tabular-nums; }
.client { display: grid; gap: 2px; overflow-wrap: anywhere; }
.suivi { display: grid; gap: 10px; justify-items: start; }
@container liste (max-width: 860px) {
  .commande { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); row-gap: 14px; }
  .suivi { grid-row: 1; grid-column: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; }
}
@container liste (max-width: 560px) {
  .commande { grid-template-columns: minmax(0, 1fr) auto; }
  .articles, .client { grid-column: 1 / -1; }
  .suivi { display: contents; }
  .suivi .point { grid-row: 1; grid-column: 2; }
  .suivi .action { grid-column: 1 / -1; min-height: 46px; }
}
</style>
