import { previewFrame, previewGrid } from "./preview-frame.ts";
import { colors, space } from "./tokens.stylex.ts";

/**
 * A project's title travels from a visible row to its page, as opencode.ai's cards do: a
 * cross-document view transition. A homepage row's preview also grows into the page's lead
 * picture while the page fades in over the table; going home, both shrink back to the row.
 * Related rows carry only their own title. Every other navigation, and every one under reduced
 * motion or unsettled geometry, skips the transition and stays instant.
 *
 * The page being left names what travels (`pageswap`) and leaves a note in session storage; the
 * next page reads it and names its own ends before its first frame (`pagereveal`). Titles carry
 * `data-morph="row"` or `"page"`; a page's lead picture sits in `figure[data-lead]`; the homepage
 * preview frames carry `data-morph-image` (`preview.ts`).
 */

/** A page's lead picture, the end of the trip its homepage preview makes. */
export const leadSelector =
  "figure[data-lead] > :not(figcaption, [data-zoom]), figure[data-lead] > [data-zoom] > :is(img, video)";

const morph = {
  key: "gildrb:morph",
  /** A note older than this belongs to an earlier click, not to this navigation. */
  ttl: 4000,
  /** Milliseconds for a trip across half the screen's diagonal; shorter hops take down to 3/4. */
  grow: 380,
  shrink: 340,
  /** The new page fades in over the old one, a beat after the title sets off. */
  fade: 220,
  delay: 60,
  /** The pictures cross-fade through a slight blur, quicker than the trip. */
  image: 160,
  easing: "cubic-bezier(.32,.72,0,1)",
  fadeEasing: "cubic-bezier(.23,1,.32,1)",
  /** The preview's own fade out (`motion.response`), once the picture is back in its frame. */
  settle: 200,
  hairline: colors.hairline,
  grid: previewGrid,
  lead: leadSelector,
} as const;

/** Under the travelling pair, the old page stays still and the new one fades in over it. */
const pageCss = (root: string) => [
  `${root}::view-transition-group(root){animation:none}`,
  `${root}::view-transition-old(root){animation:none;mix-blend-mode:normal}`,
  `${root}::view-transition-new(root){animation:var(--morph-fade) var(--morph-fade-easing) var(--morph-delay) both morph-in;mix-blend-mode:normal}`,
];

/** The travelling title's and picture's look, for the groups `title` and `image` select. */
const travelCss = (title: string, image: string) => [
  `::view-transition-group(${title}),::view-transition-group(${image}){animation-duration:var(--morph-duration);animation-timing-function:var(--morph-easing)}`,
  // Clipped to the artwork's corner (`ui.artCorner`), so the picture never travels as a rectangle.
  `::view-transition-group(${image}){overflow:clip;border-radius:calc(2 * ${space.radius});corner-shape:squircle}`,
  // The title's two snapshots default to stretching over the travelling box, and the row's
  // 16px text then sits a half-line off the page's 22px text: the cross-fade shows both, a
  // ghosted double. At their own height, centred in the line, the two coincide.
  `::view-transition-old(${title}),::view-transition-new(${title}){height:auto;top:50%;translate:0 -50%}`,
  `::view-transition-old(${image}),::view-transition-new(${image}){width:100%;height:100%;object-fit:cover;object-position:top;mix-blend-mode:normal}`,
  `::view-transition-old(${image}){animation:var(--morph-image) var(--morph-fade-easing) both morph-blur-out}`,
  `::view-transition-new(${image}){animation:var(--morph-image) var(--morph-fade-easing) both morph-blur-in}`,
  // A picture with no counterpart on the other page leaves or arrives with the page.
  `::view-transition-old(${image}):only-child{animation:var(--morph-fade) var(--morph-fade-easing) both morph-out}`,
  `::view-transition-new(${image}):only-child{animation:var(--morph-fade) var(--morph-fade-easing) var(--morph-delay) both morph-in}`,
];

