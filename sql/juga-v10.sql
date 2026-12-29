-- JUGA · Version 10 : à coller dans Supabase > SQL Editor, puis « Run ». Relançable sans risque.
-- Facultatif mais conseillé : Juga ne retélécharge plus que les articles modifiés,
-- au lieu de tout le stock avec ses photos à chaque ouverture.
begin;
alter table public.articles add column if not exists updated_at timestamptz not null default now();
create or replace function public.juga_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists juga_articles_touch on public.articles;
create trigger juga_articles_touch before insert or update on public.articles
for each row execute function public.juga_touch();
notify pgrst, 'reload schema';
commit;
