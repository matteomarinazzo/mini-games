const CACHE_NAME = "mini-games-cache-v1.94.2026-12-22.9";

// Jeux existants modifiés dans cette mise à jour (ex: ['minigolf', 'petanque'], ou ['all'] pour tout forcer).
// Les nouveaux jeux et les fichiers du menu/cœur sont TOUJOURS mis à jour automatiquement.
const FORCE_UPDATE_GAMES = [
    'skyjo',
    'tied-together',
    'ping-pong'
];

const ASSETS_TO_CACHE = [
    '',
    'index.html',
    'css/style.css',
    'css/profile-panel.css',
    'css/chat-panel.css',
    'css/rating-modal.css',
    'manifest.json',
    'css/fonts.css',
    'privacy',

    // firebase
    'https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js',
    'https://www.gstatic.com/firebasejs/12.8.0/firebase-database.js',

    // Fonts locales
    'assets/fonts/poppins-v24-latin-regular.woff2',
    'assets/fonts/poppins-v24-latin-600.woff2',
    'assets/fonts/poppins-v24-latin-700.woff2',
    'assets/fonts/poppins-v24-latin-800.woff2',

    // JS racine
    'js/main.js',
    'js/chat.js',
    'js/chat-filter.js',
    'js/chat-moderation.js',
    'assets/data/banned-words.json',
    'js/rating-system.js',
    'js/countPlayedTime.js',
    'js/fullScreen.js',
    'js/firebaseWrk.js',
    'js/app.js',
    'js/network.js',
    'js/BuyMeACoffee.js',
    'js/profilePanel.js',
    'js/config/firebase-config.js',
    'js/utils/formatNumber.js',
    'js/utils/audio.js',
    'js/utils/i18n.js',
    'js/utils/webhooks.js',
    'js/utils/ads.js',
    'js/utils/badges.js',
    'js/utils/settingsUI.js',
    'js/utils/dailyChallenge.js',
    'js/utils/xpSystem.js',
    'js/utils/feedback.js',

    // Assets data
    'assets/data/games.json',
    'assets/data/versions.json',
    'assets/data/badges.json',

    // Assets lang
    'assets/lang/fr.json',
    'assets/lang/en.json',
    'assets/lang/de.json',

    // Assets logos
    'assets/logos/logo.png',
    'assets/logos/logo-512.png',
    'assets/logos/logo-192.png',
    'assets/logos/favicon.png',
    'https://mini-games.ch/assets/logos/favicon.png?v=2',

    'assets/logos/ball-sort.webp',
    'assets/logos/casino.webp',
    'assets/logos/casse-briques.webp',
    'assets/logos/funfair.webp',
    'assets/logos/morpion.webp',
    'assets/logos/pong.webp',
    'assets/logos/snow-digger.webp',
    'assets/logos/lostBelow.webp',
    'assets/logos/block-puzzle.webp',
    'assets/logos/battleship.webp',
    'assets/logos/layer-pile.webp',
    'assets/logos/draw-guess.webp',
    'assets/logos/falling-blocks.webp',
    'assets/logos/lights-out-reflex.webp',
    'assets/logos/geoquiz.webp',
    'assets/logos/where-am-i.webp',
    'assets/logos/punch-reflex.webp',
    'assets/logos/rocketeer.webp',
    'assets/logos/race-manager.webp',
    'assets/logos/sudoku.webp',
    'assets/logos/rush-highway.webp',
    'assets/logos/wiki-challenge.webp',
    'assets/logos/minesweeper.webp',
    'assets/logos/at-your-own-risk.webp',
    'assets/logos/letter-by-letter.webp',
    'assets/logos/ball-rush.webp',
    'assets/logos/crossword.webp',
    'assets/logos/snake.webp',
    'assets/logos/maze.webp',
    'assets/logos/color-rush.webp',
    'assets/logos/mindplay-lights.webp',
    'assets/logos/mindplay-sequence.webp',
    'assets/logos/mindplay-words.webp',
    'assets/logos/mindplay-pairs.webp',
    'assets/logos/mindplay-numbers.webp',
    'assets/logos/mindplay-differences.webp',
    'assets/logos/mindplay-shapes.webp',
    'assets/logos/culturequiz.webp',
    'assets/logos/billard.webp',
    'assets/logos/mystery-page.webp',
    'assets/logos/tap-to-fly.webp',
    'assets/logos/2048.webp',
    'assets/logos/connected.webp',
    'assets/logos/mindplay-wire.webp',
    'assets/logos/nonogram.webp',
    'assets/logos/mindplay-trail.webp',
    'assets/logos/fruit-cutter.webp',
    'assets/logos/hangman.webp',
    'assets/logos/beatfall.webp',
    'assets/logos/orbit.webp',
    'assets/logos/skyjo.webp',
    'assets/logos/endless-hall.webp',
    'assets/logos/balloon-rise.webp',
    'assets/logos/little-turismo.webp',
    'assets/logos/anagram.webp',
    'assets/logos/four-in-a-row.webp',
    'assets/logos/escape-game.webp',
    'assets/logos/target-count.webp',
    'assets/logos/aires.webp',
    'assets/logos/path.webp',
    'assets/logos/netwalk.webp',
    'assets/logos/minigolf.webp',
    'assets/logos/fill-it-all.webp',
    'assets/logos/traffic-jam.webp',
    'assets/logos/horizon.webp',
    'assets/logos/kings.webp',
    'assets/logos/molecule.webp',
    'assets/logos/galaxies.webp',
    'assets/logos/petanque.webp',
    'assets/logos/dont-touch-red.webp',
    'assets/logos/code-the-cube.webp',
    'assets/logos/cut-the-path.webp',
    'assets/logos/overrun.webp',
    'assets/logos/forge-clicker.webp',
    'assets/logos/viper.webp',
    'assets/logos/color-cipher.webp',
    'assets/logos/bowling.webp',
    'assets/logos/chess.webp',
    'assets/logos/poker.webp',
    'assets/logos/flip-or-spill.webp',
    'assets/logos/pop-the-balloons.webp',
    'assets/logos/darts.webp',
    'assets/logos/penalty.webp',
    'assets/logos/market-master.webp',
    'assets/logos/guess-the-color.webp',
    'assets/logos/quiz-poursuit.webp',
    'assets/logos/hook-it-up.webp',
    'assets/logos/the-last-refuge.webp',
    'assets/logos/make-it-tidy.webp',
    'assets/logos/archery.webp',
    'assets/logos/golf.webp',
    'assets/logos/logic-lab.webp',
    'assets/logos/pup-n-fly.webp',
    'assets/logos/void.webp',
    'assets/logos/undercover.webp',
    'assets/logos/tied-together.webp',
    'assets/logos/ping-pong.webp',

    // About
    'about/about.html',
    'about/about.css',
    'about/about.js',

    // Fonts Google (CSS)
    'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap',
    'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=DM+Sans:ital,opsz,wght@0,9..40,200;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,200&family=JetBrains+Mono:wght@300;400&display=swap',

    // offline page
    'games/offline.html',

    // Game: ball-sort
    'games/ball-sort/index.html',
    'games/ball-sort/game.html',
    'games/ball-sort/css/menu.css',
    'games/ball-sort/css/game.css',
    'games/ball-sort/js/menu.js',
    'games/ball-sort/js/game.js',

    // Game: casino
    'games/casino/index.html',
    'games/casino/game.html',
    'games/casino/css/menu.css',
    'games/casino/css/game.css',
    'games/casino/js/menu.js',
    'games/casino/js/game.js',
    'games/casino/js/core/audioControls.js',

    // Game: casse-briques
    'games/casse-briques/index.html',
    'games/casse-briques/game.html',
    'games/casse-briques/css/menu.css',
    'games/casse-briques/css/game.css',
    'games/casse-briques/js/menu.js',
    'games/casse-briques/js/game.js',
    'games/casse-briques/js/common.js',

    // Game: funfair
    'games/funfair/index.html',
    'games/funfair/game.html',
    'games/funfair/css/menu.css',
    'games/funfair/css/game.css',
    'games/funfair/js/menu.js',
    'games/funfair/js/game.js',
    'games/funfair/js/core/audioControls.js',

    // Game: morpion
    'games/morpion/index.html',
    'games/morpion/game.html',
    'games/morpion/css/style.css',
    'games/morpion/css/game.css',
    'games/morpion/js/ctrl/mainCtrl.js',
    'games/morpion/js/ctrl/gameCtrl.js',
    'games/morpion/js/ctrl/symbolsChoiceCtrl.js',
    'games/morpion/js/ctrl/shared-config.js',
    'games/morpion/js/ai/standard3x3AI.js',
    'games/morpion/js/ai/big5x5AI.js',
    'games/morpion/js/ai/ultimateAI.js',
    'games/morpion/js/ui/glyph.js',
    'games/morpion/js/ui/menuInGame.js',
    'games/morpion/js/ui/menuParams.js',

    // Game: Block Puzzle
    'games/block-puzzle/index.html',
    'games/block-puzzle/game.html',
    'games/block-puzzle/css/menu.css',
    'games/block-puzzle/css/game.css',
    'games/block-puzzle/js/menu.js',
    'games/block-puzzle/js/game.js',
    'games/block-puzzle/js/net.js',

    // Game: battleship
    'games/battleship/index.html',
    'games/battleship/game.html',
    'games/battleship/css/menu.css',
    'games/battleship/css/game.css',
    'games/battleship/js/menu.js',
    'games/battleship/js/game.js',
    'games/battleship/js/net.js',
    'games/battleship/js/core/ai.js',

    // Game: pong
    'games/pong/index.html',
    'games/pong/game.html',
    'games/pong/css/menu.css',
    'games/pong/css/game.css',
    'games/pong/js/menu.js',
    'games/pong/js/game.js',

    // Game: snow-digger
    'games/snow-digger/index.html',
    'games/snow-digger/css/game.css',
    'games/snow-digger/js/game.js',
    'games/snow-digger/js/core/state.js',
    'games/snow-digger/js/core/assets.js',
    'games/snow-digger/js/core/terrain.js',
    'games/snow-digger/js/core/input.js',
    'games/snow-digger/js/core/weather.js',
    'games/snow-digger/js/core/skier.js',

    // Game: lostBelow
    'games/lostBelow/index.html',
    'games/lostBelow/game.html',
    'games/lostBelow/css/menu.css',
    'games/lostBelow/css/game.css',
    'games/lostBelow/js/menu.js',
    'games/lostBelow/js/game.js',
    'games/lostBelow/js/net.js',
    'games/lostBelow/js/core/render.js',
    'games/lostBelow/js/core/rules.js',

    // Game: Layer Pile
    'games/layer-pile/index.html',
    'games/layer-pile/css/game.css',
    'games/layer-pile/js/game.js',

    // Game: Draw and Guess
    'games/draw-guess/index.html',
    'games/draw-guess/game.html',
    'games/draw-guess/css/style.css',
    'games/draw-guess/css/game.css',
    'games/draw-guess/js/game.js',
    'games/draw-guess/js/core/canvas.js',
    'games/draw-guess/js/core/wordGenerator.js',

    // Game: Falling Blocks
    'games/falling-blocks/index.html',
    'games/falling-blocks/css/game.css',
    'games/falling-blocks/js/game.js',

    // Game: Lights Out Reflex
    'games/lights-out-reflex/index.html',
    'games/lights-out-reflex/css/game.css',
    'games/lights-out-reflex/js/game.js',

    // Game: GeoQuiz (fichiers locaux)
    'games/geoquiz/index.html',
    'games/geoquiz/game.html',
    'games/geoquiz/css/game.css',
    'games/geoquiz/js/game.js',
    'games/geoquiz/js/countries.js',

    // Game: Where Am I
    'games/where-am-i/index.html',
    'games/where-am-i/game.html',
    'games/where-am-i/css/style.css',
    'games/where-am-i/css/game.css',
    'games/where-am-i/js/menu.js',
    'games/where-am-i/js/game.js',

    // Game: Punch Reflex
    'games/punch-reflex/index.html',
    'games/punch-reflex/game.html',
    'games/punch-reflex/css/style.css',
    'games/punch-reflex/css/game.css',
    'games/punch-reflex/js/menu.js',
    'games/punch-reflex/js/game.js',

    // Game: Rocketeer
    'games/rocketeer/index.html',
    'games/rocketeer/game.html',
    'games/rocketeer/css/style.css',
    'games/rocketeer/css/game.css',
    'games/rocketeer/js/menu.js',
    'games/rocketeer/js/game.js',
    'games/rocketeer/js/mobile_builder.js',
    'games/rocketeer/js/parts.js',
    'games/rocketeer/js/physics.js',
    'games/rocketeer/js/rocket.js',
    'games/rocketeer/js/renderer.js',

    // Game: Race Manager
    'games/race-manager/index.html',
    'games/race-manager/game.html',
    'games/race-manager/home.html',
    'games/race-manager/qualifying.html',
    'games/race-manager/race.html',

    // Race Manager — CSS
    'games/race-manager/css/base.css',
    'games/race-manager/css/home.css',
    'games/race-manager/css/menu.css',
    'games/race-manager/css/qualifying.css',
    'games/race-manager/css/race.css',

    // Race Manager — JS racine
    'games/race-manager/js/home.js',
    'games/race-manager/js/import-flow.js',
    'games/race-manager/js/menu-wizard.js',
    'games/race-manager/js/menu.js',
    'games/race-manager/js/qualifying.js',
    'games/race-manager/js/race.js',
    'games/race-manager/js/summary-view.js',
    'games/race-manager/js/tyre-art.js',
    'games/race-manager/js/ui.js',

    // Race Manager — JS core
    'games/race-manager/js/core/constants.js',
    'games/race-manager/js/core/contracts.js',
    'games/race-manager/js/core/game-state.js',
    'games/race-manager/js/core/progression.js',
    'games/race-manager/js/core/race-engine.js',
    'games/race-manager/js/core/regulations.js',
    'games/race-manager/js/core/storage.js',
    'games/race-manager/js/core/transfers.js',
    'games/race-manager/js/core/utils.js',
    'games/race-manager/js/core/validation.js',
    'games/race-manager/js/core/weather.js',
    'games/race-manager/js/core/weekend.js',

    // Race Manager — Data
    'games/race-manager/js/data/calendar-2026.js',
    'games/race-manager/js/data/circuit-tracks-2026.js',
    'games/race-manager/js/data/circuits-2026.js',
    'games/race-manager/js/data/drivers-2026.js',
    'games/race-manager/js/data/teams-2026.js',

    // Game: Sudoku
    'games/sudoku/index.html',
    'games/sudoku/game.html',
    'games/sudoku/css/menu.css',
    'games/sudoku/css/game.css',
    'games/sudoku/js/menu.js',
    'games/sudoku/js/game.js',
    'games/sudoku/js/store.js',

    // Game: Rush Highway
    'games/rush-highway/index.html',
    'games/rush-highway/game.html',
    'games/rush-highway/css/menu.css',
    'games/rush-highway/css/game.css',
    'games/rush-highway/js/menu.js',
    'games/rush-highway/js/game.js',
    'games/rush-highway/js/store.js',
    'games/rush-highway/js/vehicles.js',

    // Game: Wiki Challenge
    'games/wiki-challenge/index.html',
    'games/wiki-challenge/game.html',
    'games/wiki-challenge/css/menu.css',
    'games/wiki-challenge/css/game.css',
    'games/wiki-challenge/js/menu.js',
    'games/wiki-challenge/js/game.js',

    // Game: Minesweeper
    'games/minesweeper/index.html',
    'games/minesweeper/game.html',
    'games/minesweeper/css/menu.css',
    'games/minesweeper/css/game.css',
    'games/minesweeper/js/menu.js',
    'games/minesweeper/js/game.js',

    // Game: At your own risk
    'games/at-your-own-risk/index.html',
    'games/at-your-own-risk/game.html',
    'games/at-your-own-risk/css/menu.css',
    'games/at-your-own-risk/css/game.css',
    'games/at-your-own-risk/js/menu.js',
    'games/at-your-own-risk/js/game.js',
    'games/at-your-own-risk/js/progress.js',
    'games/at-your-own-risk/js/themes.js',
    'games/at-your-own-risk/js/levels/manifest.js',
    'games/at-your-own-risk/js/levels/world1/level1.js',
    'games/at-your-own-risk/js/levels/world1/level2.js',
    'games/at-your-own-risk/js/levels/world1/level3.js',
    'games/at-your-own-risk/js/levels/world1/level4.js',
    'games/at-your-own-risk/js/levels/world1/level5.js',
    'games/at-your-own-risk/js/levels/world1/level6.js',
    'games/at-your-own-risk/js/levels/world1/level7.js',
    'games/at-your-own-risk/js/levels/world1/level8.js',
    'games/at-your-own-risk/js/levels/world1/level9.js',
    'games/at-your-own-risk/js/levels/world1/level10.js',
    'games/at-your-own-risk/js/levels/world1/level11.js',
    'games/at-your-own-risk/js/levels/world1/level12.js',
    'games/at-your-own-risk/js/levels/world1/level13.js',
    'games/at-your-own-risk/js/levels/world1/level14.js',
    'games/at-your-own-risk/js/levels/world1/level15.js',
    'games/at-your-own-risk/js/levels/world1/level16.js',
    'games/at-your-own-risk/js/levels/world1/level17.js',
    'games/at-your-own-risk/js/levels/world1/level18.js',
    'games/at-your-own-risk/js/levels/world1/level19.js',
    'games/at-your-own-risk/js/levels/world1/level20.js',
    'games/at-your-own-risk/js/levels/world2/level21.js',
    'games/at-your-own-risk/js/levels/world2/level22.js',
    'games/at-your-own-risk/js/levels/world2/level23.js',
    'games/at-your-own-risk/js/levels/world2/level24.js',
    'games/at-your-own-risk/js/levels/world2/level25.js',
    'games/at-your-own-risk/js/levels/world2/level26.js',
    'games/at-your-own-risk/js/levels/world2/level27.js',
    'games/at-your-own-risk/js/levels/world2/level28.js',
    'games/at-your-own-risk/js/levels/world2/level27.js',
    'games/at-your-own-risk/js/levels/world2/level29.js',
    'games/at-your-own-risk/js/levels/world2/level30.js',
    'games/at-your-own-risk/js/levels/world2/level31.js',
    'games/at-your-own-risk/js/levels/world2/level32.js',
    'games/at-your-own-risk/js/levels/world2/level33.js',
    'games/at-your-own-risk/js/levels/world2/level34.js',
    'games/at-your-own-risk/js/levels/world2/level35.js',
    'games/at-your-own-risk/js/levels/world2/level36.js',
    'games/at-your-own-risk/js/levels/world2/level37.js',
    'games/at-your-own-risk/js/levels/world2/level38.js',
    'games/at-your-own-risk/js/levels/world2/level39.js',
    'games/at-your-own-risk/js/levels/world2/level40.js',
    'games/at-your-own-risk/images/buttons/jump.svg',
    'games/at-your-own-risk/images/buttons/left.svg',
    'games/at-your-own-risk/images/buttons/right.svg',
    'games/at-your-own-risk/images/character/run1.svg',
    'games/at-your-own-risk/images/character/run2.svg',
    'games/at-your-own-risk/images/character/run3.svg',
    'games/at-your-own-risk/images/hazards/spike.svg',
    'games/at-your-own-risk/images/hazards/spike_dark.svg',
    'games/at-your-own-risk/images/portal/portal.svg',

    // Game: Letter by Letter
    'games/letter-by-letter/index.html',
    'games/letter-by-letter/game.html',
    'games/letter-by-letter/css/menu.css',
    'games/letter-by-letter/css/game.css',
    'games/letter-by-letter/js/menu.js',
    'games/letter-by-letter/js/game.js',
    'games/letter-by-letter/js/logic.js',
    'games/letter-by-letter/js/storage.js',
    'games/letter-by-letter/js/words.js',

    // Game: Ball Rush
    'games/ball-rush/index.html',
    'games/ball-rush/css/game.css',
    'games/ball-rush/js/game.js',

    // Game: Crossword
    'games/crossword/index.html',
    'games/crossword/css/game.css',
    'games/crossword/js/game.js',
    'games/crossword/js/words.js',

    // Game: Snake
    'games/snake/index.html',
    'games/snake/css/game.css',
    'games/snake/js/game.js',

    // Game: Maze
    'games/maze/index.html',
    'games/maze/css/game.css',
    'games/maze/js/game.js',
    'games/maze/js/core/maze-engine.js',
    'games/maze/js/core/maze-generator.js',
    'games/maze/js/core/maze-map.js',
    'games/maze/js/core/maze-render.js',
    'games/maze/js/core/maze-size.js',
    'games/maze/js/core/maze-storage.js',
    'games/maze/js/core/maze-world.js',

    // Game: Color Rush
    'games/color-rush/index.html',
    'games/color-rush/css/game.css',
    'games/color-rush/js/game.js',
    'games/color-rush/js/config.js',
    'games/color-rush/js/ai.js',
    'games/color-rush/js/engine.js',
    'games/color-rush/js/maps.js',
    'games/color-rush/js/renderer.js',
    'games/color-rush/js/storage.js',

    // Game: Mindplay: Lights
    'games/mindplay-lights/index.html',
    'games/mindplay-lights/css/game.css',
    'games/mindplay-lights/js/game.js',

    // Game: Mindplay: Sequence
    'games/mindplay-sequence/index.html',
    'games/mindplay-sequence/css/game.css',
    'games/mindplay-sequence/js/game.js',

    // Game: Mindplay: Words
    'games/mindplay-words/index.html',
    'games/mindplay-words/css/game.css',
    'games/mindplay-words/js/game.js',
    'games/mindplay-words/js/words.js',

    // Game: Mindplay: Pairs
    'games/mindplay-pairs/index.html',
    'games/mindplay-pairs/css/game.css',
    'games/mindplay-pairs/js/game.js',

    // Game: Mindplay: Numbers
    'games/mindplay-numbers/index.html',
    'games/mindplay-numbers/css/game.css',
    'games/mindplay-numbers/js/game.js',

    // Game: Mindplay: Differences
    'games/mindplay-differences/index.html',
    'games/mindplay-differences/css/game.css',
    'games/mindplay-differences/js/game.js',

    // Game: Mindplay: Shapes
    'games/mindplay-shapes/index.html',
    'games/mindplay-shapes/css/game.css',
    'games/mindplay-shapes/js/game.js',
    'games/mindplay-shapes/js/shapes-core.js',

    // Game: CultureQuiz
    'games/culturequiz/index.html',
    'games/culturequiz/css/game.css',
    'games/culturequiz/js/game.js',
    'games/culturequiz/data/questions.json',

    // Game: Billard
    'games/billard/index.html',
    'games/billard/game.html',
    'games/billard/css/menu.css',
    'games/billard/css/game.css',
    'games/billard/js/game.js',
    'games/billard/js/menu.js',
    'games/billard/js/menu-net.js',
    'games/billard/js/core/config.js',
    'games/billard/js/core/cpu.js',
    'games/billard/js/core/help.js',
    'games/billard/js/core/input.js',
    'games/billard/js/core/modes.js',
    'games/billard/js/core/online.js',
    'games/billard/js/core/physics.js',
    'games/billard/js/core/render.js',
    'games/billard/js/core/roll.js',
    'games/billard/js/core/rules.js',
    'games/billard/js/core/save.js',
    'games/billard/js/core/sync.js',
    'games/billard/js/core/ui.js',
    'games/billard/js/core/spin.js',
    'games/billard/js/core/rematch.js',
    'games/billard/js/core/shop.js',

    // Game: Mystery Page
    'games/mystery-page/index.html',
    'games/mystery-page/game.html',
    'games/mystery-page/css/menu.css',
    'games/mystery-page/css/game.css',
    'games/mystery-page/js/menu.js',
    'games/mystery-page/js/game.js',
    'games/mystery-page/js/core/topics.js',
    'games/mystery-page/js/core/wikipedia.js',

    // Game: Tap to Fly
    'games/tap-to-fly/index.html',
    'games/tap-to-fly/css/game.css',
    'games/tap-to-fly/js/game.js',

    // Game: 2048
    'games/2048/index.html',
    'games/2048/css/game.css',
    'games/2048/js/game.js',

    // Game: Connected
    'games/connected/index.html',
    'games/connected/css/game.css',
    'games/connected/js/game.js',

    // Game: Mindplay: Wire
    'games/mindplay-wire/index.html',
    'games/mindplay-wire/css/game.css',
    'games/mindplay-wire/js/game.js',

    // Game: Nonogram
    'games/nonogram/index.html',
    'games/nonogram/css/game.css',
    'games/nonogram/js/game.js',

    // Game: Mindplay: Trail
    'games/mindplay-trail/index.html',
    'games/mindplay-trail/css/game.css',
    'games/mindplay-trail/js/game.js',

    // Game: Fruit-cutter
    'games/fruit-cutter/index.html',
    'games/fruit-cutter/css/game.css',
    'games/fruit-cutter/js/game.js',

    // Game: Hangman
    'games/hangman/index.html',
    'games/hangman/game.html',
    'games/hangman/css/menu.css',
    'games/hangman/css/game.css',
    'games/hangman/js/menu.js',
    'games/hangman/js/game.js',
    'games/hangman/js/core/words.js',
    'games/hangman/js/core/lang.js',

    // Game: Beatfall
    'games/beatfall/index.html',
    'games/beatfall/game.html',
    'games/beatfall/css/menu.css',
    'games/beatfall/css/game.css',
    'games/beatfall/js/menu.js',
    'games/beatfall/js/game.js',
    'games/beatfall/js/core/audio.js',
    'games/beatfall/js/core/patterns.js',

    // Game: Orbit
    'games/orbit/index.html',
    'games/orbit/css/game.css',
    'games/orbit/js/game.js',

    // Game: Skyjo
    'games/skyjo/index.html',
    'games/skyjo/game.html',
    'games/skyjo/css/menu.css',
    'games/skyjo/css/game.css',
    'games/skyjo/js/menu.js',
    'games/skyjo/js/game.js',
    'games/skyjo/js/cards.js',
    'games/skyjo/js/net.js',
    'games/skyjo/js/core/ai.js',
    'games/skyjo/js/core/rng.js',
    'games/skyjo/js/core/rules.js',

    // Game: Endless Hall
    'games/endless-hall/index.html',
    'games/endless-hall/css/game.css',
    'games/endless-hall/js/game.js',
    'games/endless-hall/js/core/data.js',
    'games/endless-hall/js/core/player.js',
    'games/endless-hall/js/core/raycast.js',
    'games/endless-hall/js/core/records.js',
    'games/endless-hall/js/core/save.js',
    'games/endless-hall/js/core/textures.js',
    'games/endless-hall/js/core/world.js',

    // Game: Balloon Rise
    'games/balloon-rise/index.html',
    'games/balloon-rise/css/game.css',
    'games/balloon-rise/js/game.js',

    // Game: Little Turismo
    'games/little-turismo/index.html',
    'games/little-turismo/game.html',
    'games/little-turismo/css/menu.css',
    'games/little-turismo/css/game.css',
    'games/little-turismo/js/menu.js',
    'games/little-turismo/js/game.js',
    'games/little-turismo/js/net.js',
    'games/little-turismo/js/core/ai.js',
    'games/little-turismo/js/core/aids.js',
    'games/little-turismo/js/core/cars.js',
    'games/little-turismo/js/core/circuits.js',
    'games/little-turismo/js/core/cockpit-f1.js',
    'games/little-turismo/js/core/cockpit-kart.js',
    'games/little-turismo/js/core/config.js',
    'games/little-turismo/js/core/damage.js',
    'games/little-turismo/js/core/engine.js',
    'games/little-turismo/js/core/gfx.js',
    'games/little-turismo/js/core/gl.js',
    'games/little-turismo/js/core/input.js',
    'games/little-turismo/js/core/map.js',
    'games/little-turismo/js/core/radar.js',
    'games/little-turismo/js/core/physics.js',
    'games/little-turismo/js/core/publish.js',
    'games/little-turismo/js/core/race.js',
    'games/little-turismo/js/core/raceline.js',
    'games/little-turismo/js/core/sheets.js',
    'games/little-turismo/js/core/skidmarks.js',
    'games/little-turismo/js/core/rain.js',
    'games/little-turismo/js/core/smoke.js',
    'games/little-turismo/js/core/track-editor.js',
    'games/little-turismo/js/core/track-mesh.js',
    'games/little-turismo/js/core/track.js',
    'games/little-turismo/js/core/wheel-gl.js',
    'games/little-turismo/js/ui/notify.js',

    // Game: Anagram
    'games/anagram/index.html',
    'games/anagram/css/game.css',
    'games/anagram/js/game.js',
    'games/anagram/js/core/words.js',
    'games/anagram/js/core/lang.js',

    // Game: Four in a Row
    'games/four-in-a-row/index.html',
    'games/four-in-a-row/game.html',
    'games/four-in-a-row/css/menu.css',
    'games/four-in-a-row/css/game.css',
    'games/four-in-a-row/js/menu.js',
    'games/four-in-a-row/js/menu-net.js',
    'games/four-in-a-row/js/game.js',
    'games/four-in-a-row/js/core/ai.js',
    'games/four-in-a-row/js/core/board.js',
    'games/four-in-a-row/js/core/modes.js',
    'games/four-in-a-row/js/core/online.js',
    'games/four-in-a-row/js/core/store.js',
    'games/four-in-a-row/js/core/sync.js',
    'games/four-in-a-row/js/core/ui.js',

    // Game: Compte Cible
    'games/target-count/index.html',
    'games/target-count/css/game.css',
    'games/target-count/js/game.js',
    'games/target-count/js/core/engine.js',
    'games/target-count/js/core/records.js',

    // Game: Escape Game
    'games/escape-game/index.html',
    'games/escape-game/css/game.css',
    'games/escape-game/js/game.js',
    'games/escape-game/js/core/docs.js',
    'games/escape-game/js/core/input.js',
    'games/escape-game/js/core/render.js',
    'games/escape-game/js/core/room.js',
    'games/escape-game/js/core/save.js',

    // Game: Aires
    'games/aires/index.html',
    'games/aires/css/game.css',
    'games/aires/js/game.js',
    'games/aires/js/core/generate.js',

    // Game: Chemin
    'games/path/index.html',
    'games/path/css/game.css',
    'games/path/js/game.js',
    'games/path/js/core/fallback.js',
    'games/path/js/core/generate.js',
    'games/path/js/core/records.js',
    'games/path/js/core/rules.js',

    // Game: Netwalk
    'games/netwalk/index.html',
    'games/netwalk/css/game.css',
    'games/netwalk/js/game.js',
    'games/netwalk/js/core/generate.js',
    'games/netwalk/js/core/records.js',
    'games/netwalk/js/core/rules.js',

    // Game: Minigolf 3D
    'games/minigolf/index.html',
    'games/minigolf/game.html',
    'games/minigolf/css/menu.css',
    'games/minigolf/css/game.css',
    'games/minigolf/js/menu.js',
    'games/minigolf/js/game.js',
    'games/minigolf/js/net.js',
    'games/minigolf/js/versus.js',
    'games/minigolf/js/core/ai.js',
    'games/minigolf/js/core/career.js',
    'games/minigolf/js/core/maps.js',
    'games/minigolf/js/core/physics.js',
    'games/minigolf/js/core/render.js',

    // Game: Fill it All
    'games/fill-it-all/index.html',
    'games/fill-it-all/css/game.css',
    'games/fill-it-all/js/game.js',
    'games/fill-it-all/js/core/art.js',
    'games/fill-it-all/js/core/fx.js',
    'games/fill-it-all/js/core/level.js',
    'games/fill-it-all/js/core/shop.js',
    'games/fill-it-all/js/core/state.js',
    'games/fill-it-all/js/core/storage.js',

    // Game: Traffic jam
    'games/traffic-jam/index.html',
    'games/traffic-jam/css/game.css',
    'games/traffic-jam/js/game.js',
    'games/traffic-jam/js/core/art.js',
    'games/traffic-jam/js/core/generate.js',
    'games/traffic-jam/js/core/records.js',
    'games/traffic-jam/js/core/rules.js',
    'games/traffic-jam/js/core/solver.js',
    'games/traffic-jam/js/core/storage.js',

    // Game: Horizon
    'games/horizon/index.html',
    'games/horizon/css/game.css',
    'games/horizon/js/game.js',
    'games/horizon/js/core/gl.js',
    'games/horizon/js/core/mesh.js',
    'games/horizon/js/core/offline.js',
    'games/horizon/js/core/physics.js',
    'games/horizon/js/core/plane.js',
    'games/horizon/js/core/records.js',
    'games/horizon/js/core/render.js',
    'games/horizon/js/core/shop.js',
    'games/horizon/js/core/storage.js',
    'games/horizon/js/core/upgrades.js',
    'games/horizon/js/core/world.js',

    // Game: Kings
    'games/kings/index.html',
    'games/kings/css/game.css',
    'games/kings/js/game.js',

    // Game: Molecule
    'games/molecule/index.html',
    'games/molecule/css/game.css',
    'games/molecule/js/game.js',

    // Game: Galaxies
    'games/galaxies/index.html',
    'games/galaxies/css/game.css',
    'games/galaxies/js/game.js',

    // Game: Pétanque 3D
    'games/petanque/index.html',
    'games/petanque/game.html',
    'games/petanque/css/menu.css',
    'games/petanque/css/game.css',
    'games/petanque/js/menu.js',
    'games/petanque/js/game.js',
    'games/petanque/js/net.js',
    'games/petanque/js/versus.js',
    'games/petanque/js/core/ai.js',
    'games/petanque/js/core/career.js',
    'games/petanque/js/core/maps.js',
    'games/petanque/js/core/physics.js',
    'games/petanque/js/core/render.js',

    // Game: Don't touch Red
    'games/dont-touch-red/index.html',
    'games/dont-touch-red/game.html',
    'games/dont-touch-red/css/menu.css',
    'games/dont-touch-red/css/game.css',
    'games/dont-touch-red/js/menu.js',
    'games/dont-touch-red/js/game.js',
    'games/dont-touch-red/js/net.js',
    'games/dont-touch-red/js/core/gl.js',

    // Game: Code the Cube
    'games/code-the-cube/index.html',
    'games/code-the-cube/game.html',
    'games/code-the-cube/css/menu.css',
    'games/code-the-cube/css/game.css',
    'games/code-the-cube/js/menu.js',
    'games/code-the-cube/js/game.js',
    'games/code-the-cube/js/core/gl.js',
    'games/code-the-cube/js/core/interp.js',
    'games/code-the-cube/js/core/levels.js',

    // Game: Cut the Path
    'games/cut-the-path/index.html',
    'games/cut-the-path/game.html',
    'games/cut-the-path/css/menu.css',
    'games/cut-the-path/css/game.css',
    'games/cut-the-path/js/menu.js',
    'games/cut-the-path/js/game.js',
    'games/cut-the-path/js/net.js',
    'games/cut-the-path/js/core/rules.js',
    'games/cut-the-path/js/core/store.js',

    // Game: Overrun
    'games/overrun/index.html',
    'games/overrun/game.html',
    'games/overrun/css/menu.css',
    'games/overrun/css/game.css',
    'games/overrun/js/menu.js',
    'games/overrun/js/game.js',
    'games/overrun/js/core/ai.js',
    'games/overrun/js/core/maps.js',

    // Game: Forge Clicker
    'games/forge-clicker/index.html',
    'games/forge-clicker/css/game.css',
    'games/forge-clicker/js/game.js',
    'games/forge-clicker/js/core/gl.js',

    // Game: Viper
    'games/viper/index.html',
    'games/viper/css/game.css',
    'games/viper/js/game.js',
    'games/viper/js/core/ai.js',
    'games/viper/js/core/render.js',

    // Game: Color Cipher
    'games/color-cipher/index.html',
    'games/color-cipher/game.html',
    'games/color-cipher/css/menu.css',
    'games/color-cipher/css/game.css',
    'games/color-cipher/js/menu.js',
    'games/color-cipher/js/game.js',
    'games/color-cipher/js/net.js',

    // Game: Bolwing 3D
    'games/bowling/index.html',
    'games/bowling/game.html',
    'games/bowling/css/menu.css',
    'games/bowling/css/game.css',
    'games/bowling/js/menu.js',
    'games/bowling/js/game.js',
    'games/bowling/js/net.js',
    'games/bowling/js/versus.js',
    'games/bowling/js/core/ai.js',
    'games/bowling/js/core/career.js',
    'games/bowling/js/core/maps.js',
    'games/bowling/js/core/physics.js',
    'games/bowling/js/core/render.js',

    // Game: Chess
    'games/chess/index.html',
    'games/chess/game.html',
    'games/chess/css/menu.css',
    'games/chess/css/game.css',
    'games/chess/js/menu.js',
    'games/chess/js/game.js',
    'games/chess/js/net.js',
    'games/chess/js/core/ai.js',
    'games/chess/js/core/board.js',
    'games/chess/js/core/chess.js',
    'games/chess/js/core/guide.js',
    'games/chess/js/core/profiles.js',
    'games/chess/js/core/rules.js',
    'games/chess/js/core/store.js',

    // Game: Poker
    'games/poker/index.html',
    'games/poker/game.html',
    'games/poker/css/menu.css',
    'games/poker/css/game.css',
    'games/poker/js/menu.js',
    'games/poker/js/game.js',
    'games/poker/js/net.js',
    'games/poker/js/core/ai.js',
    'games/poker/js/core/blackjack.js',
    'games/poker/js/core/holdem.js',
    'games/poker/js/core/tutorial.js',

    // Game: Flip or Spill
    'games/flip-or-spill/index.html',
    'games/flip-or-spill/game.html',
    'games/flip-or-spill/css/menu.css',
    'games/flip-or-spill/css/game.css',
    'games/flip-or-spill/js/menu.js',
    'games/flip-or-spill/js/game.js',
    'games/flip-or-spill/js/net.js',
    'games/flip-or-spill/js/data/questions.json',

    // Game: Pop the Balloons
    'games/pop-the-balloons/index.html',
    'games/pop-the-balloons/game.html',
    'games/pop-the-balloons/css/menu.css',
    'games/pop-the-balloons/css/game.css',
    'games/pop-the-balloons/js/menu.js',
    'games/pop-the-balloons/js/game.js',
    'games/pop-the-balloons/js/net.js',
    'games/pop-the-balloons/js/core/storage.js',
    'games/pop-the-balloons/js/data/map.json',
    'games/pop-the-balloons/js/data/maps.json',
    'games/pop-the-balloons/js/data/towers.json',
    'games/pop-the-balloons/js/data/waves.json',

    // Game: Darts 3D
    'games/darts/index.html',
    'games/darts/game.html',
    'games/darts/css/menu.css',
    'games/darts/css/game.css',
    'games/darts/js/menu.js',
    'games/darts/js/game.js',
    'games/darts/js/darts.js',
    'games/darts/js/net.js',
    'games/darts/js/core/ai.js',
    'games/darts/js/core/career.js',
    'games/darts/js/core/maps.js',
    'games/darts/js/core/physics.js',
    'games/darts/js/core/render.js',

    // Game: Penalty 3D
    'games/penalty/index.html',
    'games/penalty/game.html',
    'games/penalty/css/menu.css',
    'games/penalty/css/game.css',
    'games/penalty/js/menu.js',
    'games/penalty/js/game.js',
    'games/penalty/js/net.js',
    'games/penalty/js/core/render.js',

    // Game: Market Master
    'games/market-master/index.html',
    'games/market-master/game.html',
    'games/market-master/css/menu.css',
    'games/market-master/css/game.css',
    'games/market-master/js/menu.js',
    'games/market-master/js/game.js',
    'games/market-master/js/data/events.js',

    // Game: Guess the Color
    'games/guess-the-color/index.html',
    'games/guess-the-color/game.html',
    'games/guess-the-color/css/menu.css',
    'games/guess-the-color/css/game.css',
    'games/guess-the-color/js/menu.js',
    'games/guess-the-color/js/game.js',
    'games/guess-the-color/js/net.js',
    'games/guess-the-color/js/core/ai.js',
    'games/guess-the-color/js/data/words.json',

    // Game: Quiz Poursuit
    'games/quiz-poursuit/index.html',
    'games/quiz-poursuit/game.html',
    'games/quiz-poursuit/css/menu.css',
    'games/quiz-poursuit/css/game.css',
    'games/quiz-poursuit/js/menu.js',
    'games/quiz-poursuit/js/game.js',
    'games/quiz-poursuit/js/net.js',
    'games/quiz-poursuit/js/core/ai.js',
    'games/quiz-poursuit/js/core/board.js',
    'games/quiz-poursuit/js/core/storage.js',
    'games/quiz-poursuit/js/core/text.js',
    'games/quiz-poursuit/js/data/words.json',

    // Game: Hook it Up
    'games/hook-it-up/index.html',
    'games/hook-it-up/css/game.css',
    'games/hook-it-up/js/game.js',
    'games/hook-it-up/js/core/art.js',
    'games/hook-it-up/js/core/shop.js',
    'games/hook-it-up/js/core/storage.js',

    // Game: The Last Refuge
    'games/the-last-refuge/index.html',
    'games/the-last-refuge/game.html',
    'games/the-last-refuge/css/menu.css',
    'games/the-last-refuge/css/game.css',
    'games/the-last-refuge/css/interface.css',
    'games/the-last-refuge/css/space-navigation.css',
    'games/the-last-refuge/css/space-regions.css',
    'games/the-last-refuge/js/menu.js',
    'games/the-last-refuge/js/game.js',
    'games/the-last-refuge/js/core/storage.js',
    'games/the-last-refuge/js/core/automation.js',
    'games/the-last-refuge/js/core/economy.js',
    'games/the-last-refuge/js/core/ad-session.js',
    'games/the-last-refuge/js/core/death-loss.js',
    'games/the-last-refuge/js/core/materials.js',
    'games/the-last-refuge/js/core/salvage.js',
    'games/the-last-refuge/js/core/places.js',
    'games/the-last-refuge/js/core/environments.js',
    'games/the-last-refuge/js/core/creatures.js',
    'games/the-last-refuge/js/core/flight-fuel.js',
    'games/the-last-refuge/js/core/ship-blueprints.js',
    'games/the-last-refuge/js/core/ship-geometry.js',
    'games/the-last-refuge/js/core/ship-turn.js',
    'games/the-last-refuge/js/core/space-world.js',
    'games/the-last-refuge/js/core/space-exploration.js',
    'games/the-last-refuge/js/core/space-regions.js',
    'games/the-last-refuge/js/core/cosmos-art.js',
    'games/the-last-refuge/js/core/creature-art.js',
    'games/the-last-refuge/js/core/debris-art.js',
    'games/the-last-refuge/js/core/effects-art.js',
    'games/the-last-refuge/js/core/environment-art.js',
    'games/the-last-refuge/js/core/hull-art.js',
    'games/the-last-refuge/js/core/interior-art.js',
    'games/the-last-refuge/js/core/loot-art.js',
    'games/the-last-refuge/js/core/pilot-art.js',
    'games/the-last-refuge/js/core/space-art.js',
    'games/the-last-refuge/js/core/surface-art.js',
    'games/the-last-refuge/js/core/interface-icons.js',
    'games/the-last-refuge/js/core/touch-controls.js',
    'games/the-last-refuge/js/core/locale.js',
    'games/the-last-refuge/js/core/locale-space.js',
    'games/the-last-refuge/js/core/locale-zones.js',
    'games/the-last-refuge/js/core/title-scene.js',

    // Game: Make it Tidy
    'games/make-it-tidy/index.html',
    'games/make-it-tidy/css/game.css',
    'games/make-it-tidy/js/game.js',
    'games/make-it-tidy/js/core/generator.js',
    'games/make-it-tidy/js/core/objects.js',
    'games/make-it-tidy/js/core/poses.js',

    // Game: Archery 3D
    'games/archery/index.html',
    'games/archery/game.html',
    'games/archery/css/menu.css',
    'games/archery/css/game.css',
    'games/archery/js/archery.js',
    'games/archery/js/menu.js',
    'games/archery/js/game.js',
    'games/archery/js/net.js',
    'games/archery/js/core/render.js',
    'games/archery/js/core/scene.js',

    // Game: Golf 3D
    'games/golf/index.html',
    'games/golf/game.html',
    'games/golf/css/menu.css',
    'games/golf/css/game.css',
    'games/golf/js/menu.js',
    'games/golf/js/game.js',
    'games/golf/js/net.js',
    'games/golf/js/core/golf.js',
    'games/golf/js/core/render.js',
    'games/golf/js/core/scene.js',
    'games/golf/js/core/world.js',

    // Game: Logic Lab
    'games/logic-lab/index.html',
    'games/logic-lab/game.html',
    'games/logic-lab/css/menu.css',
    'games/logic-lab/css/game.css',
    'games/logic-lab/js/menu.js',
    'games/logic-lab/js/game.js',
    'games/logic-lab/js/core/cmos-bench.js',
    'games/logic-lab/js/core/cmos-camera.js',
    'games/logic-lab/js/core/cmos-engine.js',
    'games/logic-lab/js/core/cmos-game.js',
    'games/logic-lab/js/core/cmos-levels.js',
    'games/logic-lab/js/core/cmos-renderer.js',
    'games/logic-lab/js/core/cmos-tutorials.js',
    'games/logic-lab/js/core/logic-editor.js',
    'games/logic-lab/js/core/logic-engine.js',
    'games/logic-lab/js/core/logic-levels.js',
    'games/logic-lab/js/core/logic-simulation.js',
    'games/logic-lab/js/core/logic-tutorials.js',
    'games/logic-lab/js/core/logic-workspace.js',
    'games/logic-lab/js/core/storage.js',
    'games/logic-lab/js/core/vhdl-editor.js',
    'games/logic-lab/js/core/vhdl-engine.js',
    'games/logic-lab/js/core/vhdl-game.js',
    'games/logic-lab/js/core/vhdl-levels.js',
    'games/logic-lab/js/core/vhdl-tutorials.js',

    // Game: Pup'n'Fly
    'games/pup-n-fly/index.html',
    'games/pup-n-fly/css/game.css',
    'games/pup-n-fly/js/game.js',
    'games/pup-n-fly/js/core/art.js',
    'games/pup-n-fly/js/core/audio.js',
    'games/pup-n-fly/js/core/quests.js',
    'games/pup-n-fly/js/core/shop.js',
    'games/pup-n-fly/js/core/world.js',

    // Game: Void
    'games/void/index.html',
    'games/void/css/game.css',
    'games/void/js/game.js',
    'games/void/js/core/ai.js',
    'games/void/js/core/audio.js',
    'games/void/js/core/city.js',
    'games/void/js/core/gl.js',
    'games/void/js/core/meta.js',
    'games/void/js/core/shop.js',
    'games/void/js/core/world.js',

    // Game: Undercover
    'games/undercover/index.html',
    'games/undercover/game.html',
    'games/undercover/css/menu.css',
    'games/undercover/css/game.css',
    'games/undercover/js/menu.js',
    'games/undercover/js/game.js',
    'games/undercover/js/net.js',
    'games/undercover/js/data/packs.json',
    'games/undercover/js/core/engine.js',
    'games/undercover/js/core/store.js',
    'games/undercover/js/core/ui.js',
    'games/undercover/js/core/packs-ui.js',
    'games/undercover/js/core/setup-ui.js',
    'games/undercover/js/core/local.js',
    'games/undercover/js/core/online.js',

    // Game: Tied Together
    'games/tied-together/index.html',
    'games/tied-together/game.html',
    'games/tied-together/css/game.css',
    'games/tied-together/css/menu.css',
    'games/tied-together/js/game.js',
    'games/tied-together/js/menu.js',
    'games/tied-together/js/net.js',
    'games/tied-together/js/core/art.js',
    'games/tied-together/js/core/audio.js',
    'games/tied-together/js/core/input.js',
    'games/tied-together/js/core/kit.js',
    'games/tied-together/js/core/render.js',
    'games/tied-together/js/core/sim.js',
    'games/tied-together/js/core/store.js',
    'games/tied-together/js/levels/manifest.js',
    'games/tied-together/js/levels/world1.js',
    'games/tied-together/js/levels/world2.js',
    'games/tied-together/js/levels/world3.js',
    'games/tied-together/js/levels/world4.js',
    'games/tied-together/js/levels/world5.js',

    // Game: Ping Pong 3D
    'games/ping-pong/index.html',
    'games/ping-pong/game.html',
    'games/ping-pong/css/game.css',
    'games/ping-pong/css/menu.css',
    'games/ping-pong/js/game.js',
    'games/ping-pong/js/menu.js',
    'games/ping-pong/js/net.js',
    'games/ping-pong/js/core/ai.js',
    'games/ping-pong/js/core/audio.js',
    'games/ping-pong/js/core/career.js',
    'games/ping-pong/js/core/gl.js',
    'games/ping-pong/js/core/physics.js',
    'games/ping-pong/js/core/play.js',
    'games/ping-pong/js/core/rules.js',
    'games/ping-pong/js/core/scene.js',
    'games/ping-pong/js/core/store.js',
];

