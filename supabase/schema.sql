create table if not exists public.report_labels (
  user_id uuid not null references auth.users (id) on delete cascade,
  report_path text not null,
  is_read boolean not null default false,
  read_later boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, report_path)
);

alter table public.report_labels enable row level security;

revoke all on table public.report_labels from anon, authenticated;
grant select, insert, update, delete on table public.report_labels to authenticated;

drop policy if exists "users manage their own report labels" on public.report_labels;
create policy "users manage their own report labels"
  on public.report_labels
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
