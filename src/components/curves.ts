import { Mount, Subscription, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Effect, Queue, Schedule, Schema, Stream } from "effect";
import * as stylex from "@stylexjs/stylex";
import { colors, media } from "../tokens.stylex.ts";
import { ui } from "../ui.ts";
import { x } from "../x.ts";

/**
 * Every glyph in CURVES, in font units (1000 to the em). `code` is the first code point the
 * glyph answers to (À and Å draw the A, so the A is U+0041); the missing glyph has none.
 * Glyphs that draw nothing carry the `label` their cell shows instead.
 */
type Glyph = { name: string; code: number | null; width: number; label?: string };

const glyphs: readonly Glyph[] = [
  { name: "Capital A", code: 65, width: 942 },
  { name: "Capital B", code: 66, width: 942 },
  { name: "Capital C", code: 67, width: 942 },
  { name: "Capital D", code: 68, width: 942 },
  { name: "Capital E", code: 69, width: 942 },
  { name: "Capital F", code: 70, width: 942 },
  { name: "Capital G", code: 71, width: 942 },
  { name: "Capital H", code: 72, width: 942 },
  { name: "Capital I", code: 73, width: 244 },
  { name: "Capital J", code: 74, width: 942 },
  { name: "Capital K", code: 75, width: 942 },
  { name: "Capital L", code: 76, width: 942 },
  { name: "Capital M", code: 77, width: 943 },
  { name: "Capital N", code: 78, width: 941 },
  { name: "Capital O", code: 79, width: 942 },
  { name: "Capital P", code: 80, width: 940 },
  { name: "Capital Q", code: 81, width: 1017 },
  { name: "Capital R", code: 82, width: 941 },
  { name: "Capital S", code: 83, width: 942 },
  { name: "Capital T", code: 84, width: 942 },
  { name: "Capital U", code: 85, width: 942 },
  { name: "Capital V", code: 86, width: 942 },
  { name: "Capital W", code: 87, width: 942 },
  { name: "Capital X", code: 88, width: 942 },
  { name: "Capital Y", code: 89, width: 942 },
  { name: "Capital Z", code: 90, width: 940 },
  { name: "Small a", code: 97, width: 941 },
  { name: "Small b", code: 98, width: 941 },
  { name: "Small c", code: 99, width: 941 },
  { name: "Small d", code: 100, width: 941 },
  { name: "Small e", code: 101, width: 941 },
  { name: "Small f", code: 102, width: 941 },
  { name: "Small g", code: 103, width: 941 },
  { name: "Small h", code: 104, width: 942 },
  { name: "Small i", code: 105, width: 243 },
  { name: "Small j", code: 106, width: 941 },
  { name: "Small k", code: 107, width: 941 },
  { name: "Small l", code: 108, width: 941 },
  { name: "Small m", code: 109, width: 942 },
  { name: "Small n", code: 110, width: 940 },
  { name: "Small o", code: 111, width: 941 },
  { name: "Small p", code: 112, width: 939 },
  { name: "Small q", code: 113, width: 1017 },
  { name: "Small r", code: 114, width: 940 },
  { name: "Small s", code: 115, width: 941 },
  { name: "Small t", code: 116, width: 942 },
  { name: "Small u", code: 117, width: 941 },
  { name: "Small v", code: 118, width: 942 },
  { name: "Small w", code: 119, width: 942 },
  { name: "Small x", code: 120, width: 942 },
  { name: "Small y", code: 121, width: 942 },
  { name: "Small z", code: 122, width: 940 },
  { name: "Digit zero", code: 48, width: 939 },
  { name: "Digit one", code: 49, width: 526 },
  { name: "Digit two", code: 50, width: 940 },
  { name: "Digit three", code: 51, width: 940 },
  { name: "Digit four", code: 52, width: 939 },
  { name: "Digit five", code: 53, width: 940 },
  { name: "Digit six", code: 54, width: 940 },
  { name: "Digit seven", code: 55, width: 960 },
  { name: "Digit eight", code: 56, width: 941 },
  { name: "Digit nine", code: 57, width: 940 },
  { name: "Exclamation mark", code: 33, width: 244 },
  { name: "Quotation mark", code: 34, width: 510 },
  { name: "Number sign", code: 35, width: 943 },
  { name: "Dollar sign", code: 36, width: 944 },
  { name: "Percent sign", code: 37, width: 965 },
  { name: "Ampersand", code: 38, width: 1020 },
  { name: "Apostrophe", code: 39, width: 244 },
  { name: "Left parenthesis", code: 40, width: 327 },
  { name: "Right parenthesis", code: 41, width: 327 },
  { name: "Asterisk", code: 42, width: 508 },
  { name: "Plus sign", code: 43, width: 676 },
  { name: "Comma", code: 44, width: 244 },
  { name: "Hyphen-minus", code: 45, width: 676 },
  { name: "Full stop", code: 46, width: 244 },
  { name: "Slash", code: 47, width: 965 },
  { name: "Colon", code: 58, width: 244 },
  { name: "Semicolon", code: 59, width: 244 },
  { name: "Less-than sign", code: 60, width: 498 },
  { name: "Equals sign", code: 61, width: 676 },
  { name: "Greater-than sign", code: 62, width: 498 },
  { name: "Question mark", code: 63, width: 943 },
  { name: "Left square bracket", code: 91, width: 327 },
  { name: "Backslash", code: 92, width: 965 },
  { name: "Right square bracket", code: 93, width: 327 },
  { name: "Low line", code: 95, width: 943 },
  { name: "Low double quotation mark", code: 8222, width: 510 },
  { name: "Euro sign", code: 8364, width: 1077 },
  { name: "Space", code: 32, width: 488, label: "SP" },
  { name: "No-break space", code: 160, width: 488, label: "NBSP" },
  { name: "Soft hyphen", code: 173, width: 0, label: "SHY" },
  { name: "Missing glyph", code: null, width: 527 },
  { name: "Null", code: 0, width: 0, label: "NUL" },
  { name: "Line feed", code: 10, width: 0, label: "LF" },
  { name: "Carriage return", code: 13, width: 0, label: "CR" },
];