// ─── Helpers de mise à jour différentielle (Delta Cache) ────────────────────────
function cleanRedirectedResponse(response) {
    if (!response || !response.redirected || response.type === 'opaque') return response;
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
    });
}

function shouldForceNetworkFetch(url) {
    if (FORCE_UPDATE_GAMES.includes('all')) return true;

    // Les assets statiques lourds (logos, fonts, SDK Firebase) sont réutilisés depuis l'ancien cache s'ils y sont déjà
    if (
        url.startsWith('assets/logos/') ||
        url.startsWith('assets/fonts/') ||
        url.startsWith('https://fonts.') ||
        url.startsWith('https://www.gstatic.com/') ||
        url.startsWith('https://mini-games.ch/assets/logos/')
    ) {
        return false;
    }

    // Pour les jeux, on ne re-télécharge que ceux listés dans FORCE_UPDATE_GAMES (ou s'ils sont absents de l'ancien cache)
    if (url.startsWith('games/')) {
        const parts = url.split('/');
        const gameId = parts[1];
        return FORCE_UPDATE_GAMES.includes(gameId);
    }

    // Tous les fichiers du cœur du site (index.html, CSS, JS racine, lang, data, about) sont toujours re-téléchargés
    return true;
}

async function findInOldCaches(oldCaches, url) {
    for (const oldCache of oldCaches) {
        const match = await oldCache.match(url, { ignoreSearch: false, ignoreVary: true });
        if (match && (match.ok || match.type === 'opaque')) return match;
    }
    return null;
}

