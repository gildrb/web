// Desktop homepage: the row under the pointer, in keyboard focus or selected with J and K
// (`keys.ts`) shows its page's lead picture (`Previews` in home.tsx). The page carries only the
// empty room below the table, and the pictures as data in its head; after the first paint, when
// the browser is idle, each picture is made, loaded and decoded at the size it shows at, so the
// first hover finds it ready. Every picture shares one frame: the text column's full width (its
// four fields), 16:10, its top and height on the 8px grid, filled edge to edge and cropped to it.
// A picture shows only once ready, and only where the frame fits above the page's bottom inset;
// in less room nothing shows. The frame stands below the table, or, once a project lights, under
// Projects with Work slid down by its height (`Slot`).

import * as stylex from "@stylexjs/stylex";
import { previewFrame, previewGrid, previewStyles as styles, wall } from "./preview-frame.ts";
import { onHydrationComplete } from "./hydrated.ts";
import { ui } from "./ui.ts";

/** A still picture: its file and, where it has more widths, their set. */
type Still = { src: string; srcset: string | null };

/**
 * How an archive picture takes the frame: `Cover` scales full-bleed artwork up to fill it,
 * cropped about its centre; `Contain` shows a piece on a plain ground whole, the ground carried
 * on to the frame's edges.
 */
export type Fit = "Cover" | "Contain";

/** One of the Archive row's pictures. */
type Highlight = Still & { fit: Fit };

/** One row's picture, as `home.tsx` writes it into the page's head. */
export type PreviewData =
  | ({ $: "Image"; href: string } & Still)
  | { $: "Video"; href: string; poster: string; src: string }
  /** The CURVES specimen (`islands/curves.tsx`), live, as its case page opens; `poster` is its
   * still, shown without JavaScript (`home.tsx`). */
  | { $: "Specimen"; href: string; font: string; poster: string }
  /** The Archive row: a wall of chosen archive pictures, one swapping at a time. */
  | { $: "Cycle"; href: string; highlights: Highlight[] };

