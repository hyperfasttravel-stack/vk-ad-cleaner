(() => {
  const audios = new Set();
  const gains = new Set();
  let vol = 0.8;

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    audios.add(this);
    this.volume = vol;
    return origPlay.apply(this, args);
  };

  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (Ctx) {
    const origGain = Ctx.prototype.createGain;
    Ctx.prototype.createGain = function (...args) {
      const g = origGain.apply(this, args);
      gains.add(g);
      try { g.gain.value = vol; } catch (e) {}
      return g;
    };
  }

  window.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== 'VK_SET_VOL') return;
    vol = e.data.vol;
    if (window.ap && typeof window.ap.setVolume === 'function') {
      window.ap.setVolume(vol);
    }
    audios.forEach((a) => { a.volume = vol; });
    gains.forEach((g) => { try { g.gain.value = vol; } catch (err) {} });
  });
})();
