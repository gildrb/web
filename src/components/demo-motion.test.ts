import { expect, test } from "vite-plus/test";
import { Component, Mount } from "@effect/ui";
import { HtmlScene } from "@effect/ui/html/testing";
import { Locator } from "@effect/ui/testing";
import { Effect, Stream } from "effect";
import { Specimen, SpecimenMessage } from "./curves.ts";

const props = { fill: false, font: "/fonts/curves.woff2", cover: false, running: true };
const panel = Locator.attr("role", "listbox");
const chosen = (index: number) => Locator.attr("id", `curves-glyph-${index}`);
// Scenes deliver mount results by definition name, without running browser observers.
const wallPresence = Mount.makeStream(
  "WatchGlyphWall",
  {},
  (): Stream.Stream<Component.Message<typeof Specimen>> => Stream.never,
);

test("CURVES tapping stops stepping across visibility changes", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(Specimen, props);
      scene.mounted(wallPresence, SpecimenMessage.EnteredView());
      scene.fire(chosen(0), "click", { pointerType: "touch" });
      scene.expect(chosen(0)).toHaveAttribute("aria-selected", "true");
      expect(scene.subscriptions).toEqual([]);
      scene
        .mounted(wallPresence, SpecimenMessage.LeftView())
        .mounted(wallPresence, SpecimenMessage.EnteredView());
      scene.expect(chosen(0)).toHaveAttribute("aria-selected", "true");
      expect(scene.subscriptions).toEqual([]);
    }).pipe(Effect.scoped),
  );
});

test("CURVES keyboard navigation continues from a pointed glyph", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(Specimen, props);
      scene.mounted(wallPresence, SpecimenMessage.EnteredView());
      scene.mounted(wallPresence, SpecimenMessage.ChoseGlyph({ index: 0 }));
      scene.expect(chosen(0)).toHaveAttribute("aria-selected", "true");
      scene.keydown(panel, "ArrowRight");
      scene.expect(chosen(1)).toHaveAttribute("aria-selected", "true");
      expect(scene.subscriptions).toEqual([]);
    }).pipe(Effect.scoped),
  );
});

test("CURVES suspends stepping while unavailable and resumes without changing the displayed glyph", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const scene = yield* HtmlScene.make(Specimen, props);
      scene.mounted(wallPresence, SpecimenMessage.EnteredView());
      const subscription = scene.subscriptions[0];
      if (subscription === undefined) throw new Error("Visible specimen should step");
      scene.subscription(subscription, SpecimenMessage.SteppedToGlyph({ index: 1 }));
      scene.expect(chosen(1)).toHaveAttribute("aria-selected", "true");
      scene.mounted(wallPresence, SpecimenMessage.LeftView());
      expect(scene.subscriptions).toEqual([]);
      scene.expect(chosen(1)).toHaveAttribute("aria-selected", "true");
      scene.mounted(wallPresence, SpecimenMessage.EnteredView());
      const resumed = scene.subscriptions[0];
      if (resumed === undefined) throw new Error("Visible specimen should resume stepping");
      scene.subscription(resumed, SpecimenMessage.SteppedToGlyph({ index: 2 }));
      scene.expect(chosen(2)).toHaveAttribute("aria-selected", "true");
    }).pipe(Effect.scoped),
  );
});
