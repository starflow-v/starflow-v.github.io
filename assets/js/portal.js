(() => {
  const menu = document.querySelector(".mobile-nav");
  document.addEventListener("click", event => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest("a"))) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });

  const button = document.querySelector(".motion-control");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const visible = new Set();
  let enabled = !reduced.matches;
  function updateMotion() {
    const label = enabled ? "Pause animations" : "Play animations";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.classList.toggle("is-playing", enabled);
    for (const video of visible) {
      if (!enabled || document.hidden) {
        video.pause();
      } else if (video.paused) {
        video.play().catch(error => {
          if (error.name === "NotAllowedError" && video.id === "cover-motion" && enabled) {
            enabled = false;
            updateMotion();
          }
        });
      }
    }
  }
  const videos = document.querySelectorAll("main video");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else {
          visible.delete(entry.target);
          entry.target.pause();
        }
      }
      updateMotion();
    });
    videos.forEach(video => observer.observe(video));
  } else {
    videos.forEach(video => visible.add(video));
  }
  button.addEventListener("click", () => {
    enabled = !enabled;
    updateMotion();
  });
  reduced.addEventListener("change", () => {
    enabled = !reduced.matches;
    updateMotion();
  });
  document.addEventListener("visibilitychange", updateMotion);
  button.hidden = false;
  updateMotion();
})();
