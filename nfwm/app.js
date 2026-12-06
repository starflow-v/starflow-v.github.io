(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let dialogOpen = false;
  const menuButton = document.querySelector('.menu-button');
  const navLinks = document.querySelector('.nav-links');
  menuButton?.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  navLinks?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open navigation');
  }));

  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.08, rootMargin: '0px 0px 40px 0px' });
    reveals.forEach(el => observer.observe(el));
  } else reveals.forEach(el => el.classList.add('visible'));

  const autoplayVideos = [...document.querySelectorAll('.autoplay-video')];
  const visibleVideos = new Set();
  function syncAutoplay() {
    autoplayVideos.forEach(video => {
      if (visibleVideos.has(video) && !reducedMotion.matches && !document.hidden && !dialogOpen) {
        video.play().catch(() => {});
      } else video.pause();
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.isIntersecting ? visibleVideos.add(entry.target) : visibleVideos.delete(entry.target));
      syncAutoplay();
    }, { threshold: 0.15 });
    autoplayVideos.forEach(video => observer.observe(video));
  } else {
    autoplayVideos.forEach(video => visibleVideos.add(video));
    syncAutoplay();
  }

  // A single composited stream keeps the LIBERO motion panels on one clock.
  const liberoVideo = document.getElementById('libero-video');
  const liberoPlay = document.getElementById('libero-play');
  const liberoProgress = document.getElementById('libero-progress');
  const liberoTime = document.getElementById('libero-time');
  const liberoExpand = document.getElementById('libero-expand');
  let liberoVisible = false;
  let liberoWantsPlay = !reducedMotion.matches;
  function syncLibero() {
    if (liberoWantsPlay && liberoVisible && !document.hidden && !dialogOpen) liberoVideo.play().catch(() => {});
    else liberoVideo.pause();
  }
  function updateLibero() {
    const duration = Number.isFinite(liberoVideo.duration) ? liberoVideo.duration : 8;
    liberoProgress.max = String(duration);
    liberoProgress.value = String(liberoVideo.currentTime);
    liberoTime.textContent = `${formatTime(liberoVideo.currentTime)} / ${formatTime(duration)}`;
    liberoPlay.textContent = liberoVideo.paused ? '▶ PLAY' : 'Ⅱ PAUSE';
    liberoPlay.setAttribute('aria-label', `${liberoVideo.paused ? 'Play' : 'Pause'} synchronized LIBERO comparison`);
  }
  liberoPlay.addEventListener('click', () => { liberoWantsPlay = liberoVideo.paused; syncLibero(); });
  liberoProgress.addEventListener('input', () => {
    if (liberoVideo.readyState >= 1) liberoVideo.currentTime = Number(liberoProgress.value);
  });
  ['loadedmetadata', 'timeupdate', 'play', 'pause', 'seeked'].forEach(event => liberoVideo.addEventListener(event, updateLibero));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      liberoVisible = entries[0].isIntersecting;
      syncLibero();
    }, { threshold: 0.12 }).observe(document.getElementById('libero-showcase'));
  } else { liberoVisible = true; syncLibero(); }

  const capturedStages = [
    { start: 0, short: '01', name: 'EXPLORE', label: 'CEM ITERATION 01 / 30' },
    { start: 2, short: '08', name: 'ELITES', label: 'CEM ITERATION 08 / 30' },
    { start: 4, short: '20', name: 'REFINE', label: 'CEM ITERATION 20 / 30' },
    { start: 6, short: '30', name: 'FINAL', label: 'CEM ITERATION 30 / 30' },
    { start: 8, short: '→', name: 'ACTION', label: 'FINAL MEAN ACTION' },
    { start: 10, short: '▶', name: 'EXECUTE', label: 'SIMULATOR EXECUTION' },
  ];
  const planningTasks = {
    pusht: { title: 'PushT', sample: '05', duration: 12, stages: capturedStages,
      note: 'Colored routes show model predictions. Gray routes show earlier search iterations.' },
    tworoom: { title: 'TwoRoom', sample: '16', duration: 12, stages: capturedStages,
      note: 'Model-predicted routes pass through the doorway. The selected actions are then executed in the simulator.' },
    reacher: { title: 'Reacher', sample: '05', duration: 11,
      stages: [...capturedStages.slice(0, 4), { start: 8, short: '▶', name: 'EXECUTE', label: 'SIMULATOR EXECUTION' }],
      note: 'Candidate arms replay saved actions in the simulator. NFWM supplies their ranks and costs.' },
    cube: { title: 'Cube', sample: '02', duration: 12, stages: capturedStages,
      note: 'Routes track the decoded red cube. The execution carries and lowers it. The final release is outside this clip.' },
    teleport: { title: 'Teleport', sample: '39', duration: 14, stages: capturedStages,
      note: 'The two predicted futures share the selected actions. This example executes the upper branch.' },
  };
  const plannerVideo = document.getElementById('planner-video');
  const taskButtons = [...document.querySelectorAll('.task-button')];
  const stageControls = document.getElementById('stage-controls');
  const plannerLabel = document.getElementById('planner-task-label');
  const iterationLabel = document.getElementById('iteration-label');
  const plannerNote = document.getElementById('planner-note');
  const plannerPlay = document.getElementById('planner-play');
  const plannerExpand = document.getElementById('planner-expand');
  const progress = document.getElementById('planner-progress');
  const plannerTime = document.getElementById('planner-time');
  let taskKey = 'pusht';
  let plannerVisible = false;
  let plannerWantsPlay = !reducedMotion.matches;
  let pendingSeek = null;

  function formatTime(value) {
    const seconds = Math.floor(Number.isFinite(value) ? value : 0);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  function syncPlanner() {
    if (plannerWantsPlay && plannerVisible && !document.hidden && !dialogOpen) plannerVideo.play().catch(() => {});
    else plannerVideo.pause();
  }
  function updatePlanner() {
    const task = planningTasks[taskKey];
    const time = plannerVideo.currentTime;
    const index = task.stages.reduce((selected, stage, i) => time >= stage.start ? i : selected, 0);
    iterationLabel.textContent = task.stages[index].label;
    [...stageControls.children].forEach((button, i) => {
      button.classList.toggle('active', i === index);
      button.setAttribute('aria-pressed', String(i === index));
    });
    const duration = Number.isFinite(plannerVideo.duration) ? plannerVideo.duration : task.duration;
    progress.max = String(duration);
    progress.value = String(time);
    plannerTime.textContent = `${formatTime(time)} / ${formatTime(duration)}`;
    const playing = !plannerVideo.paused;
    plannerPlay.querySelector('.play-icon').textContent = playing ? 'Ⅱ' : '▶';
    plannerPlay.querySelector('.play-label').textContent = playing ? 'PAUSE' : 'PLAY';
    plannerPlay.setAttribute('aria-label', playing ? 'Pause planning replay' : 'Play planning replay');
  }
  function seekPlanner(time) {
    if (plannerVideo.readyState >= 1) plannerVideo.currentTime = time;
    else pendingSeek = time;
    updatePlanner();
  }
  function renderStages() {
    stageControls.replaceChildren();
    planningTasks[taskKey].stages.forEach(stage => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'stage-button';
      button.setAttribute('aria-label', `Jump to ${stage.label.toLowerCase()}`);
      const number = document.createElement('span');
      number.textContent = stage.short;
      button.append(number, document.createTextNode(stage.name));
      button.addEventListener('click', () => seekPlanner(stage.start + 0.02));
      stageControls.appendChild(button);
    });
    updatePlanner();
  }
  function setTask(key) {
    taskKey = key;
    const task = planningTasks[key];
    pendingSeek = 0;
    taskButtons.forEach(button => {
      const active = button.dataset.task === key;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    plannerLabel.textContent = `${task.title} / sample ${task.sample}`;
    plannerNote.textContent = task.note;
    plannerVideo.poster = `assets/images/tasks/${key}.jpg`;
    plannerVideo.setAttribute('aria-label', `${task.title} recorded CEM planning and simulator execution`);
    plannerVideo.style.setProperty('--player-aspect', key === 'teleport' ? '3 / 2' : '16 / 9');
    plannerExpand.dataset.video = `assets/videos/tasks/${key}.mp4`;
    plannerExpand.dataset.title = `${task.title} / CEM and execution`;
    plannerExpand.dataset.note = task.note;
    const sources = ['webm', 'mp4'].map(extension => {
      const source = document.createElement('source');
      source.src = `assets/videos/tasks/${key}.${extension}`;
      source.type = `video/${extension}`;
      return source;
    });
    plannerVideo.replaceChildren(...sources);
    plannerVideo.load();
    renderStages();
    syncPlanner();
  }
  taskButtons.forEach(button => button.addEventListener('click', () => setTask(button.dataset.task)));
  plannerPlay.addEventListener('click', () => {
    plannerWantsPlay = plannerVideo.paused;
    syncPlanner();
  });
  progress.addEventListener('input', () => seekPlanner(Number(progress.value)));
  plannerVideo.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) {
      plannerVideo.currentTime = pendingSeek;
      pendingSeek = null;
    }
    updatePlanner();
    syncPlanner();
  });
  ['timeupdate', 'play', 'pause', 'seeked'].forEach(event => plannerVideo.addEventListener(event, updatePlanner));
  renderStages();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      plannerVisible = entries[0].isIntersecting;
      syncPlanner();
    }, { threshold: 0.12 }).observe(plannerVideo);
  } else { plannerVisible = true; syncPlanner(); }

  const forecast = document.getElementById('boxing-forecast');
  const reference = document.getElementById('boxing-reference');
  const boxingPlay = document.getElementById('boxing-play');
  const speedButtons = [...document.querySelectorAll('.speed-button')];
  let boxingVisible = false;
  let boxingWantsPlay = !reducedMotion.matches;
  let frameCallback = null;
  function alignComparison() {
    // Both comparison clips run at 24 fps; correct offsets over half a frame.
    if (forecast.readyState >= 1 && reference.readyState >= 1 && Math.abs(reference.currentTime - forecast.currentTime) > 1 / 48) {
      reference.currentTime = forecast.currentTime;
    }
  }
  function syncBoxing() {
    if (boxingWantsPlay && boxingVisible && !document.hidden && !dialogOpen) {
      alignComparison();
      Promise.all([forecast.play(), reference.play()]).catch(() => {});
    } else { forecast.pause(); reference.pause(); }
  }
  function followFrame() {
    frameCallback = null;
    if (forecast.paused) return;
    alignComparison();
    if (forecast.requestVideoFrameCallback) frameCallback = forecast.requestVideoFrameCallback(followFrame);
  }
  forecast.addEventListener('play', () => {
    boxingPlay.textContent = 'Ⅱ PAUSE BOTH';
    boxingPlay.setAttribute('aria-label', 'Pause synchronized Boxing comparison');
    if (forecast.requestVideoFrameCallback && frameCallback === null) frameCallback = forecast.requestVideoFrameCallback(followFrame);
  });
  forecast.addEventListener('pause', () => {
    boxingPlay.textContent = '▶ PLAY BOTH';
    boxingPlay.setAttribute('aria-label', 'Play synchronized Boxing comparison');
    if (frameCallback !== null && forecast.cancelVideoFrameCallback) forecast.cancelVideoFrameCallback(frameCallback);
    frameCallback = null;
  });
  forecast.addEventListener('timeupdate', alignComparison);
  boxingPlay.addEventListener('click', () => { boxingWantsPlay = forecast.paused; syncBoxing(); });
  speedButtons.forEach(button => button.addEventListener('click', () => {
    const rate = Number(button.dataset.speed);
    forecast.playbackRate = reference.playbackRate = rate;
    speedButtons.forEach(other => {
      const active = other === button;
      other.classList.toggle('active', active);
      other.setAttribute('aria-pressed', String(active));
    });
    alignComparison();
  }));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      boxingVisible = entries[0].isIntersecting;
      syncBoxing();
    }, { threshold: 0.12 }).observe(document.getElementById('boxing-comparison'));
  } else { boxingVisible = true; syncBoxing(); }

  const dialog = document.getElementById('video-dialog');
  const dialogVideo = document.getElementById('dialog-video');
  const dialogTitle = document.getElementById('dialog-title');
  const dialogNote = document.getElementById('dialog-note');
  let opener = null;
  document.querySelectorAll('button.replay-card, .media-open').forEach(button => button.addEventListener('click', () => {
    opener = button;
    const start = button === plannerExpand ? plannerVideo.currentTime : button === liberoExpand ? liberoVideo.currentTime : 0;
    dialogTitle.textContent = button.dataset.title;
    dialogNote.textContent = button.dataset.note;
    dialogVideo.loop = button.dataset.loop !== 'false';
    dialogVideo.onloadedmetadata = () => { dialogVideo.currentTime = start; };
    dialogVideo.src = dialogVideo.canPlayType('video/webm; codecs="vp8"') ? button.dataset.video.replace(/\.mp4$/, '.webm') : button.dataset.video;
    dialogOpen = true;
    syncAutoplay(); syncPlanner(); syncBoxing(); syncLibero();
    dialog.showModal();
    document.body.classList.add('dialog-open');
    dialogVideo.play().catch(() => {});
  }));
  document.getElementById('dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    dialogVideo.pause();
    dialogVideo.onloadedmetadata = null;
    dialogVideo.removeAttribute('src');
    dialogVideo.load();
    document.body.classList.remove('dialog-open');
    dialogOpen = false;
    syncAutoplay(); syncPlanner(); syncBoxing(); syncLibero();
    opener?.focus();
  });
  document.addEventListener('visibilitychange', () => { syncAutoplay(); syncPlanner(); syncBoxing(); syncLibero(); });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) { plannerWantsPlay = false; boxingWantsPlay = false; liberoWantsPlay = false; }
    syncAutoplay(); syncPlanner(); syncBoxing(); syncLibero();
  });
})();
