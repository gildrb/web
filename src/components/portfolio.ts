import type { Html } from "@effect/ui/html";
import * as stylex from "@stylexjs/stylex";
import { Row } from "../views/row.ts";
import { Figures } from "../views/figures.ts";
import { slotStyles } from "../preview-frame.ts";
import { groups, projects } from "../site.ts";
import { colors, listMarker, media, rowMarker, space } from "../tokens.stylex.ts";
import { ui } from "../ui.ts";
import { x } from "../x.ts";

/** The years the archive's work was made. Most archive pieces carry no date in `media.ts`, so the
 * span is stated here rather than derived from the dated cases. */
const archiveSpan = "2018–2026";

/** The homepage table: Projects, then Work. Archive closes Work; the document owns scrolling. */
export const Portfolio = <M>(h: Html.H<M>, more: number) =>
  h.section
    .class(x(styles.frame))
    .attrs({ "data-portfolio": "", "aria-labelledby": "portfolio-title" })
    .children(
      h.h2.class(x(ui.srOnly)).id("portfolio-title").children("Work"),
      h.div
        .class(x(listMarker, styles.list))
        .attrs({ "data-rows": "" })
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
        ),
    );

const styles = stylex.create({
  frame: {
    display: "grid",
    // Both groups share these columns, so their descriptors start in one place on every screen.
    gridTemplateColumns: space.projectColumns,
    columnGap: { default: space.tableGap, [media.mobile]: space.mobileTableGap },
    gridColumn: { default: null, [media.mobile]: "1 / -1" },
    gridRow: { default: null, [media.desktop]: 2 },
    alignSelf: { default: null, [media.desktop]: "start" },
    containerType: "inline-size",
    marginBottom: {
      default: space.textMediaGap,
      [media.mobile]: 0,
    },
  },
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
   * padding already there. Phones: its baseline 64px below the last row's; the touch insets
   * count toward that distance.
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
  list: {
    display: "grid",
    gridColumn: "1 / -1",
    // Phones: one column; rows set their own (`views/row.ts`).
    gridTemplateColumns: { default: "subgrid", [media.mobile]: "minmax(0, 1fr)" },
    alignContent: "start",
    position: "relative",
  },
});
