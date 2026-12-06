# Gabarit officiel de post « L'essentiel » — AFOLUKU TV

Validé par RJ le 6 décembre 2026. C'est le modèle par défaut de la page **Social Post** d'un article
(`/admin/articles/[id]/social`, modèle « ★ L'essentiel (gabarit officiel) », `template-6`).

But : aller à l'essentiel, en gros et lisible, et envoyer le lecteur lire **l'article complet** sur afolukutv.com.

## Format
- Image **1080 × 1350** (4:5, fil Instagram / Facebook).
- **Deux versions** de chaque post :
  - **Français** : fond dégradé bleu News (#050349 → #0300EB) avec rayures diagonales légères.
  - **Bushinengue tongo** : fond **blanc pur #FFFFFF** avec les mêmes rayures, très légères (#F5F6FE).

## Structure, de haut en bas
1. **En-tête identique aux vidéos** (124 px, sur les deux versions) : bande bleue News à rayures, logo AFOLUKU TV (fond sombre) à gauche, **point rouge + date en majuscules** à droite, filet blanc dessous.
2. **Photo** sous l'en-tête (jusqu'à 700 px, 640 px quand le texte fait 4 lignes), fondue vers le fond en bas, avec la **rubrique** dans une pastille jaune en haut à droite.
3. **Bandeau** sur une seule ligne : à gauche dégradé bleu #0D069B → rouge #E30613, icône « direct », texte **BREAKING NEWS** (FR) / **SAN PASA NYUNSU** (BSH) en Montserrat Black italique ; à droite le **lieu** sur fond jaune #FCC817, épingle et texte bleu #0D069B.
4. **Titre** : Montserrat Black (900), en majuscules, **3 lignes maximum**, blanc (FR) / bleu #0D069B (BSH). 1 à 3 mots-clés en gras (`<strong>`) s'affichent en **jaune** (FR) / **rouge** (BSH). La taille s'ajuste toute seule à la longueur du titre (curseur pour forcer).
5. **Corps (l'essentiel)** : Poppins Medium 34 px, **3 lignes, 4 au maximum** (au-delà, le texte est coupé). Mots-clés en gras (`<strong>`) en **jaune** (FR) / **bleu** (BSH).
6. **Encadré jaune** : **« ARTICLE COMPLET → AFOLUKUTV.COM »** (BSH : « ARTICLE COMPLEET → AFOLUKUTV.COM »), texte, flèche et adresse **en noir**, dans le même encadré.
7. **Pied** : pastille « Source » + nom de la source ; à droite « SUIVEZ AFOLUKU TV » (FR) / « FOLLOW AFOLUKU TV » (BSH).

## Typographies
- **Posts et carrousels : Montserrat Black** pour les titres, Poppins pour le corps.
- **Anton est réservé aux vidéos** (montages News du jour) : jamais dans les posts.

## Rédaction (consignes aussi données à l'IA dans `SocialGenerator.js` : `GABARIT_TITRE`, `GABARIT_CORPS`)
- **Titre** : 6 à 10 mots, 50 caractères maximum, verbe fort, pas de point final ni d'emoji.
- **Corps** : 1 à 2 phrases courtes, 140 à 220 caractères : quoi, qui, où, quand. Pas de détails secondaires.
- Ne pas écrire « lisez l'article » dans le corps : l'encadré jaune s'en charge.
- Bushinengue tongo : jamais de créole haïtien ni antillais ; faire relire par l'équipe.

## Post unique ou carrousel
- Article court ou actu simple : **un seul post**.
- Reportage ou article long : **carrousel** — couverture dans ce gabarit, puis une image par partie de l'article, dernière image = appel à l'action.

## Couleurs
Jaune #FCC817 · noir #030304 · blanc pur #FFFFFF · rouge #E30613 · bleu news #0D069B · dégradé News #050349 → #0300EB.