const unitsPerEm = 1000;
const capHeight = 665;
const descender = 140;

// The panel is 16 cells by 9, each 3:4, so the panel is 4:3. The showcase takes the top-left
// 8 by 6 block, and the 96 glyphs fill the 96 cells around it.
const columns = 16;
const block = { columns: 8, rows: 6 };
const side = (columns - block.columns) * block.rows;

/** Where cell `index` sits: right of the showcase first, then the full rows below it. */
function place(index: number): { column: number; row: number } {
  if (index < side)
    return {
      column: block.columns + (index % (columns - block.columns)),
      row: Math.floor(index / (columns - block.columns)),
    };
  const rest = index - side;
  return { column: rest % columns, row: block.rows + Math.floor(rest / columns) };
}

const places = glyphs.map((_, index) => place(index));

/** The cell `rows` rows down (up when negative) from `index` in the same column, if any. */
function vertical(index: number, rows: number): number | null {
  const from = places[index];
  if (from === undefined) return null;
  const found = places.findIndex(
    ({ column, row }) => column === from.column && row === from.row + rows,
  );
  return found === -1 ? null : found;
}

function character(glyph: Glyph): string {
  return glyph.code === null || glyph.label !== undefined ? "" : String.fromCodePoint(glyph.code);
}

function codeOf(glyph: Glyph): string {
  if (glyph.code === null) return "None";
  return `U+${glyph.code.toString(16).toUpperCase().padStart(4, "0")}`;
}

const byCharacter = new Map(glyphs.map((glyph, index) => [character(glyph), index]));
byCharacter.set(
  " ",
  glyphs.findIndex((glyph) => glyph.code === 32),
);
byCharacter.delete("");
const first = byCharacter.get("A") ?? 0;
const drawn = glyphs.flatMap((glyph, index) => (character(glyph) === "" ? [] : [index]));
/** A drawn glyph at random other than `current`: the preview's jumps (`jumpEvery`). */
function randomDrawn(current: number): number {
  const others = drawn.filter((index) => index !== current);
  return others[Math.floor(Math.random() * others.length)] ?? first;
}

