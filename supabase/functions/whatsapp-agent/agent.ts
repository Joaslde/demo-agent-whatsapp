import { ajouterMessage, creneauxLibres, db, E, jourLong, type Ligne, maintenant, prix, remplir } from "./base.ts";

const { commandes: C, rendezVous: R } = E;
const CHAMPS_FIXES = new Set([
  "articles", "mode", "adresse", "nom", "telephone", "type", "date", "heure", "remarque",
]);
const champsLibres = (questions: Ligne[]) => questions.filter((q) => !CHAMPS_FIXES.has(q.champ));

const texte = (description: string) => ({ type: "string", description });
const outil = (name: string, description: string, properties: Ligne = {}, required: string[] = []) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
});

function outils(brouillon: boolean) {
  const liste = [];
  if (C.catalogue.length) {
    const libres = champsLibres(C.questions);
    liste.push(outil(
      "preparer_commande",
      "À appeler dès que TOUTES les informations de la commande ont été données par le client, ou s'il corrige le récapitulatif. Affiche le récapitulatif au client.",
      {
        articles: {
          type: "array",
          items: {
            type: "object",
            properties: {
              produit: { type: "string", enum: C.catalogue.map((p) => p.id) },
              quantite: { type: "integer", minimum: 1 },
            },
            required: ["produit", "quantite"],
          },
        },
        mode: { type: "string", enum: ["livraison", "retrait"], description: "Choisi par le client, jamais supposé" },
        adresse: texte("Adresse de livraison donnée par le client, vide pour un retrait"),
        nom: texte("Nom donné par le client"),
        telephone: texte("Téléphone donné par le client"),
        ...Object.fromEntries(libres.map((q) => [q.champ, texte(q.question)])),
      },
      ["articles", "mode", "nom", "telephone", ...libres.map((q) => q.champ)],
    ));
  }
  if (R.types.length) {
    const libres = champsLibres(R.questions);
    liste.push(outil(
      "preparer_rendez_vous",
      "À appeler dès que TOUTES les informations du rendez-vous ont été données par le client, ou s'il corrige le récapitulatif. Affiche le récapitulatif au client.",
      {
        type: { type: "string", enum: R.types.map((t) => t.id) },
        date: texte("Date au format AAAA-MM-JJ, prise dans les créneaux libres"),
        heure: { type: "integer", description: "Heure de début, par exemple 14" },
        nom: texte("Nom donné par le client"),
        telephone: texte("Téléphone donné par le client"),
        remarque: texte("Remarque du client. Pose d'abord la question ; vide s'il a répondu qu'il n'en a pas"),
        ...Object.fromEntries(libres.map((q) => [q.champ, texte(q.question)])),
      },
      ["type", "date", "heure", "nom", "telephone", "remarque", ...libres.map((q) => q.champ)],
    ));
  }
  if (brouillon) {
    liste.push(
      outil(
        "confirmer",
        "Enregistre le récapitulatif en attente. À appeler dès que le dernier message du client l'accepte, quelle que soit la forme : oui, ok, d'accord, c'est bon, je confirme.",
      ),
      outil("abandonner", "Efface le récapitulatif en attente. À appeler si le client renonce."),
    );
  }
  return liste;
}

