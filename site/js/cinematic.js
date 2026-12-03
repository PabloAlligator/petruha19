(() => {
  'use strict';
  const hero = document.querySelector('[data-cinematic]');
  if (!hero) return;
  const video = hero.querySelector('video');
  const button = hero.querySelector('[data-cinematic-toggle]');
  const progress = hero.querySelector('.cinematic-progress span');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let loaded = false, wantsPlay = false, visible = true, failed = false;
  let sourceIndex = 0;
  const sources = [video.dataset.webm, video.dataset.mp4].filter(Boolean);
  video.muted = true;
  button.hidden = false;
  const label = (text) => { button.textContent = text; };
  const showPoster = () => { hero.classList.remove('is-video-visible'); };
  const stop = () => { wantsPlay = false; video.pause(); };
  const fail = () => {
    if (!loaded || failed) return;
    if (++sourceIndex < sources.length) {
      showPoster(); video.src = sources[sourceIndex];
      if (wantsPlay && visible && !document.hidden) play();
      return;
    }
    failed = true; stop(); showPoster(); button.hidden = true;
  };
  const play = async () => {
    if (failed || !visible || document.hidden) return;
    wantsPlay = true;
    if (!loaded) {
      loaded = true;
      if (!video.canPlayType('video/webm; codecs="vp9"')) sourceIndex = 1;
      video.src = sources[sourceIndex] || sources[0];
    }
    try {
      if (video.ended) video.currentTime = 0;
      await video.play();
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (error.name === 'NotSupportedError') { fail(); return; }
      wantsPlay = false; label('Смотреть ролик'); showPoster();
    }
  };
  video.addEventListener('playing', () => {
    if (!wantsPlay || !visible || document.hidden) { video.pause(); return; }
    hero.classList.add('is-video-visible'); label('Пауза');
  });
  video.addEventListener('pause', () => { if (!video.ended) label('Продолжить'); });
  video.addEventListener('ended', () => { wantsPlay = false; showPoster(); label('Повторить ролик'); });
  video.addEventListener('error', fail);
  video.addEventListener('timeupdate', () => {
    if (Number.isFinite(video.duration) && video.duration > 0) progress.style.transform = `scaleX(${Math.min(1, video.currentTime / video.duration)})`;
  });
  button.addEventListener('click', () => {
    if (!video.paused || wantsPlay) { stop(); label('Продолжить'); }
    else play();
  });
  const suspend = () => { if (!video.paused || wantsPlay) { stop(); showPoster(); label('Продолжить'); } };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) suspend(); }, {threshold:0.15}).observe(hero.querySelector('.cinematic-stage'));
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  reduce.addEventListener?.('change', (event) => { if (event.matches) suspend(); });
  const slow = connection?.saveData || ['slow-2g','2g'].includes(connection?.effectiveType);
  if (!reduce.matches && !slow && !document.hidden) {
    // Give the static hero and critical page resources priority before video fetch.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { if (!reduce.matches && visible && !document.hidden) play(); }, {once:true});
    } else play();
  }
})();
