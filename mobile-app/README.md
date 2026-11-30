# A FOLUKU TV — application mobile iOS & Android

Ce dossier contient l'app mobile (Capacitor 9). L'app ouvre le site
**https://www.afolukutv.com** dans une fenêtre native, avec en plus :

- l'icône et l'écran de démarrage A FOLUKU TV ;
- la gestion de l'encoche et de la barre de gestes (iPhone / Android récents) ;
- la lecture radio autorisée en arrière-plan (iOS : mode audio activé — à vérifier sur un vrai iPhone) ;
- le partage natif (WhatsApp, Facebook…) ;
- l'ouverture des liens externes dans un navigateur intégré ;
- le bouton retour Android ;
- un écran « Pas de connexion internet » et un bandeau hors ligne ;
- l'ouverture dans l'app des liens `afolukutv://…` (et `https://www.afolukutv.com/…` une fois l'étape 4 faite).

**Toute mise à jour du site apparaît tout de suite dans l'app.** Il ne faut
republier sur les stores que si on change ce dossier (icône, nom, permissions…).

Le code côté site se trouve dans `src/components/NativeAppBridge.jsx` et à la fin
de `src/app/globals.css` (classes `html.native-app`). Dans un navigateur normal,
rien ne change.

---

## 1. Tout se construit sur GitHub Actions

Pas besoin de Xcode ni d'Android Studio : les apps sont compilées par GitHub,
comme pour BoLivro. Les fichiers se récupèrent dans **Actions → le run → Artifacts**.

| Workflow | Quand il se lance | Ce qu'il produit |
| --- | --- | --- |
| `deploy-android.yml` | à chaque push qui touche `mobile-app/` (main, feat/mobile-app), ou à la main | APK à installer ; + AAB Google Play si la clé est configurée |
| `deploy-ios.yml` | à la main (Run workflow) ou avec un tag `mobile-v1.0.0` | .ipa envoyé directement sur TestFlight / App Store Connect |

Pour lancer iOS depuis la branche : `git tag mobile-v1.0.0 && git push origin mobile-v1.0.0`.

## 2. Secrets GitHub à ajouter

Dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret**.

### Android (Google Play)

Créer la clé de signature une seule fois et **la garder précieusement**
(sans elle, impossible de mettre l'app à jour sur le Play Store) :

```bash
keytool -genkey -v -keystore afolukutv.keystore -alias afolukutv -keyalg RSA -keysize 2048 -validity 10000
base64 -i afolukutv.keystore | pbcopy     # copie le contenu à coller dans le secret
```

- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS` (`afolukutv`), `ANDROID_KEY_PASSWORD`

Sans ces secrets, le workflow produit quand même un APK de test.

### iOS (App Store)

Les mêmes valeurs que dans le dépôt BoLivro (même compte Apple, Team ID `BLGWW8767T`) :

- `APPLE_TEAM_ID`
- `APPLE_CERTIFICATE_BASE64` et `APPLE_CERTIFICATE_PASSWORD` (le même certificat « Apple Distribution »)
- `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY`

Seul élément **nouveau** : le profil de l'app, à créer sur le site Apple Developer
(aucun Mac nécessaire) :

1. developer.apple.com → *Identifiers* → **+** → App ID `com.afolukutv.app`.
2. *Profiles* → **+** → *App Store Connect* → App ID `com.afolukutv.app` →
   certificat Apple Distribution → nom **`AFOLUKU TV AppStore Profile`** → télécharger.
3. `base64 -i AFOLUKU_TV_AppStore_Profile.mobileprovision | pbcopy` →
   secret `APPLE_PROVISIONING_PROFILE_BASE64`.
4. App Store Connect → *Apps* → **+** → nouvelle app « A FOLUKU TV », identifiant
   `com.afolukutv.app` (obligatoire pour que l'envoi TestFlight soit accepté).

## 3. Points d'attention pour la validation Apple

- **Règle 4.2 (« simple site web »)** : Apple refuse parfois les apps qui ne font
  qu'afficher un site. Les fonctions natives ci-dessus aident ; ajouter les
  **notifications push** (flash infos, live radio) rend la validation beaucoup plus sûre.
- **Abonnement Pro (Stripe)** : Apple impose ses achats intégrés pour les contenus
  numériques. Le bouton « S'abonner » est donc **masqué dans l'app iOS**
  (classe `hide-in-ios-app`). Les abonnés existants gardent leur accès.
- Préparer : captures d'écran iPhone 6,7", description, URL de la politique de
  confidentialité (`https://www.afolukutv.com/privacy`) et un compte de test.

## À propos de Capgo

Sur BoLivro, Capgo envoie les mises à jour du code web aux apps déjà installées.
Ici ce n'est pas nécessaire : l'app charge directement le site en ligne, donc
chaque déploiement Vercel arrive déjà instantanément dans l'app. Capgo
(`@capgo/capacitor-updater`) pourra être ajouté plus tard si on embarque du
code web dans l'app.

## 4. Ouvrir les liens afolukutv.com directement dans l'app (optionnel)

Il faut publier deux fichiers sur le site (dans `public/.well-known/`) :

- `assetlinks.json` (Android) — avec l'empreinte SHA-256 de la clé de signature
  (visible dans la Play Console → *Intégrité de l'app*).
- `apple-app-site-association` (iOS) — avec le Team ID Apple, puis activer
  *Associated Domains* (`applinks:www.afolukutv.com`) dans Xcode.

L'app sait déjà traiter ces liens (`appUrlOpen` dans `NativeAppBridge`).

## 5. Tester l'app contre le serveur local (optionnel, avec Android Studio / Xcode)

```bash
# Dans un terminal, à la racine du projet
npm run dev
# Dans un autre terminal
cd mobile-app
npm run dev:android     # émulateur Android -> http://10.0.2.2:3000
npm run dev:ios         # simulateur iOS   -> http://localhost:3000
```

Remettre ensuite la configuration de production avec `npx cap sync`.

## 6. Changer l'icône ou l'écran de démarrage

Remplacer les images dans `assets/` (icon-only.png 1024×1024,
icon-foreground.png, icon-background.png, splash.png 2732×2732), puis :

```bash
npm run assets
npx cap sync
```

## Pistes suivantes

- Notifications push (Firebase Cloud Messaging + APNs) pour les flash infos,
  sur le modèle de BoLivro.
- Lecture radio en arrière-plan fiabilisée sur Android (service de premier plan
  avec contrôles sur l'écran verrouillé).
- Achats intégrés Apple/Google si l'abonnement Pro doit être vendu dans l'app.