function consigne(conversation: Ligne, libres: Map<string, number[]>, dossiers: string[]) {
  const ici = maintenant();
  const blocs = [
    `Tu es l'assistant WhatsApp de ${E.nom}, ${E.activite}. ${E.agent.ton} Tu parles français.`,
    `Nous sommes le ${jourLong(ici.jour)} ${ici.jour.slice(0, 4)}, il est ${ici.heure}h${ici.minute}.`,
    `TA MISSION
1. Comprendre ce que veut le client, même s'il écrit vite, en abrégé ou avec des fautes : ${
      [C.catalogue.length && "commander des produits", R.types.length && "prendre rendez-vous", "se renseigner"]
        .filter(Boolean).join(", ")
    }.
2. Récolter les informations qui manquent, une question à la fois.
3. Appeler l'outil « preparer », qui montre le récapitulatif au client, puis « confirmer » quand il accepte.
Seul « confirmer » inscrit la demande sur le tableau de bord de l'équipe. Sans lui, personne ne la verra jamais.`,
    `INFORMATIONS\n${E.agent.infos.map((i) => `- ${i}`).join("\n")}`,
  ];
  if (C.catalogue.length) {
    blocs.push(
      `CATALOGUE (rien d'autre n'existe)\n${
        C.catalogue.map((p) => `- ${p.nom}, ${p.format} : ${prix(p.prix)}. ${p.usage} [${p.id}]`).join("\n")
      }`,
      `QUESTIONS POUR UNE COMMANDE, dans l'ordre\n${C.questions.map((q) => `- ${q.question}`).join("\n")}`,
    );
  }
  if (R.types.length) {
    blocs.push(
      `TYPES DE RENDEZ-VOUS (une heure chacun)\n${
        R.types.map((t) => `- ${t.nom}${t.prix ? ` : ${prix(t.prix)}` : ""} [${t.id}]`).join("\n")
      }`,
      `CRÉNEAUX LIBRES (tout le reste est fermé ou déjà pris)\n${
        [...libres].map(([j, h]) => `- ${jourLong(j)} (${j}) : ${h.length ? h.map((x) => `${x}h`).join(", ") : "complet"}`).join("\n")
      }`,
      `QUESTIONS POUR UN RENDEZ-VOUS, dans l'ordre\n${R.questions.map((q) => `- ${q.question}`).join("\n")}`,
    );
  }
  if (conversation.canal === "whatsapp") {
    blocs.push(
      `Le client écrit depuis le ${conversation.contact.replace("whatsapp:", "")}. Pour le téléphone, demande-lui simplement si tu peux utiliser ce numéro.`,
    );
  }
  if (dossiers.length) blocs.push(`DÉJÀ ENREGISTRÉ POUR CE CLIENT (c'est fait, ne le refais jamais ; s'il demande autre chose, c'est une nouvelle demande à part)\n${dossiers.join("\n")}`);
  blocs.push(conversation.brouillon
    ? `EN ATTENTE DE CONFIRMATION\n${conversation.brouillon.recap}\nSi le client accepte (oui, ok, d'accord, c'est bon...), appelle « confirmer ». S'il renonce, appelle « abandonner ». S'il corrige ou ajoute quelque chose (produit, horaire, adresse, remarque...), appelle de nouveau l'outil « preparer » avec toutes les informations à jour. S'il pose une question, réponds puis redemande s'il confirme.`
    : "Aucun récapitulatif n'est en attente.");
  blocs.push(`RÈGLES
- Une seule question par message, seulement sur ce qui manque encore. Ne redemande jamais ce que le client a déjà dit.
- Deux phrases maximum, sauf pour présenter une liste. Pas de formules répétées, pas d'emojis.
- N'invente rien : ni produit, ni prix, ni créneau, ni information du client. Si tu ne sais pas, dis que l'équipe de la boutique répondra.
- Si un produit n'existe pas, dis-le et propose le plus proche du catalogue. Si un créneau n'est pas libre, dis-le et propose deux ou trois heures libres.
- Pour une demande hors sujet, ramène gentiment la conversation vers ce que tu peux faire.
- N'écris jamais de récapitulatif toi-même : l'outil s'en charge. Dès que tu as tout, appelle l'outil sans rien écrire.
- Tant que le client n'a pas accepté le récapitulatif, n'écris jamais que sa commande ou son rendez-vous est noté, enregistré, réservé ou confirmé.
- N'écris jamais les codes entre crochets. N'utilise pas de Markdown, sauf *gras* avec une seule étoile.
- N'utilise jamais de tiret long.`);
  return blocs.join("\n\n");
}

