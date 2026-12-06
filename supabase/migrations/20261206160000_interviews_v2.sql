-- Interviews écrites v2 : stockage privé des vocaux / fichiers, consignes de fin,
-- copie des questions dans chaque réponse, transcriptions des vocaux.
-- Uniquement des ajouts : les campagnes et réponses existantes restent valides.

-- 1) Espace de stockage privé pour les réponses des invités -----------------------
-- Les fichiers sont envoyés directement par le navigateur de l'invité via une URL
-- d'envoi signée (créée côté serveur), puis lus par l'équipe via des URL signées.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'interviews', 'interviews', false, 52428800,
  array[
    'audio/*', 'image/*', 'video/mp4', 'video/quicktime', 'video/webm',
    'application/pdf', 'text/plain', 'application/rtf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
-- Aucune policy sur storage.objects pour ce bucket : seul le serveur (clé service)
-- crée les URL d'envoi et de lecture.

-- 2) Campagnes : consignes affichées à la fin du formulaire ------------------------
alter table public.interview_campaigns add column if not exists outro text;
alter table public.interview_campaigns add column if not exists updated_at timestamptz;

-- 3) Réponses -------------------------------------------------------------------
alter table public.interview_responses add column if not exists interviewee_phone varchar(40);
-- Copie des sections au moment de l'envoi : la campagne peut être modifiée ensuite
-- sans décaler les réponses déjà reçues.
alter table public.interview_responses add column if not exists questions_snapshot jsonb;
-- Transcriptions des vocaux, par chemin de fichier.
alter table public.interview_responses add column if not exists transcripts jsonb not null default '{}'::jsonb;

create index if not exists interview_responses_campaign_idx on public.interview_responses (campaign_id, created_at desc);
