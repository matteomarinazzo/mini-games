import * as audio from '../../../../js/utils/audio.js';

const { startFunfairMusic, toggleFunfairMusic, toggleSound, getMusicEnabled, getSoundEnabled } = audio;

export function initAudioControls() {
  const musicBtn = document.getElementById('musicToggle');
  const soundBtn = document.getElementById('soundToggle');

  if (musicBtn && soundBtn) {
    const refreshAudio = () => {
      const music = getMusicEnabled();
      const sound = getSoundEnabled();
      musicBtn.classList.toggle('active', music);
      soundBtn.classList.toggle('active', sound);
      musicBtn.setAttribute('aria-pressed', String(music));
      soundBtn.setAttribute('aria-pressed', String(sound));
    };

    const switchMusic = () => {
      toggleFunfairMusic();
      refreshAudio();
    };

    const switchSound = () => {
      toggleSound();
      refreshAudio();
    };

    musicBtn.addEventListener('click', switchMusic);
    soundBtn.addEventListener('click', switchSound);

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'm') switchMusic();
      else if (key === 's') switchSound();
    });

    refreshAudio();
  }

  let musicStarted = false;
  const startInitialMusic = () => {
    if (!musicStarted) {
      musicStarted = true;
      startFunfairMusic();
      document.removeEventListener('mousedown', startInitialMusic);
      document.removeEventListener('keydown', startInitialMusic);
      document.removeEventListener('touchstart', startInitialMusic);
    }
  };
  document.addEventListener('mousedown', startInitialMusic);
  document.addEventListener('keydown', startInitialMusic);
  document.addEventListener('touchstart', startInitialMusic);
}