/** The drawn glyph after `current`, wrapping to the first. */
const nextDrawn = (current: number): number =>
  drawn[(drawn.indexOf(current) + 1) % drawn.length] ?? first;

/** The glyph a key chooses: `null` when the key means nothing to the specimen. */
function nextFromKey(key: string, chosen: number): number | null {
  switch (key) {
    case "ArrowLeft":
      return chosen > 0 ? chosen - 1 : null;
    case "ArrowRight":
      return chosen < glyphs.length - 1 ? chosen + 1 : null;
    case "ArrowUp":
      return vertical(chosen, -1);
    case "ArrowDown":
      return vertical(chosen, 1);
    case "Home":
      return 0;
    case "End":
      return glyphs.length - 1;
    default:
      return byCharacter.get(key) ?? null;
  }
}

// While nobody points at it, the specimen steps through the drawn glyphs this often.
const stepEvery = 800;
/**
 * The homepage preview (`cover`) jumps to a drawn glyph at random this often instead, the chosen
 * cell fading across (`styles.jump`), so the whole set shows in a few seconds, never in order.
 */
const jumpEvery = 900;

// The showcase in its own units: 4:3, with the em at 60% of its height and the cap height
// centred, so every glyph, the tall dollar and the low comma included, stays inside.
const view = { width: 1600, height: 1200 };
const scale = (0.6 * view.height) / unitsPerEm;
const baseline = view.height / 2 + (capHeight * scale) / 2;
const lines = [
  { label: "Cap height", y: -capHeight },
  { label: "Baseline", y: 0 },
  { label: "Descender", y: descender },
];

export const SpecimenMessage = UiSchema.TaggedEnum({
  ChoseGlyph: { index: Schema.Number },
  PressedKey: { key: Schema.String },
  EnteredView: {},
  LeftView: {},
  SteppedToGlyph: { index: Schema.Number },
});

/**
 * Watches the glyph wall's visibility and the live motion preference, so it steps only while
 * someone can see it and motion is allowed. One mount owns every observer and listener.
 */
const WatchGlyphWall = Mount.makeStream("WatchGlyphWall", {}, (node: HTMLDivElement) =>
  Stream.callback<typeof SpecimenMessage.Type>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const page = node.ownerDocument;
        const reduced = matchMedia("(prefers-reduced-motion: reduce)");
        const hover = matchMedia("(hover: hover)");
        let present = false;
        const updatePlayback = () => {
          Queue.offerUnsafe(
            queue,
            present && !page.hidden && !reduced.matches
              ? SpecimenMessage.EnteredView()
              : SpecimenMessage.LeftView(),
          );
        };
        const choosePointedGlyph = (event: PointerEvent) => {
          if (event.pointerType === "touch" || !hover.matches) return;
          const cell =
            event.target instanceof Element ? event.target.closest("[data-glyph]") : null;
          if (
            cell === null ||
            !node.contains(cell) ||
            (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget))
          ) {
            return;
          }
          Queue.offerUnsafe(
            queue,
            SpecimenMessage.ChoseGlyph({ index: Number(cell.getAttribute("data-glyph")) }),
          );
        };
        const watcher = new IntersectionObserver(([entry]) => {
          present = entry?.isIntersecting === true;
          updatePlayback();
        });
        watcher.observe(node);
        reduced.addEventListener("change", updatePlayback);
        page.addEventListener("visibilitychange", updatePlayback);
        node.addEventListener("pointerover", choosePointedGlyph);
        return () => {
          watcher.disconnect();
          reduced.removeEventListener("change", updatePlayback);
          page.removeEventListener("visibilitychange", updatePlayback);
          node.removeEventListener("pointerover", choosePointedGlyph);
        };
      }),
      (stop) => Effect.sync(stop),
    ),
  ),
);

/**
 * Steps the specimen while it is on screen, nobody has touched it, and motion is allowed: the
 * case page walks the set in order, the homepage preview jumps at random. Keyed on the chosen
 * glyph, so each tick starts from the one it stepped to.
 */
