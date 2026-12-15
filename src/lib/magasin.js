import { reactive } from 'vue'
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_CLE_PUBLIQUE } from '../../config/supabase.js'

const CLE_CODE = 'demo-agent-code'

// Le lien de démo contient ?code=... : on le mémorise puis on le retire de l'adresse.
const adresse = new URL(location.href)
if (adresse.searchParams.has('code')) {
  localStorage.setItem(CLE_CODE, adresse.searchParams.get('code'))
  adresse.searchParams.delete('code')
  history.replaceState(null, '', adresse)
}

export const magasin = reactive({
  code: localStorage.getItem(CLE_CODE) ?? '',
  codeRefuse: false,
  pret: false,
  enDirect: false,
  erreur: '',
  avis: '',
  commandes: [],
  rendezVous: [],
  conversations: [],
  nouveaux: new Set(),
})

export async function appeler(action, donnees = {}) {
  let reponse
  try {
    reponse = await fetch(`${SUPABASE_URL}/functions/v1/whatsapp-agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-demo-code': magasin.code },
      body: JSON.stringify({ action, ...donnees }),
    })
  } catch {
    throw new Error('Connexion impossible. Vérifiez Internet.')
  }
  const corps = await reponse.json().catch(() => ({}))
  if (reponse.status === 401) {
    localStorage.removeItem(CLE_CODE)
    magasin.codeRefuse = Boolean(magasin.code)
    magasin.code = ''
  }
  if (!reponse.ok) throw new Error(corps.erreur ?? 'Erreur du serveur. Réessayez.')
  return corps
}

function reperer(ancienne, recue) {
  const connus = new Set(ancienne.map((x) => x.id))
  for (const { id } of recue) {
    if (connus.has(id)) continue
    magasin.nouveaux.add(id)
    setTimeout(() => magasin.nouveaux.delete(id), 8000)
  }
}

let enCours = null
let aRefaire = false

// Plusieurs signaux arrivent souvent ensemble : on les regroupe en une seule lecture.
export function rafraichir() {
  if (!magasin.code) return Promise.resolve()
  if (enCours) {
    aRefaire = true
    return enCours
  }
  enCours = (async () => {
    do {
      aRefaire = false
      try {
        const etat = await appeler('etat')
        if (magasin.pret) {
          reperer(magasin.commandes, etat.commandes)
          reperer(magasin.rendezVous, etat.rendezVous)
        }
        Object.assign(magasin, etat, { pret: true, erreur: '' })
      } catch (e) {
        magasin.erreur = magasin.code ? e.message : ''
      }
    } while (aRefaire)
  })().finally(() => {
    enCours = null
  })
  return enCours
}

export function entrer(code) {
  magasin.code = code.trim()
  magasin.codeRefuse = false
  localStorage.setItem(CLE_CODE, magasin.code)
  return rafraichir()
}

export async function changerStatut(id, statut) {
  magasin.avis = ''
  try {
    const { avertissement } = await appeler('statut', { id, statut })
    magasin.avis = avertissement ?? ''
  } catch (e) {
    magasin.avis = e.message
  }
  await rafraichir()
}

export function demarrer() {
  rafraichir()
  createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIQUE, { auth: { persistSession: false } })
    .channel('demo')
    .on('broadcast', { event: 'changement' }, rafraichir)
    .subscribe((statut) => {
      magasin.enDirect = statut === 'SUBSCRIBED'
      if (magasin.enDirect) rafraichir()
    })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) rafraichir()
  })
}
