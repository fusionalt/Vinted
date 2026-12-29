-- JUGA · Rappels de colis (notifications même quand l'app est fermée)
-- À coller dans Supabase > SQL Editor, puis « Run ». On peut le relancer sans risque.
begin;

-- Vérifie que la table des articles a bien une colonne user_id (le serveur en a besoin).
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='articles' and column_name='user_id') then
    raise exception 'La table articles n''a pas de colonne user_id : envoie ce message à la personne qui a fait le code.';
  end if;
end $$;

-- Appareils qui ont activé les rappels (un par téléphone / navigateur)
create table if not exists public.juga_push (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  appareil text,
  created_at timestamptz not null default now()
);
create index if not exists juga_push_user on public.juga_push(user_id);

-- Rappels déjà envoyés (pour ne jamais envoyer deux fois le même)
create table if not exists public.juga_push_sent (
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id text not null,
  kind text not null check (kind in ('moitie','retard')),
  sent_at timestamptz not null default now(),
  primary key (user_id, article_id, kind)
);

alter table public.juga_push enable row level security;
alter table public.juga_push_sent enable row level security;
revoke all on public.juga_push, public.juga_push_sent from public, anon, authenticated;

-- Chaque compte ne voit et ne modifie que ses propres appareils.
grant select, insert, update, delete on public.juga_push to authenticated;
drop policy if exists push_account on public.juga_push;
create policy push_account on public.juga_push to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- juga_push_sent : aucune règle = seul le serveur (clé secrète) y accède.
-- Le serveur (service_role) doit pouvoir lire et écrire ces tables, et lire le stock.
grant select, insert, update, delete on public.juga_push, public.juga_push_sent to service_role;
grant select on public.articles, public.reglages to service_role;

notify pgrst, 'reload schema';
commit;
