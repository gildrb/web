import { Mount, UiSchema } from "@effect/ui";
import { Html, HtmlSubscription } from "@effect/ui/html";
import { Effect, Option, Queue, Schema, Scope, Stream } from "effect";
import * as stylex from "@stylexjs/stylex";
import { colors, media } from "../tokens.stylex.ts";
import { x } from "../x.ts";

type Player = { goToAndStop(frame: number, isFrame: boolean): void; destroy(): void };
type Lottie = { loadAnimation(options: Record<string, unknown>): Player };
type Animation = { w: number };

function isLottie(value: unknown): value is Lottie {
  return (
    typeof value === "object" &&
    value !== null &&
    "loadAnimation" in value &&
    typeof value.loadAnimation === "function"
  );
}

function isAnimation(value: unknown): value is Animation {
  return typeof value === "object" && value !== null && "w" in value && typeof value.w === "number";
}

/** Loads lottie-web's player once, from the classic script davis7.sh ships with. */
function loadLottie(src: string): Promise<Lottie> {
  const present: unknown = Reflect.get(globalThis, "lottie");
  if (isLottie(present)) return Promise.resolve(present);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.addEventListener("load", () => {
      const loaded: unknown = Reflect.get(globalThis, "lottie");
      if (isLottie(loaded)) resolve(loaded);
      else reject(new Error("lottie-web loaded without a lottie global"));
    });
    script.addEventListener("error", () => reject(new Error(`Could not load ${src}`)));
    document.head.append(script);
  });
}

// Without a pointer, the animation turns one way, rests, and turns back.
const restFor = 1.4;
const turnFor = 0.55;
// The file's last keyframe that moves anything; after it the file only holds the mark.
const foldEnd = 46.2;
// Samples per frame of where the drawing's centre sits, to keep it centred while it folds.
const samplesPerFrame = 2;

/** What loading the fold left running on the stage: a draw of the fold's progress. */
type Fold = {
  readonly draw: (progress: number) => void;
};

/**
 * Loads the player and the animation, samples where the drawing's centre sits at each frame, and
 * leaves a draw behind. `None` when the file holds no animation; a failed load fails typed.
 */
const start = (
  node: HTMLDivElement,
  args: { readonly player: string; readonly animation: string },
): Effect.Effect<Option.Option<Fold>, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const controller = new AbortController();
    yield* Effect.addFinalizer(() => Effect.sync(() => controller.abort()));
    const [library, response] = yield* Effect.tryPromise({
      try: () =>
        Promise.all([
          loadLottie(args.player),
          fetch(args.animation, { signal: controller.signal }),
        ]),
      catch: (cause) => cause,
    });
    if (!response.ok) {
      return yield* Effect.fail(new Error(`Could not load ${args.animation}: ${response.status}`));
    }
    const data: unknown = yield* Effect.tryPromise({
      try: async (): Promise<unknown> => response.json(),
      catch: (cause) => cause,
    });
    if (!isAnimation(data)) return Option.none();
    const fold = library.loadAnimation({
      container: node,
      renderer: "svg",
      loop: false,
      autoplay: false,
      animationData: data,
      rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
    });
    yield* Effect.addFinalizer(() => Effect.sync(() => fold.destroy()));
    const width = data.w;
    // Where the drawing's centre sits at each sample, in the file's units: the name is long and
    // the mark is short, so the centre moves as it folds.
    const centres: number[] = [];
    const group = node.querySelector("svg > g");
    const samples = Math.ceil(foldEnd * samplesPerFrame);
    for (let sample = 0; sample <= samples; sample += 1) {
      const at = Math.min(foldEnd, sample / samplesPerFrame);
      fold.goToAndStop(at, true);
      const box = group instanceof SVGGraphicsElement ? group.getBBox() : undefined;
      centres.push(box ? box.x + box.width / 2 : width / 2);
    }
    // Draws the fold at `progress`, 0 the name and 1 the mark, centred in the stage. Time runs
    // straight through the file, so its own easing shapes the motion.
    const draw = (progress: number) => {
      const at = progress * foldEnd;
      fold.goToAndStop(at, true);
      const index = Math.min(samples - 1, Math.floor(at * samplesPerFrame));
      const within = at * samplesPerFrame - index;
      const before = centres[index] ?? width / 2;
      const after = centres[index + 1] ?? before;
      const centre = before + (after - before) * within;
      const scale = node.clientWidth / width;
      node.style.translate = `${((width / 2 - centre) * scale).toFixed(2)}px 0`;
    };
    return Option.some({ draw });
  });

