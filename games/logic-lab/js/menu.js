import { CHAPTERS, LEVELS } from './core/logic-levels.js';
import { VHDL_CHAPTERS, VHDL_LEVELS } from './core/vhdl-levels.js';
import { CMOS_CHAPTERS, CMOS_LEVELS } from './core/cmos-levels.js';
import { loadGameState, saveGameState, startCountPlayedTime } from './core/storage.js';

const $ = id => document.getElementById(id);
let state = loadGameState();
startCountPlayedTime();

const TRACKS = {
    logic: {
        available: true,
        label: 'LOGIC', symbol: 'AND', subtitle: 'Portes logiques',
        title: 'Logique numérique',
        description: 'Assemble des portes logiques et explore les fonctions booléennes.',
        chapters: CHAPTERS.map(chapter => ({
            name: chapter.name,
            levels: chapter.levels.map(number => {
                const { name, goal, tutorial } = LEVELS[number - 1];
                return { number, name, goal, tutorial };
            })
        }))
    },
    vhdl: {
        available: true,
        label: 'VHDL', symbol: 'HDL', subtitle: 'Programmer des circuits',
        title: 'Conception VHDL',
        description: 'Écris, vérifie et simule des circuits combinatoires en VHDL, des ports aux affectations conditionnelles.',
        chapters: VHDL_CHAPTERS.map(chapter => ({
            name: chapter.name,
            levels: chapter.levels.map(number => {
                const { name, goal, tutorial } = VHDL_LEVELS[number - 1];
                return { number, name, goal, tutorial };
            })
        }))
    },
    cmos: {
        available: true,
        label: 'CMOS', symbol: 'HC', subtitle: 'Banc didactique modulaire',
        title: 'Banc de systèmes logiques',
        description: 'Insère des cartes, câble les connecteurs et simule les signaux d’un banc didactique.',
        chapters: CMOS_CHAPTERS.map(chapter => ({
            name: chapter.name,
            levels: chapter.levels.map(number => {
                const { name, goal, tutorial } = CMOS_LEVELS[number - 1];
                return { number, name, goal, tutorial };
            })
        }))
    }
};

let activeTrack = TRACKS[state.selectedTrack]?.available ? state.selectedTrack : 'logic';
if (state.selectedTrack !== activeTrack) {
    state.selectedTrack = activeTrack;
    saveGameState(state);
}

function renderTrackTabs() {
    const nav = $('tracks');
    nav.replaceChildren();
    Object.entries(TRACKS).forEach(([key, track]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'track-tab';
        button.dataset.track = key;
        button.disabled = !track.available;
        button.setAttribute('aria-pressed', String(key === activeTrack));
        button.setAttribute('aria-label', track.available ? track.label : `${track.label}, verrouillé`);
        button.innerHTML = `<span class="track-symbol" aria-hidden="true"></span><span><span class="track-name"></span><span class="track-sub"></span></span>`;
        button.querySelector('.track-symbol').textContent = track.symbol;
        button.querySelector('.track-name').textContent = track.label;
        button.querySelector('.track-sub').textContent = track.available ? track.subtitle : 'Verrouillé';
        button.addEventListener('click', () => {
            if (!track.available) return;
            activeTrack = key;
            state.selectedTrack = key;
            saveGameState(state);
            renderTrack();
        });
        nav.appendChild(button);
    });
}

function renderChapters(track) {
    const path = $('path');
    path.replaceChildren();
    const campaignLevels = activeTrack === 'logic' ? LEVELS : activeTrack === 'vhdl' ? VHDL_LEVELS : CMOS_LEVELS;
    const progress = activeTrack === 'logic' ? state.logicProgress : activeTrack === 'vhdl' ? state.vhdlProgress : state.cmosProgress;
    track.chapters.forEach((chapter, chapterIndex) => {
        const heading = document.createElement('h2');
        heading.textContent = `Chapitre ${chapterIndex + 1} · ${chapter.name}`;
        const grid = document.createElement('div');
        grid.className = 'grid';

        chapter.levels.forEach((item, levelIndex) => {
            const level = typeof item === 'string' ? { name: item, goal: 'Défi de campagne à venir.' } : item;
            const number = level.number || chapterIndex * 6 + levelIndex + 1;
            const isPlayable = number <= campaignLevels.length;
            const unlocked = isPlayable && number <= progress.unlockedLevel;
            const completed = isPlayable && progress.completedLevels.includes(number);
            const tile = document.createElement(unlocked ? 'a' : 'div');
            tile.className = `tile ${level.tutorial ? 'tuto ' : ''}${unlocked ? 'available' : 'lock'}${completed ? ' completed' : ''}`;
            if (unlocked) tile.href = activeTrack === 'logic'
                ? `game.html?niveau=${number}`
                : `game.html?track=${activeTrack}&niveau=${number}`;
            tile.innerHTML = '<span class="no"></span><span class="nm"></span><span class="gl"></span><span class="st"></span>';
            tile.querySelector('.no').textContent = String(number).padStart(2, '0');
            tile.querySelector('.nm').textContent = level.name;
            tile.querySelector('.gl').textContent = level.goal;
            tile.querySelector('.st').textContent = !isPlayable ? '🔒 Bientôt disponible'
                : !unlocked ? '🔒 Termine le niveau précédent'
                    : completed ? '✓ Terminé · Rejouer' : '▶ Jouer';
            grid.appendChild(tile);
        });

        path.append(heading, grid);
    });
}

function renderTrack() {
    const track = TRACKS[activeTrack];
    const progress = activeTrack === 'logic' ? state.logicProgress : activeTrack === 'vhdl' ? state.vhdlProgress : state.cmosProgress;
    const campaignLevels = activeTrack === 'logic' ? LEVELS : activeTrack === 'vhdl' ? VHDL_LEVELS : CMOS_LEVELS;
    const completedCount = progress.completedLevels.filter(level => level <= campaignLevels.length).length;
    const fill = completedCount / campaignLevels.length * 100;
    $('tracks').querySelectorAll('.track-tab').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.track === activeTrack));
    });
    $('trackKicker').textContent = `PARCOURS ${track.label}`;
    $('trackTitle').textContent = track.title;
    $('trackDescription').textContent = track.description;
    $('trackCount').textContent = `${completedCount} / ${campaignLevels.length}`;
    $('prog').textContent = `${completedCount} / ${campaignLevels.length} niveaux terminés`;
    $('fill').style.width = `${fill}%`;
    $('trackFill').style.width = `${fill}%`;
    $('heroProgressBar').setAttribute('aria-valuenow', String(completedCount));
    $('trackProgress').setAttribute('aria-valuenow', String(completedCount));
    $('heroProgressBar').setAttribute('aria-valuemax', String(campaignLevels.length));
    $('trackProgress').setAttribute('aria-valuemax', String(campaignLevels.length));
    $('heroProgressBar').setAttribute('aria-label', `Progression du parcours ${track.label}`);
    $('trackProgress').setAttribute('aria-label', `Progression du parcours ${track.label}`);
    renderChapters(track);
}

renderTrackTabs();
renderTrack();

window.addEventListener('pageshow', () => {
    state = loadGameState();
    activeTrack = TRACKS[state.selectedTrack]?.available ? state.selectedTrack : 'logic';
    renderTrackTabs();
    renderTrack();
});
