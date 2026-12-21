import * as stylex from "@stylexjs/stylex";
import { colors } from "./tokens.stylex.ts";

/**
 * Room under Projects for a project's preview: `preview.ts` sets `--preview-slot` on the root to
 * the frame's height and gap, or clears it. The table's spacer (`portfolio.tsx`) and the frame
 * that holds the picture (`home.tsx`) take it with one transition, so Work and the picture move
 * as one, and a reversal starts from wherever they are.
 */
export const slotStyles = stylex.create({
  height: {
    height: "var(--preview-slot, 0px)",
    transitionProperty: { default: "height", "@media (prefers-reduced-motion: reduce)": "none" },
    transitionDuration: "420ms",
    transitionTimingFunction: "cubic-bezier(.32,.72,0,1)",
  },
});

/**
 * The homepage preview's frame (`preview.ts`): on the 8px grid (`tokens.stylex.ts`), the text
 * column's width (four fields, 496px) at 16:10, near most of the pictures (3:2 to 16:9).
 */
export const previewGrid = { unit: 8, column: 4 * 14 * 8 + 3 * 2 * 8, ratio: 10 / 16 } as const;

/**
 * Where the frame sits in the room below the table (`room`, the room's box in the viewport), in
 * the room's own coordinates, and whether the room fits it. Self-contained: `morph.ts` inlines it.
 */
export function previewFrame(
  room: DOMRect,
  grid: typeof previewGrid,
): { top: number; width: number; height: number; fits: boolean } {
  const top = Math.ceil(room.top / grid.unit) * grid.unit;
  const width = Math.min(grid.column, room.width);
  const height = Math.round((width * grid.ratio) / grid.unit) * grid.unit;
  return {
    top: top - room.top,
    width,
    height,
    fits: height <= Math.floor(room.bottom / grid.unit) * grid.unit - top,
  };
}

/** The Archive row's wall (`preview.ts`): its tiles, and how often one fades to another piece. */
export const wall = { columns: 3, rows: 2, swapEvery: 450 } as const;

/** The preview's pictures, as `preview.ts` makes them and, without JavaScript, `home.tsx`. */
export const previewStyles = stylex.create({
  /**
   * One picture in the shared frame. The current one stands in it; the others wait 40px off it,
   * slightly smaller and blurred, on the side they leave by or come in from (`data-side`). Moving
   * between rows slides the pictures with the table's direction; reduced motion swaps instantly.
   */
  preview: {
    position: "absolute",
    left: 0,
    width: 0,
    height: 0,
    opacity: { default: 0, ":is([data-current])": 1 },
    transform: {
      default: "scale(.96)",
      ":is([data-side=below])": "translateY(40px) scale(.96)",
      ":is([data-side=above])": "translateY(-40px) scale(.96)",
      ":is([data-current])": "none",
      "@media (prefers-reduced-motion: reduce)": "none",
    },
    filter: { default: "blur(8px)", ":is([data-current])": "none" },
    transitionProperty: {
      default: "opacity, transform, filter",
      "@media (prefers-reduced-motion: reduce)": "none",
    },
    transitionDuration: { default: "260ms, 560ms, 320ms", ":is([data-instant])": "0s" },
    // Transform on a spring-like overshoot: the picture lands a touch past the frame and settles.
    transitionTimingFunction: "ease-out, cubic-bezier(.34,1.36,.64,1), ease-out",
  },
  /**
   * Fills the frame, cropped to it rather than shrunk: screenshots keep their top, where a
   * window's title and a page's opening are.
   */
  picture: {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: "top",
  },
  /** The Archive row's pieces, a wall of tiles on hairline seams across the frame (`wall`). */
  wall: {
    display: "grid",
    gridTemplateColumns: `repeat(${wall.columns}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${wall.rows}, minmax(0, 1fr))`,
    gap: "1px",
    backgroundColor: colors.hairline,
    width: "100%",
    height: "100%",
    overflow: "hidden",
  },
  tile: { position: "relative", minWidth: 0, minHeight: 0, overflow: "hidden" },
  /**
   * An opaque ground under each tile: while a piece fades in through its blur, the tile would
   * otherwise be see-through, and the wall's translucent hairline seams and edge would read as a
   * bright grid for a split second. At rest the ground is invisible (the page's own colour).
   */
  tileGround: { backgroundColor: colors.bg },
  /**
   * A piece in its tile, cropped about its centre. The next rises in from just below, sharp out
   * of a blur, on the frame's own spring (`preview`); the one it replaces lifts away the same way.
   */
  tileImage: {
    position: "absolute",
    inset: 0,
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: "center",
    opacity: { default: 1, ":is([data-enter])": 0, ":is([data-leave])": 0 },
    transform: {
      default: "none",
      ":is([data-enter])": "translateY(14px) scale(.96)",
      ":is([data-leave])": "translateY(-14px) scale(.96)",
      "@media (prefers-reduced-motion: reduce)": "none",
    },
    filter: { default: "none", ":is([data-enter])": "blur(8px)", ":is([data-leave])": "blur(8px)" },
    transitionProperty: {
      default: "opacity, transform, filter",
      "@media (prefers-reduced-motion: reduce)": "none",
    },
    transitionDuration: { default: "260ms, 560ms, 320ms", ":is([data-enter])": "0s" },
    transitionTimingFunction: "ease-out, cubic-bezier(.34,1.36,.64,1), ease-out",
  },
});