const StepGlyphs = (cover: boolean, chosen: number) =>
  Subscription.make("step", [cover, chosen], ([isCover, current]) => {
    const every = isCover ? jumpEvery : stepEvery;
    return Stream.fromSchedule(Schedule.spaced(every)).pipe(
      Stream.map(() =>
        SpecimenMessage.SteppedToGlyph({
          index: isCover ? randomDrawn(current) : nextDrawn(current),
        }),
      ),
    );
  });

/**
 * A CURVES specimen: all 96 glyphs on a grid of 3:4 cells, around a 4:3 showcase that draws
 * the chosen glyph on its cap height, baseline and descender, with its advance width, name and
 * code. Pointing at or tapping a cell, the arrow keys or typing a character choose a glyph. Until then
 * the specimen steps through the set by itself while it is on screen and `running`. With
 * `fill`, the panel fills the banner window of the case page; otherwise it keeps 4:3. `cover`
 * scales the panel past the window to fill it whole, cropped from the bottom (the homepage
 * preview, `preview.ts`).
 */
export const SpecimenNoDeps = Html.component({
  name: "Specimen",
  props: Schema.Struct({
    fill: Schema.Boolean,
    font: Schema.String,
    cover: Schema.Boolean,
    running: Schema.Boolean,
  }),
  model: Schema.Struct({
    chosen: Schema.Number,
    touched: Schema.Boolean,
    present: Schema.Boolean,
  }),
  message: SpecimenMessage,
  // What only the DOM knew: presence resets with the element, like the island's fresh mount.
  restore: () => ({ chosen: first, touched: false, present: false }),
}).make({
  init: () => ({ chosen: first, touched: false, present: false }),
  update: {
    ChoseGlyph: ($, { index }) => $.evolve({ chosen: index, touched: true }),
    PressedKey: ($, { key }) => {
      const next = nextFromKey(key, $.model.chosen);
      return next === null ? $.model : $.evolve({ chosen: next, touched: true });
    },
    EnteredView: ($) => $.evolve({ present: true }),
    LeftView: ($) => $.evolve({ present: false }),
    SteppedToGlyph: ($, { index }) =>
      $.model.touched || !$.model.present || !$.props.running
        ? $.model
        : $.evolve({ chosen: index }),
  },
  subscriptions: ({ model, props }) => [
    !model.touched && props.running && model.present && StepGlyphs(props.cover, model.chosen),
  ],
  view: (h, model) => {
    const { fill, font, cover } = h.props;
    const glyph = glyphs[model.chosen] ?? glyphs[first];
    if (glyph === undefined) throw new Error(`No glyph at index: ${model.chosen}`);
    const left = view.width / 2 - (glyph.width * scale) / 2;
    const shown = character(glyph);
    return h.div
      .class(x(ui.artCorner, styles.frame, fill && styles.fill, cover && styles.coverFrame))
      .onMount(WatchGlyphWall())
      .children(
        // The ascent is set so a line box centres the cap height: the cells need no nudging.
        h
          .el("style")
          .children(
            `@font-face{font-family:"CURVES";font-display:block;src:url("${font}") format("woff2");ascent-override:80.5%;descent-override:14%}`,
          ),
        h.div
          .attr("role", "listbox")
          .attr("tabindex", "0")
          .attr("aria-label", "Every CURVES glyph")
          .attr("aria-activedescendant", `curves-glyph-${model.chosen}`)
          .class(x(ui.focusRing, styles.panel, cover && styles.coverPanel))
          .on(
            "keydown",
            ({ key, meta, ctrl, alt }) =>
              meta || ctrl || alt ? undefined : SpecimenMessage.PressedKey({ key }),
            { preventDefault: true },
          )
          .children(
            h.div
              .class(x(styles.showcase))
              .attr("aria-hidden", "true")
              .children(
                h.svg
                  .attr("viewBox", `0 0 ${view.width} ${view.height}`)
                  .class(x(styles.drawing))
                  .children(
                    h.g.attr("transform", `translate(0 ${baseline})`).children(
                      ...lines.map(({ y }) =>
                        h.line
                          .attrs({
                            x1: "0",
                            x2: String(view.width),
                            y1: String(y * scale),
                            y2: String(y * scale),
                            "vector-effect": "non-scaling-stroke",
                          })
                          .class(x(styles.rule)),
                      ),
                      ...[left, left + glyph.width * scale].map((edge) =>
                        h.line
                          .attrs({
                            x1: String(edge),
                            x2: String(edge),
                            y1: String(-view.height),
                            y2: String(view.height),
                            "vector-effect": "non-scaling-stroke",
                          })
                          .class(x(styles.rule)),
                      ),
                    ),
                    h.g
                      .attr("transform", `translate(${left} ${baseline}) scale(${scale})`)
                      .children(
                        shown === ""
                          ? glyph.code === null &&
                              // The missing glyph: an open box, 427 by 700 units, 50 in from its origin.
                              h.rect
                                .attrs({
                                  x: "50",
                                  y: "-700",
                                  width: "427",
                                  height: "700",
                                  "vector-effect": "non-scaling-stroke",
                                })
                                .class(x(styles.missing))
                          : h.svgText
                              .attrs({ x: "0", y: "0" })
                              .class(x(styles.glyph))
                              .children(shown),
                      ),
                  ),
                ...lines.map(({ label, y }) =>
                  h.span
                    .class(x(ui.text, styles.lineLabel))
                    .attr(
                      "style",
                      `top:${(((baseline + y * scale) / view.height) * 100).toString()}%;`,
                    )
                    .children(label),
                ),
                h.span.class(x(ui.text, styles.width)).children(glyph.width.toString()),
              ),
            h.dl
              .class(x(ui.text, styles.facts))
              .attr("aria-live", "polite")
              .children(
                h.dt.class(x(styles.term)).children("Glyph"),
                h.dd.class(x(styles.value)).children(glyph.name),
                h.dt.class(x(styles.term)).children("Code"),
                h.dd.class(x(styles.value, styles.code)).children(codeOf(glyph)),
                h.dt.class(x(styles.term)).children("Set"),
                h.dd.class(x(styles.value)).children("96 glyphs, unicase."),
              ),
            ...glyphs.map((cell, index) => {
              const selected = index === model.chosen;
              const text = character(cell);
              return h.div
                .id(`curves-glyph-${index}`)
                .attr("data-glyph", index.toString())
                .attr("role", "option")
                .attr("aria-selected", selected ? "true" : "false")
                .attr("aria-label", `${cell.name}, ${codeOf(cell)}`)
                .class(
                  x(ui.respond, styles.cell, cover && styles.jump, selected && styles.selected),
                )
                .on("click", SpecimenMessage.ChoseGlyph({ index }))
                .children(
                  text === ""
                    ? cell.label === undefined
                      ? h.span.class(x(styles.box))
                      : h.span.class(x(ui.text, styles.label)).children(cell.label)
                    : h.span.class(x(styles.character)).children(text),
                );
            }),
          ),
      );
  },
});

