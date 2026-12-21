import { fontGate } from "./entry.ts";
import { morphCss, morphScript, staticMorphCss } from "./morph.ts";
import { pageScrollbar } from "./scrollbar.ts";
import { previewScript, themeCss } from "./theme.ts";
import { colors, pageColor } from "./tokens.stylex.ts";
import { versioned } from "./versioned.ts";
import { ui } from "./ui.ts";
import { x } from "./x.ts";

// Each face is subset to exactly its range, so declare it to the browser. Allo
// also carries Latin Extended-A, for names such as Bēhance; the monospace face does not need it.
const monoRanges =
  "U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2010-205E,U+20AC,U+2122,U+2190-21FF,U+2212,U+2500-257F";
const alloRanges = `${monoRanges},U+0100-017F`;

// One URL per face, shared by its @font-face and its preload so the browser fetches it once.
const alloUrl = versioned("/fonts/allo.woff2");
const monoUrl = versioned("/fonts/paper-mono.woff2");

/** The few rules StyleX cannot attach to an element, layered beneath StyleX's own layers. */
export const globalCss = [
  "@layer reset;",
  `@font-face{font-family:"Allo";font-weight:380 600;font-display:swap;src:url("${alloUrl}") format("woff2");unicode-range:${alloRanges}}`,
  `@font-face{font-family:"Paper Mono";font-weight:400;font-display:optional;src:url("${monoUrl}") format("woff2");unicode-range:${monoRanges}}`,
  // Arial (or metric-identical Liberation Sans) scaled to Allo's metrics, so text laid out
  // before the web font arrives does not move when it does.
  '@font-face{font-family:"Allo Fallback";src:local("Arial"),local("Liberation Sans");size-adjust:105.32%;ascent-override:91.98%;descent-override:22.9%;line-gap-override:0%}',
  // Headings take their weight from their styles, never the browser's bold: Allo stops at 600,
  // so a heading left bold, even a hidden one, would be drawn in a faked weight.
  "@layer reset{*{margin:0;padding:0;box-sizing:border-box}h1,h2,h3,h4,h5,h6{font-weight:inherit}}",
  // The browser's own scrollbar never shows, in any frame: the page keeps one width everywhere
  // and never shifts when it becomes scrollable. The site's own scrollbar takes its place
  // (`scrollbar.ts`), and without JavaScript the page still scrolls by wheel, touch and keys.
  "html{scrollbar-width:none}html::-webkit-scrollbar{display:none}",
  `::selection{color:${colors.bg};background:${colors.primary}}`,
  // A touch shows nothing: no grey tap flash, and no press state takes its place.
  "a,button{-webkit-tap-highlight-color:transparent}",
  // In-page links glide unless motion is reduced. Between pages, only a project's title moves
  // (`morph.ts`).
  "@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}",
  // The site's own scrollbar (`scrollbar.ts`): a thumb at rest only while the page scrolls, on
  // hover, in focus or dragged, fading out 0.6s after it stops; resting on it or dragging it
  // widens it a little over 0.14s. States follow superlogical.com's; the resting width is 6.6px.
  "[data-pagebar]{position:fixed;inset-block:2px;inset-inline-end:4px;width:10px;z-index:200;opacity:0;pointer-events:none;touch-action:none;user-select:none;outline:none}",
  "[data-pagebar][data-scrollable]{opacity:1;pointer-events:auto}",
  "[data-pagebar][data-dragging]{cursor:ns-resize}",
  [
    "[data-pagebar] .thumb{position:absolute;inset-block-start:0;inset-inline:auto 2px;width:6.6px;height:var(--pagebar-thumb,0px);min-height:32px;border-radius:999px;",
    "background:color-mix(in oklab,currentColor,transparent 45%);box-shadow:0 0 0 1px rgb(0 0 0 / 0.06);",
    "opacity:0;will-change:width,height,margin-block-start,transform;",
    "transition-property:width,height,margin-block-start,background-color,opacity;",
    "transition-duration:.14s,.14s,.14s,.14s,.6s;transition-timing-function:cubic-bezier(.2,.8,.2,1)}",
  ].join(""),
  "[data-pagebar][data-shown] .thumb{opacity:1;transition-duration:.14s,.14s,.14s,.14s,90ms}",
  "[data-pagebar]:hover .thumb,[data-pagebar]:focus-visible .thumb,[data-pagebar][data-dragging] .thumb{opacity:1;width:9px;height:calc(var(--pagebar-thumb,0px) + 2px);margin-block-start:-1px;transition-duration:.14s,.14s,.14s,.14s,90ms}",
  "[data-pagebar]:focus-visible .thumb{background:color-mix(in oklab,currentColor,transparent 30%)}",
  "@media (min-width:40rem){[data-pagebar]{inset-block:7px;width:16px}[data-pagebar] .thumb{inset-inline:auto 0}}",
  "@media (pointer:coarse){[data-pagebar] .thumb{min-height:48px;transition-property:width,background-color,opacity;transition-duration:.3s,.14s,.6s;transition-timing-function:cubic-bezier(.22,1,.36,1),cubic-bezier(.2,.8,.2,1),cubic-bezier(.2,.8,.2,1)}[data-pagebar][data-shown] .thumb{transition-duration:.3s,.14s,90ms}}",
  "@media (prefers-reduced-motion:reduce){[data-pagebar] .thumb{transition-duration:.01ms!important}}",
  // Where supported, the page's own scroll moves the thumb (`scrollbar.ts`), in step with it.
  "@keyframes pagebar-travel{from{transform:translateY(0)}to{transform:translateY(var(--pagebar-travel,0px))}}",
  "@supports (animation-timeline:scroll()){[data-pagebar] .thumb{animation:pagebar-travel linear both;animation-timeline:scroll(root block)}}",
  morphCss,
  // Without JavaScript, CSS names what travels between pages instead (`staticMorphCss`).
  `@media (scripting:none){${staticMorphCss}}`,
].join("\n");

