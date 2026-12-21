import { loadPagesAhead } from "./ahead.ts";
import { compareRows, origin, type SortDirection, type SortKey } from "./site.ts";
import { enableKeys } from "./keys.ts";
import { enablePreview } from "./preview.ts";
import { autoplayVideos } from "./video.ts";
import { morphSettled } from "./settle.ts";
import { enableZoom } from "./zoom.ts";

enableZoom();
loadPagesAhead();
// Fetch and evaluate the hydration modules during the navigation morph, but leave its DOM
// alone until the trip has its frames back (`settle.ts`).
const settled = morphSettled();
// The Effect UI pages carry their state in #state; hydrate them from their own entry, so a
// static-only page never loads the framework.
if (document.getElementById("app") !== null) {
  void import("./effect-client.ts")
    .then(({ hydrateWhen }) => hydrateWhen(settled))
    .catch((error) => console.error("The hydration entry failed to load", error));
}
// Recordings still start only once the page has settled.
void settled.then(autoplayVideos);
// After `enableZoom`: an enlarged artwork takes Escape first, before it can mean "go home".
enableKeys();
enablePreview();

// Restore the scroll position on back/forward navigation, which the sticky layout confuses.
const scrollKey = `gildrb:scroll:${location.pathname}${location.search}`;
history.scrollRestoration = "manual";
function saveScroll() {
  try {
    sessionStorage.setItem(scrollKey, JSON.stringify({ left: scrollX, top: scrollY }));
  } catch {
    // Storage may be unavailable; the browser's default then applies.
  }
}
addEventListener("pagehide", saveScroll);
document.addEventListener(
  "visibilitychange",
  () => document.visibilityState === "hidden" && saveScroll(),
);
addEventListener("pageshow", (event) => {
  const backForward = performance
    .getEntriesByType("navigation")
    .some((entry) => entry instanceof PerformanceNavigationTiming && entry.type === "back_forward");
  if (!event.persisted && !backForward) return;
  let position: { left: number; top: number } | null = null;
  try {
    position = JSON.parse(sessionStorage.getItem(scrollKey) ?? "null");
  } catch {
    return;
  }
  if (!position) return;
  const { left, top } = position;
  const restore = () => scrollTo({ left, top, behavior: "instant" });
  restore();
  requestAnimationFrame(() => {
    restore();
    requestAnimationFrame(restore);
  });
});

for (const link of document.querySelectorAll('a[href="#top"]')) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    scrollTo(0, 0);
    history.replaceState(null, "", location.href.replace(/#.*$/, ""));
  });
}

// Away from the live host (the dev server, a preview deployment), links to gildrb.com open the
// same page on this server, so a preview never jumps to the live site.
if (location.host !== new URL(origin).host) {
  document.addEventListener(
    "click",
    (event) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link?.href) return;
      const url = new URL(link.href);
      if (url.origin === origin) link.href = `${url.pathname}${url.search}${url.hash}`;
    },
    { capture: true },
  );
}

// Homepage: arrow keys step through the links and the table. Only the homepage has
// `site-title`.
if (document.getElementById("site-title")) {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const items = [
      ...document.querySelectorAll<HTMLElement>(
        "main a[href], main button:not([disabled]), main input:not([disabled]), [data-home-links] a[href], [data-home-links] button",
      ),
    ].filter(
      (item) =>
        item.tabIndex >= 0 &&
        !item.closest("[aria-hidden='true']") &&
        item.getClientRects().length > 0 &&
        getComputedStyle(item).visibility !== "hidden",
    );
    const current = items.findIndex((item) => item === document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[current === -1 ? 0 : (current + step + items.length) % items.length]?.focus();
  });
}

// Other pages: inside a list of links (Contact, Links, Sources), ↑ and ↓ step through
// that list; anywhere else the keys scroll the page as usual.
if (!document.getElementById("site-title")) {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    const active = document.activeElement;
    const list = active instanceof HTMLAnchorElement ? active.closest("nav") : null;
    if (!list) return;
    const links = [...list.querySelectorAll<HTMLElement>("a[href], button")].filter(
      (item) => item.getClientRects().length > 0,
    );
    const at = links.indexOf(active instanceof HTMLElement ? active : list);
    if (at === -1) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    links[(at + step + links.length) % links.length]?.focus();
  });
}

// /all?sort=…&direction=… mirrors the order chosen in the homepage table.
const allCases = document.querySelector<HTMLElement>("[data-all-cases]");
const params = new URLSearchParams(location.search);
const sortKey = params.get("sort");
const sortDirection = params.get("direction");
if (allCases && isSortKey(sortKey) && isSortDirection(sortDirection)) {
  const compare = compareRows(sortKey, sortDirection);
  const articles = [...allCases.querySelectorAll<HTMLElement>(":scope > figure")];
  allCases.append(...articles.toSorted((left, right) => compare(sortRow(left), sortRow(right))));
}

// /all?open=<id>, from an archive work elsewhere: that work comes first, at the top, and opens
// enlarged; sending it back shows the whole archive around it.
const opened = allCases?.querySelector<HTMLElement>(
  `:scope > figure[data-work="${CSS.escape(params.get("open") ?? "")}"]`,
);
if (allCases && opened) {
  allCases.prepend(opened);
  const zoom = opened.querySelector<HTMLButtonElement>("[data-zoom]");
  // After the first layout, so the enlargement starts from the tile's place in the grid.
  if (zoom) requestAnimationFrame(() => zoom.click());
}

function sortRow(element: HTMLElement) {
  return {
    date: element.dataset.date ?? "",
    title: element.dataset.title ?? "",
  };
}

function isSortKey(value: string | null): value is SortKey {
  return value === "date" || value === "title";
}

function isSortDirection(value: string | null): value is SortDirection {
  return value === "ascending" || value === "descending";
}