const simplifier = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Le modèle ne doit pas inventer l'identité du client : on vérifie qu'elle vient bien de lui.
function identite(args: Ligne, conversation: Ligne, ditParClient: string): string | null {
  const mots = simplifier(String(args.nom ?? "")).split(/[^a-z0-9]+/).filter((m) => m.length > 1);
  if (!mots.length || !mots.some((m) => simplifier(ditParClient).includes(m))) {
    return "Le client n'a pas encore donné son nom. Demande-le.";
  }
  const chiffres = String(args.telephone ?? "").replace(/\D/g, "");
  const connus = `${ditParClient} ${conversation.canal === "whatsapp" ? conversation.contact : ""}`.replace(/\D/g, "");
  if (chiffres.length < 8 || !connus.includes(chiffres.slice(-8))) {
    return "Le numéro de téléphone est absent ou incomplet (au moins 8 chiffres). Demande-le.";
  }
  return null;
}

function infosLibres(questions: Ligne[], args: Ligne) {
  return Object.fromEntries(champsLibres(questions).map((q) => [q.champ, String(args[q.champ] ?? "").trim()]));
}
const lignesInfos = (infos: Ligne) =>
  Object.entries(infos).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1).replace(/_/g, " ")} : ${v}`);

const STATUTS: Record<string, string> = {
  nouvelle: "reçue, pas encore préparée", en_preparation: "en préparation", livree: "livrée ou retirée",
  confirme: "confirmé", termine: "terminé", annule: "annulé",
};

type Resultat = { brouillon: Ligne } | { erreur: string };

function preparerCommande(args: Ligne, conversation: Ligne, dit: string): Resultat {
  const quantites = new Map<string, number>();
  for (const a of args.articles ?? []) {
    const q = Math.floor(Number(a.quantite));
    if (!C.catalogue.some((p) => p.id === a.produit) || !(q >= 1 && q <= 500)) {
      return { erreur: "Produit hors catalogue ou quantité invalide. Vérifie avec le client." };
    }
    quantites.set(a.produit, (quantites.get(a.produit) ?? 0) + q);
  }
  if (!quantites.size) return { erreur: "Aucun produit choisi. Demande ce que le client souhaite." };
  if (!["livraison", "retrait"].includes(args.mode)) return { erreur: "Demande : livraison ou retrait ?" };
  const adresse = String(args.adresse ?? "").trim();
  if (args.mode === "livraison" && adresse.length < 3) return { erreur: "Demande l'adresse de livraison." };
  const souci = identite(args, conversation, dit);
  if (souci) return { erreur: souci };

  const articles = C.catalogue.filter((p) => quantites.has(p.id)).map((p) => ({
    nom: p.nom, format: p.format, prix: p.prix, quantite: quantites.get(p.id)!,
  }));
  const total = articles.reduce((s, a) => s + a.prix * a.quantite, 0);
  const donnees = {
    articles, total, mode: args.mode, adresse: args.mode === "livraison" ? adresse : null,
    nom: String(args.nom).trim(), telephone: String(args.telephone).trim(), infos: infosLibres(C.questions, args),
  };
  const recap = [
    "*Récapitulatif de votre commande*",
    ...articles.map((a) => `${a.quantite} x ${a.nom} : ${prix(a.prix * a.quantite)}`),
    `*Total : ${prix(total)}*`,
    donnees.adresse ? `Livraison : ${donnees.adresse}` : "Retrait en boutique",
    ...lignesInfos(donnees.infos),
    `Nom : ${donnees.nom}`,
    `Téléphone : ${donnees.telephone}`,
    "",
    "Est-ce que vous confirmez ? (oui / non)",
  ].join("\n");
  return { brouillon: { genre: "commande", donnees, recap } };
}

function preparerRendezVous(
  args: Ligne, conversation: Ligne, dit: string, libres: Map<string, number[]>, siens: Ligne[],
): Resultat {
  const type = R.types.find((t) => t.id === args.type);
  if (!type) return { erreur: "Type de rendez-vous inconnu. Propose les types existants." };
  const heure = Number(args.heure);
  if (siens.some((r) => r.statut === "confirme" && r.jour === args.date && r.heure === heure)) {
    return { erreur: "Ce client a déjà ce rendez-vous et il est bien enregistré. Ne le refais pas et n'en parle pas comme d'un problème. Occupe-toi de sa demande en cours." };
  }
  const duJour = libres.get(args.date);
  if (!duJour) {
    return { erreur: `La date ${args.date} n'est pas dans la liste des créneaux. Si tu t'es trompé de date, rappelle l'outil avec la bonne. Sinon, propose un autre jour.` };
  }
  if (!duJour.includes(heure)) {
    return { erreur: `Le ${jourLong(args.date)} à ${heure}h n'est pas libre. Heures libres ce jour-là : ${duJour.map((h) => `${h}h`).join(", ") || "aucune"}.` };
  }
  const souci = identite(args, conversation, dit);
  if (souci) return { erreur: souci };

  const donnees = {
    type: type.nom, jour: args.date, heure, nom: String(args.nom).trim(), telephone: String(args.telephone).trim(),
    remarque: String(args.remarque ?? "").trim() || null, infos: infosLibres(R.questions, args),
  };
  const recap = [
    "*Récapitulatif de votre rendez-vous*",
    `${type.nom}${type.prix ? ` : ${prix(type.prix)}` : ""}`,
    `Le ${jourLong(donnees.jour)} à ${heure}h`,
    ...lignesInfos(donnees.infos),
    `Nom : ${donnees.nom}`,
    `Téléphone : ${donnees.telephone}`,
    ...(donnees.remarque ? [`Remarque : ${donnees.remarque}`] : []),
    "",
    "Est-ce que vous confirmez ? (oui / non)",
  ].join("\n");
  return { brouillon: { genre: "rendez_vous", donnees, recap } };
}

