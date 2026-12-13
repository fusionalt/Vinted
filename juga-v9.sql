-- JUGA · Version 9 : mise à jour de la base Supabase
-- À coller dans Supabase > SQL Editor, puis « Run ». On peut le relancer sans risque.
-- Ce que ça change :
--   1. Tâches : nouvel état « En cours ».
--   2. Équipe : les prénoms ne sont plus limités à Gatien et Jules (renommer l'équipe, autres comptes).
--   3. Notifications : autorise les bilans du jour, de la semaine et du mois.
begin;

-- 1. Tâches « En cours »
alter table public.fusiona_equipe add column if not exists en_cours boolean not null default false;
grant update(en_cours) on public.fusiona_equipe to authenticated;

-- 2. Prénoms libres (entre 1 et 24 caractères)
alter table public.fusiona_equipe drop constraint if exists fusiona_equipe_member_check;
alter table public.fusiona_equipe add constraint fusiona_equipe_member_check check (length(member) <= 24);

do $$ declare t text; begin
  foreach t in array array['juga_messages','juga_typing'] loop
    if exists (select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='author') then
      execute format('alter table public.%I drop constraint if exists %I', t, t||'_author_check');
      execute format('alter table public.%I add constraint %I check (length(author) between 1 and 24)', t, t||'_author_check');
    end if;
  end loop;
end $$;

-- 3. Bilans par notification
do $$ begin
  if exists (select 1 from information_schema.tables where table_schema='public' and table_name='juga_push_sent') then
    alter table public.juga_push_sent drop constraint if exists juga_push_sent_kind_check;
    alter table public.juga_push_sent add constraint juga_push_sent_kind_check check (kind in ('moitie','retard','bilan'));
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
