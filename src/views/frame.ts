import { Head, type View } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import * as stylex from "@stylexjs/stylex";
import { Email } from "../components/email.ts";
import { origin, person, signature } from "../site.ts";
import { baseline, colors, fontFeatures, media, space, typeScale } from "../tokens.stylex.ts";
import { ui, untranslated } from "../ui.ts";
import { Links } from "./links.ts";
import { x } from "../x.ts";

/** The phone page's side margin, half a line; the sticky name bar bleeds across it to the
 *  viewport edge. */
const phoneGutter = `calc(${space.sectionGap} / 2)`;
/** The left one, wider beside a notch. */
const phoneGutterLeft = `max(${phoneGutter}, env(safe-area-inset-left))`;
/**
 * Phones wider than the text's column (tablets, narrow windows) centre the whole page on it, name
 * bar included, so nothing stands apart at the viewport's edges. In the wrapper and on fixed
 * elements `100%` is the viewport's width.
 */
const phoneMargin = `calc((100% - ${space.contentColumn}) / 2)`;
const phoneInsetLeft = `max(${phoneGutterLeft}, ${phoneMargin})`;
// The scrollbar's widest thumb (9px hovered at its 4px inset) plus a clear unit beside the text.
const pagebarRoom = `calc(${space.unit} + 13px)`;
const phoneInsetRight = `max(${phoneGutter}, env(safe-area-inset-right), ${phoneMargin}, ${pagebarRoom})`;

