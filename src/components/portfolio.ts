import { Mount, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Effect, Queue, Schema, Stream } from "effect";
import * as stylex from "@stylexjs/stylex";
import { Email } from "./email.ts";
import { Row } from "../views/row.ts";
import { Links, Signature } from "../views/links.ts";
import { Figures } from "../views/figures.ts";
import { slotStyles } from "../preview-frame.ts";
import { groups, projects } from "../site.ts";
import { colors, listMarker, media, rootMarker, rowMarker, space } from "../tokens.stylex.ts";
import { ui } from "../ui.ts";
import { x } from "../x.ts";

export const PortfolioMessage = UiSchema.TaggedEnum({
  ChangedEdges: { top: Schema.Boolean, bottom: Schema.Boolean },
});
export type PortfolioMessage = typeof PortfolioMessage.Type;

/** The years the archive's work was made. Most archive pieces carry no date in `media.ts`, so the
 * span is stated here rather than derived from the dated cases. */
const archiveSpan = "2018–2026";

/**
 * Watches the list's scroller (the list on phones, the section on dense desktops) while the page
 * lacks scroll-driven animations, which fade the edges in CSS from frame one.
 */
const WatchEdges = Mount.makeStream("WatchEdges", {}, (node: HTMLElement) =>
  Stream.callback<PortfolioMessage>((queue) =>
    Effect.gen(function* () {
      if (CSS.supports("animation-timeline: scroll()")) {
        Queue.endUnsafe(queue);
        return;
      }
      const scrollers = [...node.querySelectorAll<HTMLElement>("[data-scroll-list]")];
      let scroller: HTMLElement | undefined;
      const read = () => {
        const top = scroller !== undefined && scroller.scrollTop > 1;
        const bottom =
          scroller !== undefined &&
          scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 1;
        // Keep the pre-paint fallback in sync after scrolling, not only after `align.ts` runs.
        node.style.setProperty("--list-overflows", bottom ? "1" : "0");
        Queue.offerUnsafe(queue, PortfolioMessage.ChangedEdges({ top, bottom }));
      };
      const refresh = () => {
        const next = scrollers.find((element) => getComputedStyle(element).overflowY === "auto");
        if (next !== scroller) {
          scroller?.removeEventListener("scroll", read);
          scroller = next;
          scroller?.addEventListener("scroll", read, { passive: true });
        }
        read();
      };
      const observer = new ResizeObserver(refresh);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer.disconnect();
          scroller?.removeEventListener("scroll", read);
          window.removeEventListener("resize", refresh);
        }),
      );
      observer.observe(node);
      for (const element of scrollers) observer.observe(element);
      window.addEventListener("resize", refresh, { passive: true });
      refresh();
    }),
  ),
);

/** The homepage table: Projects, then Work, each under a label in the header's place. The second
 * label stands two row pitches below the last row, keeping the 40px rhythm the sidebar aligns
 * to. Archive closes Work. Edge fades show while the list scrolls. */
export const Portfolio = Html.component({
  name: "Portfolio",
  props: Schema.Struct({ more: Schema.Number }),
  model: Schema.Struct({
    top: Schema.Boolean,
    bottom: Schema.Boolean,
  }),
  message: PortfolioMessage,
}).make({
  init: () => ({ top: false, bottom: false }),
  update: {
    ChangedEdges: ($, { top, bottom }) => $.evolve({ top, bottom }),
  },
  view: (h, model) => {
    const { more } = h.props;
    return h.div
      .class(x(styles.frame, model.top && styles.fadeTop, model.bottom && styles.fadeBottom))
      .attrs({ "data-portfolio": "" })
      .onMount(WatchEdges())
      .children(
        h.section
          .class(x(styles.section))
          .attrs({ "data-scroll-list": "", "aria-labelledby": "portfolio-title" })
          .children(
            h.h2.class(x(ui.srOnly)).id("portfolio-title").children("Work"),
            h.div
              .class(x(listMarker, styles.list))
              .attrs({ "data-rows": "", "data-scroll-list": "" })
              .children(
                ...groups.map((group, index) =>
                  h.div
                    .key(group)
                    .class(x(styles.group))
                    .attrs({ "data-group": group })
                    .children(
                      h.h3
                        .class(x(ui.label, ui.sans, styles.label, index > 0 && styles.laterLabel))
                        .children(group),
                      ...projects
                        .filter((project) => project.group.$ === group)
                        .map((project, row) => Row(h, project, row === 0, true)),
                      group === "Projects" &&
                        // Room for a project's preview, which `preview.ts` opens (`slotStyles`).
                        h.div
                          .class(x(slotStyles.height, styles.slot))
                          .attrs({ "aria-hidden": "true", "data-slot": "" }),
                      group === "Work" &&
                        h.a
                          .class(x(rowMarker, ui.text, ui.respond, ui.row, styles.archive))
                          .attr("href", "/all")
                          .children(
                            h.span
                              .class(x(ui.emphasis, ui.respondCell, styles.title))
                              .attr("data-morph", "row")
                              .children("Archive"),
                            h.span
                              .class(x(ui.respondCell, styles.more))
                              .children(Figures(h, String(more)), " more"),
                            h.span
                              .class(x(ui.respondCell, styles.span))
                              .children(Figures(h, archiveSpan)),
                          ),
                    ),
                ),
                // Phones: Contact and Links at the list's end, so they are reached by scrolling,
                // not by a hidden control.
                Links(h, "List", Email(h, { key: "email" })),
              ),
            // Phones: the signature pinned below the scrolling list, one pitch below Archive.
            Signature(h, styles.signature),
          ),
      );
  },
});

