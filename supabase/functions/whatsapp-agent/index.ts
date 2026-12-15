import { repondre } from "./agent.ts";
import { ajouterMessage, db, E, type Ligne, remplir } from "./base.ts";
import { envoyerWhatsApp, signatureValide, twiml } from "./twilio.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-demo-code",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function ouvrirConversation(canal: string, contact: string, twilio: Ligne = {}): Promise<Ligne> {
  const { data, error } = await db.from("demo_conversations")
    .upsert({ entreprise: E.id, canal, contact, ...twilio }, { onConflict: "entreprise,canal,contact" })
    .select().single();
  if (error) throw error;
  return data;
}

async function depuisTwilio(req: Request): Promise<Response> {
  const form = new URLSearchParams(await req.text());
  if (!(await signatureValide(req, form))) return new Response("Forbidden", { status: 403 });
  const contact = form.get("From");
  if (!contact) return twiml();

  try {
    const conversation = await ouvrirConversation("whatsapp", contact, {
      twilio_compte: form.get("AccountSid"), twilio_numero: form.get("To"),
    });
    const texte = (form.get("Body") ?? "").trim().slice(0, 1500);
    try {
      await ajouterMessage(
        conversation.id, "client", texte || "[Message vocal ou image]", form.get("MessageSid") ?? undefined,
      );
    } catch (err) {
      if ((err as Ligne).code === "23505") return twiml(); // Twilio a renvoyé le même message
      throw err;
    }
    if (!texte) {
      await ajouterMessage(conversation.id, "agent", E.messages.texteSeulement);
      return twiml(E.messages.texteSeulement);
    }
    return twiml(await repondre(conversation));
  } catch (err) {
    console.error("twilio", err);
    return twiml(E.messages.erreur);
  }
}

async function etat() {
  const { data: conversations, error } = await db.from("demo_conversations")
    .select("id, canal, contact, maj_le, demo_messages(id, auteur, contenu, cree_le)")
    .eq("entreprise", E.id).order("maj_le", { ascending: false }).limit(40)
    .order("id", { referencedTable: "demo_messages", ascending: false })
    .limit(80, { referencedTable: "demo_messages" });
  if (error) throw error;
  const [commandes, rendezVous] = await Promise.all([
    db.from("demo_commandes").select().eq("entreprise", E.id).order("numero", { ascending: false }).limit(200),
    db.from("demo_rendez_vous").select().eq("entreprise", E.id)
      .order("jour", { ascending: false }).order("heure").limit(200),
  ]);
  if (commandes.error) throw commandes.error;
  if (rendezVous.error) throw rendezVous.error;
  return {
    conversations: conversations.map(({ demo_messages: m, ...c }) => ({ ...c, messages: m.reverse() })),
    commandes: commandes.data,
    rendezVous: rendezVous.data,
  };
}

const SUITES: Record<string, { table: string; depuis: string }> = {
  en_preparation: { table: "demo_commandes", depuis: "nouvelle" },
  livree: { table: "demo_commandes", depuis: "en_preparation" },
  termine: { table: "demo_rendez_vous", depuis: "confirme" },
  annule: { table: "demo_rendez_vous", depuis: "confirme" },
};

async function changerStatut(id: string, statut: string) {
  const suite = SUITES[statut];
  if (!suite) return json({ erreur: "Statut inconnu." }, 400);
  // Le filtre sur l'ancien statut évite de prévenir le client deux fois en cas de double clic.
  const { data, error } = await db.from(suite.table)
    .update({ statut, maj_le: new Date().toISOString() })
    .eq("id", id).eq("entreprise", E.id).eq("statut", suite.depuis).select();
  if (error) throw error;
  const ligne = data[0] as Ligne | undefined;
  if (!ligne) return json({ erreur: "Le statut a déjà été changé." }, 409);
  if (statut !== "livree" || !ligne.conversation_id) return json({ ok: true });

  const { data: conversation } = await db.from("demo_conversations").select().eq("id", ligne.conversation_id).single();
  if (!conversation) return json({ ok: true });
  const modele = ligne.mode === "retrait" ? E.messages.commandeRetiree : E.messages.commandeLivree;
  const message = remplir(modele, { ...ligne, entreprise: E.nom });
  if (conversation.canal === "whatsapp" && !(await envoyerWhatsApp(conversation, message))) {
    return json({ ok: true, avertissement: "Statut changé, mais WhatsApp n'a pas accepté le message au client." });
  }
  await ajouterMessage(conversation.id, "agent", message);
  return json({ ok: true });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  if (req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return depuisTwilio(req);

  try {
    const { data: reglages, error } = await db.from("demo_reglages").select("code_acces").single();
    if (error) throw error;
    if (req.headers.get("x-demo-code") !== reglages.code_acces) return json({ erreur: "Code d'accès invalide." }, 401);

    const corps: Ligne = await req.json();
    switch (corps.action) {
      case "etat":
        return json(await etat());
      case "statut":
        return await changerStatut(String(corps.id), String(corps.statut));
      case "message": {
        const texte = String(corps.texte ?? "").trim().slice(0, 1500);
        const contact = String(corps.contact ?? "").slice(0, 64);
        if (!texte || !contact) return json({ erreur: "Message vide." }, 400);
        const conversation = await ouvrirConversation("simulateur", contact);
        await ajouterMessage(conversation.id, "client", texte);
        return json({ reponse: await repondre(conversation) });
      }
      default:
        return json({ erreur: "Action inconnue." }, 400);
    }
  } catch (err) {
    console.error("whatsapp-agent", err);
    return json({ erreur: "Erreur du serveur. Réessayez." }, 500);
  }
});