// Defined in the head and run at the body's end so the scrollbar does not wait for hydration.
// The title transition listens from the head, before the page's first frame.
export const headScript = `window.__pageScrollbar=${pageScrollbar.toString()};${morphScript}`;
const bodyScript = "__pageScrollbar()";

/**
 * Chrome prerenders a page of this site once a pointer rests on its link (about 200ms) or presses
 * it, so the page opens whole, images included. Files (`.md`, `.xml`, downloads) are left alone.
 * Other browsers ignore this; `ahead.ts` loads the images there.
 */
const speculationRules = scriptJson({
  prerender: [
    {
      where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/*.*" } }] },
      eagerness: "moderate",
    },
  ],
});

/**
 * JSON safe inside a `<script>`: `<`, `>` and `&` cannot close the element or open a comment,
 * and the line separators JavaScript once rejected in strings are escaped too.
 */
export function scriptJson(value: unknown, indent?: number): string {
  return JSON.stringify(value, null, indent)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

/** What the pages need from the build: the client entry, the collected CSS, the share image. */
export type Assets = {
  script: string;
  css: string;
  /** The link-preview image rendered at build time (`og.tsx`), stamped with its hash. */
  shareImage: string;
};

/** The component a page's state hydrates, keyed as the shell marks it. */
type PageName = "HomePage" | "DocPage" | "AllPage" | "CasePage" | "ProductPage";

/** What `HtmlServer.renderToHtml` hands back, with its state already serialized. */
type PageRendered = {
  html: string;
  head: string;
  htmlAttributes: string;
  bodyAttributes: string;
  state: string;
};

/**
 * The HTML document of an Effect UI page: the shared head, theme bootstrap and inlined CSS of
 * every page (`layout.tsx`'s `Document`), with the framework's own head entries and body. The
 * page's raw tags (its Markdown alternates, a hero preload, a travel rule) come in `extras`.
 */
export function EffectDocument(options: {
  assets: Assets;
  page: PageName;
  rendered: PageRendered;
  /** Preload the monospace face for pages that show code or the terminal demo. */
  mono: boolean;
  extras: string;
}): string {
  const { assets, page, rendered, mono, extras } = options;
  return `<!doctype html>
<html lang="en" ${rendered.htmlAttributes}>
  <head>
    <meta charset="UTF-8" />
    <!-- \`viewport-fit=cover\`: Safari reports its bottom bar and the notch as safe-area insets,
        which the page's margins clear. -->
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <!-- The page color first, so no frame shows the browser's white canvas (see \`themeCss\`).
        The \`theme-color\` tags follow the system scheme; the preview script swaps the favicon,
        so it comes after it. -->
    <style>${themeCss}</style>
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="${pageColor.dark}" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="${pageColor.light}" />
    <link id="favicon" rel="icon" type="image/svg+xml" href="/favicon.svg?v=7" />
    <script data-cfasync="false">${previewScript}</script>
    <!-- Hold the first paint until the whole page is parsed and aligned, so it never arrives
        in pieces or shifts. -->
    <link rel="expect" href="#aligned" blocking="render" />
    ${rendered.head}
    ${extras}
    <link rel="preload" href="${alloUrl}" as="font" type="font/woff2" crossorigin="anonymous" />
    ${
      mono
        ? `<link rel="preload" href="${monoUrl}" as="font" type="font/woff2" crossorigin="anonymous" />`
        : ""
    }
    <style>${globalCss}
${assets.css}</style>
    <script data-cfasync="false">${headScript}</script>
    <!-- After the stylesheet, so the @font-face rules exist when the gate asks for them. -->
    <script data-cfasync="false">${fontGate}</script>
    <script type="speculationrules">${speculationRules}</script>
    <!-- High priority: the page reacts to the pointer (the enlargement) as soon as it shows.
        A module script never blocks the first paint. -->
    <script data-cfasync="false" type="module" src="${assets.script}" fetchpriority="high"></script>
  </head>
  <body id="top" ${rendered.bodyAttributes}>
    <div class="${x(ui.srOnly)}" id="status" role="status" aria-live="polite" aria-atomic="true"></div>
    <div id="app" data-page="${page}">${rendered.html}</div>
    <script type="application/json" id="state">${rendered.state}</script>
    <!-- Align the layout before the first paint (see the render-blocking \`expect\` in <head>),
        and start the scrollbar, so scrolling on arrival finds it. -->
    <script data-cfasync="false">${bodyScript}</script>
    <div id="aligned" hidden></div>
  </body>
</html>
`;
}