// ─── 1. Installation ──────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        (async () => {
            const cache = await caches.open(CACHE_NAME);
            const allCacheNames = await caches.keys();
            const oldCacheNames = allCacheNames.filter(
                (name) => name !== CACHE_NAME && name.startsWith('mini-games-cache-')
            );
            const oldCaches = await Promise.all(oldCacheNames.map((name) => caches.open(name)));

            const uniqueAssets = [...new Set(ASSETS_TO_CACHE)];
            console.log(`[SW] 📦 Mise en cache différentielle de ${CACHE_NAME} (${uniqueAssets.length} assets)...`);

            const BATCH_SIZE = 30;
            let reusedCount = 0;
            let fetchedCount = 0;

            for (let i = 0; i < uniqueAssets.length; i += BATCH_SIZE) {
                const batch = uniqueAssets.slice(i, i + BATCH_SIZE);
                await Promise.all(
                    batch.map(async (url) => {
                        try {
                            if (!shouldForceNetworkFetch(url) && oldCaches.length > 0) {
                                const cachedResponse = await findInOldCaches(oldCaches, url);
                                if (cachedResponse) {
                                    await cache.put(url, cachedResponse.clone());
                                    reusedCount++;
                                    return;
                                }
                            }

                            // ⚠️ IMPORTANT : cache: 'reload' force à bypasser le cache HTTP du navigateur
                            const response = await fetch(url, { cache: 'reload' });
                            if (response.ok || response.type === 'opaque') {
                                await cache.put(url, cleanRedirectedResponse(response));
                                fetchedCount++;
                            } else {
                                console.warn(`⚠️ Fichier ignoré (Status ${response.status}): ${url}`);
                            }
                        } catch (err) {
                            // En dernier recours si le réseau échoue, tenter de récupérer depuis l'ancien cache
                            const fallback = await findInOldCaches(oldCaches, url);
                            if (fallback) {
                                await cache.put(url, fallback.clone());
                                reusedCount++;
                            } else {
                                console.error(`❌ Erreur : ${url}`);
                            }
                        }
                    })
                );
            }

            console.log(`[SW] ✅ ${CACHE_NAME} prêt (${fetchedCount} téléchargés, ${reusedCount} réutilisés depuis l'ancien cache).`);
        })()
    );
});