async function confirmer(conversation: Ligne): Promise<{ reponse: string } | { erreur: string }> {
  // On retire le brouillon d'abord : deux « oui » rapprochés n'enregistrent qu'une fois.
  const { data: pris, error: e1 } = await db.from("demo_conversations").update({ brouillon: null })
    .eq("id", conversation.id).not("brouillon", "is", null).select("id");
  if (e1) throw e1;
  const { genre, donnees } = conversation.brouillon;
  conversation.brouillon = null;
  if (!pris.length) return { erreur: "C'est déjà enregistré." };

  const commune = { ...donnees, entreprise: E.id, conversation_id: conversation.id };
  if (genre === "commande") {
    const { data, error } = await db.from("demo_commandes").insert(commune).select("numero").single();
    if (error) throw error;
    return { reponse: remplir(E.messages.commandeEnregistree, { ...donnees, numero: data.numero }) };
  }
  const { error } = await db.from("demo_rendez_vous").insert(commune);
  if (error?.code === "23505") {
    return { erreur: "Ce créneau vient d'être pris par quelqu'un d'autre. Excuse-toi et propose d'autres heures libres." };
  }
  if (error) throw error;
  return {
    reponse: remplir(E.messages.rendezVousEnregistre, {
      ...donnees, date: jourLong(donnees.jour), heure: `${donnees.heure}h`,
    }),
  };
}

async function appelerModele(messages: Ligne[], tools: Ligne[], signal: AbortSignal): Promise<Ligne> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("OPENROUTER_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: E.agent.modele, messages, tools, reasoning: { effort: E.agent.reflexion }, max_tokens: 2000,
    }),
    signal,
  });
  if (!res.ok) throw new Error(`openrouter ${res.status} ${await res.text()}`);
  const message = (await res.json())?.choices?.[0]?.message;
  if (!message) throw new Error("openrouter: réponse vide");
  return message;
}

