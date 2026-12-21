// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

class MediaQuery extends EventTarget {
  constructor(public matches: boolean) {
    super();
  }

  change(matches: boolean): void {
    this.matches = matches;
    this.dispatchEvent(new Event("change"));
  }
}

const desktop = new MediaQuery(true);
const reducedMotion = new MediaQuery(false);
const hover = new MediaQuery(true);
const playing = new Set<HTMLMediaElement>();
const cleanups: (() => void)[] = [];

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  desktop.matches = true;
  reducedMotion.matches = false;
  playing.clear();
  vi.spyOn(Math, "random").mockReturnValue(0);
  window.gildrbHydrated = true;
  document.body.innerHTML = `
    <div data-portfolio>
      <div data-rows>
        <a href="/video" data-selected>Video</a>
        <a href="/archive">Archive</a>
        <div data-slot></div>
      </div>
    </div>
    <div data-slot-frame></div>
    <div data-previews></div>
    <script id="preview-data" type="application/json"></script>
  `;
  const source = document.getElementById("preview-data");
  if (!source) throw new Error("Missing preview fixture");
  source.textContent = JSON.stringify([
    { $: "Video", href: "/video", poster: "/poster.webp", src: "/video.mp4" },
    {
      $: "Cycle",
      href: "/archive",
      highlights: Array.from({ length: 8 }, (_, index) => ({
        src: `/piece-${index}.webp`,
        srcset: null,
        fit: "Cover",
      })),
    },
  ]);
  vi.stubGlobal("matchMedia", (query: string) => {
    if (query.includes("min-width")) return desktop;
    if (query.includes("prefers-reduced-motion")) return reducedMotion;
    return hover;
  });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
    callback();
    return 1;
  });
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.hasAttribute("data-previews")
      ? new DOMRect(0, 400, 496, 400)
      : new DOMRect(0, 0, 496, 0);
  });
  vi.spyOn(HTMLImageElement.prototype, "decode").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    playing.add(this);
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    playing.delete(this);
  });
  const animations = Object.getOwnPropertyDescriptor(Element.prototype, "getAnimations");
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
  cleanups.push(() => {
    if (animations) Object.defineProperty(Element.prototype, "getAnimations", animations);
    else Reflect.deleteProperty(Element.prototype, "getAnimations");
  });
  const Observer = MutationObserver;
  vi.stubGlobal(
    "MutationObserver",
    class extends Observer {
      override observe(target: Node, options?: MutationObserverInit) {
        super.observe(target, options);
        cleanups.push(() => this.disconnect());
      }
    },
  );
  for (const target of [desktop, reducedMotion, hover, document, window]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation(
      (
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
      ) => {
        if (listener === null) return;
        add(type, listener, options);
        cleanups.push(() => target.removeEventListener(type, listener, options));
      },
    );
  }
});

afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete window.gildrbHydrated;
  document.body.replaceChildren();
});

async function start(): Promise<HTMLVideoElement> {
  // Module loading captures matchMedia; every test supplies fresh browser policy first.
  const { enablePreview } = await import("./preview.ts");
  enablePreview();
  await vi.advanceTimersByTimeAsync(0);
  const video = document.querySelector("video");
  if (!video) throw new Error("Preview video did not load");
  return video;
}

function select(href: string | null): void {
  for (const link of document.querySelectorAll("a[href]")) {
    link.toggleAttribute("data-selected", link.getAttribute("href") === href);
  }
  document.querySelector("[data-rows]")?.dispatchEvent(new Event("pointerleave"));
}

test("desktop preview pauses immediately on phone resize without a transition event", async () => {
  const video = await start();
  expect(playing.has(video)).toBe(true);
  desktop.change(false);
  expect(playing.has(video)).toBe(false);
  expect(document.querySelector("[data-previews]")?.hasAttribute("data-shown")).toBe(false);
  desktop.change(true);
  expect(playing.has(video)).toBe(true);
});

test("video follows live reduced motion and document visibility without changing selection", async () => {
  const video = await start();
  reducedMotion.change(true);
  expect(playing.has(video)).toBe(false);
  reducedMotion.change(false);
  expect(playing.has(video)).toBe(true);
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(playing.has(video)).toBe(false);
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(playing.has(video)).toBe(true);
});

test("visible preview keeps playing through linger and fade, then pauses", async () => {
  const video = await start();
  const area = document.querySelector("[data-previews]");
  if (!area) throw new Error("Missing preview frame");
  let fading = true;
  Object.defineProperty(area, "getAnimations", { value: () => (fading ? [{}] : []) });
  select(null);
  await vi.advanceTimersByTimeAsync(239);
  expect(playing.has(video)).toBe(true);
  expect(area.hasAttribute("data-shown")).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(area.hasAttribute("data-shown")).toBe(false);
  expect(playing.has(video)).toBe(true);
  fading = false;
  area.dispatchEvent(new Event("transitionend"));
  expect(playing.has(video)).toBe(false);
});

