import { Effect } from "effect";
import { HtmlHydrate } from "@effect/ui/html";
import { signalHydrationComplete } from "./hydrated.ts";

/**
 * Hydrates what the server rendered of an Effect UI page: the state script carries every
 * instance's state and the root's props, so the page comes alive without refetching or
 * rebuilding anything. The shell marks which component owns the page (`data-page`); only that
 * page's module (and the demos it shows) loads.
 *
 * Once every instance has adopted its server nodes, `gildrb:hydrated` fires: page scripts that
 * decorate the hydrated tree (the homepage preview) wait for it.
 */
export async function hydrateWhen(settled: Promise<void>): Promise<void> {
  const app = document.getElementById("app");
  const stateElement = document.getElementById("state");
  if (app === null || stateElement === null || stateElement.textContent === null) {
    throw new Error("The page carries no server state to hydrate.");
  }

  const state = JSON.parse(stateElement.textContent);

  // Loading and evaluating a page defines its components without adopting any DOM. Only the
  // running hydration effect below touches the tree, after the navigation morph has settled.
  switch (app.dataset.page) {
    case "HomePage": {
      const [{ HomePage }] = await Promise.all([import("./pages/home-page.ts"), settled]);
      Effect.gen(function* () {
        const props = yield* HtmlHydrate.decodeProps(HomePage, state);
        const root = yield* HtmlHydrate.hydrateEffect(HomePage, props, app, state);
        yield* root.adopted;
        signalHydrationComplete();
        yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.tapCause((cause) => Effect.sync(() => console.error("hydration failed:", cause))),
        Effect.runFork,
      );
      break;
    }
    case "DocPage": {
      const [{ DocPage }] = await Promise.all([import("./pages/doc-page.ts"), settled]);
      Effect.gen(function* () {
        const props = yield* HtmlHydrate.decodeProps(DocPage, state);
        const root = yield* HtmlHydrate.hydrateEffect(DocPage, props, app, state);
        yield* root.adopted;
        signalHydrationComplete();
        yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.tapCause((cause) => Effect.sync(() => console.error("hydration failed:", cause))),
        Effect.runFork,
      );
      break;
    }
    case "AllPage": {
      const [{ AllPage }] = await Promise.all([import("./pages/all-page.ts"), settled]);
      Effect.gen(function* () {
        const props = yield* HtmlHydrate.decodeProps(AllPage, state);
        const root = yield* HtmlHydrate.hydrateEffect(AllPage, props, app, state);
        yield* root.adopted;
        signalHydrationComplete();
        yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.tapCause((cause) => Effect.sync(() => console.error("hydration failed:", cause))),
        Effect.runFork,
      );
      break;
    }
    case "CasePage": {
      const [{ CasePage }] = await Promise.all([import("./pages/case-page.ts"), settled]);
      Effect.gen(function* () {
        const props = yield* HtmlHydrate.decodeProps(CasePage, state);
        const root = yield* HtmlHydrate.hydrateEffect(CasePage, props, app, state);
        yield* root.adopted;
        signalHydrationComplete();
        yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.tapCause((cause) => Effect.sync(() => console.error("hydration failed:", cause))),
        Effect.runFork,
      );
      break;
    }
    case "ProductPage": {
      const [{ ProductPage }] = await Promise.all([import("./pages/case-page.ts"), settled]);
      Effect.gen(function* () {
        const props = yield* HtmlHydrate.decodeProps(ProductPage, state);
        const root = yield* HtmlHydrate.hydrateEffect(ProductPage, props, app, state);
        yield* root.adopted;
        signalHydrationComplete();
        yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.tapCause((cause) => Effect.sync(() => console.error("hydration failed:", cause))),
        Effect.runFork,
      );
      break;
    }
    case undefined:
      throw new Error("The page does not name its component (no data-page on #app).");
    default:
      throw new Error(`Unknown page component: ${app.dataset.page}`);
  }
}
