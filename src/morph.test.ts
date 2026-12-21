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

function pageAt(
  path: string,
  html: string,
  wide = false,
  options: {
    navigationType?: "navigate" | "back_forward";
    reveal?: boolean;
    history?: { scrollRestoration?: ScrollRestoration };
  } = {},
) {
  const url = new URL(path, "https://example.test");
  const page = document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  // Detached happy-dom documents resolve anchor.href against their owner's window, not
  // their base URI. Give each fixture the absolute links its real document would expose.
  for (const link of page.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = link.getAttribute("href");
    if (href !== null) link.href = new URL(href, url).href;
  }
  Object.defineProperties(page.documentElement, {
    clientWidth: { value: wide ? 1024 : 390 },
    clientHeight: { value: 844 },
  });
  const events = new EventTarget();
  const reduced = Object.assign(new EventTarget(), { matches: false });
  const fonts = { status: "loaded", check: vi.fn(() => true) };
  Object.defineProperty(page, "fonts", { value: fonts });
  const history = options.history ?? { scrollRestoration: "auto" };
  const scroll = vi.spyOn(page.documentElement, "scrollTo");
  runInNewContext(morphScript, {
    document: page,
    location: url,
    sessionStorage,
    history,
    performance: {
      getEntriesByType: () => [{ type: options.navigationType ?? "navigate" }],
    },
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
    window: {
      setTimeout,
      clearTimeout,
      ...(options.reveal === false ? {} : { onpagereveal: null }),
    },
  });
  return {
    page,
    reduced,
    fonts,
    history,
    scroll,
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

test("a visible clicked suggestion carries only its title to the next page", () => {
  const source = pageAt(
    "/previous",
    `${project}<figure data-lead><img src="/previous.webp"></figure><aside><a href="/demo/"><span data-morph="row">Demo</span></a></aside>`,
  );
  sessionStorage.setItem(`${key}:list`, "125");
  element(source.page, "aside a").dispatchEvent(
    new MouseEvent("click", { bubbles: true, button: 0 }),
  );
  const outgoing = transition();
  source.dispatch("pageswap", {
    viewTransition: outgoing,
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(element(source.page, "[data-morph=row]").style.viewTransitionName).toBe("page-title");
  expect(element(source.page, "figure img").style.viewTransitionName).toBe("");
  expect(element(source.page, "[data-morph=page]").style.viewTransitionName).toBe("");
  expect(sessionStorage.getItem(`${key}:list`)).toBe("125");
  expect(outgoing.skipTransition).not.toHaveBeenCalled();

  const destination = pageAt(
    "/demo",
    `${project}<figure data-lead><img src="/demo.webp"></figure>`,
  );
  const incoming = transition();
  destination.dispatch("pagereveal", { viewTransition: incoming });
  expect(element(destination.page, "[data-morph=page]").style.viewTransitionName).toBe(
    "page-title",
  );
  expect(element(destination.page, "figure img").style.viewTransitionName).toBe("");
  expect(incoming.skipTransition).not.toHaveBeenCalled();
});

for (const [top, travels] of [
  [-32, false],
  [-17, false],
  [-16, true],
  [828, true],
  [829, false],
  [844, false],
] satisfies [number, boolean][]) {
  test(`a clicked suggestion at y=${top} obeys the half-visible threshold`, () => {
    const source = pageAt("/previous", '<a href="/demo"><span data-morph="row">Demo</span></a>');
    const row = element(source.page, "[data-morph=row]");
    row.getBoundingClientRect = () => new DOMRect(12, top, 200, 32);
    row.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
    source.dispatch("pageswap", {
      viewTransition: transition(),
      activation: { entry: { url: "https://example.test/demo" } },
    });
    expect(row.style.viewTransitionName).toBe(travels ? "page-title" : "");

    const destination = pageAt("/demo", project);
    destination.dispatch("pagereveal", { viewTransition: transition() });
    expect(element(destination.page, "[data-morph=page]").style.viewTransitionName).toBe(
      travels ? "page-title" : "",
    );
  });
}

test("history selects a visible matching row, not an inline link or an offscreen duplicate", () => {
  const { page, dispatch } = pageAt(
    "/previous",
    '<a href="/demo">Inline mention</a><a href="/demo"><span id="offscreen" data-morph="row">Demo</span></a><aside><a href="/demo/"><span id="visible" data-morph="row">Demo</span></a></aside>',
  );
  element(page, "#offscreen").getBoundingClientRect = () => new DOMRect(12, 900, 200, 32);
  dispatch("pageswap", {
    viewTransition: transition(),
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(element(page, "#visible").style.viewTransitionName).toBe("page-title");
  expect(element(page, "#offscreen").style.viewTransitionName).toBe("");
  expect(element(page, "a").style.viewTransitionName).toBe("");
});

test("a mismatched click cannot lend its title to another URL", () => {
  const { page, dispatch } = pageAt(
    "/previous",
    '<a href="https://elsewhere.test/demo"><span data-morph="row">Elsewhere</span></a><a href="/demo?other"><span data-morph="row">Other variant</span></a>',
  );
  element(page, "a").dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
  const trip = transition();
  dispatch("pageswap", {
    viewTransition: trip,
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(trip.skipTransition).toHaveBeenCalledOnce();
  for (const row of page.querySelectorAll<HTMLElement>("[data-morph=row]")) {
    expect(row.style.viewTransitionName).toBe("");
  }
});

test("a stale font session flag cannot animate unsettled geometry or hide the page", async () => {
  sessionStorage.setItem("gildrb:font", "1");
  const source = pageAt("/", homepage);
  source.fonts.status = "loading";
  source.fonts.check.mockReturnValue(false);
  const outgoing = transition();
  source.dispatch("pageswap", {
    viewTransition: outgoing,
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(outgoing.skipTransition).toHaveBeenCalledOnce();
  expect(element(source.page, "[data-morph=row]").style.viewTransitionName).toBe("");
  expect(sessionStorage.getItem(key)).toBeNull();

  const destination = pageAt("/demo", project);
  destination.fonts.status = "loading";
  destination.fonts.check.mockReturnValue(false);
  note("/demo");
  const incoming = transition();
  destination.dispatch("pagereveal", { viewTransition: incoming });
  expect(incoming.skipTransition).toHaveBeenCalledOnce();
  expect(element(destination.page, "[data-morph=page]").style.viewTransitionName).toBe("");
  expect(destination.page.documentElement.style.getPropertyValue("--first-paint")).toBe("");
  expect(destination.page.body.style.visibility).toBe("");
  await settling(destination.page);
  destination.fonts.status = "loaded";
  destination.fonts.check.mockReturnValue(true);
  expect(destination.page.documentElement.dataset.morph).toBeUndefined();
});

test("layout can discover a ready cached font before title eligibility is decided", () => {
  const { page, fonts, dispatch } = pageAt("/demo", project);
  fonts.status = "loading";
  fonts.check.mockReturnValue(false);
  page.documentElement.getBoundingClientRect = () => {
    fonts.status = "loaded";
    fonts.check.mockReturnValue(true);
    return bounds;
  };
  note("/demo");
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(trip.skipTransition).not.toHaveBeenCalled();
  expect(element(page, "[data-morph=page]").style.viewTransitionName).toBe("page-title");
});

test("unrelated fonts loading do not suppress a ready suggestion title", () => {
  const source = pageAt("/previous", '<a href="/demo"><span data-morph="row">Demo</span></a>');
  source.fonts.status = "loading";
  element(source.page, "a").dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
  source.dispatch("pageswap", {
    viewTransition: transition(),
    activation: { entry: { url: "https://example.test/demo" } },
  });
  expect(element(source.page, "[data-morph=row]").style.viewTransitionName).toBe("page-title");
  const destination = pageAt("/demo", project);
  destination.fonts.status = "loading";
  const trip = transition();
  destination.dispatch("pagereveal", { viewTransition: trip });
  expect(trip.skipTransition).not.toHaveBeenCalled();
  expect(element(destination.page, "[data-morph=page]").style.viewTransitionName).toBe(
    "page-title",
  );
});

test("history scroll restores before endpoint measurement and never again on pageshow", async () => {
  sessionStorage.setItem("gildrb:scroll:/demo", JSON.stringify({ left: 0, top: 480 }));
  const { page, dispatch, scroll } = pageAt("/demo", project, false, {
    navigationType: "back_forward",
  });
  const measuredAt: number[] = [];
  element(page, "[data-morph=page]").getBoundingClientRect = () => {
    measuredAt.push(page.documentElement.scrollTop);
    return bounds;
  };
  dispatch("pageshow", { persisted: false });
  note("/demo");
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(measuredAt.length).toBeGreaterThan(0);
  expect(measuredAt.every((top) => top === 480)).toBe(true);
  expect(scroll).toHaveBeenCalledOnce();
  page.documentElement.scrollTop = 500;
  dispatch("pageshow", { persisted: true });
  trip.complete();
  await trip.finished;
  await vi.advanceTimersByTimeAsync(100);
  expect(page.documentElement.scrollTop).toBe(500);
  expect(scroll).toHaveBeenCalledOnce();
});

test("BFCache restores its saved article position before a new transition", () => {
  const { page, dispatch, scroll } = pageAt("/demo", project);
  page.documentElement.scrollTop = 640;
  dispatch("pagehide");
  page.documentElement.scrollTop = 0;
  dispatch("pageshow", { persisted: true });
  note("/demo");
  dispatch("pagereveal", { viewTransition: transition() });
  expect(page.documentElement.scrollTop).toBe(640);
  expect(scroll).toHaveBeenCalledOnce();
  expect(element(page, "[data-morph=page]").style.viewTransitionName).toBe("page-title");
});

test("homepage history position wins over list memory without centering an offscreen row", () => {
  sessionStorage.setItem("gildrb:scroll:/", JSON.stringify({ left: 0, top: 960 }));
  sessionStorage.setItem(`${key}:list`, "120");
  const { page, dispatch, scroll } = pageAt("/", homepage, false, {
    navigationType: "back_forward",
  });
  element(page, "[data-morph=row]").getBoundingClientRect = () => new DOMRect(12, -300, 200, 32);
  note("/", "/demo");
  dispatch("pagereveal", { viewTransition: transition() });
  expect(page.documentElement.scrollTop).toBe(960);
  expect(scroll).toHaveBeenCalledOnce();
  expect(element(page, "[data-morph=row]").style.viewTransitionName).toBe("");
});

for (const saved of [null, "{broken", '{"left":0,"top":null}', '{"left":0,"top":"480"}']) {
  test(`invalid history position ${saved} leaves native restoration enabled`, () => {
    if (saved !== null) sessionStorage.setItem("gildrb:scroll:/demo", saved);
    const { page, dispatch, history, scroll } = pageAt("/demo", project, false, {
      navigationType: "back_forward",
    });
    note("/demo");
    const trip = transition();
    dispatch("pagereveal", { viewTransition: trip });
    expect(history.scrollRestoration).toBe("auto");
    expect(scroll).not.toHaveBeenCalled();
    expect(trip.skipTransition).toHaveBeenCalledOnce();
    expect(element(page, "[data-morph=page]").style.viewTransitionName).toBe("");
  });
}

test("storage failure relinquishes manual restoration before history is revealed", () => {
  const storage = {
    getItem: sessionStorage.getItem.bind(sessionStorage),
    setItem: vi.fn(sessionStorage.setItem.bind(sessionStorage)),
    removeItem: sessionStorage.removeItem.bind(sessionStorage),
  };
  vi.stubGlobal("sessionStorage", storage);
  const { page, dispatch, history, scroll } = pageAt("/demo", project);
  page.documentElement.scrollTop = 350;
  dispatch("pagehide");
  expect(history.scrollRestoration).toBe("manual");
  storage.setItem.mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });
  dispatch("pagehide");
  expect(history.scrollRestoration).toBe("auto");
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(scroll).not.toHaveBeenCalled();
  expect(trip.skipTransition).toHaveBeenCalledOnce();
});

test("blocked history reads leave native restoration and visible startup available", async () => {
  vi.stubGlobal("sessionStorage", {
    getItem: () => {
      throw new DOMException("Storage blocked", "SecurityError");
    },
  });
  const { page, dispatch, history, scroll } = pageAt("/demo", project, false, {
    navigationType: "back_forward",
    history: { scrollRestoration: "manual" },
  });
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(history.scrollRestoration).toBe("auto");
  expect(scroll).not.toHaveBeenCalled();
  expect(trip.skipTransition).toHaveBeenCalledOnce();
  await settling(page);
});

test("history still restores once without pagereveal or a view transition", () => {
  sessionStorage.setItem("gildrb:scroll:/demo", JSON.stringify({ left: 0, top: 480 }));
  const { page, dispatch, scroll } = pageAt("/demo", project, false, {
    navigationType: "back_forward",
    reveal: false,
  });
  dispatch("pageshow", { persisted: false });
  expect(page.documentElement.scrollTop).toBe(480);
  expect(scroll).toHaveBeenCalledOnce();
  page.documentElement.scrollTop = 620;
  dispatch("pagehide");
  page.documentElement.scrollTop = 0;
  dispatch("pageshow", { persisted: true });
  expect(page.documentElement.scrollTop).toBe(620);
  expect(scroll).toHaveBeenCalledTimes(2);
});

test("unsupported scroll restoration skips unsafe history snapshots without scrolling", () => {
  sessionStorage.setItem("gildrb:scroll:/demo", JSON.stringify({ left: 0, top: 480 }));
  const { dispatch, scroll } = pageAt("/demo", project, false, {
    navigationType: "back_forward",
    history: {},
  });
  note("/demo");
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(scroll).not.toHaveBeenCalled();
  expect(trip.skipTransition).toHaveBeenCalledOnce();
});

test("a failing history API leaves restoration to the browser and skips the snapshot", () => {
  sessionStorage.setItem("gildrb:scroll:/demo", JSON.stringify({ left: 0, top: 480 }));
  const unavailableHistory = {};
  Object.defineProperty(unavailableHistory, "scrollRestoration", {
    get: () => "auto",
    set: () => {
      throw new DOMException("History unavailable", "SecurityError");
    },
  });
  const { dispatch, scroll } = pageAt("/demo", project, false, {
    navigationType: "back_forward",
    history: unavailableHistory,
  });
  note("/demo");
  const trip = transition();
  dispatch("pagereveal", { viewTransition: trip });
  expect(scroll).not.toHaveBeenCalled();
  expect(trip.skipTransition).toHaveBeenCalledOnce();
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
  element(fixture.page, "[data-previews]").getBoundingClientRect = () =>
    new DOMRect(12, 200, 496, 500);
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
