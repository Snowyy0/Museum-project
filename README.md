# MUSEA 2046

Musée jouable des réussites imaginées de 2006 à 2046. Les plaques et les commandes sont aussi accessibles sans la scène animée.

## Défi CESI — Mascotte

[Ouvrir la démonstration du jury](https://musea-2046-cesi.pages.dev/).

MUSEA est le guide holographique original du musée. Elle parle en français et propose des actions liées à la visite.

1. Ouvre le hall, puis choisis **Parler à MUSEA** dans **Commandes du lieu**. Le guide peut t’indiquer une plaque à restaurer.
2. Entre dans l’aile **2026–2035**, ouvre **Commandes du lieu**, puis choisis **2031** dans **Filtrer par année**. MUSEA détecte le résultat vide et peut rétablir toute l’aile en un clic. Essaie aussi **2032**, puis restaure **Le banc des graines** et referme sa plaque pour retrouver le conseil de réussite.
3. Avec la fréquence **Équilibrée**, attends environ **30 secondes** dans le hall ou dans une aile sans utiliser le clavier ni la souris. MUSEA propose d’ouvrir une plaque à restaurer.
4. Choisis **Réduire** sur le conseil pour le replier, ou **Masquer le guide** pour la faire taire. Dans **Réglages**, choisis la fréquence **Discrète**, **Équilibrée** ou **Bavarde**, puis recharge la page. Les choix sont mémorisés dans ce navigateur. **Rappeler MUSEA** dans les réglages ou **Parler à MUSEA** dans une salle appelle le guide.

La scène occupe la fenêtre. **Plein écran** masque aussi les barres du navigateur. Les liens et filtres en HTML restent disponibles dans **Commandes du lieu**. Le guide fonctionne au clavier, sans son et avec les animations réduites. Le stockage local `musea:guide` contient uniquement le format, le réglage d’affichage et la fréquence choisis.

Dans la démo autonome, la progression, les jetons et les cartes restent disponibles après rechargement dans le même navigateur. Les réglages, le confort et la visite guidée en cours sont également sauvegardés. La politique de confidentialité indique les clés et leurs usages.

### Conservateur facultatif

Configure `OPENROUTER_API_KEY` comme secret serveur sur Cloudflare Pages ou Vercel (ou dans `.env` en local pour `npm run dev`). La fonction `/api/curator` utilise `openrouter/free` pour choisir un identifiant d’exposition parmi les candidats autorisés. Le navigateur reçoit une phrase construite à partir du catalogue. Si le modèle est indisponible ou si la clé manque, le conservateur affiche une suggestion locale. La même clé sert à `/api/adapt` (Roue du Confort) et à `/api/receptionist` : MUSEA répond en français aux questions des visiteurs en tant que réceptionniste interactive, avec des actions de navigation vérifiées sur le catalogue et un mode local étiqueté si le modèle est indisponible.

Pour lancer l’application en local, utilise `npm ci` puis `npm run dev`. Pour vérifier le build, utilise `npm run build`. Le projet peut être publié sur Cloudflare Pages avec le dossier `apps/web/dist` et le répertoire `functions` à la racine. La configuration Vercel est également disponible à la racine.

## Défi 2 — Conforme by design

Le panneau **À propos → Défi 2** donne accès au choix de mesure, aux statistiques en lecture seule et aux liens de partage. Les pages **Confidentialité** et **Mentions légales** décrivent la démo.

Le [dossier jury et registre](docs/defis/conforme-by-design.md) contient les URL, les vérifications juridiques et le parcours témoin. Le compteur Cloudflare est inactif par défaut. Pour une version de démonstration avec mesure, créer une base D1 de juridiction UE, appliquer [le schéma](docs/defis/audience.sql), ajouter la liaison Pages `AUDIENCE_DB`, puis construire avec `VITE_ENABLE_AUDIENCE=true`. Fournir `VITE_PRIVACY_EMAIL` uniquement avec le contact public validé. L’absence de liaison donne un état « indisponible » sans données de démonstration inventées.
