-- Montages vidéo AFOLUKU TV (news du jour) déposés par le pipeline de montage (appliqué le 6 déc. 2026)
create table if not exists public.montages (
  id uuid primary key default gen_random_uuid(),
  nom text unique not null,
  titre text not null,
  date_actu date,
  duree numeric,
  legende text,
  manifest jsonb not null,
  base_url text not null,
  poster_url text,
  article_id integer references public.articles(id) on delete set null,
  publications jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists montages_date_idx on public.montages (date_actu desc, created_at desc);
alter table public.montages enable row level security;
create policy "montages lisibles par les comptes connectés" on public.montages for select to authenticated using (true);
create policy "montages modifiables par les comptes connectés" on public.montages for update to authenticated using (true) with check (true);
create policy "montages supprimables par les comptes connectés" on public.montages for delete to authenticated using (true);

-- Jetons temporaires du pipeline de dépôt (seule la fonction montage-upload, en service role, y accède)
create table if not exists public.montage_upload_tokens (
  token_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.montage_upload_tokens enable row level security;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('montages', 'montages', true, array['video/mp4','image/jpeg','image/png','application/json'])
on conflict (id) do update set public = true, allowed_mime_types = excluded.allowed_mime_types;

create policy "montages : suppression par les comptes connectés" on storage.objects for delete to authenticated using (bucket_id = 'montages');
create policy "montages : liste par les comptes connectés" on storage.objects for select to authenticated using (bucket_id = 'montages');
