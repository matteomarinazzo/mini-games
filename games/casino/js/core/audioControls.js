import {
  getMusicEnabled,
  getSoundEnabled,
  toggleSound,
  toggleCasinoMusic,
} from '../../../../js/utils/audio.js';

export function initAudioControls() {
  const musicBtn = document.getElementById('musicToggle');
  const soundBtn = document.getElementById('soundToggle');
  if (!musicBtn || !soundBtn) return;

  const refresh = () => {
    const music = getMusicEnabled();
    const sound = getSoundEnabled();
    musicBtn.classList.toggle('active', music);
    soundBtn.classList.toggle('active', sound);
    musicBtn.setAttribute('aria-pressed', String(music));
    soundBtn.setAttribute('aria-pressed', String(sound));
  };

  const switchMusic = () => {
    toggleCasinoMusic();
    refresh();
  };

  const switchSound = () => {
    toggleSound();
    refresh();
  };

  musicBtn.addEventListener('click', switchMusic);
  soundBtn.addEventListener('click', switchSound);

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'm') switchMusic();
    else if (key === 's') switchSound();
  });

  refresh();
}