/**
 * Turns the fold toward a pointer, or back and forth on its own: each frame moves `progress`
 * toward the goal a step of `turnFor` allows. The goals are 0 and 1, so the equality on
 * `progress` compares assigned values, never accumulated ones.
 */
const runFoldLoop = (
  node: HTMLDivElement,
  draw: (progress: number) => void,
  hovered: { current: boolean },
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.gen(function* () {
    const frames = yield* HtmlSubscription.AnimationFrames;
    const page = node.ownerDocument;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let present = false;
    let stopFrames: (() => void) | undefined;
    let last = frames.now();
    let clock = 0;
    // Without a pointer it rests on one end, turns, rests on the other, and turns back.
    let idleGoal = 0;
    let restUntil = restFor;
    let progress = reduced.matches ? 1 : 0;
    draw(progress);
    const tick = (now: number) => {
      const step = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += step;
      if (hovered.current) idleGoal = 0;
      else if (progress === idleGoal && clock >= restUntil) idleGoal = 1 - idleGoal;
      const goal = hovered.current ? 1 : idleGoal;
      if (progress !== goal) {
        const left = goal - progress;
        const move = step / turnFor;
        progress = Math.abs(left) <= move ? goal : progress + Math.sign(left) * move;
        if (progress === goal) restUntil = clock + restFor;
        draw(progress);
      }
    };
    const updatePlayback = () => {
      if (reduced.matches && progress !== 1) {
        progress = 1;
        draw(progress);
      }
      const playing = present && !page.hidden && !reduced.matches;
      if (playing && stopFrames === undefined) {
        last = frames.now();
        stopFrames = frames.listen(tick);
      } else if (!playing && stopFrames !== undefined) {
        stopFrames();
        stopFrames = undefined;
      }
    };
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const observer = new IntersectionObserver(([entry]) => {
          present = entry?.isIntersecting === true;
          updatePlayback();
        });
        observer.observe(node);
        reduced.addEventListener("change", updatePlayback);
        page.addEventListener("visibilitychange", updatePlayback);
        return observer;
      }),
      (observer) =>
        Effect.sync(() => {
          observer.disconnect();
          reduced.removeEventListener("change", updatePlayback);
          page.removeEventListener("visibilitychange", updatePlayback);
          stopFrames?.();
        }),
    );
  });

/**
 * Loads and plays the fold on the stage's artwork node. A change of `hovered` reaches the
 * running body as a new arg and steers the loop; the one emission says the animation is ready
 * to show.
 */
const PlayFold = Mount.makeStream(
  "PlayFold",
  { args: { player: Schema.String, animation: Schema.String, hovered: Schema.Boolean } },
  (node: HTMLDivElement, args, changes) =>
    Stream.scoped(
      Stream.unwrap(
        Effect.gen(function* () {
          const hovered = { current: args.hovered };
          yield* Stream.runDrain(
            Stream.map(changes, (next) => {
              hovered.current = next.hovered;
            }),
          ).pipe(Effect.forkScoped);
          const started: Option.Option<Fold> = yield* start(node, args).pipe(
            Effect.catch((cause) =>
              Effect.sync(() => console.error(cause)).pipe(Effect.as(Option.none())),
            ),
          );
          if (Option.isNone(started)) return Stream.never;
          yield* runFoldLoop(node, started.value.draw, hovered);
          return Stream.make(FoldMessage.CompletedPlayFold()).pipe(Stream.concat(Stream.never));
        }),
      ),
    ),
);