/** No Command.Service of its own: the plain name carries nothing to provide. */
export const Specimen = SpecimenNoDeps;

// Each cell draws the hairline on its right and bottom; the frame draws the outer edge.
const grid = `1px 0 0 ${colors.hairline}, 0 1px 0 ${colors.hairline}`;

const styles = stylex.create({
  frame: {
    position: "relative",
    width: "100%",
    minWidth: 0,
    aspectRatio: "4 / 3",
    overflow: "hidden",
    containerType: "size",
    display: "grid",
    placeItems: "center",
    backgroundColor: colors.bg,
    // The banner's frame: the hairline of the homepage table's rows, drawn over the artwork.
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      cornerShape: "inherit",
      boxShadow: `inset 0 0 0 1px ${colors.hairline}`,
      pointerEvents: "none",
    },
  },
  // Fills the case pages' banner window on desktop (`styles.window` in markdown.tsx).
  fill: { height: { default: null, [media.desktop]: "100%" } },
  // Covering the window: the panel stands on its top edge, so the crop takes the bottom rows.
  coverFrame: { placeItems: "start center" },
  // 4:3 inside whatever window the banner leaves: as wide as fits, never cropped.
  panel: {
    width: "min(100cqw, calc(100cqh * 4 / 3))",
    height: "min(100cqh, calc(100cqw * 3 / 4))",
    containerType: "size",
    display: "grid",
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    gridTemplateRows: "repeat(9, minmax(0, 1fr))",
    overflow: "hidden",
    userSelect: "none",
    touchAction: "pan-y pinch-zoom",
    cursor: "default",
  },
  // The least 4:3 box that covers the window: full width, running past its bottom edge.
  coverPanel: {
    width: "max(100cqw, calc(100cqh * 4 / 3))",
    height: "max(100cqh, calc(100cqw * 3 / 4))",
  },
  showcase: {
    position: "relative",
    gridColumn: `1 / ${block.columns + 1}`,
    gridRow: `1 / ${block.rows + 1}`,
    // 4.5 of the block's 6 rows: 8 cells of 3 by 4.5 of 4 is 4:3.
    height: "75%",
    alignSelf: "start",
    boxShadow: `1px 0 0 ${colors.hairline}`,
  },
  drawing: { position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "hidden" },
  rule: { stroke: colors.hairline, strokeWidth: 1, fill: "none" },
  glyph: {
    fontFamily: '"CURVES"',
    fontSize: `${unitsPerEm}px`,
    fill: colors.primary,
  },
  missing: { fill: "none", stroke: colors.primary, strokeWidth: 1.5 },
  lineLabel: {
    position: "absolute",
    left: "2.2cqw",
    transform: "translateY(-120%)",
    fontSize: "clamp(11px, 1.25cqw, 13px)",
    lineHeight: 1,
    color: colors.tertiary,
  },
  width: {
    position: "absolute",
    right: "2.2cqw",
    bottom: "2.2cqw",
    fontSize: "clamp(11px, 1.25cqw, 13px)",
    lineHeight: 1,
    fontVariantNumeric: "tabular-nums",
    color: colors.tertiary,
  },
  // The last 1.5 rows of the block, under the showcase.
  facts: {
    gridColumn: `1 / ${block.columns + 1}`,
    gridRow: `1 / ${block.rows + 1}`,
    alignSelf: "end",
    height: "25%",
    margin: 0,
    paddingInline: "2.2cqw",
    paddingBlock: "1.6cqw",
    boxSizing: "border-box",
    display: "grid",
    gridTemplateColumns: "max-content 1fr",
    alignContent: "end",
    columnGap: "3cqw",
    rowGap: "0.4cqw",
    fontSize: "clamp(11px, 1.6cqw, 16px)",
    lineHeight: 1.3,
    boxShadow: grid,
  },
  term: { color: colors.tertiary },
  value: {
    margin: 0,
    color: colors.primary,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  code: { fontVariantNumeric: "tabular-nums" },
  cell: {
    display: "grid",
    placeItems: "center",
    minWidth: 0,
    minHeight: 0,
    boxShadow: grid,
    color: {
      default: colors.secondary,
      ":hover": { [media.hover]: colors.primary },
    },
  },
  // The chosen glyph: the cell turns over, page colour on full contrast.
  selected: {
    color: { default: colors.bg, ":hover": { [media.hover]: colors.bg } },
    backgroundColor: colors.primary,
  },
  /** The preview's cells: the chosen one fades across as it jumps, so the eye can follow. */
  jump: {
    transitionProperty: "color, background-color",
    transitionDuration: { default: "0s", [media.motion]: "450ms" },
    transitionTimingFunction: "ease-out",
  },
  character: {
    fontFamily: '"CURVES"',
    fontSize: "3.1cqw",
    lineHeight: 1,
  },
  // A control character's name in its cell. Phones leave it out: at the cell's size it would be
  // set under 11px, too small to read.
  label: {
    display: { default: null, [media.mobile]: "none" },
    fontSize: "clamp(7px, 0.95cqw, 11px)",
    lineHeight: 1,
    letterSpacing: "0.02em",
  },
  // The missing glyph in its cell: the same open box, in ems of the glyph size.
  box: {
    width: "calc(3.1cqw * 0.427)",
    height: "calc(3.1cqw * 0.7)",
    boxShadow: "inset 0 0 0 1px currentColor",
    transform: "translateY(-0.14cqw)",
  },
});
