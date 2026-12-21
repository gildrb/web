// @vitest-environment happy-dom
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { morphScript } from "./morph.ts";
import { morphSettled } from "./settle.ts";

const key = "gildrb:morph";
const bounds = new DOMRect(12, 40, 200, 32);
const homepage = `<div data-portfolio><a href="/demo"><span data-morph="row">Demo</span></a></div>`;
const project = `<h1 data-morph="page">Demo</h1>`;

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(bounds);
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue(
    Object.assign([bounds], { item: (index: number) => (index === 0 ? bounds : null) }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function pageAt(path: string, html: string, wide = false) {
  const page = document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  Object.defineProperties(page.documentElement, {
    clientWidth: { value: wide ? 1024 : 390 },
    clientHeight: { value: 844 },
  });
  const events = new EventTarget();
  const reduced = Object.assign(new EventTarget(), { matches: false });
  runInNewContext(morphScript, {
    document: page,
    location: new URL(path, "https://example.test"),
    sessionStorage,
    matchMedia: (query: string) =>
      query.includes("prefers-reduced-motion") ? reduced : { matches: wide },
    addEventListener: events.addEventListener.bind(events),
    innerWidth: wide ? 1024 : 390,
    innerHeight: 844,
    Element,
    HTMLElement,
    HTMLAnchorElement,
    HTMLImageElement,
    CustomEvent,
    URL,
    Date,
    window: { setTimeout, clearTimeout },
  });
  return {
    page,
    reduced,
    dispatch: (type: string, properties: object = {}) =>
      events.dispatchEvent(Object.assign(new Event(type), properties)),
  };
}

function transition() {
  const { promise, resolve } = Promise.withResolvers<void>();
  return { finished: promise, complete: resolve, skipTransition: vi.fn() };
}

function note(to: string, projectPath: string | null = null, image = false) {
  sessionStorage.setItem(
    key,
    JSON.stringify({ to, at: Date.now(), from: bounds, image, project: projectPath }),
  );
}

function element(page: Document, selector: string): HTMLElement {
  const found = page.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Missing fixture element: ${selector}`);
  return found;
}

function settling(page: Document) {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("document", page);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  const pending = morphSettled();
  frames.shift()?.(0);
  return pending;
}

test("history navigation names its homepage row without borrowing another preview", () => {
  const { page, dispatch } = pageAt(
    "/",
    `${homepage}<div data-previews data-shown><div data-morph-image="/other" data-current></div></div>`,
  );
  page.documentElement.scrollTop = 320;
  const trip = transition();
  dispatch("pageswap", {
    viewTransition: trip,
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(element(page, "[data-morph=row]").style.viewTransitionName).toBe("page-title");
  expect(element(page, "[data-morph-image]").style.viewTransitionName).toBe("");
  expect(trip.skipTransition).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(`${key}:list`)).toBe("320");
  dispatch("pagehide");
  expect(element(page, "[data-morph=row]").style.viewTransitionName).toBe("");
  // Hiding the outgoing document must not cancel the next document's transition.
  expect(trip.skipTransition).not.toHaveBeenCalled();
  const returned = pageAt("/", homepage);
  note("/", "/demo");
  returned.dispatch("pagereveal", { viewTransition: transition() });
  expect(returned.page.documentElement.scrollTop).toBe(320);
});

test("the preview belonging to the normalized destination travels", () => {
  const { page, dispatch } = pageAt(
    "/",
    `${homepage}<div data-previews data-shown><div data-morph-image="/demo/" data-current></div></div>`,
  );
  dispatch("pageswap", {
    viewTransition: transition(),
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(element(page, "[data-morph-image]").style.viewTransitionName).toBe("page-image");
});

test("unavailable handoff storage skips before naming outgoing snapshots", () => {
  vi.stubGlobal("sessionStorage", {
    setItem: () => {
      throw new DOMException("Storage blocked", "SecurityError");
    },
  });
  const { page, dispatch } = pageAt("/", homepage);
  const trip = transition();
  dispatch("pageswap", {
    viewTransition: trip,
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(trip.skipTransition).toHaveBeenCalledOnce();
  expect(element(page, "[data-morph=row]").style.viewTransitionName).toBe("");
});

test("a live lead demo travels as one surface rather than its decorative image", async () => {
  const { page, dispatch } = pageAt(
    "/demo",
    `${project}<figure data-lead><div id="demo"><img id="wallpaper" src="/wallpaper.webp"></div><figcaption>Demo</figcaption></figure>`,
  );
  note("/demo", null, true);
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(element(page, "#demo").style.viewTransitionName).toBe("page-image");
  expect(element(page, "#wallpaper").style.viewTransitionName).toBe("");
  trip.complete();
  await trip.finished;
  expect(element(page, "#demo").style.viewTransitionName).toBe("");
});

test("pagehide releases deferred startup and stale completion cannot clear a restored trip", async () => {
  const { page, dispatch } = pageAt("/demo", project);
  const first = transition();
  note("/demo");
  dispatch("pagereveal", { viewTransition: first });
  const pending = settling(page);
  dispatch("pagehide");
  await pending;
  expect(page.documentElement.dataset.morph).toBeUndefined();

  const restored = transition();
  note("/demo");
  dispatch("pagereveal", { viewTransition: restored });
  first.complete();
  await first.finished;
  expect(page.documentElement.dataset.morph).toBe("");
  expect(element(page, "[data-morph=page]").style.viewTransitionName).toBe("page-title");
  restored.complete();
  await restored.finished;
  expect(page.documentElement.dataset.morph).toBeUndefined();
});

test("reduced motion skips arrival and releases an already running trip", async () => {
  const { page, dispatch, reduced } = pageAt("/demo", project);
  reduced.matches = true;
  const skipped = transition();
  note("/demo");
  dispatch("pagereveal", { viewTransition: skipped });
  expect(skipped.skipTransition).toHaveBeenCalledOnce();
  expect(page.documentElement.dataset.morph).toBeUndefined();

  reduced.matches = false;
  const running = transition();
  note("/demo");
  dispatch("pagereveal", { viewTransition: running });
  const pending = settling(page);
  reduced.matches = true;
  reduced.dispatchEvent(new Event("change"));
  await pending;
  expect(running.skipTransition).toHaveBeenCalledOnce();
  expect(element(page, "[data-morph=page]").style.viewTransitionName).toBe("");
});

function landingPage() {
  const fixture = pageAt(
    "/",
    `<div data-portfolio><div data-group="Projects"><a href="/demo"><span data-morph="row">Demo</span></a></div><div data-slot></div></div><div data-previews></div><script id="preview-data" type="application/json">[{"href":"/demo","$":"Image","src":"/poster.webp"}]</script>`,
    true,
  );
  vi.spyOn(element(fixture.page, "[data-previews]"), "getBoundingClientRect").mockReturnValue(
    new DOMRect(12, 200, 496, 500),
  );
  return fixture;
}

test("landing cleanup does not depend on a transitionend event", async () => {
  const { page, dispatch } = landingPage();
  note("/", "/demo", true);
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  const picture = element(page, "body > img");
  expect(picture.style.viewTransitionName).toBe("page-image");
  trip.complete();
  await trip.finished;
  expect(picture.style.viewTransitionName).toBe("");
  expect(picture.style.opacity).toBe("0");
  await vi.advanceTimersByTimeAsync(300);
  expect(picture.isConnected).toBe(false);
  expect(page.documentElement.style.getPropertyValue("--preview-slot")).toBe("0px");
  expect(element(page, "[data-slot]").style.transition).toBe("");
});

test("pagehide removes an interrupted landing picture and its open spacer", () => {
  const { page, dispatch } = landingPage();
  note("/", "/demo", true);
  dispatch("pagereveal", { viewTransition: transition() });
  const picture = element(page, "body > img");
  dispatch("pagehide");
  expect(picture.isConnected).toBe(false);
  expect(page.documentElement.style.getPropertyValue("--preview-slot")).toBe("0px");
  expect(element(page, "[data-slot]").style.transition).toBe("");
  expect(page.documentElement.dataset.morph).toBeUndefined();
});

test("startup remains available without the view-transition event API", async () => {
  const { page, dispatch } = pageAt("/demo", project);
  dispatch("pageswap");
  dispatch("pagereveal");
  await settling(page);
  expect(page.documentElement.dataset.morph).toBeUndefined();
});
