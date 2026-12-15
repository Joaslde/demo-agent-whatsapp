import type { Ligne } from "./base.ts";

const jeton = () => Deno.env.get("TWILIO_AUTH_TOKEN") ?? "";

export async function signatureValide(req: Request, params: URLSearchParams): Promise<boolean> {
  const recue = req.headers.get("x-twilio-signature");
  if (!jeton() || !recue) return false;

  const cle = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(jeton()), { name: "HMAC", hash: "SHA-1" }, false, ["verify"],
  );
  let signature: Uint8Array<ArrayBuffer>;
  try {
    signature = Uint8Array.from(atob(recue), (c) => c.charCodeAt(0));
  } catch {
    return false;
  }
  const champs = [...params.keys()].sort().map((k) => k + params.get(k)).join("");
  const urls = new Set([
    `${Deno.env.get("SUPABASE_URL")}/functions/v1/whatsapp-agent`,
    (Deno.env.get("PUBLIC_FUNCTION_URL") ?? "").trim(),
    req.url,
  ]);
  for (const url of urls) {
    if (url && await crypto.subtle.verify("HMAC", cle, signature, new TextEncoder().encode(url + champs))) return true;
  }
  console.error("twilio: signature invalide, adresses essayées :", [...urls].join(" | "));
  return false;
}

export function twiml(message?: string): Response {
  const texte = (message ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><Response>${texte ? `<Message>${texte}</Message>` : ""}</Response>`,
    { headers: { "Content-Type": "text/xml; charset=utf-8" } },
  );
}

export async function envoyerWhatsApp(conversation: Ligne, texte: string): Promise<boolean> {
  const { twilio_compte: compte, twilio_numero: numero, contact } = conversation;
  if (!jeton() || !compte || !numero) return false;
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${compte}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${btoa(`${compte}:${jeton()}`)}` },
      body: new URLSearchParams({ From: numero, To: contact, Body: texte }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("twilio: envoi refusé", res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error("twilio: envoi impossible", err);
    return false;
  }
}
