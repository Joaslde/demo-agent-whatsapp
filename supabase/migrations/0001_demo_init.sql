-- Démo agent WhatsApp. Toutes les tables sont préfixées demo_.

create table public.demo_reglages (
  id boolean primary key default true check (id),
  code_acces text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
);
insert into public.demo_reglages default values;

create table public.demo_conversations (
  id uuid primary key default gen_random_uuid(),
  entreprise text not null,
  canal text not null check (canal in ('whatsapp', 'simulateur')),
  contact text not null,
  twilio_compte text,
  twilio_numero text,
  brouillon jsonb,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (entreprise, canal, contact)
);

create table public.demo_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.demo_conversations (id) on delete cascade,
  auteur text not null check (auteur in ('client', 'agent')),
  contenu text not null,
  twilio_sid text unique,
  cree_le timestamptz not null default now()
);
create index demo_messages_conversation_idx on public.demo_messages (conversation_id, id);

create table public.demo_commandes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity (start with 101),
  entreprise text not null,
  conversation_id uuid references public.demo_conversations (id) on delete set null,
  articles jsonb not null,
  total integer not null check (total >= 0),
  mode text not null check (mode in ('livraison', 'retrait')),
  adresse text,
  nom text not null,
  telephone text not null,
  infos jsonb not null default '{}'::jsonb,
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'en_preparation', 'livree')),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  check (mode = 'retrait' or adresse is not null)
);
create index demo_commandes_liste_idx on public.demo_commandes (entreprise, cree_le desc);
create index demo_commandes_conversation_idx on public.demo_commandes (conversation_id);

create table public.demo_rendez_vous (
  id uuid primary key default gen_random_uuid(),
  entreprise text not null,
  conversation_id uuid references public.demo_conversations (id) on delete set null,
  type text not null,
  jour date not null,
  heure smallint not null check (heure between 0 and 23),
  nom text not null,
  telephone text not null,
  remarque text,
  infos jsonb not null default '{}'::jsonb,
  statut text not null default 'confirme' check (statut in ('confirme', 'termine', 'annule')),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
-- La base elle-même refuse deux rendez-vous sur le même créneau. Un rendez-vous annulé libère sa place.
create unique index demo_rendez_vous_creneau_unique
  on public.demo_rendez_vous (entreprise, jour, heure) where statut <> 'annule';
create index demo_rendez_vous_conversation_idx on public.demo_rendez_vous (conversation_id);

-- Aucune politique : seule la fonction whatsapp-agent (service_role) lit et écrit.
alter table public.demo_reglages enable row level security;
alter table public.demo_conversations enable row level security;
alter table public.demo_messages enable row level security;
alter table public.demo_commandes enable row level security;
alter table public.demo_rendez_vous enable row level security;
revoke all on public.demo_reglages, public.demo_conversations, public.demo_messages,
  public.demo_commandes, public.demo_rendez_vous from anon, authenticated;
grant all on public.demo_reglages, public.demo_conversations, public.demo_messages,
  public.demo_commandes, public.demo_rendez_vous to service_role;

-- Temps réel : un simple signal « ça a changé », sans aucune donnée client dedans.
create function public.demo_signaler() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changement', 'demo', false);
  return null;
end;
$$;
revoke execute on function public.demo_signaler() from public, anon, authenticated;

create trigger demo_messages_signal after insert or update or delete on public.demo_messages
  for each statement execute function public.demo_signaler();
create trigger demo_commandes_signal after insert or update or delete on public.demo_commandes
  for each statement execute function public.demo_signaler();
create trigger demo_rendez_vous_signal after insert or update or delete on public.demo_rendez_vous
  for each statement execute function public.demo_signaler();