/**
 * The transition's look; `morphTransitions` sets the timings as custom properties. The old page
 * stays still under the new one, so nothing dips through the page color.
 */
export const morphCss = [
  "@view-transition{navigation:auto}",
  "@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}",
  ...pageCss(":root[data-morph]"),
  ...travelCss("page-title", "page-image"),
  // A live preview lands in an empty frame: the picture shrinks into it and dissolves on arrival.
  ":root[data-morph-land]::view-transition-old(page-image){animation:var(--morph-duration) ease-in both morph-dissolve}",
  ":root[data-morph-land]::view-transition-new(page-image){animation:none;opacity:0}",
  "@keyframes morph-dissolve{0%,40%{opacity:1}to{opacity:0}}",
  "@keyframes morph-in{from{opacity:0}}",
  "@keyframes morph-out{to{opacity:0}}",
  "@keyframes morph-blur-out{to{filter:blur(4px)}}",
  "@keyframes morph-blur-in{from{opacity:0;filter:blur(4px)}}",
].join("\n");

/**
 * Without JavaScript (under `scripting: none`, beside `morphCss`): CSS alone names what travels. Every
 * page gives its title and picture a name of its own (`travelName`), so a row and its page pair
 * up both ways; the shared class carries the look. Unlike `morphTransitions`, every navigation
 * fades, at the opening trip's timings, and nothing checks what is on screen.
 */
export const staticMorphCss = [
  `:root{--morph-duration:${morph.grow}ms;--morph-easing:${morph.easing};--morph-fade:${morph.fade}ms;--morph-fade-easing:${morph.fadeEasing};--morph-delay:${morph.delay}ms;--morph-image:${morph.image}ms}`,
  ...pageCss(":root"),
  ...travelCss("*.page-title", "*.page-image"),
].join("\n");

/** What a link's title and picture travel as without JavaScript; null for another site's. */
export function travelName(href: string): string | null {
  return /^\/[a-z0-9-]+$/.test(href) ? `morph${href.replaceAll("/", "-")}` : null;
}

/** CSS naming `selector`'s title or picture `name` for the trip (`staticMorphCss`). */
export function travelRule(selector: string, name: string, part: "Title" | "Image"): string {
  switch (part) {
    case "Title":
      return `${selector}{view-transition-name:${name};view-transition-class:page-title}`;
    case "Image":
      return `${selector}{view-transition-name:${name}-image;view-transition-class:page-image}`;
    default: {
      const unknown: never = part;
      return unknown;
    }
  }
}

/** A page path without its trailing slash, as notes compare them. */
function pathOf(href: string): string {
  return new URL(href, location.href).pathname.replace(/(.)\/$/, "$1");
}

/**
 * Self-contained: it runs inlined (`morphScript`), so it uses only what it defines or is given.
 */
