import { load, erase } from './core/storage.js';

const $ = id => document.getElementById(id);
const lang = (() => { try { const value = (localStorage.getItem('lang') || 'FR').toUpperCase(); return ['FR', 'EN', 'DE'].includes(value) ? value : 'FR'; } catch { return 'FR'; } })();
// French source, English, German.
const WORDS = [
    ['Accueil', 'Home', 'Startseite'], ['Le vaisseau est votre dernier abri. Gardez-le en vie.', 'The ship is your last shelter. Keep it alive.', 'Das Schiff ist deine letzte Zuflucht. Halte es am Leben.'],
    ['Commencer l’exploration', 'Start exploring', 'Erkundung beginnen'], ['Un vaisseau à réparer, un espace à explorer', 'A ship to repair, a space to explore', 'Ein Schiff zum Reparieren, ein All zum Erkunden'],
    ['Reprendre la partie', 'Continue', 'Weiterspielen'], ['Votre progression est enregistrée', 'Your progress is saved', 'Dein Fortschritt ist gespeichert'], ['à l’instant', 'just now', 'gerade eben'],
    ['Comment jouer', 'How to play', 'So wird gespielt'], ['Nouvelle partie', 'New game', 'Neues Spiel'], ['Fermer', 'Close', 'Schließen'], ['Compris', 'Got it', 'Verstanden'], ['Commandes', 'Controls', 'Steuerung'], ['Premières minutes', 'First minutes', 'Erste Minuten'],
    ['Réparez votre vaisseau, sortez en combinaison récolter des ressources, puis partez explorer l’espace.', 'Repair your ship, step outside in a suit to gather resources, then set off to explore space.', 'Repariere dein Schiff, sammle draußen im Anzug Ressourcen und brich dann zur Erkundung des Alls auf.'],
    ['Réparez d’abord le réacteur : il alimente les autres systèmes.', 'Repair the reactor first: it powers the other systems.', 'Repariere zuerst den Reaktor: Er versorgt die anderen Systeme.'],
    ['Achetez la combinaison dans la boutique pour sortir par le sas.', 'Buy the suit in the shop to go out through the airlock.', 'Kaufe den Anzug im Shop, um durch die Schleuse hinauszugehen.'],
    ['Dehors, surveillez l’oxygène et rentrez par l’anneau SAS.', 'Outside, watch your oxygen and come back through the airlock ring.', 'Achte draußen auf den Sauerstoff und kehre durch den Schleusenring zurück.'],
    ['Passez sur le dépôt pour stocker ce que vous portez : c’est ce stock qui paie réparations et achats.', 'Walk over the depot to store what you carry: that stock pays for repairs and purchases.', 'Geh über das Lager, um einzulagern, was du trägst: Dieser Vorrat bezahlt Reparaturen und Käufe.'],
    ['Se déplacer', 'Move', 'Bewegen'], ['Piloter', 'Fly', 'Fliegen'], ['Freiner d’urgence', 'Emergency brake', 'Notbremse'], ['Agir', 'Act', 'Handeln'], ['Caméra', 'Camera', 'Kamera'], ['Boutique', 'Shop', 'Shop'],
    ['ou un clic', 'or a click', 'oder ein Klick'], ['pivoter', 'turn', 'drehen'], ['pousser', 'thrust', 'Schub'], ['Entrée', 'Enter', 'Enter'], ['Espace', 'Space', 'Leertaste'], ['glisser, molette pour zoomer', 'drag, wheel to zoom', 'ziehen, Mausrad zum Zoomen'],
    ['joystick en bas à gauche, ou toucher la destination', 'stick at the bottom left, or tap the destination', 'Stick unten links oder Ziel antippen'], ['le même joystick pivote et pousse le vaisseau', 'the same stick turns and pushes the ship', 'derselbe Stick dreht und schiebt das Schiff'], ['bouton Frein, à droite', 'Brake button, on the right', 'Bremsknopf rechts'],
    ['bouton qui apparaît en bas de l’écran', 'button that appears at the bottom of the screen', 'Knopf, der unten im Bild erscheint'], ['glisser un doigt, pincer pour zoomer', 'drag one finger, pinch to zoom', 'mit einem Finger ziehen, zum Zoomen spreizen'], ['bouton Boutique, à droite', 'Shop button, on the right', 'Shop-Knopf rechts'],
    ['{n} % restauré', '{n}% restored', '{n} % repariert'], ['Signal vital interrompu · vos ressources vous attendent peut-être encore', 'Vital signal lost · your resources may still be recovered', 'Lebenssignal verloren · deine Ressourcen sind vielleicht noch zu retten'],
    ['Alpha', 'Alpha', 'Alpha'], ['Bêta', 'Beta', 'Beta'], ['Matériaux', 'Materials', 'Materialien'], ['Lieux connus', 'Known places', 'Bekannte Orte'],
    ['Recommencer de zéro ?', 'Start over?', 'Von vorn beginnen?'], ['{ship}, vos ressources et toutes vos découvertes seront effacés définitivement.', '{ship}, your resources and all your discoveries will be erased for good.', '{ship}, deine Ressourcen und alle Entdeckungen werden endgültig gelöscht.'],
    ['Garder ma partie', 'Keep my game', 'Mein Spiel behalten'], ['Effacer et recommencer', 'Erase and start over', 'Löschen und neu beginnen']
];
const column = { EN: 1, DE: 2 }[lang] || 0, words = new Map(WORDS.map(row => [row[0], row[column]]));
const t = (text, values = {}) => (words.get(text) || text).replace(/\{(\w+)\}/g, (_, key) => values[key]);

