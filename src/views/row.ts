import type { Html } from "@effect/ui/html";
import * as stylex from "@stylexjs/stylex";
import { workDate } from "../site.ts";
import { colors, listMarker, media, rowMarker, space, typeScale } from "../tokens.stylex.ts";
import { ui, untranslated } from "../ui.ts";
import { Figures } from "./figures.ts";
import { x } from "../x.ts";

/**
 * A row as it shows: the project's naming fields. A full `Project` is one; the page's props
 * carry just these.
 */
type RowData = {
  href: string;
  title: string;
  descriptor: string;
  date: string;
  description: string;
  group: { $: "Projects"; platform: string } | { $: "Work"; work: string; ongoing: boolean };
};

/**
 * One project in a three-column subgrid. The parent grid owns the columns; `home` rows live in
 * the homepage table, the others in the case pages' next-project lists, and both look the same:
 * no glyph, the row under the pointer or in focus brightens (`ui.respond`, its cells with it:
 * `ui.row`, `ui.respondCell`). A row that leaves the site underlines its title, as the article
 * links do. Every row: the title, a short noun phrase, and a fact set right, closing the row on
 * its right edge.
 * - Projects: what it is (`descriptor`) and where it runs (`platform`). No date: what it does
 *   matters, not when it started.
 * - Work: what was made (`work`) and the date, or since when for work that goes on.
 * Named by what it shows; the full `description` describes it.
 */
export const Row = <M>(h: Html.H<M>, project: RowData, first: boolean, home: boolean) => {
  const id = `row-${project.href.replaceAll(/[^a-z0-9]+/g, "-")}`;
  const { group } = project;
  return h.a
    .class(
      x(
        rowMarker,
        // The cells' text style, inherited: one set of classes for the row, not one per cell.
        ui.text,
        ui.respond,
        ui.row,
        styles.row,
        !first && styles.divided,
        !home && styles.next,
      ),
    )
    .attrs({
      href: project.href,
      // Named by what it shows, in reading order; the full sentence describes it.
      "aria-labelledby": `${id}-title ${id}-descriptor ${id}-end`,
      "aria-describedby": `${id}-description`,
    })
    .children(
      title(home, h, id, project),
      h.span
        .class(x(ui.respondCell, styles.descriptor))
        .id(`${id}-descriptor`)
        .children(group.$ === "Work" ? group.work : project.descriptor),
      group.$ === "Work"
        ? h.time
            .class(x(ui.respondCell, styles.cell, styles.date))
            .id(`${id}-end`)
            .attr("datetime", project.date)
            .children(Figures(h, workDate(project.date, group.ongoing)))
        : h.span
            .class(x(ui.respondCell, styles.cell, styles.date))
            .id(`${id}-end`)
            .children(group.platform),
      h.span.class(x(ui.srOnly)).id(`${id}-description`).children(project.description),
    );
};

const rowStyles = stylex.create({
  /**
   * Desktop: one line on the table's columns (subgrid). Phones: a two-line cell, as in iOS Mail:
   * the title and the fact set right on the first line, the descriptor under them across the row,
   * so nothing is cut and nothing scrolls. Two 24px lines and a unit above and below: 64px.
   */
  row: {
    display: "grid",
    gridColumn: "1 / -1",
    gridTemplateColumns: { default: "subgrid", [media.mobile]: "minmax(0, 1fr) auto" },
    columnGap: { default: null, [media.mobile]: space.mobileTableGap },
    alignItems: "baseline",
    width: "100%",
    // Phones: a unit above and below the two lines. Desktop: 2.5rem, the pitch the sidebar is
    // aligned to.
    paddingBlock: { default: space.unit, [media.desktop]: space.portfolioRowPadding },
    // Only hover (where there is hover) and keyboard focus raise the row; a finger's press
    // does not (the grey tap flash is off too, see `layout.tsx`). J and K select a row the way
    // the pointer would (`keys.ts`), so the selection is lit as the hover is.
    color: {
      default: colors.tertiary,
      ":hover": { [media.hover]: colors.primary },
      ":focus-visible": colors.primary,
      ":is([data-selected])": colors.primary,
    },
    textDecoration: "none",
    touchAction: "manipulation",
    userSelect: "none",
    outline: { default: null, ":focus-visible": `1px solid ${colors.primary}` },
    outlineOffset: space.focusOffset,
    borderRadius: { default: null, ":focus-visible": `calc(${space.radius} / 2)` },
  },
  // A hairline drawn inside the row, so it never adds to the row's height.
  divided: { boxShadow: `inset 0 1px ${colors.hairline}` },
  next: {
    paddingBottom: { default: null, ":last-child": { [media.desktop]: 0 } },
  },
  cell: {
    gridRow: 1,
    whiteSpace: "nowrap",
    paddingInlineEnd: { default: null, [media.mobile]: space.mobileCellEndSpace },
  },
  /**
   * Set right, as a ledger's figures: the digits line up into a column that closes the row, the
   * last figure on the row's right edge.
   */
  date: {
    gridColumn: { default: 3, [media.mobile]: 2 },
    justifySelf: "end",
    position: "relative",
    display: "block",
    textAlign: "end",
    // The row's colour, inherited — except while a sibling row is lit (hover devices only; a
    // tap on a phone must never touch the theme), when it dims and restores on its own row's
    // state. Each restore carries three conditions, one more than the dim, so its class
    // outranks the dim's on specificity: StyleX sorts equal-specificity rules by condition, not
    // by declaration, so the dim would win a tie.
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
    paddingInlineEnd: 0,
  },
  /** The thing named, at the emphasis weight; the descriptor and date beside it stay at the text's. */
  title: {
    gridColumn: 1,
    // As wide as its text: the box that travels to the page's title (`morph.ts`).
    justifySelf: "start",
    margin: 0,
    fontWeight: typeScale.emphasisWeight,
    // The title keeps full contrast except while a sibling is lit, then dims with the row and
    // restores on its own row's state; the restores carry one more condition than the dim, as in
    // `date`.
    color: {
      default: colors.primary,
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
  descriptor: {
    gridColumn: { default: 2, [media.mobile]: "1 / -1" },
    gridRow: { default: 1, [media.mobile]: 2 },
    // The row's own colour, inherited, so the subject fades with the row on leaving; a colour of
    // its own here would switch at once. Dims and restores as in `date`.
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
});

const styles = rowStyles;
/** The row's title, `h4` in the homepage table, `span` beside it; the content is the same. */
function title<M>(home: boolean, h: Html.H<M>, id: string, project: RowData) {
  const tag = home ? h.h4 : h.span;
  return tag
    .class(x(ui.respondCell, styles.cell, styles.title))
    .id(`${id}-title`)
    .attr("data-morph", "row")
    .attrs(untranslated)
    .children(project.title);
}
