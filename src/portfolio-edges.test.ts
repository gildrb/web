import { afterEach, expect, test, vi } from "vite-plus/test";
import { Effect, Queue, Stream } from "effect";
import type * as EffectUi from "@effect/ui";
import { PortfolioMessage } from "./components/portfolio.ts";

class ScrollNode extends EventTarget {
  overflowY = "visible";
  scrollTop = 0;
  scrollHeight = 600;
  clientHeight = 200;
  readonly boundaries: ScrollNode[] = [];
  readonly properties = new Map<string, string>();
  readonly style = {
    setProperty: (name: string, value: string) => this.properties.set(name, value),
  };

  querySelectorAll(selector: string) {
    return selector === "[data-scroll-list]" ? this.boundaries : [];
  }
}

type WatchEdges = (node: ScrollNode) => Stream.Stream<PortfolioMessage>;
const mounts = vi.hoisted(() => new Map<string, WatchEdges>());

// Capture the mount's real stream; only the browser measurement boundary is substituted below.
vi.mock("@effect/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof EffectUi>();
  return {
    ...actual,
    Mount: {
      ...actual.Mount,
      makeStream(name: string, _options: unknown, run: WatchEdges) {
        mounts.set(name, run);
        return () => undefined;
      },
    },
  };
});

afterEach(() => vi.unstubAllGlobals());

function setup(driven = false) {
  const frame = new ScrollNode();
  const section = new ScrollNode();
  const rows = new ScrollNode();
  frame.boundaries.push(section, rows);
  frame.properties.set("--list-overflows", "1");
  const viewport = new EventTarget();
  const observers = new Set<() => void>();
  vi.stubGlobal("window", viewport);
  vi.stubGlobal("CSS", { supports: () => driven });
  vi.stubGlobal("getComputedStyle", (node: ScrollNode) => node);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      readonly targets = new Set<ScrollNode>();
      constructor(readonly notify: () => void) {
        observers.add(notify);
      }
      observe(node: ScrollNode) {
        this.targets.add(node);
      }
      disconnect() {
        observers.delete(this.notify);
        this.targets.clear();
      }
    },
  );
  const watch = mounts.get("WatchEdges");
  if (watch === undefined) throw new Error("Portfolio did not define WatchEdges");
  return {
    frame,
    section,
    rows,
    viewport,
    observers,
    stream: watch(frame),
    resize: () => observers.forEach((notify) => notify()),
  };
}

test("dense desktop fades follow the section and clear the pre-paint bottom fade", async () => {
  const dom = setup();
  dom.section.overflowY = "auto";
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const messages = yield* Queue.unbounded<PortfolioMessage>();
        yield* Effect.forkScoped(
          Stream.runForEach(dom.stream, (value) => Queue.offer(messages, value)),
        );
        expect(yield* Queue.take(messages)).toEqual(
          PortfolioMessage.ChangedEdges({ top: false, bottom: true }),
        );

        dom.section.scrollTop = 400;
        dom.section.dispatchEvent(new Event("scroll"));
        expect(yield* Queue.take(messages)).toEqual(
          PortfolioMessage.ChangedEdges({ top: true, bottom: false }),
        );
        expect(dom.frame.properties.get("--list-overflows")).toBe("0");

        dom.section.scrollTop = 0;
        dom.section.dispatchEvent(new Event("scroll"));
        expect(yield* Queue.take(messages)).toEqual(
          PortfolioMessage.ChangedEdges({ top: false, bottom: true }),
        );
        expect(dom.frame.properties.get("--list-overflows")).toBe("1");
      }),
    ),
  );
  dom.section.scrollTop = 400;
  dom.section.dispatchEvent(new Event("scroll"));
  dom.viewport.dispatchEvent(new Event("resize"));
  expect(dom.frame.properties.get("--list-overflows")).toBe("1");
  expect(dom.observers.size).toBe(0);
});

test("a non-scrolling desktop can switch to dense desktop, phone, and back without remounting", async () => {
  const dom = setup();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const messages = yield* Queue.unbounded<PortfolioMessage>();
        yield* Effect.forkScoped(
          Stream.runForEach(dom.stream, (value) => Queue.offer(messages, value)),
        );
        expect(yield* Queue.take(messages)).toMatchObject({ top: false, bottom: false });

        dom.section.overflowY = "auto";
        dom.resize();
        expect(yield* Queue.take(messages)).toMatchObject({ top: false, bottom: true });

        dom.section.overflowY = "visible";
        dom.rows.overflowY = "auto";
        dom.rows.scrollTop = 400;
        dom.viewport.dispatchEvent(new Event("resize"));
        expect(yield* Queue.take(messages)).toMatchObject({ top: true, bottom: false });

        // The previous owner's queued scroll must not produce an obsolete edge update.
        dom.section.dispatchEvent(new Event("scroll"));
        dom.rows.scrollTop = 0;
        dom.rows.dispatchEvent(new Event("scroll"));
        expect(yield* Queue.take(messages)).toMatchObject({ top: false, bottom: true });

        dom.rows.overflowY = "visible";
        dom.resize();
        expect(yield* Queue.take(messages)).toMatchObject({ top: false, bottom: false });
        expect(dom.frame.properties.get("--list-overflows")).toBe("0");

        dom.rows.overflowY = "auto";
        dom.rows.scrollHeight = dom.rows.clientHeight;
        dom.resize();
        expect(yield* Queue.take(messages)).toMatchObject({ top: false, bottom: false });

        dom.rows.scrollHeight = 600;
        dom.resize();
        expect(yield* Queue.take(messages)).toMatchObject({ top: false, bottom: true });
      }),
    ),
  );
});

test("native scroll timelines keep their CSS ownership without a fallback watcher", async () => {
  const dom = setup(true);
  dom.section.overflowY = "auto";
  expect(await Effect.runPromise(Stream.runCollect(dom.stream))).toEqual([]);
  dom.viewport.dispatchEvent(new Event("resize"));
  expect(dom.frame.properties.get("--list-overflows")).toBe("1");
  expect(dom.observers.size).toBe(0);
});
