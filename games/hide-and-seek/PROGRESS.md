# Cache-Cache 3D — état du projet

Slug `hide-and-seek` · URL `/games/hide-and-seek/` · dossier `games/hide-and-seek/` · 28 fichiers, 2,8 Mo dont 1,65 Mo de personnages et d'animations.

## Objectif
Cache-cache 3D en ligne à la troisième personne, 2 à 20 joueurs, avec ou sans IA. Six modes, dix maps, menu, salon, statistiques locales, reprise exacte après F5.

## Architecture
| Fichier | Rôle |
|---|---|
| `index.html`, `js/menu.js`, `css/menu.css` | Menu, création, liste publique, salle d'attente, personnalisation, maps, statistiques, paramètres |
| `game.html`, `js/game.js`, `css/game.css` | Partie : reconnexion, phases, contrôles, HUD, spectateur, résultats, rôle d'hôte |
| `js/net.js` | Rooms Firebase, présence, liste publique ; room locale de secours sans serveur |
| `js/core/rules.js` | Règles pures : tirage des rôles, transitions, victoire, points, vote |
| `js/core/sim.js` | Interactions, cachettes, objets, transformations, détection, format des positions |
| `js/core/ai.js` | IA : perception, mémoire, recherche, fuite, évasion |
| `js/core/phys.js` | Collisions, déplacement, lancer de rayon, navigation multi-étages et A* |
| `js/core/world.js`, `maps1.js`, `maps2.js`, `models.js`, `mesher.js` | Construction des dix maps et des modèles, intérieur des cachettes |
| `js/core/far.js` | Décor infranchissable au-delà des limites, habillage des murs intérieurs. Purement visuel, sans collision |
| `js/core/gfx.js`, `view.js`, `human.js` | Rendu, textures calculées, caméra, lampes, effets, personnages |
| `js/core/data.js`, `store.js`, `ui.js`, `audio.js` | Données, sauvegarde locale, interface partagée, sons calculés |
| `js/lib/three.min.js` | Three.js r188 réduit aux classes utilisées |
| `assets/human.bin`, `assets/moves.bin` | Personnages (maillage, trois niveaux de détail, atlas WebP) et animations |

### Données Firebase
```
rooms/hide_and_seek_<CODE>        code, v, state, leaderId, public, settings, players, ep
  match                           phase, manche, fin de phase, rôles, états, scores, votes
  w/<manche>/d|o|s|x|r            portes, objets, cachettes, interrupteurs, clients prêts
  p/s<place>, p/b                 positions compactes des joueurs et des IA
  em/s<place>                     dernière emote
rooms/hide_and_seek_public/<CODE> liste publique
```
Aucune règle Firebase n'est modifiée. Chaque joueur garde `name` et `score`, exigés par les règles existantes.

## Conventions reprises du site
Menu et salon dans `index.html`, partie dans `game.html` ; pseudo commun `mg_player_name` ; codes de 6 caractères ; imports de `network.js`, `firebase-config.js` et `countPlayedTime.js` ; fenêtre de règles avec une seule croix ; balises SEO, JSON-LD, AdSense et gtag identiques aux autres jeux.

## Fonctionnalités terminées
- Menu à sept boutons, création, rooms publiques et privées, salon complet, vote de map.
- Modes Classique, Prop Hunt, Infection, Dans le noir, Évasion, Sardines, avec leurs règles et victoires propres.
- Dix maps avec portes, cachettes, objets déplaçables, sorties et interrupteurs.
- Décor continu au-delà des dix maps, derrière une limite visible : quartier, zone industrielle, centre-ville, forêt, vallée, tunnels.
- Cachettes toutes fermées : un joueur caché n'est jamais dessiné chez les autres. Lui voit depuis l'intérieur (sous le lit, derrière le rideau, dans le casier), avec un regard limité à l'ouverture.
- Personnages : 6 morphologies au même gabarit, mains à cinq doigts articulés, clignement des yeux, 11 coiffures, tenues, accessoires, 12 emotes, animations de victoire, de présentation et de fin.
- Marche, course, sprint, saut, accroupi, couché, ramper ; caméra bloquée par les murs ; souris, clavier et tactile.
- IA cacheuses et chercheuses à trois niveaux, pilotées par l'hôte, reprises par le nouvel hôte.
- Reprise après F5 : room, rôle, état, position, cachette, apparence, objet tenu, portes, objets, IA, chrono et scores.
- Statistiques locales sans double comptage, paramètres graphiques, de contrôle et audio.

