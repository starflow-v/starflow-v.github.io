/* Recorded Flappy media and article navigation. No live inference. */
(() => {
  const video = document.getElementById('flappy-teaser-video');
  if (!video) return;
  const caption = document.getElementById('teaser-caption');
  const buttons = [...document.querySelectorAll('[data-teaser]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.getElementById('video-dialog');
  const clips = {
    overview: { name: 'nfwm-flappy-plan-view-2', title: 'NFWM planning teaser: gameplay and predicted observations under the current plan', loop: true,
      caption: 'Left: gameplay with candidate paths drawn using simulator physics. Right: NFWM predictions 5–40 frames ahead for the selected plan. Execute one action, observe, and replan.' },
    comparison: { name: 'nfwm-flappy-teaser', title: 'NFWM action consequences: predictions compared with actual outcomes', loop: true,
      caption: 'Three action sequences, one history: NFWM predictions above, actual outcomes below, followed by closed-loop play.' },
    episode: { name: 'episode', title: 'Complete Flappy Bird closed-loop planning recording', loop: false,
      caption: 'A complete Flappy Bird planning run, reaching 100 pipes. Overlaid candidate paths are drawn using simulator physics.' }
  };
  let visible = false, wantsPlay = !reduced.matches, contextPaused = false, switching = false;
  const fallback = document.createElement('p');
  fallback.className = 'teaser-fallback'; fallback.hidden = true;
  const fallbackLink = document.createElement('a');
  fallbackLink.textContent = 'Open the recording'; fallbackLink.href = 'assets/videos/flappy-bird/nfwm-flappy-plan-view-2.mp4';
  fallbackLink.target = '_blank'; fallbackLink.rel = 'noopener';
  fallback.append('Video could not load. ', fallbackLink);
  video.parentElement.after(fallback);
  function sync() {
    const permitted = wantsPlay && visible && !document.hidden && !dialog?.open && !switching;
    contextPaused = !permitted;
    if (permitted) video.play().catch(() => {});
    else video.pause();
  }
  video.addEventListener('pause', () => { if (!contextPaused && !switching) wantsPlay = false; });
  video.addEventListener('play', () => { wantsPlay = true; });
  video.addEventListener('ended', () => { wantsPlay = false; });
  video.addEventListener('error', () => { fallback.hidden = false; });
  video.addEventListener('loadedmetadata', () => { switching = false; fallback.hidden = true; sync(); });
  function select(key) {
    const clip = clips[key];
    if (!clip) return;
    switching = true; contextPaused = true; video.pause();
    video.parentElement.dataset.view = key;
    video.loop = clip.loop; video.poster = `assets/images/flappy-bird/${clip.name}.jpg`;
    video.setAttribute('aria-label', clip.title);
    video.replaceChildren(...(key === 'episode' ? ['webm', 'mp4'] : ['mp4', 'webm']).map(extension => {
      const source = document.createElement('source');
      source.src = `assets/videos/flappy-bird/${clip.name}.${extension}`;
      source.type = `video/${extension}`; return source;
    }));
    caption.textContent = clip.caption;
    fallbackLink.href = `assets/videos/flappy-bird/${clip.name}.mp4`;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.teaser === key)));
    wantsPlay = !reduced.matches; video.load();
  }
  buttons.forEach(button => {
    button.setAttribute('aria-controls', 'flappy-teaser-video');
    button.addEventListener('click', () => select(button.dataset.teaser));
  });
  video.parentElement.dataset.view = 'overview';
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting; sync();
  }, { threshold: .15 }).observe(video);
  else { visible = true; sync(); }
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { if (reduced.matches) wantsPlay = false; sync(); });
  if (dialog) new MutationObserver(sync).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  if ('IntersectionObserver' in window) {
    const manual = new IntersectionObserver(entries => entries.forEach(entry => { if (!entry.isIntersecting) entry.target.pause(); }), { threshold: .05 });
    document.querySelectorAll('.media-slot-ready video').forEach(element => manual.observe(element));
  }

  const links = [...document.querySelectorAll('.article-toc a[href^="#"]')];
  const targets = links.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
  const progress = document.createElement('div'); progress.className = 'reading-progress'; progress.setAttribute('aria-hidden', 'true');
  document.querySelector('.site-header').append(progress);
  let queued = false;
  function updateReading() {
    queued = false;
    const total = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${total > 0 ? Math.min(1, Math.max(0, scrollY / total)) : 0})`;
    let active = targets[0];
    targets.forEach(target => { if (target.getBoundingClientRect().top <= 170) active = target; });
    links.forEach(link => {
      if (active && link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(updateReading); } }, { passive: true });
  addEventListener('resize', updateReading); updateReading();
})();
