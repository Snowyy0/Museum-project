# Défi CGI « All in sur l’expérience utilisateur » · note pour le jury

**Équipe :** Driven minds · **Projet :** MUSEA 2046, le musée des réussites imaginées de l’Humanité (2006–2046) · **Responsable :** R6 (casino et IA)

Dans MUSEA 2046, le casino n’est pas une machine à sous posée dans un coin. C’est la façon dont le musée récompense la lecture, personnalise la suite de la visite et vérifie ce que le visiteur a retenu. Les jetons se gagnent en restaurant des souvenirs, se misent sur une roue que l’IA redessine selon les goûts du visiteur, et la même IA joue contre lui à « Vrai ou Bluff ? » à partir des plaques du musée.

## Exigences du défi

| Exigence | Où la vérifier |
| --- | --- |
| Intégrée au projet principal | Le Salon des Probabilités est une salle du hall (alcôve violette, touche E devant, ou lien « Salon des Probabilités »). Les jetons viennent des plaques restaurées dans les ailes. Les cartes sont les expositions du catalogue et renvoient vers leur plaque. Chaque plaque indique si sa carte est possédée. |
| Apporte une vraie valeur | La roue oriente vers les souvenirs qui ont le plus de chances de plaire. Le bluff fait relire les plaques : chaque réponse donne la preuve tirée de la plaque, avec un lien. Le conservateur propose une exposition non restaurée et explique pourquoi. |
| Au moins une mécanique de casino | Jetons, roulette, cartes avec rareté, brelan/jackpot, bluff avec mise, probabilités affichées. |
| Composante IA intelligente | « Le Croupier » (voir plus bas) : un modèle bayésien des goûts, une roue personnalisée, et un adversaire de bluff à difficulté adaptative. Le conservateur IA appelle `POST /api/curator` et bascule, avec une étiquette visible, sur une sélection locale si aucun modèle ne répond. |
| Aucun argent réel | Les jetons Mémoire n’ont aucune valeur, ne s’achètent pas, ne se vendent pas et ne s’échangent pas. Ils ne se gagnent qu’en jouant dans la fiction. C’est écrit dans le salon. |

## Le Croupier, une IA utile et explicable

Le code se trouve dans `apps/web/src/ai/` (TypeScript pur, testé par `npm test`). Tout est calculé dans le navigateur, et rien n’est envoyé.

1. **Il apprend les goûts du visiteur.** Il tient une croyance Beta(a, b) pour chaque thème et chaque salle.
   - Ouvrir une plaque la renforce (+0,5), la lire 15 secondes ou plus aussi (+1), la restaurer aussi (+1), et gagner un bluff sur elle aussi (+0,3).
   - Refermer une plaque en moins de 4 secondes l’affaiblit (+0,5 côté échec), et demander « Une autre idée » au conservateur aussi (+0,6).
   - Le panneau « Ce que le Croupier a appris de toi » montre ces croyances. Le bouton « Oublier mes goûts » les efface.
2. **Il personnalise la roue.** Chaque aile reçoit au moins 10 % (pour garder l’exploration possible). Les 60 % restants se répartissent selon l’intérêt estimé pour ses cartes encore inédites.
   - La roue est **redessinée à l’échelle** : la taille des secteurs est exactement la probabilité affichée dans le tableau. Un test vérifie sur 20 000 tirages que chaque arrêt tombe dans le secteur de l’aile tirée et que les fréquences suivent les chances annoncées.
   - La carte distribuée est la meilleure correspondance 75 % du temps, et une surprise sinon. Le Croupier dit lequel des deux il a choisi.
3. **Il bluffe contre le visiteur.** C’est « Vrai ou Bluff ? » :
   - Il affirme un détail d’une plaque (date, salle, aile ou résumé) et bluffe une fois sur deux.
   - Il choisit le type de détail où le visiteur a environ 65 % de chances de réussir, et ses bluffs deviennent plus fins quand le visiteur progresse (sur les dates, l’écart passe de ±4–8 ans à ±1–2 ans).
   - Il pioche de préférence parmi les plaques déjà ouvertes.
   - On peut miser 1 jeton : une bonne réponse rapporte +1, une mauvaise coûte −1. On peut aussi jouer « pour l’honneur ».
   - L’espérance de gain est affichée, pour rendre la probabilité intuitive : au hasard elle vaut 0, et lire les plaques la fait monter.

