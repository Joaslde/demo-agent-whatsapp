import { createClient } from "jsr:@supabase/supabase-js@2";
import { entreprise as E } from "../../../config/entreprise.js";

export { E };

export const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// deno-lint-ignore no-explicit-any
export type Ligne = Record<string, any>;

export function remplir(modele: string, valeurs: Ligne): string {
  return modele.replace(/\{(\w+)\}/g, (_, cle) => String(valeurs[cle] ?? ""));
}

export const prix = (n: number) =>
  `${String(n).replace(/\B(?=(\d{3})+$)/g, " ")} ${E.devise}`;

export function maintenant() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: E.fuseau, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date()).map((x) => [x.type, x.value]),
  );
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), minute: p.minute };
}

export const jourLong = (jour: string) =>
  new Date(`${jour}T12:00:00Z`).toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  });

export async function creneauxLibres(): Promise<Map<string, number[]>> {
  const R = E.rendezVous;
  const ici = maintenant();
  const debut = new Date(`${ici.jour}T12:00:00Z`);
  const { data, error } = await db.from("demo_rendez_vous").select("jour, heure")
    .eq("entreprise", E.id).neq("statut", "annule").gte("jour", ici.jour);
  if (error) throw error;
  const pris = new Set(data.map((r) => `${r.jour}/${r.heure}`));

  const libres = new Map<string, number[]>();
  for (let i = 0; i <= R.joursOuverts; i++) {
    const d = new Date(debut.getTime() + i * 86_400_000);
    if (!R.jours.includes(d.getUTCDay())) continue;
    const jour = d.toISOString().slice(0, 10);
    const heures = [];
    for (let h = R.ouverture; h < R.fermeture; h++) {
      if (jour === ici.jour && h <= ici.heure) continue;
      if (!pris.has(`${jour}/${h}`)) heures.push(h);
    }
    libres.set(jour, heures);
  }
  return libres;
}

export async function ajouterMessage(
  conversationId: string, auteur: "client" | "agent", contenu: string, twilioSid?: string,
) {
  const { error } = await db.from("demo_messages").insert({
    conversation_id: conversationId, auteur, contenu, twilio_sid: twilioSid ?? null,
  });
  if (error) throw error;
  await db.from("demo_conversations").update({ maj_le: new Date().toISOString() }).eq("id", conversationId);
}
