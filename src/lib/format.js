import { entreprise } from '../../config/entreprise.js'

const { fuseau: timeZone, devise } = entreprise
const jourDe = (d) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(d)

export const aujourdhui = () => jourDe(new Date())
export const prix = (n) => `${n.toLocaleString('fr-FR').replace(/\s/g, '\u00a0')} ${devise}`
export const heureDe = (iso) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone })

export function jourLisible(jour) {
  const ecart = Math.round((Date.parse(jour) - Date.parse(aujourdhui())) / 86_400_000)
  const date = new Date(`${jour}T12:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  })
  const proche = { '-1': 'Hier', 0: "Aujourd'hui", 1: 'Demain' }[ecart]
  return proche ? `${proche}, ${date}` : date[0].toUpperCase() + date.slice(1)
}

export function quand(iso) {
  const jour = jourDe(new Date(iso))
  if (jour === aujourdhui()) return `Aujourd'hui, ${heureDe(iso)}`
  const court = new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone })
  return `${court}, ${heureDe(iso)}`
}

export const libelleChamp = (cle) => cle[0].toUpperCase() + cle.slice(1).replace(/_/g, ' ')
export const nomContact = (c) =>
  c.canal === 'whatsapp' ? c.contact.replace('whatsapp:', '') : `Client simulé ${c.contact.slice(0, 4)}`