export const FoldMessage = UiSchema.TaggedEnum({
  EnteredStage: {},
  LeftStage: {},
  CompletedPlayFold: {},
});

// Native pointer entry keeps touch-generated compatibility mouse events out of hover state.
const WatchFoldPointer = Mount.makeStream("WatchFoldPointer", {}, (node: HTMLDivElement) =>
  Stream.callback<typeof FoldMessage.Type>((queue) => {
    const leave = () => {
      Queue.offerUnsafe(queue, FoldMessage.LeftStage());
    };
    return Effect.acquireRelease(
      Effect.sync(() => {
        const hover = matchMedia("(hover: hover)");
        const enter = (event: PointerEvent) => {
          if (event.pointerType !== "touch" && hover.matches) {
            Queue.offerUnsafe(queue, FoldMessage.EnteredStage());
          }
        };
        const capabilityChanged = () => {
          if (!hover.matches) leave();
        };
        node.addEventListener("pointerenter", enter);
        node.addEventListener("pointerleave", leave);
        node.addEventListener("pointercancel", leave);
        hover.addEventListener("change", capabilityChanged);
        return () => {
          node.removeEventListener("pointerenter", enter);
          node.removeEventListener("pointerleave", leave);
          node.removeEventListener("pointercancel", leave);
          hover.removeEventListener("change", capabilityChanged);
        };
      }),
      (stop) => Effect.sync(stop),
    );
  }),
);

/**
 * The davis7.sh header animation, large: the name "Ben Davis" folds into the db mark. Hovering the
 * stage folds it into the mark and leaving unfolds it; without a pointer it plays back and forth. With `fill`, the stage fills the banner window of the case page; otherwise it
 * keeps 4:3.
 */
export const FoldNoDeps = Html.component({
  name: "Fold",
  props: Schema.Struct({
    fill: Schema.Boolean,
    player: Schema.String,
    animation: Schema.String,
  }),
  model: Schema.Struct({ hovered: Schema.Boolean, ready: Schema.Boolean }),
  message: FoldMessage,
  // Both are what only the DOM knew: the stage unhovered and undrawn, like the island's fresh mount.
  restore: () => ({ hovered: false, ready: false }),
}).make({
  init: () => ({ hovered: false, ready: false }),
  update: {
    EnteredStage: ($) => $.evolve({ hovered: true }),
    LeftStage: ($) => $.evolve({ hovered: false }),
    CompletedPlayFold: ($) => $.evolve({ ready: true }),
  },
  view: (h, model) => {
    const { fill, player, animation } = h.props;
    return h.div
      .class(x(styles.stage, fill && styles.fill))
      .onMount(WatchFoldPointer())
      .children(
        h.div
          .attr("role", "img")
          .attr("aria-label", "The name Ben Davis folding into the db mark")
          .class(x(styles.art, model.ready && styles.ready))
          .onMount(PlayFold({ player, animation, hovered: model.hovered })),
      );
  },
});

/** No Command.Service of its own: the plain name carries nothing to provide. */
export const Fold = FoldNoDeps;

const styles = stylex.create({
  stage: {
    position: "relative",
    width: "100%",
    minWidth: 0,
    aspectRatio: "4 / 3",
    overflow: "hidden",
    containerType: "size",
    backgroundColor: colors.bg,
    // The banner's frame: the hairline of the homepage table's rows, drawn over the artwork.
    "::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      boxShadow: `inset 0 0 0 1px ${colors.hairline}`,
      pointerEvents: "none",
    },
  },
  // Fills the case pages' banner window on desktop (`styles.window` in markdown.tsx).
  fill: { height: { default: null, [media.desktop]: "100%" } },
  // The animation is drawn in white; the light theme prints it black, like the other marks.
  art: {
    position: "absolute",
    inset: 0,
    margin: "auto",
    width: "78%",
    height: "40%",
    visibility: "hidden",
    filter: colors.artworkFilter,
    pointerEvents: "none",
  },
  ready: { visibility: "visible" },
});
