begin;
create table if not exists public.juga_messages (
  seq bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  request_id uuid not null,
  author text not null check (author in ('Gatien','Jules')),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  unique(user_id,request_id)
);
create index if not exists juga_messages_account_seq on public.juga_messages(user_id,seq);
create table if not exists public.juga_typing (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author text not null check (author in ('Gatien','Jules')),
  touched_at timestamptz not null default now(),
  primary key(user_id,author)
);
alter table public.juga_messages enable row level security;
alter table public.juga_typing enable row level security;
revoke all on public.juga_messages,public.juga_typing from public,anon,authenticated;
do $$ begin
  execute format('grant usage on sequence %s to authenticated',
    pg_get_serial_sequence('public.juga_messages','seq')::regclass);
end $$;
grant select,insert(request_id,author,body,user_id) on public.juga_messages to authenticated;
grant select,insert(user_id,author,touched_at),update(user_id,author,touched_at) on public.juga_typing to authenticated;
drop policy if exists chat_account on public.juga_messages;
create policy chat_account on public.juga_messages to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists typing_account on public.juga_typing;
create policy typing_account on public.juga_typing to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
do $$ declare t text; begin
  foreach t in array array['juga_messages','juga_typing'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;
