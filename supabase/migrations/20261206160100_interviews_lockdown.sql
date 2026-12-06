-- À appliquer APRÈS le déploiement de la v2 des interviews (le site lit et écrit
-- désormais ces tables uniquement côté serveur avec la clé service).
--
-- Avant : n'importe qui muni de la clé publique pouvait
--   - lister toutes les campagnes actives (et donc tous les liens d'invitation) ;
--   - insérer des réponses dans n'importe quelle campagne, même fermée.

drop policy if exists "Les campagnes actives sont publiques en lecture" on public.interview_campaigns;
drop policy if exists "Tout le monde peut soumettre une réponse" on public.interview_responses;
-- RLS reste activé sans policy : seul le serveur (clé service) accède aux données.
