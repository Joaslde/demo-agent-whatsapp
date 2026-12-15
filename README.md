# Démo : agent WhatsApp qui remplit une page web

Un client écrit sur WhatsApp (ou dans le simulateur). L'agent pose ses questions, récapitule, attend le « oui », enregistre. La commande ou le rendez-vous apparaît tout seul sur la page.

## Lancer

```
npm install
npm run dev
```

Ouvrir `http://localhost:5180/?code=CODE`. Le code est demandé une seule fois par navigateur. Pour le retrouver, dans l'éditeur SQL de Supabase :

```sql
select code_acces from demo_reglages;
```

Pour le changer : `update demo_reglages set code_acces = 'nouveau-code';`

## WhatsApp (Twilio)

Déjà branché : Twilio envoie les messages à `https://lndlddjfixbrounxyyyo.supabase.co/functions/v1/whatsapp-agent`, qui est maintenant l'agent de cette démo. Rien à changer dans Twilio.

L'ancien agent Glow Empire est gardé dans `sauvegarde/whatsapp-agent-glow-empire.ts`. Pour le remettre, redéployer ce fichier sous le nom `whatsapp-agent`. La page de la démo ne marchera plus tant qu'il est en place.

Secrets utilisés, déjà présents dans Supabase : `TWILIO_AUTH_TOKEN`, `PUBLIC_FUNCTION_URL` et `OPENROUTER_API_KEY`.

## Changer d'entreprise

1. Modifier `config/entreprise.js` : `id`, nom, couleur, catalogue, types de rendez-vous, questions, messages. Mettre un nouvel `id` pour repartir de zéro sans mélanger les données.
2. Redéployer l'agent : `npx supabase login` une fois, avec le compte qui possède ce projet Supabase, puis `npm run deployer-agent`.

La page et l'agent lisent le même fichier : il faut donc toujours faire l'étape 2.

## Vider la démo entre deux prospects

```sql
delete from demo_commandes where entreprise = 'belle-peau';
delete from demo_rendez_vous where entreprise = 'belle-peau';
delete from demo_conversations where entreprise = 'belle-peau';
```

## Où est quoi

- `config/entreprise.js` : tout ce qui change d'une entreprise à l'autre
- `supabase/functions/whatsapp-agent/` : l'agent (`agent.ts`), WhatsApp (`twilio.ts`), l'entrée (`index.ts`)
- `supabase/migrations/` : les tables `demo_`
- `src/` : la page web
