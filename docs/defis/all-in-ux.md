# Défi CGI « All in sur l’expérience utilisateur » · note pour le jury

**Équipe :** Driven minds · **Projet :** MUSEA 2046, le musée des réussites imaginées de l’Humanité (2006–2046) · **Responsable :** R6 (casino et IA)

Dans MUSEA 2046, le casino n’est pas une machine à sous posée dans un coin. C’est la façon dont le musée récompense la lecture, personnalise la suite de la visite et vérifie ce que le visiteur a retenu. Les jetons se gagnent en restaurant des souvenirs, se misent sur la Roulette du Temps, une vraie roulette française dont l’IA redessine les souvenirs selon les goûts du visiteur, et la même IA joue contre lui à « Vrai ou Bluff ? » à partir des plaques du musée.

## Exigences du défi

| Exigence | Où la vérifier |
| --- | --- |
| Intégrée au projet principal | Le Salon des Probabilités est une salle du hall (alcôve « ROULETTE », touche E devant, ou `/roulette`). Les jetons viennent des plaques restaurées dans les ailes. Chaque numéro de la roulette révèle un souvenir du catalogue, ajouté aux Collections et relié à sa plaque. |
| Apporte une vraie valeur | Le Croupier attache plus de numéros aux souvenirs qui ont des chances de te plaire et t’indique comment miser pour les atteindre. Le bluff fait relire les plaques : chaque réponse donne la preuve tirée de la plaque. Le conservateur propose une exposition non restaurée. |
| Au moins une mécanique de casino | Une vraie roulette française : cylindre à un seul zéro dans l’ordre réel, bille, tapis français, mises intérieures et extérieures payées aux vrais rapports, règle « en prison ». S’y ajoutent les cartes avec rareté, le brelan/jackpot et le bluff avec mise. |
| Composante IA intelligente | « Le Croupier » (voir plus bas) : un modèle bayésien des goûts qui répartit les souvenirs sur les numéros, un conseiller de mises qui calcule les vraies chances, et un adversaire de bluff à difficulté adaptative. Le conservateur IA appelle `POST /api/curator` et bascule, avec une étiquette visible, sur une sélection locale si aucun modèle ne répond. |
| Aucun argent réel | Les jetons Mémoire n’ont aucune valeur, ne s’achètent pas, ne se vendent pas et ne s’échangent pas. Ils ne se gagnent qu’en restaurant des souvenirs ou en jouant dans la fiction. C’est écrit dans le salon. |

## Une roulette fidèle à la vraie

- **Le cylindre :**
  - 37 cases de 0 à 36 dans l’ordre d’un vrai cylindre à un seul zéro (0-32-15-19-4-21-2-25-17-34-6-27-13-36-11-30-8-23-10-5-24-16-33-1-20-14-31-9-22-18-29-7-28-12-35-3-26), 18 rouges, 18 noires, le zéro vert.
  - Une cuvette en bois avec piste de bille et huit losanges déflecteurs, des séparations en laiton, un cône et une tourelle à croisillon.
- **Le lancer :**
  - Le cylindre tourne dans le sens horaire et ne s’arrête jamais vraiment ; le croupier lance la bille en sens inverse sur la piste.
  - La bille ralentit, descend, rebondit sur un déflecteur, cliquette sur les séparations, se loge dans la case tirée et repart avec le cylindre.
  - Le croupier annonce « Faites vos jeux », « Rien ne va plus », puis le résultat à la française : « 17, noir, impair et manque ».
- **Le tapis français**, dans « Commandes du lieu », accessible au clavier et au lecteur d’écran :
  - mises intérieures : plein (35 pour 1), cheval horizontal ou vertical (17), transversale (11), carré (8), sixain (5) ;
  - mises extérieures : douzaines P12/M12/D12 et colonnes « 2 à 1 » (2 pour 1) ; chances simples manque, pair, rouge, noir, impair, passe (1 pour 1).
