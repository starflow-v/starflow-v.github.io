/* Optional recordings. Pending slots stay visible without requesting missing media. */
(async () => {
  const slots = [...document.querySelectorAll('[data-media-slot]')];
  if (!slots.length) return;
  try {
    const response = await fetch('assets/flappy-media.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Media manifest: ${response.status}`);
    const manifest = await response.json();
    for (const slot of slots) {
      const entry = manifest.slots[slot.dataset.mediaSlot];
      if (entry?.status !== 'ready' || !entry.src) continue;
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', entry.title);
      for (const [src, type] of [[entry.webm, 'video/webm'], [entry.src, 'video/mp4']]) {
        if (!src) continue;
        const source = document.createElement('source');
        source.src = src;
        source.type = type;
        video.append(source);
      }
      if (entry.poster) video.poster = entry.poster;
      // If a supplied recording is unavailable, retain the useful placeholder.
      video.addEventListener('loadedmetadata', () => {
        slot.classList.add('media-slot-ready');
        slot.querySelector('.media-slot-placeholder').hidden = true;
        const card = slot.closest('.flappy-replay');
        if (card) {
          card.querySelector('.replay-bottom > span').textContent = 'FULL EPISODE';
          card.querySelector('.replay-description').textContent = entry.description;
        }
      }, { once: true });
      video.addEventListener('error', () => {
        video.remove();
        slot.classList.remove('media-slot-ready');
        slot.querySelector('.media-slot-placeholder').hidden = false;
      });
      slot.append(video);
      new IntersectionObserver(([view]) => {
        if (!view.isIntersecting) video.pause();
      }, { threshold: 0.05 }).observe(video);
    }
  } catch (error) {
    console.warn('Flappy Bird recordings are not available yet.', error);
  }
})();
