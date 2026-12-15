<script setup>
import { computed, ref } from 'vue'
import { PhChatCircleDots, PhX } from '@phosphor-icons/vue'
import { entreprise } from '../config/entreprise.js'
import { demarrer, entrer, magasin } from './lib/magasin.js'
import Simulateur from './components/Simulateur.vue'

const simulateur = ref(window.matchMedia('(min-width: 1100px)').matches)
const codeSaisi = ref('')

const onglets = computed(() => [
  entreprise.commandes.catalogue.length && {
    vers: '/commandes', nom: 'Commandes',
    n: magasin.commandes.filter((c) => c.statut === 'nouvelle').length,
    neuf: magasin.commandes.some((c) => magasin.nouveaux.has(c.id)),
  },
  entreprise.rendezVous.types.length && {
    vers: '/rendez-vous', nom: 'Rendez-vous',
    n: magasin.rendezVous.filter((r) => r.statut === 'confirme').length,
    neuf: magasin.rendezVous.some((r) => magasin.nouveaux.has(r.id)),
  },
  { vers: '/conversations', nom: 'Conversations' },
].filter(Boolean))

demarrer()
</script>

<template>
  <form v-if="!magasin.code" class="porte" @submit.prevent="entrer(codeSaisi)">
    <h1>{{ entreprise.nom }}</h1>
    <label for="code">Code d'accès à la démo</label>
    <input id="code" v-model="codeSaisi" autocomplete="off" required />
    <p v-if="magasin.codeRefuse" role="alert">Ce code n'est pas le bon.</p>
    <button type="submit">Entrer</button>
  </form>

  <div v-else class="page" :class="{ 'avec-simulateur': simulateur }">
    <div class="bureau">
      <header class="barre">
        <strong class="marque">{{ entreprise.nom }}</strong>
        <nav aria-label="Rubriques">
          <RouterLink v-for="o in onglets" :key="o.vers" :to="o.vers">
            {{ o.nom }}<span v-if="o.n" class="n" :class="{ neuf: o.neuf }">{{ o.n }}</span>
          </RouterLink>
        </nav>
        <span class="direct" :class="{ actif: magasin.enDirect }"><span>{{ magasin.enDirect ? 'En direct' : 'Connexion...' }}</span></span>
        <button v-if="!simulateur" type="button" class="ouvrir" @click="simulateur = true">
          <PhChatCircleDots :size="20" weight="fill" /> Simulateur
        </button>
      </header>

      <div v-if="magasin.erreur || magasin.avis" class="alerte" role="alert">
        {{ magasin.erreur || magasin.avis }}
        <button type="button" aria-label="Fermer le message" @click="magasin.erreur = magasin.avis = ''"><PhX :size="18" /></button>
      </div>

      <main>
        <RouterView v-if="magasin.pret" />
        <p v-else class="vide">{{ magasin.erreur ? 'Les données ne sont pas chargées.' : 'Chargement...' }}</p>
      </main>
    </div>

    <Simulateur v-if="simulateur" class="dock" @fermer="simulateur = false" />
  </div>
</template>

<style scoped>
.page { display: grid; grid-template-columns: minmax(0, 1fr); min-height: 100dvh; }
.dock { position: fixed; inset: 0; z-index: 10; }
.barre {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 4px 24px;
  padding: 0 32px;
  background: var(--carte);
  border-bottom: 1px solid var(--trait);
}
.marque { font-family: var(--titre); font-size: 21px; font-weight: 750; color: var(--accent); white-space: nowrap; }
nav { display: flex; gap: 4px; }
nav a {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 62px;
  padding: 0 11px;
  color: var(--encre-douce);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  outline-offset: -4px;
  box-shadow: inset 0 -3px 0 transparent;
  transition: box-shadow 0.15s, color 0.15s;
}
nav a:hover { color: var(--encre); }
nav a.router-link-active { color: var(--encre); box-shadow: inset 0 -3px 0 var(--accent); }
.n {
  min-width: 22px;
  padding: 1px 6px;
  border-radius: 11px;
  background: var(--fond);
  color: var(--encre);
  font-size: 13px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  transition: background 0.4s, color 0.4s;
}
.n.neuf { background: var(--accent); color: #fff; }
.direct { margin-left: auto; display: flex; align-items: center; gap: 7px; font-size: 14px; color: var(--encre-douce); white-space: nowrap; }
.direct::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #b9b2b6; }
.direct.actif::before { background: #17914e; }
.ouvrir {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 14px;
  border-radius: 8px;
  background: #075e54;
  color: #fff;
  font-weight: 600;
  font-size: 14.5px;
}
.alerte {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 32px;
  background: #fff3d6;
  color: #5c3d00;
}
.alerte button { display: grid; place-items: center; flex: none; width: 36px; height: 36px; }
main { container: liste / inline-size; padding: 30px 32px 48px; max-width: 1240px; }
.porte {
  display: grid;
  gap: 10px;
  width: min(340px, calc(100vw - 40px));
  margin: 22vh auto 0;
}
.porte h1 { color: var(--accent); margin-bottom: 10px; }
.porte input { height: 46px; padding: 0 14px; border: 1px solid var(--trait-fort); border-radius: 8px; background: #fff; font: inherit; }
.porte p { margin: 0; color: #8c1d13; }
.porte button { height: 46px; border-radius: 8px; background: var(--accent); color: #fff; font-weight: 600; }
@media (min-width: 1100px) {
  .avec-simulateur { grid-template-columns: minmax(0, 1fr) 384px; }
  .dock { position: sticky; inset: auto; top: 0; height: 100dvh; }
}
@media (max-width: 720px) {
  .barre { flex-wrap: wrap; padding: 10px 16px 0; gap: 4px 12px; }
  nav { order: 3; width: calc(100% + 16px); margin: 0 -8px; gap: 0; overflow-x: auto; }
  nav a { height: 48px; padding: 0 8px; font-size: 14.5px; gap: 4px; }
  .n { min-width: 20px; padding: 0 5px; font-size: 12.5px; }
  main { padding: 22px 16px 48px; }
  .alerte { padding: 8px 16px; }
}
@media (max-width: 400px) {
  nav a { padding: 0 6px; font-size: 14px; letter-spacing: -0.01em; }
  .direct:not(.actif) span { display: none; }
}
</style>