## Fonctionnalités partielles ou absentes
- Validation serveur : impossible sans changer les règles Firebase. Voir « Limites connues ».
- Évasion : interrupteurs et sorties seulement, pas de clé à trouver.
- Pas de musique, seulement des ambiances et des effets calculés.
- Les IA ne font pas d'emotes et ne grimpent pas sur les meubles.

## Tests effectués
Chrome sans interface, rendu logiciel. Firebase remplacé par un serveur local qui parle le protocole réel, avec le vrai SDK 12.8.0 et une copie des règles du projet pour `rooms` et `stats`.

| Test | Résultat |
|---|---|
| Règles pures : rôles, équilibre, victoires, vote | 87/87 |
| 60 combinaisons map × mode jouées par des IA jusqu'au résultat | 60/60, aucun mur traversé ; les IA montent maintenant à l'étage |
| Joueurs aléatoires, douze tirages d'environ 41 km sur les dix maps | aucun mur traversé, aucune sortie de map, aucun blocage ; en forêt, 5 instants isolés sous le niveau du sol, rattrapés aussitôt |
| Accès à pied : 384 cachettes, sorties, interrupteurs, départs | tous atteignables |
| Joueur caché vu par un autre, 384 cachettes, seul ou en groupe Sardines | rien de dessiné : ni corps, ni ombre, ni lampe |
| Dans le noir, lampes éteintes, image du jeu mesurée | tous les pixels à 0 (hôpital et centre commercial) |
| Caméra, 25 000 positions | 1 dans un volume ; 58 (0,2 %) où l'épaule voit un peu derrière un angle |
| Commandes, portes, objets, cachettes, emotes, pause | 43/43 |
| Deux clients, mode Classique, F5, redémarrage, départ de l'hôte | 37/37 |
| Deux clients, cinq autres modes, F5 dans chaque état, noir complet chez les deux | 48/48 |
| Trois clients : F5 simultanés, hôte fermé, coupure réseau, retour au salon | 22/22 |
| F5 pendant redémarrage, transitions, joueur trouvé, joueur regroupé | 8/8 |
| Erreurs de room, expulsion, six captures simultanées, fermeture, session expirée, hors ligne | 18/18 |
| Dix maps en Prop Hunt et Dans le noir, 21 chargements de suite | 22/22, mémoire graphique stable |
| Menus en 390 × 780 et 1280 × 800 | 24/24 |
| Téléphone émulé, multi-touch, portrait et paysage, rotation | 34/34 |

Les contrôles chronométrés (saut, relevé, distance parcourue en rampant) ont échoué ponctuellement quand le rendu logiciel ralentissait, puis réussi trois fois de suite.

### Mesures
- Médiane par image, décor seul, selon la map : 32 à 176 appels et 76 000 à 264 000 triangles en faible ; 34 à 290 et 89 000 à 603 000 en moyenne ; 40 à 394 et 123 000 à 774 000 en élevée.
- 20 personnages : 0,6 ms d'animation, 0,2 ms d'IA et 3,7 ms de soumission par image, côté processeur, en qualité moyenne.
- Écritures Firebase : au plus 9 par seconde et par joueur en mouvement, 1 toutes les 2 s à l'arrêt ; 6 par seconde pour l'ensemble des IA.
- 6 écoutes de room par client, nombre stable après 21 changements de map.

## Tests non effectués
- Vraie base Firebase : le réseau de l'environnement de travail la bloque.
- Images par seconde sur une vraie carte graphique ; vrais téléphones ; Safari et Firefox.
- Vingt joueurs humains en même temps : au plus trois clients réels et vingt personnages dont dix-neuf IA.
- Écoute des sons : ils s'exécutent sans erreur, leur rendu n'a pas été jugé à l'oreille.