export const layoutStyles = stylex.create({
  // The background lives on <html> too, so the held first frame is already the theme color.
  html: {
    backgroundColor: colors.bg,
    colorScheme: colors.scheme,
  },
  body: {
    // Held hidden by the font gate until Allo is ready; see `fontGate`.
    visibility: "var(--first-paint, visible)",
    // No background: the canvas's comes from <html>, and the grid (`grid.ts`) lies under the
    // body's paint, so any fill here would cover it.
    color: colors.primary,
    fontFeatureSettings: fontFeatures.interface,
    fontWeight: typeScale.textWeight,
    // Every element sets its own size; this keeps stray whitespace from adding height.
    fontSize: "1px",
    lineHeight: 1.5,
    WebkitFontSmoothing: "antialiased",
    MozOsxFontSmoothing: "grayscale",
    WebkitTextSizeAdjust: "100%",
    textRendering: "optimizeLegibility",
  },
  homeBody: { minHeight: "100dvh" },
  caseBody: { minHeight: "100vh" },
  wrapper: {
    // A minimum margin: the layout keeps its full width until the viewport cannot fit it. Four
    // units, a sidebar pitch. Beside a notch the margin grows to clear it (`viewport-fit=cover`).
    paddingLeft: {
      default: `max(calc(4 * ${space.unit}), env(safe-area-inset-left))`,
      [media.mobile]: phoneInsetLeft,
    },
    paddingRight: {
      default: `max(calc(4 * ${space.unit}), env(safe-area-inset-right))`,
      [media.mobile]: phoneInsetRight,
    },
  },
  /** Desktop: sidebar and content, one block centred in the wrapper at every width. */
  layout: {
    display: "grid",
    gridTemplateColumns: {
      default: `${space.sidebarColumn} 1fr`,
      [media.mobile]: "minmax(0, 1fr)",
    },
    maxWidth: `calc(${space.sidebarColumn} + ${space.layoutGap} + ${space.contentColumn})`,
    margin: "0 auto",
    minHeight: { default: "100vh", [media.mobile]: "auto" },
    gap: { default: space.layoutGap, [media.mobile]: 0 },
  },
  /**
   * Phones: the page ends a section gap below its last row, and clears Safari's bottom bar,
   * which floats over the page. A column at least the viewport tall keeps a short inner
   * page's signature at the foot.
   */
  // StyleX merges by property: `display` and `minHeight` here replace `layout`'s whole value, so
  // the desktop defaults are restated.
  caseLayout: {
    display: { default: "grid", [media.mobile]: "flex" },
    flexDirection: { default: null, [media.mobile]: "column" },
    minHeight: { default: "100vh", [media.mobile]: "100dvh" },
    paddingBottom: {
      default: null,
      [media.mobile]: `calc(${space.sectionGap} + env(safe-area-inset-bottom))`,
    },
  },
  homeLayout: {
    // Desktop: name and introduction, links beside the table, then the preview room.
    // Phones: these same elements follow their document order.
    gridTemplateRows: {
      default: null,
      [media.desktop]: "auto auto 1fr",
    },
    rowGap: 0,
    paddingBlock: { default: null, [media.desktop]: space.pageInset },
    minHeight: "100dvh",
    alignContent: { default: null, [media.mobile]: "start" },
    paddingBottom: {
      default: space.pageInset,
      [media.mobile]: `calc(${space.sectionGap} + env(safe-area-inset-bottom))`,
    },
  },
  sidebar: {
    position: { default: "sticky", [media.mobile]: "relative" },
    top: 0,
    zIndex: 100,
    height: { default: "100vh", [media.mobile]: "auto" },
    padding: { default: `${space.pageInset} 0`, [media.mobile]: 0 },
    display: { default: "flex", [media.mobile]: "contents" },
    flexDirection: "column",
  },
  /** Homepage desktop: content shares three subgrid rows (introduction, table, previews). */
  homeColumn: {
    position: { default: null, [media.desktop]: "static" },
    display: { default: null, [media.desktop]: "grid", [media.mobile]: "contents" },
    gridRow: { default: null, [media.desktop]: "1 / 4" },
    gridTemplateRows: { default: null, [media.desktop]: "subgrid" },
    height: { default: null, [media.desktop]: "auto" },
    minHeight: { default: null, [media.desktop]: 0 },
    padding: { default: null, [media.desktop]: 0 },
  },
  /** Only the name row belongs to the homepage sidebar; the links are a sibling below. */
  homeSidebar: {
    gridColumn: { default: null, [media.desktop]: 1 },
    gridRow: { default: null, [media.desktop]: 1 },
  },
  content: {
    minWidth: 0,
    width: "100%",
    maxWidth: space.contentColumn,
    padding: { default: `${space.pageInset} 0`, [media.mobile]: 0 },
    display: { default: "flex", [media.mobile]: "contents" },
    flexDirection: "column",
  },
  // Focused only through the skip link, which is its own cue.
  skipTarget: { position: "absolute", outline: "none" },
  /**
   * Hidden until focused, then set exactly over the name: same type, same place (the sidebar's
   * inset on desktop, the name bar's padding on phones), on the page color.
   */
  skip: {
    position: { default: "absolute", [media.mobile]: "fixed" },
    top: { default: space.pageInset, [media.mobile]: space.sectionGap },
    left: { default: 0, [media.mobile]: phoneInsetLeft },
    zIndex: 102,
    lineHeight: space.linkLineHeight,
    textDecoration: "none",
    backgroundColor: colors.bg,
    clipPath: { default: "inset(50%)", ":focus-visible": "none" },
  },
  homeContent: { gridColumn: { default: null, [media.desktop]: 2 } },
  /** Case pages' text: `ui.text`, so it follows the reader's font size from tablets up. The
   *  page's name (`case.tsx`) opens it at the page's inset, on the name's row. */
  caseContent: { minHeight: "100vh" },
  name: {
    lineHeight: space.linkLineHeight,
    marginBottom: { default: space.groupGap, [media.mobile]: space.sectionGap },
    alignContent: "start",
    gridColumn: { default: null, [media.mobile]: 1 },
    order: { default: null, [media.mobile]: 1 },
    // Desktop keeps the heading's baseline shift (`ui.heading`); phones pin the name bar on top.
    position: { default: "relative", [media.mobile]: "sticky" },
    top: { default: baseline.heading, [media.mobile]: 0 },
    zIndex: { default: null, [media.mobile]: 100 },
    // iOS Safari tints its top bar from a fixed or sticky element at least 90% of the viewport
    // wide, then keeps that color after any tap, so the bar is only as wide as its text. It has
    // no background of its own: content passes behind it and the top bar follows the page. A
    // solid backing was tried: Safari draws the page under its translucent top bar, where no
    // backing reaches, so content showed above it with a hard cut. A halo in the page's colour
    // behind the letters was tried too, and read as a drop shadow; the letters stand bare.
    width: { default: null, [media.mobile]: "fit-content" },
    maxWidth: { default: null, [media.mobile]: "100%" },
    // Phones: the bar's top padding takes the heading's baseline shift (`baseline.heading`, which
    // `top` cannot carry on a sticky bar) and the bottom padding gives it back, so the bar's
    // height and everything under it stay put.
    padding: {
      default: null,
      [media.mobile]: `calc(${space.sectionGap} + ${baseline.heading}) 0 calc(${space.unit} - ${baseline.heading})`,
    },
  },
  homeName: {
    gridRow: 1,
    alignSelf: "start",
    order: 0,
    position: "relative",
  },

  /** Inner pages: the name block, one line on desktop; phones put the page after a bar. */
  caseName: {
    display: "flex",
    flexDirection: { default: "column", [media.mobile]: "row" },
    alignItems: { default: "start", [media.mobile]: "baseline" },
    whiteSpace: "nowrap",
  },
  /** Phones: the trail's bar — no state, as the grey name it follows. */
  crumb: {
    display: { default: "none", [media.mobile]: "inline" },
    color: colors.tertiary,
    paddingInline: space.unit,
  },
  /** Phones: the page's name in the pinned trail, after the bar (`Name`). */
  mobilePage: {
    display: { default: "none", [media.mobile]: "block" },
    color: colors.primary,
  },
  /** Phones: last in an inner page's flow. Desktop keeps the signature in `Links`. */
  signature: {
    display: { default: "block", [media.desktop]: "none" },

    order: { default: null, [media.mobile]: 6 },
    paddingTop: space.sectionGap,
    paddingBottom: space.touchInset,
    marginTop: { default: null, [media.mobile]: "auto" },
  },
  /**
   * The parent: the same name, in the same type and place as on the homepage, so only its color
   * changes between pages. Gray until hovered or focused; the page under it is in full contrast.
   */
  home: {
    color: {
      default: colors.tertiary,
      ":hover": { [media.hover]: colors.primary },
      ":focus-visible": colors.primary,
    },
    textDecoration: "none",
  },
});