const scrollDriven = "@supports (animation-timeline: scroll())";

// The top fade appears once the list scrolls; the bottom one leaves at the end.
const revealTop = stylex.keyframes({ "0%": { opacity: 0 }, "4%, 100%": { opacity: 1 } });
const hideBottom = stylex.keyframes({ "0%, 96%": { opacity: 1 }, "100%": { opacity: 0 } });

const styles = stylex.create({
  frame: {
    display: "grid",
    // Both groups share these columns, so their descriptors start in one place on every screen.
    gridTemplateColumns: space.projectColumns,
    columnGap: { default: space.tableGap, [media.mobile]: space.mobileTableGap },
    // Dense desktop viewports (`align.ts`) borrow the phone layout.
    gridTemplateRows: {
      default: null,
      [media.mobile]: "minmax(0, 1fr)",
      [stylex.when.ancestor("[data-dense]", rootMarker)]: {
        [media.desktop]: "minmax(0, 1fr)",
      },
    },
    gridColumn: { default: null, [media.mobile]: "1 / -1" },
    gridRow: { default: null, [media.mobile]: 4, [media.desktop]: 2 },
    alignSelf: {
      default: null,
      [media.desktop]: "start",
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: "stretch" },
    },
    containerType: "inline-size",
    position: {
      default: null,
      [media.mobile]: "relative",
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: "relative" },
    },
    minHeight: {
      default: null,
      [media.mobile]: 0,
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: 0 },
    },
    marginBottom: {
      default: space.textMediaGap,
      // Phones: above Safari's bottom bar too, which floats over the page.
      [media.mobile]: `calc(${space.sectionGap} + env(safe-area-inset-bottom))`,
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: 0 },
    },
    timelineScope: "--portfolio",
    "::before": {
      content: {
        default: null,
        [media.mobile]: '""',
        [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: '""' },
      },
      top: 0,
      backgroundImage: `linear-gradient(to bottom, ${colors.bg}, transparent)`,
      opacity: 0,
      position: "absolute",
      insetInline: 0,
      zIndex: 2,
      // One row tall: at most one row passes under the fade.
      height: space.touchTarget,
      pointerEvents: "none",
      animationName: { default: null, [scrollDriven]: revealTop },
      animationTimeline: "--portfolio",
      animationTimingFunction: "linear",
      animationFillMode: "both",
    },
    "::after": {
      content: {
        default: null,
        [media.mobile]: '""',
        [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: '""' },
      },
      // Phones: above the pinned signature, so the fade hugs the list's last row.
      bottom: { default: 0, [media.mobile]: space.touchTarget },
      backgroundImage: `linear-gradient(to top, ${colors.bg}, transparent)`,
      opacity: "var(--list-overflows, 0)",
      position: "absolute",
      insetInline: 0,
      zIndex: 2,
      height: space.touchTarget,
      pointerEvents: "none",
      animationName: { default: null, [scrollDriven]: hideBottom },
      animationTimeline: "--portfolio",
      animationTimingFunction: "linear",
      animationFillMode: "both",
    },
  },
  fadeTop: { "::before": { opacity: 1 } },
  fadeBottom: { "::after": { opacity: 1 } },
  /**
   * One group on the table's shared columns. Work sets its date right, on the hairlines' edge;
   * Projects are ongoing, so the same column shows where they run instead.
   */
  group: {
    display: "grid",
    gridColumn: "1 / -1",
    // Phones: rows set their own columns (`views/row.ts`); these two serve the Archive footer.
    gridTemplateColumns: { default: "subgrid", [media.mobile]: "minmax(0, 1fr) auto" },
    columnGap: { default: null, [media.mobile]: space.mobileTableGap },
  },
  /** Desktop only, across the table: phones show no previews. */
  slot: {
    display: { default: "none", [media.desktop]: "block" },
    gridColumn: "1 / -1",
  },
  /**
   * A group's label with a hairline drawn inside, so it adds no height. Desktop: 32px, so
   * Contact still sits on it. Phones: one touch target.
   */
  label: {
    gridColumn: "1 / -1",
    margin: 0,
    paddingBlock: { default: space.touchInset, [media.desktop]: `0 ${space.portfolioRowPadding}` },
    color: colors.accent,
    fontWeight: "inherit",
    boxShadow: `inset 0 -1px ${colors.hairline}`,
  },
  /**
   * A later label stands one empty line below the last row. Desktop: `groupGap` less the row
   * padding already there. Phones: its baseline 64px below the last row's, as the first label
   * stands below About; the touch insets count toward it.
   */
  laterLabel: {
    paddingTop: {
      default: `calc(8 * ${space.unit} - ${space.linkLineHeight} - ${space.touchInset})`,
      [media.desktop]: `calc(${space.groupGap} - ${space.portfolioRowPadding})`,
    },
  },
  title: {
    gridColumn: 1,
    justifySelf: "start",
    // Dims while another row is lit, as rows' titles do; the restores nest to beat the dim.
    color: {
      default: "inherit",
      [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.quaternary },
      [stylex.when.ancestor(":hover", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: "inherit" },
      },
      [stylex.when.ancestor(":focus-visible", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: "inherit" },
      },
      [stylex.when.ancestor("[data-selected]", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: "inherit" },
      },
    },
  },
  /** Phones: the signature under the list. Desktop keeps it in the sidebar (`views/links.ts`). */
  signature: {
    display: { default: "none", [media.mobile]: "block" },
    gridColumn: "1 / -1",
    margin: 0,
    paddingBlock: space.touchInset,
  },
  archive: {
    display: "grid",
    gridColumn: "1 / -1",
    gridTemplateColumns: "subgrid",
    alignItems: "baseline",
    // Phones: the rows' two-line cell, a unit above and below (`views/row.ts`).
    paddingBlock: { default: space.unit, [media.desktop]: space.portfolioRowPadding },
    boxShadow: `inset 0 1px ${colors.hairline}`,
    color: colors.primary,
    textDecoration: "none",
    touchAction: "manipulation",
    userSelect: "none",
    outline: { default: null, ":focus-visible": `1px solid ${colors.primary}` },
    outlineOffset: space.focusOffset,
    borderRadius: { default: null, ":focus-visible": `calc(${space.radius} / 2)` },
  },
  /**
   * Dim until the footer is hovered, focused or selected (`keys.ts`), as a row's subject. Phones:
   * under the title across the row, as the rows' descriptors.
   */
  more: {
    gridColumn: { default: 2, [media.mobile]: "1 / -1" },
    gridRow: { default: 1, [media.mobile]: 2 },
    color: {
      default: colors.tertiary,
      [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.quaternary },
      [stylex.when.ancestor(":hover", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.primary },
      },
      [stylex.when.ancestor(":focus-visible", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.primary },
      },
      [stylex.when.ancestor("[data-selected]", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.primary },
      },
    },
  },
  /**
   * The years the archive covers, in the date column, set right as the rows' dates are; dim
   * until the footer is lit, as `more` is. Phones: beside the title, as the rows' dates.
   */
  span: {
    display: "block",
    gridColumn: { default: 3, [media.mobile]: 2 },
    gridRow: 1,
    justifySelf: "end",
    whiteSpace: "nowrap",
    color: {
      default: colors.tertiary,
      [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.quaternary },
      [stylex.when.ancestor(":hover", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.primary },
      },
      [stylex.when.ancestor(":focus-visible", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.primary },
      },
      [stylex.when.ancestor("[data-selected]", rowMarker)]: {
        [media.hover]: { [stylex.when.ancestor(":hover", listMarker)]: colors.primary },
      },
    },
  },
  section: {
    display: {
      default: "grid",
      [media.desktop]: "contents",
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: "grid" },
    },
    gridTemplateColumns: { default: "subgrid", [media.mobile]: "minmax(0, 1fr)" },
    gridTemplateRows: { default: null, [media.mobile]: "minmax(0, 1fr) auto" },
    gridColumn: "1 / -1",
    gridRow: {
      default: null,
      [media.mobile]: 1,
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: 1 },
    },
    minWidth: 0,
    minHeight: {
      default: null,
      [media.mobile]: 0,
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: 0 },
    },
    alignContent: "start",
    overflowY: {
      default: null,
      [stylex.when.ancestor("[data-dense]", rootMarker)]: { [media.desktop]: "auto" },
    },
    scrollbarWidth: "none",
    // No overscroll lock: a pull past the list's top must chain to the page so the browser's
    // pull to refresh stays available.
    scrollTimeline: { default: "--portfolio y", [media.mobile]: "none" },
    paddingBottom: {
      default: null,
      [stylex.when.ancestor("[data-dense]", rootMarker)]: {
        [media.desktop]: space.portfolioRowPadding,
      },
    },
    "::-webkit-scrollbar": { display: "none" },
  },
  list: {
    display: "grid",
    gridColumn: "1 / -1",
    // Phones: one column; rows set their own (`views/row.ts`).
    gridTemplateColumns: { default: "subgrid", [media.mobile]: "minmax(0, 1fr)" },
    alignContent: "start",
    position: "relative",
    minHeight: { default: null, [media.mobile]: 0 },
    overflowY: { default: null, [media.mobile]: "auto" },
    overflowX: { default: null, [media.mobile]: "hidden" },
    // Phones: the list keeps its bounce, so a pull past its top never drags the page or the
    // name bar; pull to refresh stays on the page's own edges.
    overscrollBehaviorY: { default: null, [media.mobile]: "contain" },
    scrollTimeline: { default: null, [media.mobile]: "--portfolio y" },
    paddingBottom: { default: null, [media.mobile]: space.portfolioRowPadding },
    "::-webkit-scrollbar": { display: "none" },
  },
});