/** What the save really holds, read without changing it. */
function summary(save) {
    const world = save.world, entities = world.spatialWorld?.entities || [], primary = entities.find(entity => entity.primary), aboard = !world.exploration?.currentVesselId || world.exploration.currentVesselId === 'ship-primary', main = aboard ? world : primary?.state?.interiorWorld || world;
    const systems = Object.values(main.systems || {}).filter(system => system.required), rooms = Object.values(main.rooms || {}).filter(room => room.mandatory), reactor = main.systems?.reactor, live = !!(reactor?.repaired && reactor.online);
    const tasks = [...rooms.map(room => room.unlocked), ...systems.flatMap(system => [system.repaired, system.repaired && system.online && live])], health = world.player?.health ?? 100;
    return {
        ship: ['starter', 'refuge', 'cinder'].includes(primary?.model) ? primary.model : ['starter', 'refuge', 'cinder'].includes(main.shipId) ? main.shipId : 'starter', name: primary?.name || { refuge: 'Le Refuge', cinder: 'Le Cinder' }[main.shipId] || 'Le Pionnier',
        percent: tasks.length ? Math.round(tasks.filter(Boolean).length / tasks.length * 100) : 0, powered: live, dead: health <= 0, savedAt: save.savedAt,
        a: Math.floor(world.stock?.a || 0), b: Math.floor(world.stock?.b || 0), materials: Object.values(world.playerInventory?.materials || {}).reduce((sum, value) => sum + (Number(value) || 0), 0), places: entities.filter(entity => entity.discovered && ['player-ship', 'wreck', 'structure'].includes(entity.type)).length + Object.values(world.spatialWorld?.regions || {}).filter(region => region?.status && region.status !== 'unknown').length
    };
}
function ago(stamp) {
    if (!Number.isFinite(stamp)) return ''; const seconds = Math.min(0, (stamp - Date.now()) / 1000), format = new Intl.RelativeTimeFormat(lang.toLowerCase(), { numeric: 'auto' });
    for (const [unit, length] of [['day', 86400], ['hour', 3600], ['minute', 60]]) if (-seconds >= length) return format.format(Math.round(seconds / length), unit);
    return t('à l’instant');
}
let game = null;
function refresh() {
    const save = load(); try { game = save && summary(save); } catch (error) { console.warn('Résumé de partie indisponible', error); game = save && { ship: 'starter', name: 'Le Pionnier', powered: true }; }
    $('saveCard').hidden = !game || game.percent === undefined; $('newGameButton').hidden = !game;
    $('playLabel').textContent = t(game ? 'Reprendre la partie' : 'Commencer l’exploration'); $('playSub').textContent = t(game ? 'Votre progression est enregistrée' : 'Un vaisseau à réparer, un espace à explorer');
    if (!game) return; $('eraseText').textContent = t('{ship}, vos ressources et toutes vos découvertes seront effacés définitivement.', { ship: game.name }); if (game.percent === undefined) return;
    $('saveShip').textContent = game.name; $('saveWhen').textContent = ago(game.savedAt); $('saveFill').style.width = `${game.percent}%`; $('saveCard').classList.toggle('is-dead', game.dead);
    $('saveSummary').textContent = game.dead ? t('Signal vital interrompu · vos ressources vous attendent peut-être encore') : t('{n} % restauré', { n: game.percent });
    const number = new Intl.NumberFormat(lang === 'FR' ? 'fr-CH' : lang === 'DE' ? 'de-CH' : 'en-GB');
    $('saveFacts').replaceChildren(...[['Alpha', game.a, 'a'], ['Bêta', game.b, 'b'], ['Matériaux', game.materials, 'm'], ['Lieux connus', game.places, 'p']].map(([label, value, tone]) => { const item = document.createElement('li'), count = document.createElement('b'), name = document.createElement('span'); item.dataset.tone = tone; count.textContent = number.format(value); name.textContent = t(label); item.append(count, name); return item; }));
}
function dress() {
    document.documentElement.lang = lang.toLowerCase(); if (column) { for (const element of document.querySelectorAll('[data-t]')) element.textContent = t(element.dataset.t); for (const element of document.querySelectorAll('.dialog-close')) element.setAttribute('aria-label', t('Fermer')); }
    const key = text => `<kbd>${text}</kbd>`, arrows = lang === 'FR' ? `${key('ZQSD')} ${key('WASD')}` : key('WASD'), left = lang === 'FR' ? 'Q D' : 'A D', push = lang === 'FR' ? 'Z S' : 'W S', touch = matchMedia('(pointer:coarse)').matches;
    const rows = touch ? [['Se déplacer', t('joystick en bas à gauche, ou toucher la destination')], ['Piloter', t('le même joystick pivote et pousse le vaisseau')], ['Freiner d’urgence', t('bouton Frein, à droite')], ['Agir', t('bouton qui apparaît en bas de l’écran')], ['Caméra', t('glisser un doigt, pincer pour zoomer')], ['Boutique', t('bouton Boutique, à droite')]]
        : [['Se déplacer', `${arrows} ${key('← ↑ ↓ →')} ${t('ou un clic')}`], ['Piloter', `${key(left)} ${t('pivoter')} · ${key(push)} ${t('pousser')}`], ['Freiner d’urgence', `${key(t('Espace'))} ${key('X')}`], ['Agir', `${key(t('Entrée'))} ${key('E')}`], ['Caméra', `${t('glisser, molette pour zoomer')} · ${key('F')}`], ['Boutique', key('B')]];
    $('keyList').innerHTML = rows.map(([name, value]) => `<div><dt>${t(name)}</dt><dd>${value}</dd></div>`).join('');
}
dress(); refresh();

