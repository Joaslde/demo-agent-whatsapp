import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/hanken-grotesk'
import './style.css'
import App from './App.vue'
import Commandes from './views/Commandes.vue'
import RendezVous from './views/RendezVous.vue'
import Conversations from './views/Conversations.vue'
import { entreprise } from '../config/entreprise.js'

const accueil = entreprise.commandes.catalogue.length ? '/commandes' : '/rendez-vous'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/commandes', component: Commandes, meta: { titre: 'Commandes' } },
    { path: '/rendez-vous', component: RendezVous, meta: { titre: 'Rendez-vous' } },
    { path: '/conversations', component: Conversations, meta: { titre: 'Conversations' } },
    { path: '/:reste(.*)*', redirect: accueil },
  ],
})
router.afterEach((to) => {
  document.title = `${to.meta.titre} · ${entreprise.nom}`
})

document.documentElement.style.setProperty('--accent', entreprise.couleur)
createApp(App).use(router).mount('#app')
