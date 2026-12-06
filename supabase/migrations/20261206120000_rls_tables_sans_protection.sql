-- Protection (RLS) des 10 tables qui n'en avaient pas.
-- Règle générale : lecture publique seulement là où le site public en a besoin (menus),
-- tout le reste réservé à l'équipe (profil « active » dans profiles), et l'espace arbitre
-- limité au match de son lien (jeton envoyé dans l'en-tête x-referee-token).

-- 1) Fonctions d'aide -------------------------------------------------------------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;

-- Jeton arbitre transmis par le site dans l'en-tête HTTP x-referee-token
create or replace function public.request_referee_token()
returns uuid language plpgsql stable as $$
declare v text;
begin
  v := nullif(current_setting('request.headers', true), '')::json ->> 'x-referee-token';
  return v::uuid;
exception when others then
  return null;
end;
$$;

-- Match ouvert par un lien arbitre valide (non utilisé, non expiré)
create or replace function public.referee_match_id()
returns uuid language sql stable security definer set search_path = public as $$
  select rt.match_id from public.referee_tokens rt
  where rt.token = public.request_referee_token() and not coalesce(rt.is_used, false) and rt.expires_at > now()
  limit 1;
$$;

-- 2) Activation -------------------------------------------------------------------
alter table public.menus enable row level security;
alter table public.youtube_channels enable row level security;
alter table public.youtube_channel_stats_history enable row level security;
alter table public.tournaments enable row level security;
alter table public.teams enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;
alter table public.referee_tokens enable row level security;

-- 3) Menus : lus par tout le monde (en-tête et pied de page du site), modifiés par l'équipe
create policy "menus : lecture publique" on public.menus for select using (true);
create policy "menus : gestion par l'équipe" on public.menus for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- 4) YouTube (classements, tableau de bord) : équipe seulement (le cron passe en service role)
create policy "youtube_channels : équipe" on public.youtube_channels for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "youtube_stats : équipe" on public.youtube_channel_stats_history for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- 5) Tournois : équipe = tout ; arbitre = lecture de son match et de ce qui s'y rattache
create policy "tournaments : équipe" on public.tournaments for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "tournaments : arbitre lecture" on public.tournaments for select
  using (id = (select m.tournament_id from public.matches m where m.id = public.referee_match_id()));

create policy "teams : équipe" on public.teams for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "teams : arbitre lecture" on public.teams for select
  using (id in (select unnest(array[m.home_team_id, m.away_team_id]) from public.matches m where m.id = public.referee_match_id()));

create policy "tournament_teams : équipe" on public.tournament_teams for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "players : équipe" on public.players for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "players : arbitre lecture" on public.players for select
  using (team_id in (select unnest(array[m.home_team_id, m.away_team_id]) from public.matches m where m.id = public.referee_match_id()));

create policy "matches : équipe" on public.matches for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "matches : arbitre lecture" on public.matches for select using (id = public.referee_match_id());
create policy "matches : arbitre score et statut" on public.matches for update
  using (id = public.referee_match_id()) with check (id = public.referee_match_id());

create policy "match_events : équipe" on public.match_events for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "match_events : arbitre lecture" on public.match_events for select using (match_id = public.referee_match_id());
create policy "match_events : arbitre ajout" on public.match_events for insert with check (match_id = public.referee_match_id());

-- 6) Jetons arbitre : l'équipe gère ; l'arbitre ne voit que son jeton et peut le clôturer
create policy "referee_tokens : équipe" on public.referee_tokens for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "referee_tokens : arbitre lecture" on public.referee_tokens for select using (token = public.request_referee_token());
create policy "referee_tokens : arbitre clôture" on public.referee_tokens for update
  using (token = public.request_referee_token()) with check (token = public.request_referee_token() and is_used = true);

-- 7) Montages vidéo : réservés à l'équipe (et non à tout compte connecté)
drop policy if exists "montages lisibles par les comptes connectés" on public.montages;
drop policy if exists "montages modifiables par les comptes connectés" on public.montages;
drop policy if exists "montages supprimables par les comptes connectés" on public.montages;
create policy "montages : équipe" on public.montages for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "montages : suppression par les comptes connectés" on storage.objects;
drop policy if exists "montages : liste par les comptes connectés" on storage.objects;
create policy "montages : fichiers gérés par l'équipe" on storage.objects for delete to authenticated using (bucket_id = 'montages' and public.is_staff());
create policy "montages : liste par l'équipe" on storage.objects for select to authenticated using (bucket_id = 'montages' and public.is_staff());
