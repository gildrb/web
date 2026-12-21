import { fontGate } from "./entry.ts";
import { morphCss, morphScript, staticMorphCss } from "./morph.ts";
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
  `::selection{color:${colors.bg};background:${colors.primary}}`,
  // A touch shows nothing: no grey tap flash, and no press state takes its place.
  "a,button{-webkit-tap-highlight-color:transparent}",
  // In-page links glide unless motion is reduced. Between pages, only a project's title moves
  // (`morph.ts`).
  "@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}",
  morphCss,
  // Without JavaScript, CSS names what travels between pages instead (`staticMorphCss`).
  `@media (scripting:none){${staticMorphCss}}`,
].join("\n");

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
  /** Emitted static dependencies per page; null while the dev server serves source modules. */
  modulepreloads: Record<PageName, readonly string[]> | null;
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
  // Keep public contact text intact at the CDN instead of decoding it after paint.
  return `<!doctype html>
<html lang="en" ${rendered.htmlAttributes}>
  <head>
    <meta charset="UTF-8" />
    <!-- \`viewport-fit=cover\`: Safari reports its bottom bar and the notch as safe-area insets,
        which the page's margins clear. -->
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="preload" href="${alloUrl}" as="font" type="font/woff2" crossorigin="anonymous" />
    ${
      mono
        ? `<link rel="preload" href="${monoUrl}" as="font" type="font/woff2" crossorigin="anonymous" />`
        : ""
    }
    ${(assets.modulepreloads?.[page] ?? [])
      .map((href) => `<link rel="modulepreload" href="${href}" crossorigin="anonymous" />`)
      .join("\n    ")}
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
    <style>${globalCss}
${assets.css}</style>
    <!-- The title transition listens from the head, before the page's first frame. -->
    <script data-cfasync="false">${morphScript}</script>
    <!-- After the stylesheet, so the @font-face rules exist when the gate asks for them. -->
    <script data-cfasync="false">${fontGate}</script>
    <script type="speculationrules">${speculationRules}</script>
    <!-- High priority: the page reacts to the pointer (the enlargement) as soon as it shows.
        A module script never blocks the first paint. -->
    <script data-cfasync="false" type="module" src="${assets.script}" fetchpriority="high"></script>
  </head>
  <body id="top" ${rendered.bodyAttributes}>
    <div class="${x(ui.srOnly)}" id="status" role="status" aria-live="polite" aria-atomic="true"></div>
    <!--email_off--><div id="app" data-page="${page}">${rendered.html}</div><!--/email_off-->
    <script type="application/json" id="state">${rendered.state}</script>
    <!-- The whole page is parsed before the first paint (see the render-blocking \`expect\`
        in <head>). -->
    <div id="aligned" hidden></div>
  </body>
</html>
`;
}