const desktop = matchMedia("(min-width: 768px)");
const hover = matchMedia("(hover: hover)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
/** Milliseconds a shown picture stays once nothing is lit, before it closes. */
const linger = 240;

/** `animate` plays or pauses a moving picture (a recording, the specimen); null for a still. */
type Picture = {
  box: HTMLElement;
  data: PreviewData;
  animate: ((on: boolean) => void) | null;
  /** A project's: shown in the frame under Projects rather than in the room below the table. */
  inSlot: boolean;
};

/**
 * A lit project shows its picture in the frame over the spacer under Projects (`slotStyles`),
 * which opens while that row stays lit; every other row shows its picture in the room below the
 * table. Each picture lives in one of the two, so none ever changes place.
 */
export function enablePreview(): void {
  // The preview room lives inside the hydrated tree: pictures appended before the framework
  // adopts the page would be removed by adoption, so wait until it has.
  onHydrationComplete(enable);
}

function enable(): void {
  const area = document.querySelector<HTMLElement>("[data-previews]");
  const slotFrame = document.querySelector<HTMLElement>("[data-slot-frame]");
  const list = document.querySelector<HTMLElement>("[data-rows]");
  const spacer = list?.querySelector<HTMLElement>("[data-slot]");
  const table = list?.closest<HTMLElement>("[data-portfolio]");
  const source = document.getElementById("preview-data")?.textContent;
  if (!area || !slotFrame || !list || !spacer || !table || !source) return;
  const parsed: unknown = JSON.parse(source);
  const data = Array.isArray(parsed) ? parsed.filter(isPreviewData) : [];
  const root = document.documentElement;
  /** By the row's link; made on first load. */
  const pictures = new Map<string, Picture>();
  const ready = new Set<Picture>();
  let fits = false;
  /** The spacer's height while open: the gap above the frame and the frame. */
  let open = 0;
  let hovered: Element | null = null;
  let focused: Element | null = null;
  let current: Picture | undefined;
  let showing = false;
  /** The row whose picture shows: the next row's place against it sets the slide's direction. */
  let currentRow: Element | null = null;

  const holder = (picture: Picture) => (picture.inSlot ? slotFrame : area);

  const place = () => {
    // At rest: the spacer, open or opening, takes its height from the room below the table.
    const opened = spacer.getBoundingClientRect();
    const actual = area.getBoundingClientRect();
    const room = new DOMRect(
      actual.x,
      actual.y - opened.height,
      actual.width,
      actual.height + opened.height,
    );
    const frame = previewFrame(room, previewGrid);
    fits = desktop.matches && frame.fits;
    // As far below Projects as the room stands below the table, on the 8px grid.
    const gap = actual.top - table.getBoundingClientRect().bottom;
    const top = Math.ceil((opened.top + gap) / previewGrid.unit) * previewGrid.unit - opened.top;
    open = top + frame.height;
    slotFrame.style.left = `${actual.left}px`;
    slotFrame.style.top = `${opened.top}px`;
    slotFrame.style.width = `${frame.width}px`;
    for (const picture of pictures.values()) {
      const { box } = picture;
      box.style.top = `${picture.inSlot ? top : frame.top - opened.height}px`;
      box.style.width = `${frame.width}px`;
      box.style.height = `${frame.height}px`;
    }
    update();
  };

  /** Pending close while nothing is lit (`linger`); 0 when none. */
  let closing = 0;
  let pageActive = true;

  const syncMotion = () => {
    if (!current) return;
    const running =
      pageActive &&
      fits &&
      !document.hidden &&
      !reducedMotion.matches &&
      (showing || holder(current).getAnimations().length > 0);
    current.animate?.(running);
  };

  const show = (shown: boolean) => {
    showing = shown;
    const inSlot = shown && current?.inSlot === true;
    area.toggleAttribute("data-shown", shown && !inSlot);
    // Only on a change of state: a page coming home may hold the spacer open (`morph.ts`).
    if (inSlot || slotFrame.hasAttribute("data-shown")) {
      root.style.setProperty("--preview-slot", `${inSlot ? open : 0}px`);
    }
    slotFrame.toggleAttribute("data-shown", inSlot);
    syncMotion();
  };

  const update = () => {
    // Hidden frames do not transition, so neither linger nor transitionend can stop their work.
    if (!fits) {
      window.clearTimeout(closing);
      closing = 0;
      show(false);
      return;
    }
    // The keys' selection first: a resting pointer does not take the table back (`keys.ts`).
    const row = list.querySelector("a[href][data-selected]") ?? hovered ?? focused;
    const picture = pictures.get(row?.getAttribute("href") ?? "");
    const shown = picture !== undefined && ready.has(picture);
    // Nothing lit: the picture stays a moment, so a pointer that slips off and comes back finds
    // it still there. Another row lit switches at once.
    if (!shown && showing) {
      if (closing === 0) {
        closing = window.setTimeout(() => {
          closing = 0;
          show(false);
        }, linger);
      }
      return;
    }
    window.clearTimeout(closing);
    closing = 0;
    if (shown && row !== null && picture !== current) {
      const into = holder(picture);
      const together = current !== undefined && holder(current) === into;
      const side = entrySide(together ? currentRow : null, row, into.hasAttribute("data-shown"));
      if (current) leave(current.box, together ? side : "InPlace");
      current?.animate?.(false);
      enter(picture.box, side);
      current = picture;
      currentRow = row;
    }
    show(shown);
  };

  // A moving picture runs while it shows and stops once its fade or the slot's close has ended.
  area.addEventListener("transitionend", syncMotion);
  area.addEventListener("transitioncancel", syncMotion);
  slotFrame.addEventListener("transitionend", syncMotion);
  slotFrame.addEventListener("transitioncancel", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  reducedMotion.addEventListener("change", syncMotion);
  window.addEventListener("pagehide", () => {
    pageActive = false;
    syncMotion();
  });
  window.addEventListener("pageshow", () => {
    pageActive = true;
    load();
    place();
  });

  list.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch" || !hover.matches) return;
    hovered = rowOf(event.target, list);
    update();
  });
  list.addEventListener("pointerleave", () => {
    hovered = null;
    update();
  });
  list.addEventListener("focusin", (event) => {
    const row = rowOf(event.target, list);
    focused = row?.matches(":focus-visible") ? row : null;
    update();
  });
  list.addEventListener("focusout", () => {
    focused = null;
    update();
  });
  new MutationObserver(update).observe(list, {
    subtree: true,
    attributeFilter: ["data-selected"],
  });

  new ResizeObserver(place).observe(area);
  window.addEventListener("scroll", place, { passive: true });
  desktop.addEventListener("change", () => {
    load();
    place();
  });

  const load = () => {
    if (pictures.size > 0 || !desktop.matches) return;
    for (const item of data) {
      const box = document.createElement("div");
      box.className = stylex.props(styles.preview).className ?? "";
      // The picture a page's title takes along when the row opens (`morph.ts`).
      box.dataset.morphImage = item.href;
      // Decoration only: nothing in it takes focus or the pointer.
      box.inert = true;
      const link = [...list.querySelectorAll("a[href]")].find(
        (each) => each.getAttribute("href") === item.href,
      );
      const inSlot = link !== undefined && link.closest('[data-group="Projects"]') !== null;
      const picture: Picture = { box, data: item, animate: null, inSlot };
      pictures.set(item.href, picture);
      (inSlot ? slotFrame : area).append(box);
    }
    place();
    for (const picture of pictures.values()) {
      void fill(picture).then((done) => {
        if (!done) return;
        ready.add(picture);
        update();
      });
    }
  };
  // After the first paint, out of the way of the page's own loading.
  requestAnimationFrame(() => {
    if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 2000 });
    else setTimeout(load, 200);
  });
}