// The living background is a bonus: without it (offline, old browser) the menu stays complete.
let scene = null;
import('./core/title-scene.js').then(({ createTitleScene }) => { scene = createTitleScene($('titleScene'), { ship: game?.ship, powered: game ? game.powered !== false : false }); requestAnimationFrame(() => $('titleScene').classList.add('ready')); }).catch(error => console.warn('Décor du menu indisponible', error));

let leaving = false;
function go(address) {
    if (leaving) return; leaving = true; document.body.classList.add('is-leaving'); const open = () => { location.href = address; };
    if (scene) { const safety = setTimeout(open, 1100); scene.leave(() => { clearTimeout(safety); open(); }); } else open();
}
$('playButton').addEventListener('click', () => go('game.html'));
$('howButton').addEventListener('click', () => $('howDialog').showModal());
$('newGameButton').addEventListener('click', () => $('eraseDialog').showModal());
$('eraseButton').addEventListener('click', () => { $('eraseDialog').close(); erase(); go('game.html?new=1'); });
for (const dialog of document.querySelectorAll('dialog')) {
    let outside = false; dialog.addEventListener('pointerdown', event => { outside = event.target === dialog; });
    dialog.addEventListener('click', event => { if (event.target === dialog && outside || event.target.closest('[data-close]')) dialog.close(); });
}
// Back from the game with the browser arrow: the page is shown again as it was left.
addEventListener('pageshow', event => { if (!event.persisted) return; leaving = false; document.body.classList.remove('is-leaving'); refresh(); scene?.reset(); });