- **Le jeu de table :**
  - Jetons de 1, 5 et 10, limite de 50 par case. Les jetons posés sortent de la main ; la banque ne les prend qu’au lancer. Boutons « Effacer les mises » (C) et « Même mise » (X).
  - Sans jeton sur le tapis, « Lancer la roue (1 jeton) » laisse le Croupier jouer un plein sur un numéro du souvenir qu’il conseille : un seul clic pour découvrir.
  - Le marqueur (« dolly ») se pose sur le dernier numéro, et un tableau des derniers numéros affiche les rouges à droite, les noirs à gauche et le zéro au centre.
  - Le croupier ratisse les mises perdantes et paie les gagnantes.
- **Règle « en prison » :** quand le zéro sort, les chances simples restent sur le tapis. Au lancer suivant elles sont libérées (mise rendue) si elles gagnent, sinon elles sont perdues.
- **Tirage :** côté serveur, uniforme sur 37 cases (`crypto.getRandomValues`, sans biais de modulo). Chaque mise est reconstruite à partir de sa case : le navigateur ne choisit ni les numéros couverts ni le gain. Des tests vérifient l’uniformité, les rapports, l’avantage de 1/37, la prison, le rejeu d’un lancer et le refus des mises falsifiées.

## Le Croupier, une IA utile et explicable

Le code se trouve dans `apps/web/src/casino/rules/` (TypeScript pur, testé par `npm test` : `tests/casinoRules.test.ts` et `tests/casinoApi.test.ts`). Les goûts sont calculés dans le navigateur ; seule la carte de chaque numéro accompagne le lancer.

1. **Il apprend les goûts du visiteur.** Il tient une croyance Beta(a, b) pour chaque thème et chaque salle.
   - Ouvrir une plaque la renforce (+0,5), la lire 15 secondes ou plus aussi (+1), la restaurer aussi (+1), et gagner un bluff sur elle aussi (+0,3).
   - Refermer une plaque en moins de 4 secondes l’affaiblit (+0,5 côté échec).
   - Le panneau « Ce que le Croupier a appris de toi » montre ces croyances. Le bouton « Oublier mes goûts » les efface.
2. **Il personnalise sans tricher.** La roue reste honnête : chaque numéro sort une fois sur 37.
   - Le Croupier décide seulement quel souvenir révèle chaque numéro. Chaque souvenir garde au moins un numéro, les autres numéros se répartissent selon l’intérêt estimé (softmax), et ceux d’un même souvenir sont dispersés autour du cylindre.
   - Le zéro révèle un souvenir au hasard.
   - « Ce que révèle chaque numéro » liste la répartition et les chances.
3. **Il conseille les mises.** Pour un souvenir visé, il cherche la mise qui couvre le plus de ses numéros (plein, cheval, transversale, carré ou sixain), puis donne sa vraie chance et son rapport.
   - Il rappelle que toute mise rend en moyenne 36/37 : la mise change le gain, jamais l’avantage de la banque.
   - Le bouton « Placer » pose la mise conseillée.
4. **Il bluffe contre le visiteur.** C’est « Vrai ou Bluff ? » :
   - Il affirme un détail d’une plaque (date, salle, aile ou résumé) et bluffe une fois sur deux.
   - Il choisit le type de détail où le visiteur a environ 65 % de chances de réussir, et ses bluffs deviennent plus fins quand le visiteur progresse.
   - On peut miser 1 jeton : une bonne réponse rapporte +1, une mauvaise coûte −1. L’espérance de la mise est affichée.

## La Roue du Confort : l’ergonomie et l’accessibilité au cœur du jeu

Deuxième table du salon (onglet « Roue du Confort », touche **A**, gratuite et sans jeton). Elle fait essayer un profil d’accessibilité à tout le musée :

- contraste élevé ;
- lecture dys, en Atkinson Hyperlegible ou OpenDyslexic, avec plus d’espacement ;
- « Facile à lire » (FALC) ;
- écoute d’abord ;
- zen ;
- grand texte.

- **Une IA qui adapte le contenu, pas seulement le CSS.** Pour une plaque, `/api/adapt` réécrit le texte en points essentiels, en FALC ou en script de narration lu par la voix de l’appareil.
  - Le serveur ne reçoit que l’identifiant de la plaque.
  - La réponse n’est gardée que si elle reste fidèle à la plaque : aucun nombre absent, la plupart des mots venus du texte.
  - Sinon, une version locale, étiquetée « IA hors ligne », s’affiche.
  - Le texte original reste à un clic.
