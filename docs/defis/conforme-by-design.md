# Conforme by design

**MUSEA 2046 · Driven minds · Nuit de l’Info 2026**

## 1. Accès jury et choix de conception

- [Démonstration publique existante](https://musea-2046-cesi.pages.dev/) et [dépôt v3](https://github.com/Snowyy0/Museum-project/tree/v3).
- Après déploiement de ce lot sur la démonstration : [réglages de confidentialité](https://musea-2046-cesi.pages.dev/confidentialite), [mentions légales](https://musea-2046-cesi.pages.dev/mentions-legales) et [statistiques en lecture seule](https://musea-2046-cesi.pages.dev/statistiques), sans compte. Ces nouvelles URL sont des cibles de livraison. Le compteur public n’est pas attesté dans ce dossier.

### Visite témoin

1. Dans un profil neuf, relever la valeur de « Le banc des graines » sur **Statistiques**. Ouvrir [la plaque témoin](https://musea-2046-cesi.pages.dev/objets/banc-des-graines) puis actualiser les statistiques. La valeur reste identique.
2. Dans **À propos → Défi 2**, choisir **Accepter**, rouvrir la plaque et actualiser les statistiques. Le compteur augmente d’une ouverture.
3. Choisir **Refuser** dans le même panneau ou dans **Confidentialité**, puis rouvrir la plaque. Le total reste identique. Vérifier au besoin les requêtes dans l’onglet Réseau : seul l’opt-in déclenche un POST vers `/api/audience/view`.

**Vérification locale.** Dans Brave avec Cloudflare Pages et D1 en local, aucune augmentation avant choix, une ouverture de plus après acceptation, puis aucune augmentation après refus. Les choix sont conservés après rechargement. La vérification publique reste à faire après activation.

### Partage et audience

**Partage.** Deux liens simples ouvrent Bluesky et la page officielle de partage Mastodon sur action. Texte fixe et URL publique seulement, ouverture sans en-tête Referer, pas de script, pixel ou SDK social intégré. Le visiteur confirme la publication sur le réseau. Le réseau et, pour Mastodon, le serveur choisi appliquent leurs propres règles. Les liens se trouvent dans À propos pour garder les plaques centrées sur la visite.

**Audience.** Choix préalable avec deux boutons de même importance et retrait en un clic. POST de même origine avec identifiant public de la plaque et sans cookies. La base ne reçoit que jour UTC, identifiant de plaque et compteur. Aucun journal d’événements individuels, identifiant visiteur, adresse IP ou agent utilisateur n’est enregistré par le compteur. L’hébergeur reçoit les métadonnées réseau nécessaires. La mesure ne revendique pas d’exemption de consentement, même si les statistiques conservées sont agrégées.

## 2. Registre des activités

**Périmètre.** Démo MUSEA 2046 et code `v3`. Personnes concernées : visiteurs du musée. Équipe éditrice désignée par le projet : Driven minds. Identité juridique du responsable, coordonnées publiques et point de contact pour les droits à valider. Les bases ci-dessous sont les qualifications proposées pour ce déploiement.

| Activité et finalité | Données et destinataires | Base et durée |
| --- | --- | --- |
| Servir et sécuriser le musée | IP, URL et métadonnées HTTP traitées par Cloudflare Pages. Polices, scripts et images du musée auto-hébergés avec l’application. | Intérêt légitime proposé (art. 6.1.f). Vérifier la durée effective des journaux et sauvegardes dans le compte. |
| Assurer la progression et les récompenses fictives | En mode autonome, `musea:visit:v1` conserve les souvenirs, jetons, cartes, numéros récents, brelans et mises en prison dans le navigateur. Une API raccordée conserve sa propre progression. | Sur l’appareil jusqu’à effacement en mode autonome. Documenter le stockage de tout futur service distant avant activation. |
| Conserver les choix et le parcours | `musea:guide` (guide), `musea:display:v1` (affichage et son), `musea:comfort:v1` (profil, police et réglages à rétablir), `musea:experience:v1` (étape et aile favorisée), `musea:casino:v1` (options de mise, scores de bluff), `musea.dlang.studio.v1` (studio rétro). | Sauvegardes locales jusqu’à effacement. Fonctions demandées par le visiteur. Pas de réutilisation pour la mesure. |
| Mesurer les ouvertures de plaques | ID public dans la requête. Compteur journalier agrégé dans Cloudflare D1, aucune ligne individuelle. Vue publique agrégée. | Consentement (art. 6.1.a si données personnelles, art. 82 par prudence pour le parcours). Choix valable 180 jours. Fenêtre publique 30 jours UTC, purge des jours expirés à la prochaine écriture. Confirmer sauvegardes et purge hors activité. |
| Proposer un souvenir ou adapter une plaque | Cloudflare reçoit les valeurs prévues par les formulaires. OpenRouter et les fournisseurs sélectionnés peuvent recevoir les thèmes, les données publiques du catalogue et le mode de lecture. Les exclusions du conservateur filtrent la liste côté serveur. Pas de texte libre, cookie visiteur ni IP transmise dans la requête du musée au fournisseur. Voix de lecture locales. | Fonction facultative, déclenchée par action. Minimisation à la source. Si un traitement personnel subsiste, valider sa base, la durée et les garanties des destinataires avant activation. Version locale en cas d’indisponibilité. |
| Ouvrir un outil de partage | Texte promotionnel fixe et URL publique. Bluesky et l’outil Mastodon, puis instance choisie, traitent les données techniques et de compte selon leurs propres règles. | Ouverture demandée. Pas de conservation de l’action par le musée. Les durées externes relèvent des services ouverts. |

**Mesures communes.** HTTPS, secrets côté serveur, entrées limitées aux valeurs attendues, vérification de l’origine pour écrire les statistiques et aucun accès public en écriture directe à la base. Les demandes d’accès, d’effacement et autres droits applicables doivent être adressées au point de contact validé. Réclamation possible auprès de la CNIL.

## 3. Risques et contrôles avant remise

| Point | Contrôle et preuve attendue |
| --- | --- |
| Exactitude des mentions | Identifier le responsable, le contact droits et le directeur de publication, ou documenter l’application de l’exception non professionnelle et la transmission des renseignements d’identification à l’hébergeur. Hébergeur public identifié : Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, États-Unis, +1 650 319 8930. |
| Article 28 · Cloudflare | Vérifier le DPA effectivement accepté pour le compte Pages/D1. Consigner instructions, confidentialité, sécurité, incidents, assistance aux droits, restitution/effacement, audits et sous-traitants. Si la base est activée, choisir la juridiction D1 UE et confirmer les lieux d’accès, journaux, sauvegardes et garanties de transfert. La localisation D1 ne suffit pas à localiser tout le trafic Pages. |
| Article 28 · OpenRouter | Vérifier le DPA applicable au compte, la chaîne des fournisseurs sélectionnés, la réutilisation, les durées, l’effacement, l’audit et les transferts (dont garanties et analyse si nécessaires). Le code demande `data_collection: deny` avec `openrouter/free`. Ce paramètre ne prouve ni une conservation nulle ni un routage UE. Conserver le repli local si ces garanties restent non vérifiées. |
| Mesure effective et refus | Configurer `AUDIENCE_DB`, appliquer `audience.sql` et construire avec `VITE_ENABLE_AUDIENCE=true`. Tester sur un profil neuf, puis après acceptation, retrait et rechargement. Archiver une preuve réseau et l’incrément réel du total. Indiquer la version réellement déployée dans le dossier. |
| Informations et conservation | Renseigner le contact validé (`VITE_PRIVACY_EMAIL`), vérifier les journaux et compléter leur durée, les destinataires et transferts sous contrôle du responsable. Planifier la purge des compteurs en l’absence prolongée de visites. Réévaluer le registre si un backend de visite est ajouté. |

### Sources

- [Règlement (UE) 2016/679, notamment art. 5, 6, 13, 25, 28 et 30](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=fr) · [Registre CNIL](https://www.cnil.fr/fr/RGPD-le-registre-des-activites-de-traitement)
- [Règles CNIL sur les traceurs et l’article 82](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles) · [LCEN, article 1-1](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000049568614)
- [DPA Cloudflare](https://www.cloudflare.com/cloudflare-customer-dpa/) · [Juridiction D1](https://developers.cloudflare.com/d1/configuration/data-location/) · [DPA OpenRouter](https://openrouter.ai/assets/data-processing-agreement.pdf)
- [Consignes officielles du défi](https://www.nuitdelinfo.com/defis/01a2313a-b91a-7577-8e83-b811bdd552c9)