/**
 * Two columns on desktop (sidebar, content), one flowing grid on phones where the sidebar and
 * content dissolve (`display: contents`) so their children can be ordered together.
 */
export const Shell = <M>(h: Html.H<M>, home: boolean, children: View.Children<M, never>) =>
  h.div
    .class(x(layoutStyles.wrapper))
    .children(
      h.div
        .class(x(layoutStyles.layout, home ? layoutStyles.homeLayout : layoutStyles.caseLayout))
        .children(children),
    );

/** The sidebar: the skip link, the name, and where people find Gil (`Links`). */
export const Sidebar = <M>(h: Html.H<M>, home: boolean, label: Record<string, string>) =>
  h.aside
    .class(x(layoutStyles.sidebar, home && [layoutStyles.homeColumn, layoutStyles.homeSidebar]))
    .attrs(label)
    .children(
      h.a
        .class(x(ui.heading, ui.focusRing, layoutStyles.skip))
        .attr("href", "#content")
        .children(h.span.attr("data-nosnippet", "").children("Skip to content")),
    );

/** The content column: the skip link's target, the page, and the phone signature. */
export const Main = <M>(h: Html.H<M>, home: boolean, children: View.Children<M, never>) =>
  h.main
    .class(
      x(
        layoutStyles.content,
        home
          ? [layoutStyles.homeColumn, layoutStyles.homeContent]
          : [ui.text, layoutStyles.caseContent],
      ),
    )
    .children(
      // The skip link's target. `<main>` itself cannot take focus on phones, where it is
      // `display: contents`; this marker can, and being out of flow it takes no grid cell.
      h.span.class(x(layoutStyles.skipTarget)).attrs({ id: "content", tabindex: "-1" }),
      children,
      // Inner pages keep their phone signature after the content and navigation.
      // The homepage's single navigation owns its signature at every width.
      !home && phoneSignature(h),
    );

/** The phone signature, at the foot of an inner page. */
const phoneSignature = <M>(h: Html.H<M>) =>
  h.p.class(x(ui.label, layoutStyles.signature)).children(signature);

/**
 * The site's name: the homepage's `<h1>` with the phone toggle; elsewhere a grey link home.
 * Phones add the page after a bar.
 */
export const Name = <M>(h: Html.H<M>, current?: string) => {
  if (current === undefined) {
    return h.h1
      .class(x(ui.heading, layoutStyles.name, layoutStyles.homeName))
      .attrs({ id: "site-title", itemProp: "name", ...untranslated })
      .children(person.name);
  }
  return h.p.class(x(ui.heading, layoutStyles.name, layoutStyles.caseName)).children(
    h.a
      .class(x(ui.target, ui.focusRing, ui.respond, layoutStyles.home))
      .attrs({ href: "/", ...untranslated })
      .children(person.name),
    // Phones: the trail in the pinned bar — the name, the bar (no state), the page.
    h.span.class(x(layoutStyles.crumb)).attr("aria-hidden", "true").children("|"),
    h.span.class(x(layoutStyles.mobilePage)).attr("data-morph", "page").children(current),
  );
};