- **Une roue qui penche, et qui le dit.** Le navigateur observe des signaux d’inconfort :
  - souris agitée, zoom ou grand texte ;
  - navigation au clavier ;
  - longues lectures ou plaques refermées aussitôt ;
  - réglages du système.

  Chaque signal multiplie le poids du profil qui peut aider. Les parts de la roue sont dessinées à la taille de leur probabilité, et la table affiche chaque raison (« Mouvements de souris rapides et saccadés : une mise en page plus calme peut aider »). Rien n’est envoyé ni conservé.
- **Jamais un pari obligatoire.** Chaque profil se choisit aussi directement. Un badge « Confort : … · Affichage normal » suit le visiteur partout. Quitter un profil rend les réglages d’avant, sans écraser ce que le visiteur a changé lui-même.

## Autres mécaniques de casino

- **Cartes à collectionner :** chaque lancer révèle la carte du souvenir de son numéro, commune 65 %, rare 25 % ou légendaire 10 %.
- **Brelan d’aile :** réunir les 3 cartes d’une aile déclenche un jackpot de +1 jeton, une bannière et une pluie de jetons.
- **Table de bluff :** le Croupier distribue une carte face cachée, qui se retourne sur « VRAI » ou « BLUFF ».

## Bonus casino

1. **Sons :** jetons, carte retournée, cliquetis de la bille sur les séparations, chute de la bille, fanfare du jackpot, gain et perte. Le son est coupé au départ : touche **M**.
2. **Personnage croupier :** un hologramme ambré, avec visière et nœud papillon, qui lance la bille et distribue les cartes.
3. **Tableau des derniers numéros et marqueur sur le tapis**, comme dans un vrai casino.
4. **Roulette miniature** dans l’alcôve du hall : le même cylindre à 37 cases, qui tourne doucement.

## Parcours de démonstration (5 minutes)

1. Dans le hall, appuyer sur **3**, se placer devant une vitrine, appuyer sur **E**, puis « Restaurer ce souvenir ». On gagne 1 jeton. Restaurer deux autres souvenirs (ou passer par « Expositions »).
2. Appuyer sur **H** pour revenir au hall, puis entrer dans l’alcôve « ROULETTE ». Ouvrir « Commandes du lieu ».
3. Dans « Le Croupier et les numéros », choisir un souvenir, lire le conseil et cliquer « Placer ». Ajouter un jeton sur Rouge.
4. **Espace** lance la bille. Écouter et lire l’annonce, voir le règlement de chaque mise et la carte révélée.
5. **N** demande une nouvelle donne. Activer la mise, puis répondre **V** ou **B**. La preuve s’affiche, avec un lien vers la plaque.
6. Agiter la souris quelques secondes, ouvrir l’onglet « Roue du Confort » : la part « Zen » a grossi et la raison est affichée. **A** fait tourner la roue ; ouvrir une plaque pour voir le profil appliqué (réécriture IA ou version locale étiquetée, bouton « Écouter » pour le profil écoute).

Tout se fait aussi sans la scène animée : chaque élément a un bouton ou un lien dans « Commandes du lieu », et les annonces passent par une zone lue par les lecteurs d’écran. Les touches marchent dès l’arrivée, même si rien n’a le focus, et ne font jamais défiler la page.

## Limites connues

- Sur un hébergement statique, la visite tourne sur la doublure en mémoire et s’efface au rechargement ; le casino n’utilise ni cookie ni stockage. Le serveur de visite (R2) prend le relais avec le contrat de `docs/ARCHITECTURE.md` : il tire le numéro, garde les mises en prison et devra garder la réponse des manches de bluff.
- Les annonces de cylindre (voisins du zéro, tiers, orphelins) ne sont pas proposées.
- Le modèle de langage du conservateur dépend du règlement IA officiel et du choix d’hébergement (R1, R2, R6). En attendant, la sélection locale est étiquetée comme telle.