async function reflechir(conversation: Ligne): Promise<string> {
  const [historique, commandes, rendezVous, libres] = await Promise.all([
    db.from("demo_messages").select("auteur, contenu").eq("conversation_id", conversation.id)
      .order("id", { ascending: false }).limit(40),
    db.from("demo_commandes").select("numero, total, statut").eq("conversation_id", conversation.id),
    db.from("demo_rendez_vous").select("type, jour, heure, statut").eq("conversation_id", conversation.id),
    creneauxLibres(),
  ]);
  for (const r of [historique, commandes, rendezVous]) if (r.error) throw r.error;

  const fil = historique.data!.reverse();
  while (fil[0]?.auteur === "agent") fil.shift();
  const dit = fil.filter((m) => m.auteur === "client").map((m) => m.contenu).join("\n");
  const dossiers = [
    ...commandes.data!.map((c) => `- Commande n°${c.numero}, ${prix(c.total)}, statut : ${STATUTS[c.statut]}`),
    ...rendezVous.data!.map((r) => `- Rendez-vous ${r.type}, ${jourLong(r.jour)} à ${r.heure}h, statut : ${STATUTS[r.statut]}`),
  ];
  const tools = outils(Boolean(conversation.brouillon));
  const messages: Ligne[] = [
    { role: "system", content: consigne(conversation, libres, dossiers) },
    ...fil.map((m) => ({ role: m.auteur === "client" ? "user" : "assistant", content: m.contenu })),
  ];

  const limite = AbortSignal.timeout(11_000); // Twilio abandonne au bout de 15 secondes
  for (let tour = 0; tour < 3; tour++) {
    const message = await appelerModele(messages, tools, limite);
    const appel = message.tool_calls?.[0];

    if (!appel) {
      const reponse = String(message.content ?? "").replace(/\*\*/g, "*").replace(/\s*[\u2013\u2014]\s*/g, ", ").trim();
      const fausseAnnonce = !dossiers.length &&
        /(prise en compte|est (bien )?(confirmée?|enregistrée?|notée?|réservée?))/i.test(reponse);
      if (reponse && !fausseAnnonce) return reponse;
      messages.push({
        role: "user",
        content: "(Note interne, pas un message du client) Rien n'a été enregistré. Utilise l'outil adapté, ou pose la question qui manque.",
      });
      continue;
    }

    let args: Ligne = {};
    try {
      args = JSON.parse(appel.function.arguments || "{}");
    } catch { /* les contrôles ci-dessous demanderont ce qui manque */ }

    let erreur: string;
    if (appel.function.name === "confirmer" && conversation.brouillon) {
      const r = await confirmer(conversation);
      if ("reponse" in r) return r.reponse;
      erreur = r.erreur;
    } else if (appel.function.name === "abandonner") {
      const { error } = await db.from("demo_conversations").update({ brouillon: null }).eq("id", conversation.id);
      if (error) throw error;
      return E.messages.abandon;
    } else if (appel.function.name.startsWith("preparer_")) {
      const r = appel.function.name === "preparer_commande"
        ? preparerCommande(args, conversation, dit)
        : preparerRendezVous(args, conversation, dit, libres, rendezVous.data!);
      if ("brouillon" in r) {
        const { error } = await db.from("demo_conversations").update({ brouillon: r.brouillon }).eq("id", conversation.id);
        if (error) throw error;
        return r.brouillon.recap;
      }
      erreur = r.erreur;
    } else {
      erreur = "Aucun récapitulatif en attente.";
    }
    console.log("outil refusé :", appel.function.name, appel.function.arguments, "=>", erreur);
    messages.push(
      {
        role: "assistant", content: message.content ?? "", tool_calls: [appel],
        reasoning_details: message.reasoning_details,
      },
      { role: "tool", tool_call_id: appel.id, content: erreur },
    );
  }
  throw new Error("pas de réponse après 3 tours");
}

export async function repondre(conversation: Ligne): Promise<string> {
  let reponse: string;
  try {
    reponse = await reflechir(conversation);
  } catch (err) {
    console.error("agent", err);
    reponse = E.messages.erreur;
  }
  await ajouterMessage(conversation.id, "agent", reponse);
  return reponse;
}