function isPreviewData(value: unknown): value is PreviewData {
  if (typeof value !== "object" || value === null) return false;
  if (!("href" in value) || typeof value.href !== "string" || !("$" in value)) return false;
  switch (value.$) {
    case "Image":
      return isStill(value);
    case "Video":
      return (
        "poster" in value &&
        typeof value.poster === "string" &&
        "src" in value &&
        typeof value.src === "string"
      );
    case "Specimen":
      return (
        "font" in value &&
        typeof value.font === "string" &&
        "poster" in value &&
        typeof value.poster === "string"
      );
    case "Cycle":
      return (
        "highlights" in value &&
        Array.isArray(value.highlights) &&
        value.highlights.length > 0 &&
        value.highlights.every(
          (each: unknown) =>
            isStill(each) && "fit" in each && (each.fit === "Cover" || each.fit === "Contain"),
        )
      );
    default:
      return false;
  }
}

function isStill(value: unknown): value is Still {
  return (
    typeof value === "object" &&
    value !== null &&
    "src" in value &&
    typeof value.src === "string" &&
    "srcset" in value &&
    (value.srcset === null || typeof value.srcset === "string")
  );
}

/** The row a pointer or focus event happened in: a link in the table, or none. */
function rowOf(target: EventTarget | null, list: HTMLElement): Element | null {
  const row = target instanceof Element ? target.closest("a[href]") : null;
  return row && list.contains(row) ? row : null;
}

/** Where a picture comes in from: the side of the table its row lies on, past the last one's. */
type Side = "Above" | "Below" | "InPlace";

/**
 * A row further down brings its picture up from below, one further up brings it down from
 * above; the first picture after the frame was empty stands in place, as the frame fades in.
 */
function entrySide(previous: Element | null, next: Element, frameShown: boolean): Side {
  if (!frameShown || previous === null || previous === next) return "InPlace";
  return previous.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING
    ? "Below"
    : "Above";
}

function sideAttribute(side: Side): string | null {
  switch (side) {
    case "Above":
      return "above";
    case "Below":
      return "below";
    case "InPlace":
      return null;
    default: {
      const unknown: never = side;
      return unknown;
    }
  }
}

/**
 * Puts a picture at its entry side at once, then lets it travel to the frame. One still on its
 * way out turns back from where it is instead, so a quick return never jumps.
 */
function enter(box: HTMLElement, side: Side): void {
  const attribute = sideAttribute(side);
  if (box.getAnimations().length === 0) {
    box.setAttribute("data-instant", "");
    if (attribute === null) box.removeAttribute("data-side");
    else box.setAttribute("data-side", attribute);
    // Commits the start position before the transition back to the frame begins.
    void box.offsetWidth;
    box.removeAttribute("data-instant");
  }
  // The side's offset and the frame's position share a specificity: the side must go to land.
  box.removeAttribute("data-side");
  box.setAttribute("data-current", "");
}

