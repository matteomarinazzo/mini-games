const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const gamesData = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/games.json'), 'utf8'));
const existing = JSON.parse(fs.readFileSync(path.join(__dirname, 'mini-games-plateform-prod-default-rtdb-challenge_templates-export.json'), 'utf8'));

const gameMap = {};
for (const cat of Object.values(gamesData)) {
    for (const [id, info] of Object.entries(cat)) {
        gameMap[id] = info;
    }
}

const newDefs = [
    // Action (51-56)
    {
        gameId: 'rush-highway',
        condition: { type: 'score_gte', value: 1500 },
        difficulty: 'medium',
        xp: 100,
        title_fr: 'Routier Endurant',
        title_en: 'Endurance Driver',
        title_de: 'Ausdauerfahrer',
        description_fr: 'Parcours au moins 1 500 m sur l\'autoroute sans crash.',
        description_en: 'Drive at least 1,500 m on the highway without crashing.',
        description_de: 'Fahre mindestens 1.500 m auf der Autobahn ohne Unfall.'
    },
    {
        gameId: 'ball-rush',
        condition: { type: 'score_gte', value: 100 },
        difficulty: 'medium',
        xp: 100,
        title_fr: '100 Plateformes',
        title_en: '100 Platforms',
        title_de: '100 Plattformen',
        description_fr: 'Atteins un score d\'au moins 100 points.',
        description_en: 'Reach a score of at least 100 points.',
        description_de: 'Erreiche eine Punktzahl von mindestens 100 Punkten.'
    },
    {
        gameId: 'fruit-cutter',
        condition: { type: 'score_gte', value: 400 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Trancheur Affûté',
        title_en: 'Sharp Slicer',
        title_de: 'Scharfer Schneider',
        description_fr: 'Obtiens un score d\'au moins 400 points en coupant les fruits.',
        description_en: 'Score at least 400 points slicing fruit.',
        description_de: 'Erziele mindestens 400 Punkte beim Früchteschneiden.'
    },
    {
        gameId: 'beatfall',
        condition: { type: 'score_gte', value: 3000 },
        difficulty: 'hard',
        xp: 125,
        title_fr: 'Rythme Parfait',
        title_en: 'Perfect Rhythm',
        title_de: 'Perfekter Rhythmus',
        description_fr: 'Atteins au moins 3 000 points sur une piste musicale.',
        description_en: 'Reach at least 3,000 points on a music track.',
        description_de: 'Erreiche mindestens 3.000 Punkte auf einer Musikspur.'
    },
    {
        gameId: 'orbit',
        condition: { type: 'survive_sec', value: 45 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Orbiteur 45s',
        title_en: 'Orbiter 45s',
        title_de: 'Orbiter 45s',
        description_fr: 'Survie au moins 45 secondes en orbite.',
        description_en: 'Survive at least 45 seconds in orbit.',
        description_de: 'Überlebe mindestens 45 Sekunden im Orbit.'
    },
    {
        gameId: 'balloon-rise',
        condition: { type: 'score_gte', value: 10000 },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Stratosphère',
        title_en: 'Stratosphere',
        title_de: 'Stratosphäre',
        description_fr: 'Atteins un score de 10 000 points avec ton ballon.',
        description_en: 'Reach a score of 10,000 points with your balloon.',
        description_de: 'Erreiche 10.000 Punkte mit deinem Ballon.'
    },
    // Puzzle & Logique (57-73)
    {
        gameId: 'code-the-cube',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Premier Cube',
        title_en: 'First Cube',
        title_de: 'Erster Würfel',
        description_fr: 'Résous un niveau de Code the Cube.',
        description_en: 'Solve a level in Code the Cube.',
        description_de: 'Löse ein Level in Code the Cube.'
    },
    {
        gameId: 'anagram',
        condition: { type: 'win_streak_gte', value: 5 },
        difficulty: 'medium',
        xp: 100,
        title_fr: 'Série de 5 Mots',
        title_en: '5-Word Streak',
        title_de: '5er-Wortserie',
        description_fr: 'Trouve 5 anagrammes d\'affilée sans erreur.',
        description_en: 'Solve 5 anagrams in a row without failing.',
        description_de: 'Löse 5 Anagramme hintereinander ohne Fehler.'
    },
    {
        gameId: 'traffic-jam',
        condition: { type: 'wins_gte', value: 3 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Embouteillage ×3',
        title_en: 'Traffic Jam ×3',
        title_de: 'Stau ×3',
        description_fr: 'Résous 3 niveaux d\'embouteillage dans la session.',
        description_en: 'Solve 3 traffic jam levels in one session.',
        description_de: 'Löse 3 Stau-Level in einer Sitzung.'
    },
    {
        gameId: '2048',
        condition: { type: 'tile_gte', value: 512 },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Tuile 512',
        title_en: '512 Tile',
        title_de: '512er-Kachel',
        description_fr: 'Débloque la tuile 512 dans une partie de 2048.',
        description_en: 'Unlock the 512 tile in a game of 2048.',
        description_de: 'Schalte die 512er-Kachel in einer Partie 2048 frei.'
    },
    {
        gameId: 'connected',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Tout Relié',
        title_en: 'All Connected',
        title_de: 'Alles Verbunden',
        description_fr: 'Termine une grille de Connected.',
        description_en: 'Complete a Connected puzzle grid.',
        description_de: 'Vervollständige ein Connected-Rätsel.'
    },
    {
        gameId: 'sudoku',
        condition: { type: 'finish_under_sec', value: 300 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Chrono Sudoku',
        title_en: 'Speed Sudoku',
        title_de: 'Tempo-Sudoku',
        description_fr: 'Termine une grille de Sudoku en moins de 5 minutes.',
        description_en: 'Complete a Sudoku grid in under 5 minutes.',
        description_de: 'Löse ein Sudoku-Gitter in unter 5 Minuten.'
    },
    {
        gameId: 'target-count',
        condition: { type: 'finish_under_sec', value: 45 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Cible Express',
        title_en: 'Express Target',
        title_de: 'Express-Ziel',
        description_fr: 'Atteins le compte cible en moins de 45 secondes.',
        description_en: 'Reach the target count in under 45 seconds.',
        description_de: 'Erreiche die Zielzahl in unter 45 Sekunden.'
    },
    {
        gameId: 'aires',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Partiteur',
        title_en: 'Area Master',
        title_de: 'Flächenmeister',
        description_fr: 'Résous une grille du jeu Aires.',
        description_en: 'Solve a puzzle in Aires.',
        description_de: 'Löse ein Rätsel in Aires.'
    },
    {
        gameId: 'path',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Traceur',
        title_en: 'Pathfinder',
        title_de: 'Pfadfinder',
        description_fr: 'Complète un parcours dans Path.',
        description_en: 'Complete a puzzle in Path.',
        description_de: 'Schließe ein Rätsel in Path ab.'
    },
    {
        gameId: 'netwalk',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Réseau Alimenté',
        title_en: 'Powered Network',
        title_de: 'Netzwerk Aktiv',
        description_fr: 'Connecte tout le réseau dans Netwalk.',
        description_en: 'Connect the entire network in Netwalk.',
        description_de: 'Verbinde das gesamte Netzwerk in Netwalk.'
    },
    {
        gameId: 'kings',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Couronnement',
        title_en: 'Coronation',
        title_de: 'Krönung',
        description_fr: 'Place tous les rois correctement dans Kings.',
        description_en: 'Place all kings correctly in Kings.',
        description_de: 'Platziere alle Könige richtig in Kings.'
    },
    {
        gameId: 'molecule',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Chimiste',
        title_en: 'Chemist',
        title_de: 'Chemiker',
        description_fr: 'Assemble la molécule dans Molecule.',
        description_en: 'Assemble the molecule in Molecule.',
        description_de: 'Setze das Molekül in Molecule zusammen.'
    },
    {
        gameId: 'galaxies',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Cosmologue',
        title_en: 'Cosmologist',
        title_de: 'Kosmologe',
        description_fr: 'Découpe toutes les galaxies symétriques.',
        description_en: 'Divide all galaxies symmetrically.',
        description_de: 'Teile alle Galaxien symmetrisch auf.'
    },
    {
        gameId: 'nonogram',
        condition: { type: 'no_life_lost' },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Dessinateur Sans Faute',
        title_en: 'Flawless Artist',
        title_de: 'Fehlerfreier Zeichner',
        description_fr: 'Termine un Nonogramme sans perdre aucune vie.',
        description_en: 'Complete a Nonogram without losing a single life.',
        description_de: 'Löse ein Nonogramm ohne ein einziges Leben zu verlieren.'
    },
    {
        gameId: 'letter-by-letter',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 75,
        title_fr: 'Mot Trouvé',
        title_en: 'Word Found',
        title_de: 'Wort Gefunden',
        description_fr: 'Trouve le mot mystère dans Lettre par Lettre.',
        description_en: 'Find the mystery word in Letter by Letter.',
        description_de: 'Finde das geheime Wort in Buchstabe für Buchstabe.'
    },
    {
        gameId: 'hangman',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 75,
        title_fr: 'Pendu Sauvé',
        title_en: 'Saved from the Gallows',
        title_de: 'Gerettet',
        description_fr: 'Gagne une partie solo au Pendu.',
        description_en: 'Win a solo game of Hangman.',
        description_de: 'Gewinne eine Solo-Partie Galgenmännchen.'
    },
    {
        gameId: 'crossword',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Mot Mystère',
        title_en: 'Crossword Master',
        title_de: 'Kreuzwort-Meister',
        description_fr: 'Complète une grille de mots croisés.',
        description_en: 'Complete a crossword puzzle.',
        description_de: 'Löse ein Kreuzworträtsel vollständig.'
    },
    // Mindplay (74-82)
    {
        gameId: 'mindplay-lights',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Lumières Niv.10',
        title_en: 'Lights Lv.10',
        title_de: 'Lichter Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Lumières.',
        description_en: 'Reach level 10 in MindPlay: Lights.',
        description_de: 'Erreiche Level 10 in MindPlay: Lichter.'
    },
    {
        gameId: 'mindplay-sequence',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Séquence Niv.10',
        title_en: 'Sequence Lv.10',
        title_de: 'Sequenz Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Séquence.',
        description_en: 'Reach level 10 in MindPlay: Sequence.',
        description_de: 'Erreiche Level 10 in MindPlay: Sequenz.'
    },
    {
        gameId: 'mindplay-words',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Mots Niv.10',
        title_en: 'Words Lv.10',
        title_de: 'Wörter Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Mots.',
        description_en: 'Reach level 10 in MindPlay: Words.',
        description_de: 'Erreiche Level 10 in MindPlay: Wörter.'
    },
    {
        gameId: 'mindplay-pairs',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Paires Niv.10',
        title_en: 'Pairs Lv.10',
        title_de: 'Paare Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Paires.',
        description_en: 'Reach level 10 in MindPlay: Pairs.',
        description_de: 'Erreiche Level 10 in MindPlay: Paare.'
    },
    {
        gameId: 'mindplay-numbers',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Nombres Niv.10',
        title_en: 'Numbers Lv.10',
        title_de: 'Zahlen Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Nombres.',
        description_en: 'Reach level 10 in MindPlay: Numbers.',
        description_de: 'Erreiche Level 10 in MindPlay: Zahlen.'
    },
    {
        gameId: 'mindplay-differences',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Différences Niv.10',
        title_en: 'Differences Lv.10',
        title_de: 'Unterschiede Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Différences.',
        description_en: 'Reach level 10 in MindPlay: Differences.',
        description_de: 'Erreiche Level 10 in MindPlay: Unterschiede.'
    },
    {
        gameId: 'mindplay-shapes',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Formes Niv.10',
        title_en: 'Shapes Lv.10',
        title_de: 'Formen Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Formes.',
        description_en: 'Reach level 10 in MindPlay: Shapes.',
        description_de: 'Erreiche Level 10 in MindPlay: Formen.'
    },
    {
        gameId: 'mindplay-wire',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Fils Niv.10',
        title_en: 'Wire Lv.10',
        title_de: 'Drähte Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Fils.',
        description_en: 'Reach level 10 in MindPlay: Wire.',
        description_de: 'Erreiche Level 10 in MindPlay: Drähte.'
    },
    {
        gameId: 'mindplay-trail',
        condition: { type: 'score_gte', value: 10 },
        difficulty: 'hard',
        xp: 175,
        title_fr: 'Trajet Niv.10',
        title_en: 'Trail Lv.10',
        title_de: 'Pfad Lv.10',
        description_fr: 'Atteins le niveau 10 dans MindPlay : Trajet.',
        description_en: 'Reach level 10 in MindPlay: Trail.',
        description_de: 'Erreiche Level 10 in MindPlay: Pfad.'
    },
    // Aventure (83-85)
    {
        gameId: 'maze',
        condition: { type: 'finish_under_sec', value: 60 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Labyrinthe 60s',
        title_en: '60s Maze',
        title_de: '60s Labyrinth',
        description_fr: 'Sors du labyrinthe 3D en moins de 60 secondes.',
        description_en: 'Escape the 3D maze in under 60 seconds.',
        description_de: 'Entkomme dem 3D-Labyrinth in unter 60 Sekunden.'
    },
    {
        gameId: 'endless-hall',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 125,
        title_fr: 'Couloir Validé',
        title_en: 'Hallway Cleared',
        title_de: 'Flur Gemeistert',
        description_fr: 'Gagne une partie dans Couloir Sans Fin.',
        description_en: 'Win a game of Endless Hall.',
        description_de: 'Gewinne eine Partie Endloser Flur.'
    },
    {
        gameId: 'escape-game',
        condition: { type: 'rooms_no_life_lost', value: 3 },
        difficulty: 'hard',
        xp: 175,
        title_fr: '3 Salles Intact',
        title_en: '3 Flawless Rooms',
        title_de: '3 Räume Fehlerfrei',
        description_fr: 'Enchaîne 3 salles d\'Escape Game sans perdre de vie.',
        description_en: 'Clear 3 Escape Game rooms in a row without losing a life.',
        description_de: 'Schaffe 3 Escape-Game-Räume am Stück ohne Lebensverlust.'
    },
    // Multi & Duel (86-93)
    {
        gameId: 'dont-touch-red',
        condition: { type: 'score_gte', value: 5 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Zone 5',
        title_en: 'Zone 5',
        title_de: 'Zone 5',
        description_fr: 'Atteins le niveau 5 dans Ne touche pas le rouge.',
        description_en: 'Reach level 5 in Don\'t Touch Red.',
        description_de: 'Erreiche Level 5 in Berühre nicht Rot.'
    },
    {
        gameId: 'billard',
        condition: { type: 'win_vs_ai' },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Vainqueur IA',
        title_en: 'AI Winner',
        title_de: 'KI-Bezwinger',
        description_fr: 'Bats l\'ordinateur au Billard.',
        description_en: 'Beat the AI in Billiards.',
        description_de: 'Besiege die KI im Billard.'
    },
    {
        gameId: 'minigolf',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Tour Complet',
        title_en: 'Full Round',
        title_de: 'Volle Runde',
        description_fr: 'Termine une partie de Minigolf.',
        description_en: 'Complete a game of Minigolf.',
        description_de: 'Beende eine Partie Minigolf.'
    },
    {
        gameId: 'petanque',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Boules Gagnantes',
        title_en: 'Winning Bowls',
        title_de: 'Siegkugeln',
        description_fr: 'Remporte une partie de Pétanque.',
        description_en: 'Win a game of Pétanque.',
        description_de: 'Gewinne eine Partie Pétanque.'
    },
    {
        gameId: 'skyjo',
        condition: { type: 'win_vs_ai' },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Skyjo Vainqueur',
        title_en: 'Skyjo Winner',
        title_de: 'Skyjo-Sieger',
        description_fr: 'Remporte une partie de Skyjo face aux IA.',
        description_en: 'Win a game of Skyjo against AI opponents.',
        description_de: 'Gewinne eine Partie Skyjo gegen die KI.'
    },
    {
        gameId: 'four-in-a-row',
        condition: { type: 'win_vs_ai' },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Aligné IA',
        title_en: '4 in a Row vs AI',
        title_de: '4 Gewinnt vs KI',
        description_fr: 'Bats l\'IA au Puissance 4.',
        description_en: 'Beat the AI in Four in a Row.',
        description_de: 'Besiege die KI in Vier Gewinnt.'
    },
    {
        gameId: 'cut-the-path',
        condition: { type: 'win_vs_ai' },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Chemin Coupé',
        title_en: 'Path Cut',
        title_de: 'Pfad Abgeschnitten',
        description_fr: 'Gagne une partie solo contre l\'IA dans Cut the Path.',
        description_en: 'Win a solo match against AI in Cut the Path.',
        description_de: 'Gewinne ein Solo-Match gegen die KI in Cut the Path.'
    },
    {
        gameId: 'battleship',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 150,
        title_fr: 'Flotte Coulée',
        title_en: 'Fleet Sunk',
        title_de: 'Flotte Versenkt',
        description_fr: 'Coule toute la flotte adverse à la Bataille Navale.',
        description_en: 'Sink the entire enemy fleet in Battleship.',
        description_de: 'Versenke die gesamte gegnerische Flotte in Schiffe versenken.'
    },
    // Strategy & Quiz (94-98)
    {
        gameId: 'race-manager',
        condition: { type: 'play_once' },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Manager du Jour',
        title_en: 'Manager of the Day',
        title_de: 'Manager des Tages',
        description_fr: 'Termine une course dans Race Manager.',
        description_en: 'Finish a race in Race Manager.',
        description_de: 'Beende ein Rennen im Race Manager.'
    },
    {
        gameId: 'minesweeper',
        condition: { type: 'finish_under_sec', value: 120 },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Démineur Rapide',
        title_en: 'Speed Minesweeper',
        title_de: 'Schneller Minenräumer',
        description_fr: 'Gagne une partie de Démineur en moins de 2 minutes.',
        description_en: 'Win a game of Minesweeper in under 2 minutes.',
        description_de: 'Gewinne eine Partie Minesweeper in unter 2 Minuten.'
    },
    {
        gameId: 'overrun',
        condition: { type: 'win_vs_ai' },
        difficulty: 'hard',
        xp: 150,
        title_fr: 'Territoire Conquis',
        title_en: 'Territory Conquered',
        title_de: 'Gebiet Erobert',
        description_fr: 'Remporte une bataille dans Overrun.',
        description_en: 'Win a battle in Overrun.',
        description_de: 'Gewinne eine Schlacht in Overrun.'
    },
    {
        gameId: 'wiki-challenge',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 150,
        title_fr: 'Wiki Navigateur',
        title_en: 'Wiki Navigator',
        title_de: 'Wiki-Navigator',
        description_fr: 'Atteins l\'article cible dans Wiki Challenge.',
        description_en: 'Reach the target article in Wiki Challenge.',
        description_de: 'Erreiche den Zielartikel in der Wiki Challenge.'
    },
    {
        gameId: 'mystery-page',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'medium',
        xp: 125,
        title_fr: 'Page Mystérieuse',
        title_en: 'Mystery Page',
        title_de: 'Geheimnisvolle Seite',
        description_fr: 'Trouve la page mystère dans Mystery Page.',
        description_en: 'Find the mystery page in Mystery Page.',
        description_de: 'Finde die geheimnisvolle Seite in Mystery Page.'
    },
    // Retro (99-103)
    {
        gameId: 'snake',
        condition: { type: 'score_gte', value: 20 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Serpentin 20',
        title_en: 'Snake 20',
        title_de: 'Schlange 20',
        description_fr: 'Atteins un score de 20 points au Snake.',
        description_en: 'Reach a score of 20 points in Snake.',
        description_de: 'Erreiche 20 Punkte in Snake.'
    },
    {
        gameId: 'color-rush',
        condition: { type: 'score_gte', value: 50 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Rush de Couleurs',
        title_en: 'Color Rush 50%',
        title_de: 'Farbrausch 50%',
        description_fr: 'Capture au moins 50 % de la carte dans Color Rush.',
        description_en: 'Capture at least 50% of the map in Color Rush.',
        description_de: 'Erobere mindestens 50 % der Karte in Color Rush.'
    },
    {
        gameId: 'fill-it-all',
        condition: { type: 'wins_gte', value: 1 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Grille Peinte',
        title_en: 'Painted Grid',
        title_de: 'Ausgemaltes Gitter',
        description_fr: 'Peins toute la grille dans Fill It All.',
        description_en: 'Paint the entire grid in Fill It All.',
        description_de: 'Male das gesamte Gitter in Fill It All aus.'
    },
    {
        gameId: 'horizon',
        condition: { type: 'score_gte', value: 1000 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Horizon 1000m',
        title_en: 'Horizon 1000m',
        title_de: 'Horizont 1000m',
        description_fr: 'Parcours au moins 1 000 mètres dans Horizon.',
        description_en: 'Travel at least 1,000 meters in Horizon.',
        description_de: 'Lege mindestens 1.000 Meter in Horizon zurück.'
    },
    {
        gameId: 'tap-to-fly',
        condition: { type: 'score_gte', value: 15 },
        difficulty: 'easy',
        xp: 100,
        title_fr: 'Vol de 15',
        title_en: 'Flight of 15',
        title_de: 'Flug der 15',
        description_fr: 'Passe au moins 15 obstacles dans Tap to Fly.',
        description_en: 'Pass at least 15 obstacles in Tap to Fly.',
        description_de: 'Passiere mindestens 15 Hindernisse in Tap to Fly.'
    }
];

const missing = newDefs.filter(d => !gameMap[d.gameId]).map(d => d.gameId);
if (missing.length) {
    console.error('Missing in games.json:', missing);
    process.exit(1);
}

const combined = [...existing];
newDefs.forEach((def, i) => {
    const info = gameMap[def.gameId];
    combined.push({
        _index: existing.length + i,
        condition: def.condition,
        description_de: def.description_de,
        description_en: def.description_en,
        description_fr: def.description_fr,
        difficulty: def.difficulty,
        gameEmoji: info.emoji,
        gameId: def.gameId,
        gameName: info.name,
        gamePath: info.path,
        reward: { xp: def.xp },
        title_de: def.title_de,
        title_en: def.title_en,
        title_fr: def.title_fr
    });
});

fs.writeFileSync(
    path.join(__dirname, 'challenge_templates_v2.json'),
    JSON.stringify(combined, null, 2) + '\n',
    'utf8'
);

const appConfigV2 = {
    challenges: {
        startDate: '2026-05-12',
        total: combined.length,
        updatedAt: new Date().toISOString()
    }
};

fs.writeFileSync(
    path.join(__dirname, 'app_config_v2.json'),
    JSON.stringify(appConfigV2, null, 2) + '\n',
    'utf8'
);

console.log(`Generated ${combined.length} templates (51 existing + ${newDefs.length} new).`);
