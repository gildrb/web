import { afterEach, expect, test, vi } from "vite-plus/test";
import { autoplayVideos } from "./video.ts";

// Browser boundary only: real lifecycle handlers run against controllable media promises.
function recording() {
  class Video {
    paused = true;
    requests: PromiseWithResolvers<void>[] = [];
    play = vi.fn(() => {
      const request = Promise.withResolvers<void>();
      this.requests.push(request);
      this.paused = false;
      return request.promise;
    });
    pause = vi.fn(() => {
      this.paused = true;
    });
  }
  const video = new Video();
  const dataset: { morph?: string } = {};
  const root = Object.assign(new EventTarget(), { dataset });
  const motion = Object.assign(new EventTarget(), { matches: false });
  const lifecycle = new EventTarget();
  const page = Object.assign(new EventTarget(), {
    hidden: false,
    documentElement: root,
    querySelectorAll: () => [video],
  });
  const intersect = vi.fn<(ratio: number, isIntersecting?: boolean) => void>();
  class Observer {
    constructor(
      callback: (
        entries: { target: Video; isIntersecting: boolean; intersectionRatio: number }[],
      ) => void,
    ) {
      intersect.mockImplementation((ratio, isIntersecting = ratio > 0) => {
        callback([{ target: video, isIntersecting, intersectionRatio: ratio }]);
      });
    }
    observe = vi.fn();
  }
  vi.stubGlobal("document", page);
  vi.stubGlobal("matchMedia", () => motion);
  vi.stubGlobal("addEventListener", lifecycle.addEventListener.bind(lifecycle));
  vi.stubGlobal("HTMLVideoElement", Video);
  vi.stubGlobal("IntersectionObserver", Observer);
  autoplayVideos();
  return { video, root, motion, page, lifecycle, intersect };
}

afterEach(() => vi.unstubAllGlobals());

test("recordings require at least half visibility, including the initial observation", () => {
  const { video, intersect } = recording();
  intersect(0.49);
  expect(video.play).not.toHaveBeenCalled();
  intersect(0.5);
  expect(video.paused).toBe(false);
  intersect(0.49);
  expect(video.paused).toBe(true);
  intersect(0.8, false);
  expect(video.paused).toBe(true);
});

test("hidden pages pause recordings and restore only eligible playback", () => {
  const { video, page, intersect } = recording();
  intersect(0.8);
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(video.paused).toBe(true);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(video.paused).toBe(false);
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  intersect(0.2);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(video.paused).toBe(true);
});

test("live reduced motion pauses immediately and disabling it restores eligible playback", () => {
  const { video, motion, intersect } = recording();
  intersect(0.8);
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  expect(video.paused).toBe(true);
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  expect(video.paused).toBe(false);
});

test("an older play rejection cannot pause newer playback", async () => {
  const { video, intersect } = recording();
  intersect(0.8);
  const first = video.requests[0];
  if (!first) throw new Error("Missing initial playback request");
  intersect(0.2);
  intersect(0.8);
  first.reject(new Error("Interrupted by pause"));
  await Promise.resolve();
  expect(video.paused).toBe(false);
});

test("a delayed play completion cannot restart hidden playback", async () => {
  const { video, page, intersect } = recording();
  intersect(0.8);
  const first = video.requests[0];
  if (!first) throw new Error("Missing initial playback request");
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  video.paused = false;
  first.resolve();
  await Promise.resolve();
  expect(video.paused).toBe(true);
});

test("refused autoplay stays paused without retrying unchanged eligibility", async () => {
  const { video, intersect } = recording();
  intersect(0.8);
  const first = video.requests[0];
  if (!first) throw new Error("Missing initial playback request");
  video.paused = true;
  first.reject(new Error("Autoplay unavailable"));
  await Promise.resolve();
  intersect(0.9);
  expect(video.paused).toBe(true);
  expect(video.play).toHaveBeenCalledTimes(1);
});

test("a visible recording starts once its navigation morph finishes", () => {
  const { video, root, intersect } = recording();
  root.dataset.morph = "running";
  intersect(0.8);
  intersect(0.9);
  expect(video.play).not.toHaveBeenCalled();
  delete root.dataset.morph;
  root.dispatchEvent(new Event("morphdone"));
  expect(video.paused).toBe(false);
  expect(video.play).toHaveBeenCalledTimes(1);
});

test("morph completion uses current visibility and reduced-motion preferences", () => {
  const { video, root, motion, intersect } = recording();
  root.dataset.morph = "running";
  intersect(0.8);
  expect(video.play).not.toHaveBeenCalled();
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  delete root.dataset.morph;
  root.dispatchEvent(new Event("morphdone"));
  expect(video.play).not.toHaveBeenCalled();
  motion.matches = false;
  motion.dispatchEvent(new Event("change"));
  expect(video.paused).toBe(false);
  root.dispatchEvent(new Event("morphdone"));
  expect(video.play).toHaveBeenCalledTimes(1);
});

test("visibility changes during a morph pause immediately and completion stays offscreen", () => {
  const { video, root, page, intersect } = recording();
  intersect(0.8);
  root.dataset.morph = "running";
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(video.paused).toBe(true);
  intersect(0.2);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  delete root.dataset.morph;
  root.dispatchEvent(new Event("morphdone"));
  expect(video.paused).toBe(true);
  expect(video.play).toHaveBeenCalledTimes(1);
});

test("pagehide pauses without a visibility event and blocks late play completion", async () => {
  const { video, lifecycle, intersect } = recording();
  intersect(0.8);
  const first = video.requests[0];
  if (!first) throw new Error("Missing initial playback request");
  lifecycle.dispatchEvent(new Event("pagehide"));
  expect(video.paused).toBe(true);
  video.paused = false;
  first.resolve();
  await Promise.resolve();
  expect(video.paused).toBe(true);
  lifecycle.dispatchEvent(new Event("pageshow"));
  expect(video.paused).toBe(false);
});

test("pageshow reconciles browser-paused media even without a hidden callback", () => {
  const { video, lifecycle, intersect, motion } = recording();
  intersect(0.8);
  video.paused = true;
  lifecycle.dispatchEvent(new Event("pageshow"));
  expect(video.paused).toBe(false);
  expect(video.play).toHaveBeenCalledTimes(2);
  lifecycle.dispatchEvent(new Event("pagehide"));
  motion.matches = true;
  lifecycle.dispatchEvent(new Event("pageshow"));
  expect(video.paused).toBe(true);
  expect(video.play).toHaveBeenCalledTimes(2);
});