type FrameOptions = {
  /** The canonical URL. */
  url: string;
  title: string;
  type: "article" | "website";
  description: string;
  shareDescription?: string;
  /** A stamped site path, see `versioned`. */
  image?: string | undefined;
  home: boolean;
  jsonLd?: object | undefined;
};

/** Every inner page's head: identity, sharing, the Markdown alternates, and the machine data. */
export const frameHead = (options: FrameOptions) => {
  const title = options.title;
  const description = options.description;
  const shareDescription = options.shareDescription ?? description;
  const image = options.image ?? placeholderImage();
  return [
    HtmlHead.htmlClass(x(layoutStyles.html)),
    HtmlHead.bodyClass(
      x(ui.sans, layoutStyles.body, options.home ? layoutStyles.homeBody : layoutStyles.caseBody),
    ),
    Head.title(title),
    HtmlHead.meta({ name: "description", content: description }),
    HtmlHead.meta({ name: "author", content: person.name }),
    HtmlHead.meta({ name: "creator", content: person.name }),
    HtmlHead.meta({ name: "robots", content: "index, follow, max-image-preview:large" }),
    HtmlHead.link({ rel: "canonical", href: options.url }),
    HtmlHead.meta({ property: "og:type", content: options.type }),
    HtmlHead.meta({ property: "og:url", content: options.url }),
    HtmlHead.meta({ property: "og:title", content: title }),
    HtmlHead.meta({ property: "og:description", content: shareDescription }),
    HtmlHead.meta({ property: "og:image", content: `${origin}${image}` }),
    HtmlHead.meta({ name: "twitter:card", content: "summary_large_image" }),
    HtmlHead.meta({ name: "twitter:title", content: title }),
    HtmlHead.meta({ name: "twitter:description", content: shareDescription }),
    HtmlHead.meta({ name: "twitter:image", content: `${origin}${image}` }),
    ...(options.jsonLd === undefined ? [] : [HtmlHead.jsonLd(options.jsonLd)]),
  ];
};

/** The homepage's share image, the preview pages fall back to. Set once by the build. */
let shareImageFallback = "/images/og-image.png";
export function setShareImage(path: string): void {
  shareImageFallback = path;
}
function placeholderImage(): string {
  return shareImageFallback;
}

/**
 * An inner page: the shell, the sidebar with the name and the links, the page's name at the top,
 * then the page.
 */
export const frame = <M>(
  h: Html.H<M>,
  options: {
    current: string;
    home: boolean;
    /** The archive page makes the page's name its `<h1>`. */
    heading: boolean;
    children: View.Children<M, never>;
  },
) =>
  Shell(h, options.home, [
    Sidebar(h, options.home, { "aria-label": `${options.current} navigation` }).children(
      Name(h, options.home ? undefined : options.current),
      Links(h, "Page", Email(h, { key: "email" })),
    ),
    Main(h, options.home, [
      (options.heading ? h.h1 : h.p)
        .class(x(ui.heading, caseStyles.pageTitle))
        .attr("data-morph", "page")
        .children(options.current),
      ...options.children,
    ]),
  ]);

export const caseStyles = stylex.create({
  column: { width: `min(100%, ${space.contentColumn})`, marginInline: "auto" },
  /** The page's name at the top of the content: the name's size, on the name's row. */
  pageTitle: {
    color: colors.primary,
    textDecoration: "none",
    lineHeight: space.linkLineHeight,
    // As wide as its text, as the row's title it travels from (`morph.ts`).
    alignSelf: "start",
    // The article starts on Contact's line, one empty line below the name's (`layout.tsx`).
    display: { default: "block", [media.mobile]: "none" },
    marginBottom: {
      default: space.sectionContentGap,
      [media.desktop]: `calc(5 * ${space.unit})`,
    },
  },
  phoneItem: {
    gridColumn: { default: null, [media.mobile]: "1 / -1" },
    order: { default: null, [media.mobile]: 5 },
  },
  /**
   * The next projects: one empty line below the text, on desktop at the column's foot.
   */
  next: {
    marginTop: { default: space.groupGap, [media.desktop]: "auto" },
    paddingTop: { default: null, [media.desktop]: space.groupGap },
  },
  /** The homepage table's columns. */
  nextList: {
    display: "grid",
    gridTemplateColumns: space.projectColumns,
    columnGap: { default: space.tableGap, [media.mobile]: space.mobileTableGap },
  },
});