function morphTransitions(
  config: typeof morph,
  path: typeof pathOf,
  frame: typeof previewFrame,
): void {
  const root = document.documentElement;
  const properties = [
    "--morph-duration",
    "--morph-easing",
    "--morph-fade",
    "--morph-fade-easing",
    "--morph-delay",
    "--morph-image",
  ];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = matchMedia("(min-width: 768px)");
  // One owner restores history before any incoming snapshot is measured. Without a usable
  // saved position, native restoration remains enabled and history morphs are skipped.
  const scrollKey = `gildrb:scroll:${location.pathname}${location.search}`;
  const pageHistory = history;
  const restoration = (mode: ScrollRestoration) => {
    try {
      if (!("scrollRestoration" in pageHistory)) return false;
      pageHistory.scrollRestoration = mode;
      return pageHistory.scrollRestoration === mode;
    } catch {
      return false;
    }
  };
  let historyVisit =
    window.navigation?.activation?.navigationType === "traverse" ||
    performance
      .getEntriesByType("navigation")
      .some((entry) => "type" in entry && entry.type === "back_forward");
  let scrollPosition: { left: number; top: number } | null = null;
  if (historyVisit) {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(scrollKey) ?? "null");
      if (
        typeof saved === "object" &&
        saved !== null &&
        "left" in saved &&
        "top" in saved &&
        typeof saved.left === "number" &&
        typeof saved.top === "number" &&
        Number.isFinite(saved.left) &&
        Number.isFinite(saved.top)
      ) {
        scrollPosition = { left: saved.left, top: saved.top };
      }
    } catch {
      // Blocked or corrupt storage cannot disable native history restoration.
    }
  }
  restoration(scrollPosition ? "manual" : "auto");
  const saveScroll = () => {
    const position = { left: root.scrollLeft, top: root.scrollTop };
    try {
      sessionStorage.setItem(scrollKey, JSON.stringify(position));
      scrollPosition = position;
      restoration("manual");
    } catch {
      scrollPosition = null;
      restoration("auto");
    }
  };
  const restoreScroll = () => {
    if (!historyVisit) return true;
    if (!scrollPosition || !restoration("manual")) {
      restoration("auto");
      return false;
    }
    root.scrollTo({ ...scrollPosition, behavior: "instant" });
    return true;
  };
  addEventListener("pagehide", () => {
    saveScroll();
    historyVisit = true;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveScroll();
  });
  addEventListener("pageshow", (event) => {
    // Older browsers have no pagereveal or morph endpoint to coordinate with.
    if ("onpagereveal" in window) return;
    if (event.persisted) historyVisit = true;
    restoreScroll();
  });
  const geometryReady = (title: HTMLElement | null) => {
    // Layout discovers a cached Allo face that was still unused when the head ran. Check
    // only this title's Allo text, not unrelated mono/demo faces or the unused fallback.
    // Optional fonts never swap after fallback has painted.
    void root.getBoundingClientRect();
    return document.fonts?.check('380 16px "Allo"', title?.textContent ?? undefined);
  };
  // At least half of it shows in the document's viewport.
  const onScreen = (element: Element) => {
    const own = element.getBoundingClientRect();
    const width = Math.min(own.right, root.clientWidth) - Math.max(own.left, 0);
    const height = Math.min(own.bottom, root.clientHeight) - Math.max(own.top, 0);
    const area = own.width * own.height;
    return area > 0 && Math.max(0, width) * Math.max(0, height) >= area / 2;
  };
  const shown = (selector: string) =>
    [...document.querySelectorAll<HTMLElement>(selector)].find(
      (element) => element.getClientRects().length > 0 && onScreen(element),
    ) ?? null;
  // The page's own title: the content heading on desktop, the name bar's on phones.
  const pageTitle = () => shown('[data-morph="page"]');
  const lead = () => shown(config.lead);
  const clear = () => {
    const running = root.dataset.morph !== undefined;
    delete root.dataset.morph;
    delete root.dataset.morphLand;
    for (const property of properties) root.style.removeProperty(property);
    for (const element of document.querySelectorAll<HTMLElement>(
      "[data-morph], [data-morph-image], figure[data-lead] *",
    )) {
      element.style.viewTransitionName = "";
    }
    // Every exit releases the work waiting in `settle.ts`, including interrupted navigation.
    if (running) root.dispatchEvent(new CustomEvent("morphdone"));
  };
  let active: { transition: ViewTransition; done: (animate: boolean) => void } | null = null;
  let removeLanding: (() => void) | null = null;
  const stop = () => {
    const previous = active;
    active = null;
    if (previous) previous.done(false);
    removeLanding?.();
  };
  const track = (transition: ViewTransition, done: (animate: boolean) => void) => {
    const trip = { transition, done };
    active = trip;
    const finish = () => {
      // A cached document can receive an old completion after a new trip has started.
      if (active !== trip) return;
      active = null;
      done(true);
    };
    void transition.finished.then(finish, finish);
  };
  reduced.addEventListener("change", () => {
    if (!reduced.matches) return;
    active?.transition.skipTransition();
    stop();
  });

  // Leaving: name the clicked row's title and preview, or the page's own on the way home.
  let clicked: HTMLAnchorElement | null = null;
  document.addEventListener(
    "click",
    (event) => {
      const plain =
        event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      clicked = plain && link instanceof HTMLAnchorElement ? link : null;
    },
    { capture: true },
  );
  addEventListener("pagehide", stop);
  addEventListener("pageswap", (event) => {
    const clickedLink = clicked;
    clicked = null;
    stop();
    const transition = event.viewTransition;
    if (!transition) return;
    const destination = event.activation?.entry.url;
    if (destination === undefined || destination === null || reduced.matches) {
      transition.skipTransition();
      return;
    }
    const to = path(destination);
    const target = new URL(destination, location.href);
    // Back/Forward has no click; only a visible, row-bearing link can supply its title.
    const matchesDestination = (candidate: HTMLAnchorElement) => {
      const url = new URL(candidate.href, location.href);
      return url.origin === target.origin && url.search === target.search && path(url.href) === to;
    };
    const link =
      clickedLink && matchesDestination(clickedLink)
        ? clickedLink
        : ([
            ...document.querySelectorAll<HTMLAnchorElement>('a[href]:has([data-morph="row"])'),
          ].find((candidate) => {
            const title = candidate.querySelector('[data-morph="row"]');
            return matchesDestination(candidate) && title !== null && onScreen(title);
          }) ?? null);
    const row = link?.querySelector<HTMLElement>('[data-morph="row"]');
    let from: HTMLElement | null;
    let image: HTMLElement | null;
    let project: string | null = null;
    let listTop: number | null = null;
    if (link && row) {
      // Related projects carry their visible title, never the current article's lead image.
      const home = link.closest("[data-portfolio]") !== null;
      if (home) {
        listTop = root.scrollTop;
      }
      from = onScreen(row) ? row : null;
      image = home
        ? shown(
            ":is([data-previews], [data-slot-frame])[data-shown] [data-morph-image][data-current]",
          )
        : null;
      // A touch or quick click can leave another row's preview lingering in the shared frame.
      if (image && path(image.getAttribute("data-morph-image") ?? "") !== to) image = null;
    } else if (to === "/" && document.querySelector('[data-morph="page"]') !== null) {
      // Scrolled past the title, the homepage fades over instead, picture and all.
      from = pageTitle();
      image = from ? lead() : null;
      project = path(location.href);
    } else {
      transition.skipTransition();
      return;
    }
    if (!geometryReady(from)) {
      transition.skipTransition();
      return;
    }
    try {
      if (listTop !== null) sessionStorage.setItem(`${config.key}:list`, String(listTop));
      sessionStorage.setItem(
        config.key,
        JSON.stringify({
          to,
          at: Date.now(),
          from: from?.getBoundingClientRect() ?? null,
          image: image !== null,
          project,
        }),
      );
    } catch {
      // Without a handoff note the next document cannot pair these snapshots.
      transition.skipTransition();
      return;
    }
    if (from) from.style.viewTransitionName = "page-title";
    if (image) image.style.viewTransitionName = "page-image";
    track(transition, clear);
  });

  // The spacer under Projects (`preview.ts`) when a project's picture landed in it; it closes,
  // as after a hover, once the trip ends.
  let opened: HTMLElement | null = null;

  // The homepage's preview of `project`, made at once for the picture to land in: the module
  // that makes the real ones loads after the first frame (`preview.ts`).
  const placeholder = (project: string) => {
    const area = document.querySelector("[data-previews]");
    const source = document.getElementById("preview-data")?.textContent;
    if (!area || source === undefined || source === null || !desktop.matches) return null;
    const data: unknown = JSON.parse(source);
    const item = Array.isArray(data)
      ? data.find(
          (each: unknown) =>
            typeof each === "object" &&
            each !== null &&
            "href" in each &&
            typeof each.href === "string" &&
            path(each.href) === project,
        )
      : undefined;
    if (typeof item !== "object" || item === null || !("$" in item)) return null;
    const room = area.getBoundingClientRect();
    const box = frame(room, config.grid);
    if (!box.fits) return null;
    // Where the preview showed: below the table, or for a project under Projects, its spacer
    // opened at once, as far below them as the room stands below the table, on the grid.
    let top = room.top + box.top;
    const spacer = document.querySelector("[data-slot]");
    const table = document.querySelector("[data-portfolio]");
    const row = [...document.querySelectorAll<HTMLAnchorElement>("[data-portfolio] a[href]")].find(
      (link) => path(link.href) === project,
    );
    if (
      row !== undefined &&
      row.closest('[data-group="Projects"]') !== null &&
      spacer instanceof HTMLElement &&
      table !== null
    ) {
      const start = spacer.getBoundingClientRect().top;
      const gap = room.top - table.getBoundingClientRect().bottom;
      top = Math.ceil((start + gap) / config.grid.unit) * config.grid.unit;
      spacer.style.transition = "none";
      root.style.setProperty("--preview-slot", `${top - start + box.height}px`);
      opened = spacer;
    }
    // A live preview (the CURVES specimen) has no still to land on: an empty frame takes the
    // picture, which dissolves as it arrives, as the preview leaves when no row is lit.
    let landing: HTMLElement;
    if (item.$ === "Image" && "src" in item && typeof item.src === "string") {
      const image = document.createElement("img");
      if ("srcset" in item && typeof item.srcset === "string") image.srcset = item.srcset;
      image.src = item.src;
      image.decoding = "sync";
      image.sizes = `${box.width}px`;
      landing = image;
    } else if (item.$ === "Video" && "poster" in item && typeof item.poster === "string") {
      const image = document.createElement("img");
      image.src = item.poster;
      image.decoding = "sync";
      landing = image;
    } else {
      landing = document.createElement("div");
      root.dataset.morphLand = "dissolve";
    }
    const still = landing instanceof HTMLImageElement;
    if (landing instanceof HTMLImageElement) landing.alt = "";
    landing.style.cssText = [
      "position:fixed",
      "z-index:1",
      "pointer-events:none",
      `left:${room.left}px`,
      `top:${top}px`,
      `width:${box.width}px`,
      `height:${box.height}px`,
      "object-fit:cover",
      "object-position:top",
      still ? `outline:1px solid ${config.hairline}` : "",
      "outline-offset:-1px",
      `transition:opacity ${config.settle}ms ease-out`,
    ].join(";");
    document.body.append(landing);
    return landing;
  };

  // Arriving, before the first frame: name this page's ends of the trip.
  addEventListener("pagereveal", (event) => {
    stop();
    const scrollReady = restoreScroll();
    let note: unknown = null;
    try {
      note = JSON.parse(sessionStorage.getItem(config.key) ?? "null");
      sessionStorage.removeItem(config.key);
    } catch {
      note = null;
    }
    const transition = event.viewTransition;
    if (!transition) return;
    if (reduced.matches || !scrollReady) {
      transition.skipTransition();
      return;
    }
    if (
      typeof note !== "object" ||
      note === null ||
      !("to" in note) ||
      !("at" in note) ||
      !("from" in note) ||
      !("image" in note) ||
      !("project" in note) ||
      note.to !== path(location.href) ||
      typeof note.at !== "number" ||
      Date.now() - note.at > config.ttl
    ) {
      transition.skipTransition();
      return;
    }

    let title: HTMLElement | null;
    let image: HTMLElement | null = null;
    let landed: HTMLElement | null = null;
    let duration: number;
    let delay = 0;
    if (note.project === null) {
      duration = config.grow;
      title = pageTitle();
      if (note.image === true) image = lead();
    } else if (typeof note.project === "string") {
      duration = config.shrink;
      const project = note.project;
      const row = [
        ...document.querySelectorAll<HTMLAnchorElement>("[data-portfolio] a[href]"),
      ].find((link) => path(link.href) === project);
      const own = row?.querySelector<HTMLElement>('[data-morph="row"]');
      // No row for the page left (About, Contact): the homepage simply appears.
      if (!own) {
        transition.skipTransition();
        return;
      }
      // A regular home link returns to the list. Back/Forward keeps the exact history
      // position restored above, even when that leaves this particular row offscreen.
      if (!historyVisit) {
        let saved: string | null = null;
        try {
          saved = sessionStorage.getItem(`${config.key}:list`);
        } catch {
          // Keep the browser's position when storage is unavailable.
        }
        const top = saved === null ? NaN : Number(saved);
        if (Number.isFinite(top)) root.scrollTo({ top, behavior: "instant" });
        if (!onScreen(own)) {
          const box = own.getBoundingClientRect();
          root.scrollTo({
            top: root.scrollTop + box.top - (innerHeight - box.height) / 2,
            behavior: "instant",
          });
        }
      }
      title = onScreen(own) ? own : null;
    } else {
      transition.skipTransition();
      return;
    }
    if (!geometryReady(title)) {
      transition.skipTransition();
      return;
    }
    if (typeof note.project === "string" && note.image === true && title) {
      landed = placeholder(note.project);
      image = landed;
    }

    const from = note.from;
    if (
      title &&
      typeof from === "object" &&
      from !== null &&
      "left" in from &&
      "top" in from &&
      "right" in from &&
      "bottom" in from &&
      typeof from.left === "number" &&
      typeof from.top === "number" &&
      typeof from.right === "number" &&
      typeof from.bottom === "number"
    ) {
      const end = title.getBoundingClientRect();
      const distance = Math.max(
        Math.hypot(end.left - from.left, end.top - from.top),
        Math.hypot(end.right - from.right, end.bottom - from.bottom),
      );
      const share = distance / (0.5 * Math.hypot(innerWidth, innerHeight));
      duration = Math.round(duration * Math.min(1, Math.max(0.75, share)));
      title.style.viewTransitionName = "page-title";
      // The page fades in a beat after the title sets off; with nothing travelling, at once.
      if (note.project === null) delay = config.delay;
    }
    if (image) image.style.viewTransitionName = "page-image";
    root.dataset.morph = "";
    root.style.setProperty("--morph-duration", `${duration}ms`);
    root.style.setProperty("--morph-easing", config.easing);
    root.style.setProperty("--morph-fade", `${Math.min(config.fade, duration)}ms`);
    root.style.setProperty("--morph-fade-easing", config.fadeEasing);
    root.style.setProperty("--morph-delay", `${delay}ms`);
    root.style.setProperty("--morph-image", `${Math.min(config.image, duration)}ms`);
    const done = (animate: boolean) => {
      clear();
      // The page's own work (islands, recordings) waited out the trip (`settle.ts`); it starts now.
      // The picture is back in its frame; it leaves as a preview does when no row is lit.
      if (opened) {
        const spacer = opened;
        opened = null;
        if (animate) spacer.style.transition = "";
        // Commits the open spacer before it closes over its own transition.
        void spacer.offsetWidth;
        root.style.setProperty("--preview-slot", "0px");
        if (!animate) {
          void spacer.offsetWidth;
          spacer.style.transition = "";
        }
      }
      if (!landed) return;
      const picture = landed;
      picture.style.viewTransitionName = "";
      if (!animate) {
        picture.remove();
        return;
      }
      const remove = () => {
        window.clearTimeout(timeout);
        picture.removeEventListener("transitionend", remove);
        picture.removeEventListener("transitioncancel", remove);
        picture.remove();
        if (removeLanding === remove) removeLanding = null;
      };
      // No transition event arrives when the fade never starts or CSS disables it.
      const timeout = window.setTimeout(remove, config.settle + 50);
      removeLanding = remove;
      picture.addEventListener("transitionend", remove);
      picture.addEventListener("transitioncancel", remove);
      picture.style.opacity = "0";
    };
    track(transition, done);
  });
}

/** For the head of every page (`layout.tsx`). */
export const morphScript = `(${morphTransitions.toString()})(${JSON.stringify(morph)},${pathOf.toString()},${previewFrame.toString()})`;