/** The outgoing picture leaves the way the incoming one travels: towards the opposite side. */
function leave(box: HTMLElement, incoming: Side): void {
  const attribute = sideAttribute(opposite(incoming));
  if (attribute === null) box.removeAttribute("data-side");
  else box.setAttribute("data-side", attribute);
  box.removeAttribute("data-current");
}

function opposite(side: Side): Side {
  switch (side) {
    case "Above":
      return "Below";
    case "Below":
      return "Above";
    case "InPlace":
      return "InPlace";
    default: {
      const unknown: never = side;
      return unknown;
    }
  }
}

/** Whether an image decodes: ready to paint at once, or broken. */
function decoded(image: HTMLImageElement): Promise<boolean> {
  return image.decode().then(
    () => true,
    () => false,
  );
}

/** A still's <img>, fetched at `width` CSS pixels. */
function still({ src, srcset }: Still, width: number, className: string): HTMLImageElement {
  const image = document.createElement("img");
  image.className = className;
  image.alt = "";
  image.decoding = "async";
  image.sizes = `${width}px`;
  if (srcset !== null) image.srcset = srcset;
  image.src = src;
  return image;
}

/**
 * Makes a picture's content and waits until it can show without loading anything visibly: an
 * image fetched at the frame's width and decoded; a recording's poster decoded, the recording
 * buffering behind it; the specimen drawn in its own typeface; the archive's pictures, the first
 * of them decoded. Moving pictures get their `animate`. Resolves whether it can show.
 */
