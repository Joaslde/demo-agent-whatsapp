// Tout ce qui est propre à l'entreprise se change ici.
// Après une modification : redéployer la fonction (voir README, « Changer d'entreprise »).

export const entreprise = {
  // Changer l'id sépare les données : chaque entreprise ne voit que les siennes.
  id: 'belle-peau',
  nom: 'Belle Peau',
  activite: 'une boutique de produits cosmétiques et de consultations beauté à Cotonou',
  couleur: '#8A1C44',
  devise: 'FCFA',
  fuseau: 'Africa/Porto-Novo',

  agent: {
    modele: 'anthropic/claude-haiku-5.5', // n'importe quel modèle OpenRouter qui gère les outils
    reflexion: 'low', // none (plus rapide), low, medium (plus lent)
    ton: "Tu vouvoies le client. Tu es poli, chaleureux et bref, comme un employé de la boutique.",
    infos: [
      'Boutique située à Haie Vive, Cotonou. Ouverte du lundi au samedi, de 9h à 17h.',
      'Livraison gratuite, uniquement à Cotonou, sous 24 à 48 heures. Ailleurs : retrait en boutique.',
      'Paiement à la livraison ou au retrait, en espèces ou par Mobile Money.',
    ],
  },

  // Mettre catalogue: [] si l'entreprise ne prend pas de commandes.
  commandes: {
    catalogue: [
      { id: 'karite', nom: 'Beurre de karité pur', format: '200 g', prix: 3500, usage: 'nourrit les peaux sèches et les cheveux' },
      { id: 'savon-noir', nom: 'Savon noir africain', format: '150 g', prix: 2000, usage: 'nettoie en profondeur, peaux mixtes à grasses' },
      { id: 'huile-baobab', nom: 'Huile de baobab', format: '100 ml', prix: 6500, usage: 'assouplit la peau, aide à atténuer les vergetures' },
      { id: 'creme-aloe', nom: "Crème hydratante à l'aloe vera", format: '100 ml', prix: 5500, usage: 'hydrate au quotidien, peaux sensibles' },
      { id: 'gommage-cafe', nom: 'Gommage au café', format: '200 g', prix: 4500, usage: 'exfolie le corps, une à deux fois par semaine' },
      { id: 'masque-argile', nom: "Masque à l'argile verte", format: '150 g', prix: 4000, usage: 'purifie et resserre les pores' },
      { id: 'serum-vitamine-c', nom: 'Sérum éclat vitamine C', format: '30 ml', prix: 9500, usage: "ravive l'éclat du teint" },
      { id: 'solaire-50', nom: 'Crème solaire SPF 50', format: '50 ml', prix: 8500, usage: 'protège du soleil sans traces blanches' },
    ],
    // Les champs articles, mode, adresse, nom et telephone sont gérés d'office.
    // Tout autre champ ajouté ici (ex. « allergies ») est demandé, enregistré et affiché.
    questions: [
      { champ: 'articles', question: 'Quels produits souhaitez-vous, et en quelle quantité ?' },
      { champ: 'mode', question: 'Préférez-vous la livraison ou le retrait en boutique ?' },
      { champ: 'adresse', question: 'À quelle adresse devons-nous livrer ? (seulement pour une livraison)' },
      { champ: 'nom', question: 'À quel nom dois-je enregistrer la commande ?' },
      { champ: 'telephone', question: 'Quel est votre numéro de téléphone ?' },
    ],
  },

  // Mettre types: [] si l'entreprise ne prend pas de rendez-vous.
  rendezVous: {
    types: [
      { id: 'diagnostic', nom: 'Diagnostic de peau', prix: 5000 },
      { id: 'routine', nom: 'Conseil et routine visage', prix: 7500 },
      { id: 'imperfections', nom: 'Suivi acné et taches', prix: 10000 },
    ],
    jours: [1, 2, 3, 4, 5, 6], // 0 = dimanche, 1 = lundi, 6 = samedi
    ouverture: 9,
    fermeture: 17, // le dernier rendez-vous commence une heure avant
    joursOuverts: 14, // on peut réserver jusqu'à 14 jours à l'avance
    // Les champs type, date, heure, nom, telephone et remarque sont gérés d'office.
    questions: [
      { champ: 'type', question: 'Quel type de consultation souhaitez-vous ?' },
      { champ: 'date', question: 'Quel jour vous conviendrait ?' },
      { champ: 'heure', question: 'À quelle heure ?' },
      { champ: 'nom', question: 'À quel nom dois-je prendre le rendez-vous ?' },
      { champ: 'telephone', question: 'Quel est votre numéro de téléphone ?' },
      { champ: 'remarque', question: 'Avez-vous une remarque à transmettre avant la consultation ?' },
    ],
  },

  // Messages envoyés tels quels au client. Les mots entre accolades sont remplacés.
  messages: {
    commandeEnregistree: "C'est noté, votre commande est prise en compte. Elle porte le numéro {numero}. Merci {nom} !",
    rendezVousEnregistre: 'Votre rendez-vous est confirmé : {date} à {heure}. Merci {nom}, à bientôt !',
    abandon: "Très bien, je n'enregistre rien. Si vous changez d'avis, écrivez-moi ici.",
    commandeLivree: 'Bonjour {nom}, votre commande n°{numero} a bien été livrée. Merci de votre confiance, à bientôt chez {entreprise} !',
    commandeRetiree: 'Bonjour {nom}, votre commande n°{numero} a bien été retirée en boutique. Merci de votre confiance, à bientôt chez {entreprise} !',
    texteSeulement: 'Je ne peux lire que les messages écrits pour le moment. Pouvez-vous me l\'écrire, s\'il vous plaît ?',
    erreur: 'Désolé, je rencontre un petit souci technique. Pouvez-vous renvoyer votre message dans un instant ?',
  },

  // Phrases proposées dans le simulateur pour lancer la démo en un clic.
  exemples: [
    'Bonjour, quels produits avez-vous ?',
    'Je voudrais commander 2 savons noirs',
    'Je souhaite prendre rendez-vous',
  ],
}