## Mécaniques de casino

- **Roulette du Temps :** 1 jeton pour une carte d’une décennie, avec une rareté commune 65 %, rare 25 % ou légendaire 10 %, et des confettis à la révélation.
- **Brelan d’aile :** réunir les 3 cartes d’une aile déclenche un jackpot de +1 jeton, une bannière et une pluie de jetons. La progression apparaît dans Collections.
- **Table de bluff :** le Croupier distribue une carte face cachée, qui se retourne sur « VRAI » ou « BLUFF ».
- **Probabilités affichées :** chances par aile, cartes inédites, rareté, plancher d’exploration, probabilité de bluff et espérance de la mise.

## Bonus casino (une ligne par référence)

1. **Page 404 thématique :** ouvrir `/nimporte-quoi`. « Mauvaise pioche ! », la roue s’est arrêtée sur le zéro.
2. **Mode hasard « Coup de dés » :** bouton dans l’en-tête ou touche **R**. Un dé roule puis ouvre une plaque au hasard.
3. **Avatars thématiques :** tenues Pique ♠, Cœur ♥, Carreau ♦ et Trèfle ♣, à choisir dans « Réglages et pause » ou dans le salon. Le visiteur change de tenue dans le jeu.
4. **Sons :** cliquetis de jetons, carte retournée, roue qui crépite, dés, fanfare du jackpot, gain et perte. Le son est coupé au départ : touche **M** ou Réglages.
5. **Easter egg Konami :** ↑ ↑ ↓ ↓ ← → ← → B A, et il pleut des jetons en chocolat.
6. **Easter egg 777 :** taper 7 7 7. « Pas de machine à sous ici : au musée, la mémoire ne se joue pas. »
7. **Personnage croupier :** un hologramme ambré, avec visière et nœud papillon, qui distribue et mélange les cartes.

## Parcours de démonstration (5 minutes)

1. Dans le hall, appuyer sur **3** pour entrer dans l’aile 2026–2035, se placer devant une vitrine, appuyer sur **E**, puis « Restaurer ce souvenir ». On gagne 1 jeton.
2. Ouvrir et lire (15 secondes ou plus) deux autres plaques, par exemple « La ville qui respire » (2041).
3. Appuyer sur **H** pour revenir au hall, puis entrer dans le Salon des Probabilités. La roue est déjà redessinée : les ailes de ces plaques y occupent plus de place.
4. **Espace** lance la roue. Le panneau explique pourquoi cette carte a été tirée.
5. **N** demande une nouvelle donne. Activer la mise, puis répondre **V** ou **B**. La preuve s’affiche, avec un lien vers la plaque.
6. Dans « Conseil du conservateur », cliquer « Utiliser ce que le Croupier a appris », puis « Demander une suggestion ». La source est affichée.

Tout se fait aussi sans la scène animée : chaque élément a un bouton ou un lien sous la scène, et les annonces passent par une zone lue par les lecteurs d’écran.

## Limites connues

- Les jetons, les cartes et les goûts restent en mémoire et s’effacent au rechargement. Aucun cookie ni stockage n’est utilisé. Le serveur de visite (R2) prendra le relais.
- Tant que ce serveur n’existe pas, c’est le navigateur qui génère et juge les manches de bluff. En production, le serveur devra garder la réponse jusqu’au choix du joueur.
- Le modèle de langage du conservateur dépend du règlement IA officiel et du choix d’hébergement (R1, R2, R6). En attendant, la sélection locale est étiquetée comme telle.
- Bonus démo : l’application se construit en site statique (`npm run build`, avec un fichier `404.html` pour les liens profonds). L’URL publique reste à fournir par R2.