async function fill(picture: Picture): Promise<boolean> {
  const { box, data } = picture;
  const className = stylex.props(ui.edge, ui.artCorner, styles.picture).className ?? "";
  switch (data.$) {
    case "Image": {
      const image = still(data, box.offsetWidth || previewGrid.column, className);
      box.append(image);
      return decoded(image);
    }
    case "Video": {
      const poster = new Image();
      poster.src = data.poster;
      const ready = await decoded(poster);
      const video = document.createElement("video");
      video.className = className;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.poster = data.poster;
      video.preload = "auto";
      video.src = data.src;
      box.append(video);
      let playing: Promise<void> | undefined;
      const settled = () => {
        if (playing === undefined) video.pause();
      };
      picture.animate = (on) => {
        if (!on) {
          playing = undefined;
          video.pause();
          return;
        }
        if (playing !== undefined) return;
        // Browsers may refuse to play (data saver, low power); the poster then simply stays.
        playing = video.play();
        void playing.then(settled, settled);
      };
      return ready;
    }
    case "Specimen": {
      // Split out, as the case page's component is (`case-page.ts`): the homepage loads it only
      // when the room may show it.
      const Effect = await import("effect/Effect");
      const { BrowserHost } = await import("@effect/ui/html");
      const { Specimen } = await import("./components/curves.ts");
      const props = { fill: true, cover: true, font: data.font, running: false };
      let running = false;
      let mounted: Picture["animate"] = null;
      picture.animate = (on) => {
        running = on;
        mounted?.(on);
      };
      void Effect.gen(function* () {
        const root = yield* BrowserHost.mountEffect(Specimen, props, box, { key: "preview" });
        // It steps through its glyphs only while it shows (`running`).
        mounted = (on) => {
          root.setProps({ ...props, running: on });
        };
        mounted(running);
        yield* Effect.never;
      }).pipe(Effect.scoped, Effect.runFork);
      return document.fonts.load('1em "CURVES"').then(
        (faces) => faces.length > 0,
        () => false,
      );
    }
    case "Cycle": {
      // A wall of the archive: six pieces at once, in an order shuffled for each visit, one tile
      // turning to another piece every `wall.swapEvery`, so the row shows the range of the work at a
      // glance and keeps moving. A piece joins once decoded, so none shows half-loaded; the row is
      // ready once the wall is full.
      const grid = document.createElement("div");
      grid.className = stylex.props(ui.edge, ui.artCorner, styles.wall).className ?? "";
      box.append(grid);
      const tiles = Array.from({ length: wall.columns * wall.rows }, () => {
        const tile = document.createElement("div");
        tile.className = stylex.props(styles.tile, styles.tileGround).className ?? "";
        grid.append(tile);
        return tile;
      });
      const tileImage = stylex.props(styles.tileImage).className ?? "";
      const width = Math.ceil(previewGrid.column / wall.columns);
      const pool: HTMLImageElement[] = [];
      const full = Math.min(tiles.length, data.highlights.length);
      /** Hangs a decoded piece in the first empty tile, else keeps it for a swap; whether it
       * completed the wall. */
      const hang = (image: HTMLImageElement): boolean => {
        const empty = tiles.find((tile) => tile.childElementCount === 0);
        if (empty === undefined) {
          pool.push(image);
          return false;
        }
        empty.append(image);
        return tiles.filter((tile) => tile.childElementCount > 0).length === full;
      };
      let last: HTMLElement | undefined;
      const swap = () => {
        const others = tiles.filter((each) => each !== last);
        const tile = others[Math.floor(Math.random() * others.length)];
        const incoming = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        if (tile === undefined || incoming === undefined) return;
        last = tile;
        const outgoing = tile.lastElementChild;
        // The new piece rises into the tile as a preview enters its frame; the old one lifts away
        // under it and goes back to the pool once faded.
        incoming.removeAttribute("data-leave");
        incoming.setAttribute("data-enter", "");
        tile.append(incoming);
        // Commits the start below the tile before the rise begins.
        void incoming.offsetWidth;
        incoming.removeAttribute("data-enter");
        if (!(outgoing instanceof HTMLImageElement)) return;
        outgoing.setAttribute("data-leave", "");
        const gone = (event: TransitionEvent) => {
          if (event.propertyName !== "opacity") return;
          outgoing.removeEventListener("transitionend", gone);
          outgoing.removeEventListener("transitioncancel", gone);
          outgoing.remove();
          pool.push(outgoing);
        };
        outgoing.addEventListener("transitionend", gone);
        outgoing.addEventListener("transitioncancel", gone);
      };

      // 0 while still. Lit again while running, it keeps its beat: every pointer move over the row
      // asks for it.
      let timer = 0;
      picture.animate = (on) => {
        if (!on) {
          window.clearInterval(timer);
          timer = 0;
        } else if (timer === 0) {
          timer = window.setInterval(swap, wall.swapEvery);
        }
      };
      const loads = shuffled(data.highlights).map(async (each) => {
        const image = still(each, width, tileImage);
        if (!(await decoded(image))) throw new Error(`Archive picture failed: ${image.src}`);
        if (each.fit === "Contain") standOnGround(image);
        if (!hang(image)) throw new Error("The wall was full already, or is not yet.");
      });
      return Promise.any(loads).then(
        () => true,
        () => false,
      );
    }
    default: {
      const _: never = data;
      return _;
    }
  }
}

/** A copy of `items` in a random order (Fisher–Yates), so every order is as likely. */
function shuffled<Item>(items: readonly Item[]): Item[] {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    const item = order[index];
    const swap = order[other];
    if (item === undefined || swap === undefined) continue;
    order[index] = swap;
    order[other] = item;
  }
  return order;
}

/**
 * Shows a picture whole, and carries the colour along its edge on to the frame's, so the frame is
 * never part empty.
 */
function standOnGround(image: HTMLImageElement): void {
  image.style.objectFit = "contain";
  const edge = edgeColor(image);
  if (edge !== null) image.style.backgroundColor = edge;
}

/** The mean colour of a picture's four corners, drawn small: the ground it stands on. */
function edgeColor(image: HTMLImageElement): string | null {
  const size = 8;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  context.drawImage(image, 0, 0, size, size);
  const corners = [
    [0, 0],
    [size - 1, 0],
    [0, size - 1],
    [size - 1, size - 1],
  ].map(([x = 0, y = 0]) => context.getImageData(x, y, 1, 1).data);
  const mean = (channel: number) =>
    Math.round(corners.reduce((sum, pixel) => sum + (pixel[channel] ?? 0), 0) / corners.length);
  return `rgb(${mean(0)} ${mean(1)} ${mean(2)})`;
}