test("archive swaps stop while reduced, hidden or narrow and resume only when eligible", async () => {
  await start();
  select("/archive");
  await vi.advanceTimersByTimeAsync(450);
  const grid = document.querySelector("[data-current] > div");
  if (!grid) throw new Error("Missing archive wall");
  const firstSwap = grid.innerHTML;
  reducedMotion.change(true);
  await vi.advanceTimersByTimeAsync(900);
  expect(grid.innerHTML).toBe(firstSwap);
  reducedMotion.change(false);
  await vi.advanceTimersByTimeAsync(450);
  expect(grid.innerHTML).not.toBe(firstSwap);
  const secondSwap = grid.innerHTML;
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(900);
  expect(grid.innerHTML).toBe(secondSwap);
  desktop.change(false);
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(900);
  expect(grid.innerHTML).toBe(secondSwap);
});

test("a poster completing after phone resize cannot start its hidden video", async () => {
  const poster = Promise.withResolvers<void>();
  vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(function (
    this: HTMLImageElement,
  ) {
    return this.src.endsWith("poster.webp") ? poster.promise : Promise.resolve();
  });
  // Module loading captures matchMedia; import only after installing this test's browser policy.
  const { enablePreview } = await import("./preview.ts");
  enablePreview();
  desktop.change(false);
  poster.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(document.querySelector("video")).not.toBeNull();
  expect(playing.size).toBe(0);
  expect(document.querySelector("[data-previews]")?.hasAttribute("data-shown")).toBe(false);
});

test("an earlier rejected play cannot pause a newer visible request", async () => {
  const attempts: { resolve: () => void; reject: (reason: Error) => void }[] = [];
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    playing.add(this);
    const attempt = Promise.withResolvers<void>();
    attempts.push(attempt);
    return attempt.promise;
  });
  const video = await start();
  reducedMotion.change(true);
  reducedMotion.change(false);
  const first = attempts[0];
  const second = attempts[1];
  if (!first || !second) throw new Error("Expected interrupted and resumed playback");
  first.reject(new Error("Interrupted playback"));
  second.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(playing.has(video)).toBe(true);
});

test("a late successful play cannot restart a phone-hidden preview", async () => {
  const attempt = Promise.withResolvers<void>();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    return attempt.promise.then(() => {
      playing.add(this);
    });
  });
  const video = await start();
  desktop.change(false);
  attempt.resolve();
  await vi.advanceTimersByTimeAsync(0);
  expect(playing.has(video)).toBe(false);
});

test("a preview without a closing transition pauses after linger", async () => {
  const video = await start();
  select(null);
  await vi.advanceTimersByTimeAsync(240);
  expect(playing.has(video)).toBe(false);
});

test("a running archive stops immediately on phone resize and resumes on desktop", async () => {
  await start();
  select("/archive");
  const grid = document.querySelector("[data-current] > div");
  if (!grid) throw new Error("Missing archive wall");
  const still = grid.innerHTML;
  desktop.change(false);
  await vi.advanceTimersByTimeAsync(900);
  expect(grid.innerHTML).toBe(still);
  desktop.change(true);
  await vi.advanceTimersByTimeAsync(450);
  expect(grid.innerHTML).not.toBe(still);
});

test("refused preview playback retries only after eligibility changes", async () => {
  const play = vi
    .spyOn(HTMLMediaElement.prototype, "play")
    .mockRejectedValue(new Error("NotAllowed"));
  const video = await start();
  expect(play).toHaveBeenCalledTimes(1);
  // Happy DOM's HTMLVideoElement has no poster reflection; the native playback input is its property.
  expect(video.poster).toBe("/poster.webp");
  expect(playing.has(video)).toBe(false);
  expect(video.closest("[data-previews]")?.hasAttribute("data-shown")).toBe(true);
  select("/video");
  document.querySelector("[data-previews]")?.dispatchEvent(new Event("transitionend"));
  await vi.advanceTimersByTimeAsync(0);
  expect(play).toHaveBeenCalledTimes(1);
  reducedMotion.change(true);
  reducedMotion.change(false);
  await vi.advanceTimersByTimeAsync(0);
  expect(play).toHaveBeenCalledTimes(2);
});

test("pagehide suspends video and archive until pageshow even without visibilitychange", async () => {
  const video = await start();
  window.dispatchEvent(new Event("pagehide"));
  expect(playing.has(video)).toBe(false);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(playing.has(video)).toBe(false);
  window.dispatchEvent(new Event("pageshow"));
  expect(playing.has(video)).toBe(true);

  select("/archive");
  const grid = document.querySelector("[data-current] > div");
  if (!grid) throw new Error("Missing archive wall");
  const still = grid.innerHTML;
  window.dispatchEvent(new Event("pagehide"));
  await vi.advanceTimersByTimeAsync(900);
  expect(grid.innerHTML).toBe(still);
  window.dispatchEvent(new Event("pageshow"));
  await vi.advanceTimersByTimeAsync(450);
  expect(grid.innerHTML).not.toBe(still);
});