// ─── 2. Activation ────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            // Supprime tous les anciens caches
            const cacheNames = await caches.keys();
            await Promise.all(
                cacheNames
                    .filter(name => name !== CACHE_NAME)
                    .map(name => {
                        console.log('[SW] 🗑️ Suppression :', name);
                        return caches.delete(name);
                    })
            );
            await self.clients.claim();

            // 🔥 Notifier tous les clients qu'une nouvelle version est active
            const clients = await self.clients.matchAll({ type: 'window' });
            clients.forEach(client => {
                client.postMessage({ type: 'SW_UPDATED', version: CACHE_NAME });
            });
        })()
    );
});

// ─── 3. Fetch ─────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    const request = event.request;

    // A. Ping bypass (avec AbortController pour libérer les connexions)
    if (url.search.includes('ping=')) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1200);

        return event.respondWith(
            fetch(request, { signal: controller.signal })
                .then(res => {
                    clearTimeout(timeoutId);
                    return res;
                })
                .catch(() => new Response('', { status: 200, headers: { 'X-Offline': 'true' } }))
        );
    }

    // B. Trackers / pubs
    if (url.hostname.includes('google-analytics.com') ||
        url.hostname.includes('analytics.google.com') ||
        url.hostname.includes('googletagmanager.com') ||
        url.hostname.includes('imasdk.googleapis.com') ||
        url.hostname.includes('enchantingboss.com') ||
        url.hostname.includes('dismal-library.pro') ||
        url.pathname.includes('ga-audiences') ||
        url.hostname.includes('profitablecpmratenetwork.com') ||
        url.hostname.includes('fundingchoicesmessages.google.com') ||
        url.hostname.includes('adtrafficquality.google') ||
        url.hostname.includes('pagead2.googlesyndication.com')) {
        return event.respondWith(
            fetch(request).catch(() => new Response('', { status: 200, headers: { 'Content-Type': 'text/javascript' } }))
        );
    }

    // C. sw.js toujours réseau (ne jamais servir un vieux sw.js depuis le cache)
    if (url.pathname.endsWith('sw.js')) {
        return event.respondWith(
            fetch(request).catch(() => new Response('', { status: 503 }))
        );
    }

    // The Last Refuge runtime stays live during testing: refresh only this script from the network,
    // retaining the installed copy as an offline fallback and leaving the player's save untouched.
    if (url.pathname.endsWith('/games/the-last-refuge/js/game.js')) {
        const cachedRuntime = () => caches.match(request, { ignoreSearch: true, ignoreVary: true });
        return event.respondWith(
            fetch(request, { cache: 'no-cache' }).then(async (response) => {
                if (!response.ok) return await cachedRuntime() || response;
                const clean = cleanRedirectedResponse(response), cache = await caches.open(CACHE_NAME);
                await cache.put(new Request(`${url.origin}${url.pathname}`), clean.clone()).catch(() => { });
                return clean;
            }).catch(async () => await cachedRuntime() || new Response('Hors ligne', { status: 503 }))
        );
    }

    // D. 🔥 STALE-WHILE-REVALIDATE pour HTML + versions.json
    //    => Affichage instantané depuis le cache, puis mise à jour silencieuse en arrière-plan
    const isHTML = request.mode === 'navigate' ||
        request.destination === 'document' ||
        url.pathname.endsWith('.html');
    const isVersionFile = url.pathname.endsWith('versions.json');

    if (isHTML || isVersionFile) {
        const networkPromise = fetch(request)
            .then(async (response) => {
                if (response && response.ok) {
                    const clean = cleanRedirectedResponse(response);
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, clean.clone());
                    return clean;
                }
                return response;
            })
            .catch(() => null);

        // Appel synchrone obligatoire pendant le dispatch de l'événement fetch
        event.waitUntil(networkPromise);

        return event.respondWith(
            caches.match(request, { ignoreSearch: true, ignoreVary: true }).then((cached) => {
                if (cached) return cleanRedirectedResponse(cached);
                return networkPromise.then((res) => res || caches.match('index.html', { ignoreVary: true }).then(cleanRedirectedResponse));
            })
        );
    }

    // E. CACHE FIRST pour le reste (CSS, JS, images, fonts)
    //    ignoreVary: true est indispensable pour les <script type="module"> (requêtes CORS avec header Origin)
    event.respondWith(
        caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(cached => {
            if (cached) return cached;
            return fetch(request).then(response => {
                if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
                }
                return response;
            }).catch((err) => {
                console.error('[SW] Échec fetch:', request.url, err);
                return new Response('Hors-ligne', { status: 404 });
            });
        })
    );
});

// ─── 4. Écoute des messages du client ─────────────────────────────────────────
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
