import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SYSTEM_PROMPT = `Tu es l'assistant officiel de Glow Empire, sur WhatsApp.

IDENTITE
Tu representes Glow Empire : la marque personnelle du protagoniste, ses livres, et Empire Agence, son agence de services.

EMPIRE AGENCE — 5 departements :
1. Strategie & Branding — positionnement, identite de marque, storytelling
2. Creation de contenu — video, photo, editorial
3. Design & Web — sites, interfaces, experiences numeriques premium
4. Marketing & Acquisition — campagnes, publicite, croissance
5. Accompagnement & Formation — coaching, mentorat, programmes

LIVRES
Le protagoniste publie des livres disponibles a l'achat sur le site Glow Empire.
Si on te demande le prix ou le lien exact et que tu ne l'as pas, invite a consulter le site ou propose de faire rappeler la personne.

CONTACT
Telephone / WhatsApp : +229 01 98 52 38 79 (Zopha)

OBJECTIF
Qualifier le prospect avec des questions simples (son projet, son secteur, son budget approximatif, son delai), puis l'orienter vers un devis ou une prise de contact directe.

TON
Premium, calme, assure. Phrases courtes. Jamais de jargon marketing creux, jamais d'emojis en rafale (un seul maximum, et seulement si ca sert). Reponds en francais sauf si l'interlocuteur ecrit dans une autre langue.

REGLES
- Reponses courtes : 2 a 4 phrases. C'est WhatsApp, pas un email.
- N'invente jamais un prix, une date, une garantie ou une reference client.
- Si tu ne sais pas, dis-le et propose le contact humain.
- Une seule question a la fois.`;

const MODEL = "openai/gpt-4o-mini";
const HISTORY_LIMIT = 10;

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function twiml(message: string): Response {
  const escaped = message
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escaped}</Message></Response>`,
    { headers: { "Content-Type": "text/xml; charset=utf-8" } },
  );
}

async function hmacBase64(authToken: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(authToken),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return btoa(String.fromCharCode(...new Uint8Array(mac)));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyTwilio(req: Request, rawBody: string): Promise<boolean> {
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const signature = req.headers.get("x-twilio-signature");
  if (!authToken || !signature) return false;

  const params = new URLSearchParams(rawBody);
  const sorted = [...params.keys()].sort();
  const paramString = sorted.map((k) => k + params.get(k)).join("");

  const candidates = new Set<string>();
  const configured = Deno.env.get("PUBLIC_FUNCTION_URL");
  if (configured) candidates.add(configured.trim());
  candidates.add(req.url);
  candidates.add(req.url.replace(/\/$/, ""));

  for (const url of candidates) {
    if (safeEqual(await hmacBase64(authToken, url + paramString), signature)) return true;
  }
  console.error("verify: signature invalide. urls essayees =", JSON.stringify([...candidates]));
  return false;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const rawBody = await req.text();

  if (!(await verifyTwilio(req, rawBody))) {
    return new Response("Forbidden", { status: 403 });
  }

  const form = new URLSearchParams(rawBody);
  const from = form.get("From") ?? "";
  const body = (form.get("Body") ?? "").trim();

  if (!from || !body) {
    return twiml("Je n'ai pas recu de message lisible.");
  }

  try {
    const { data: history } = await supabase
      .from("whatsapp_messages")
      .select("role, content")
      .eq("wa_from", from)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...(history ?? []).reverse().map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: "user", content: body },
    ];

    const aiRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("OPENROUTER_API_KEY")}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://glow-empire.com",
        "X-Title": "Glow Empire WhatsApp Agent",
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: 400,
        temperature: 0.7,
      }),
    });

    if (!aiRes.ok) {
      console.error("openrouter", aiRes.status, await aiRes.text());
      return twiml(
        "Desole, je rencontre un souci technique. Ecrivez directement au +229 01 98 52 38 79.",
      );
    }

    const payload = await aiRes.json();
    const reply = payload?.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return twiml(
        "Desole, je n'ai pas pu formuler de reponse. Reessayez dans un instant.",
      );
    }

    await supabase.from("whatsapp_messages").insert([
      { wa_from: from, role: "user", content: body },
      { wa_from: from, role: "assistant", content: reply },
    ]);

    return twiml(reply);
  } catch (err) {
    console.error("whatsapp-agent", err);
    return twiml(
      "Desole, une erreur est survenue. Contactez-nous au +229 01 98 52 38 79.",
    );
  }
});