## Limites connues
- Les captures sont vérifiées par le client du chercheur, puis une transaction n'en retient qu'une. Un client modifié pourrait tricher, et lire la position des cacheurs dans la base.
- Si l'hôte ferme son onglet, un autre joueur prend le relais après environ 13 secondes ; les IA attendent pendant ce temps.
- `countPlayedTime.js` coupe Firebase après 10 secondes d'onglet masqué. Un joueur absent plus de 26 secondes sort de la manche et rejoue à la suivante.
- Ctrl+W ferme l'onglet dans tous les navigateurs : `X` permet aussi de s'accroupir.

## Décisions techniques
- Three.js est livré avec le jeu, car aucun autre jeu du site ne l'utilise.
- Aucun PNG et aucun fichier image. Textures des maps, feuillages et vignettes sont calculés ; seul l'atlas des personnages (peau, tissus, cheveux) est une image, en WebP, à l'intérieur de `human.bin`.
- Le navigateur doit savoir lire le WebP, pris en charge par les navigateurs récents (Safari depuis la version 14).
- L'identité en ligne est celle de la connexion anonyme Firebase du site. L'identifiant local ne sert que hors ligne et n'est pas une authentification.
- La pause contient exactement les boutons demandés ; les paramètres sont donc accessibles depuis le menu et le salon.
- Ctrl et C basculent la posture, pour éviter les raccourcis du navigateur pendant un appui long.

## Deuxième version : changements
- Personnages refaits : mains, visages, corps, vêtements, cheveux et chaussures.
- Cachettes : personnage invisible de l'extérieur, caméra à l'intérieur.
- Décor au-delà des limites, murs intérieurs habillés, voitures et textures revues.
- Corrections : IA qui ne montaient pas les escaliers étroits ; « Chambre bleue » de la maison sans accès ; tableau du labo de l'école qui bloquait la porte.
- Boutons turquoise à la place du doré.
- Mode Dans le noir : noir complet pour les deux rôles pendant la cachette et la recherche. Seules les lampes torches éclairent ; présentation et résultats restent éclairés. Lampe allumée au départ, IA limitées à ce que les faisceaux éclairent.
- Rideaux, paravents et portants solides : on ne se glisse plus derrière sans se cacher, et la caméra ne passe plus dedans.
- Corrections : un joueur couché pouvait traverser un mur mince en pivotant, ou rester coincé entre deux meubles.

## Provenance et licences
- Three.js r188 : licence MIT, mention conservée dans le fichier.
- Personnages, vêtements, chaussures et cheveux : MakeHuman et ses paquets communautaires, licence CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier, Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront, wdg), repris du paquet npm `ara3d-data` 1.4.0. Logos et marques retirés, maillages simplifiés, textures retravaillées.
- Animations : CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, financement NSF EIA-0196217), conversion BVH cgspeed. Usage libre, y compris dans un produit commercial ; les données seules ne peuvent pas être revendues.
- Maps, objets, textures, sons, icônes et interface : créés pour ce jeu.

## Modifications globales nécessaires, non réalisées
1. `assets/logos/hide-and-seek.webp` : logo de la carte et du partage, 256 × 256, fourni à part.
2. `assets/data/games.json`, section `multiplayer` :
   ```json
   "hide-and-seek": { "path": "./games/hide-and-seek/index.html", "name": "Cache-Cache 3D", "emoji": "🙈", "description": "Cache-toi dans une armoire, sous un lit ou transformé en objet. Six modes, dix maps, jusqu'à 20 joueurs en ligne ou contre des IA.", "tags": ["multiplayer", "solo"], "badge": "fun", "badgeText": "Fun !", "rating": "5.0", "stars": "★★★★★" }
   ```
   `tags` et `badge` sont à ajuster. La note 5.0 est la valeur de départ des autres jeux, pas une vraie moyenne.
3. `index.html` racine : carte `data-game="hide-and-seek"`.
4. `assets/lang/*.json` : nom et description.
5. `sitemap.xml` : `https://mini-games.ch/games/hide-and-seek/`.
6. `sw.js` : les 27 fichiers du jeu hors `PROGRESS.md`, y compris `js/core/far.js` et les deux `.bin`, le logo et nouveau `CACHE_NAME`.
7. `assets/data/versions.json` : ligne « Ajout du jeu Cache-Cache 3D ».

## Prochaine étape exacte
Déposer le dossier dans `games/`, puis jouer une partie à deux navigateurs sur la vraie base avant la mise en ligne.
