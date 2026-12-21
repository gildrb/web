// Case-study recordings (`Video` in `views/article.ts`) play only while at least half on screen, and
// never when reduced motion is asked for: otherwise their poster stands still. A loop playing out
// of view only costs battery.

export function autoplayVideos() {
  const videos = document.querySelectorAll<HTMLVideoElement>("video[data-autoplay]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const onScreen = new Set<HTMLVideoElement>();
  const requested = new Set<HTMLVideoElement>();
  let pageActive = true;

  function shouldPlay(video: HTMLVideoElement) {
    return (
      onScreen.has(video) &&
      pageActive &&
      !document.hidden &&
      !reducedMotion.matches &&
      root.dataset.morph === undefined
    );
  }

  function update(video: HTMLVideoElement) {
    if (!shouldPlay(video)) {
      requested.delete(video);
      video.pause();
      return;
    }
    if (requested.has(video)) return;
    requested.add(video);
    // A result may outlive its request: only today's playback policy can pause it.
    // Refused autoplay keeps its poster until eligibility changes or the page returns.
    const settled = () => {
      if (!shouldPlay(video)) video.pause();
    };
    void video.play().then(settled, settled);
  }

  const updateAll = () => {
    for (const video of videos) update(video);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!(target instanceof HTMLVideoElement)) continue;
        if (isIntersecting && intersectionRatio >= 0.5) onScreen.add(target);
        else onScreen.delete(target);
        update(target);
      }
    },
    { threshold: 0.5 },
  );
  for (const video of videos) observer.observe(video);
  // One shared listener, not one queued callback per intersection during a morph.
  root.addEventListener("morphdone", updateAll);
  reducedMotion.addEventListener("change", updateAll);
  document.addEventListener("visibilitychange", updateAll);
  addEventListener("pagehide", () => {
    pageActive = false;
    updateAll();
  });
  addEventListener("pageshow", () => {
    pageActive = true;
    // A restored page can retain intent even though the browser stopped its media.
    requested.clear();
    updateAll();
  });
}
