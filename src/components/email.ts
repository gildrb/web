import { Command, Component, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Effect, Schema } from "effect";
import { announce } from "../announce.ts";
import { email } from "../site.ts";
import { colors, fontFeatures, space } from "../tokens.stylex.ts";
import { ui } from "../ui.ts";
import * as stylex from "@stylexjs/stylex";
import { x } from "../x.ts";

export const EmailMessage = UiSchema.TaggedEnum({
  ClickedCopy: {},
  SucceededCopyEmail: {},
  FailedCopyEmail: {},
  CompletedWaitBeforeIdle: {},
});

/** Copies the address and says so through the live region; `c` anywhere does too (`keys.ts`). */
export async function copyEmail(): Promise<boolean> {
  const copied = await navigator.clipboard.writeText(email).then(
    () => true,
    () => false,
  );
  announce(copied ? "Email copied to clipboard" : "Email could not be copied");
  return copied;
}

/** Copies the address; announces the outcome through the live region. */
export class CopyEmail extends Command.Service<CopyEmail>()("email/CopyEmail", {
  success: EmailMessage,
  mode: "switch",
}) {
  static readonly layer = this.toLayer(() =>
    Effect.tryPromise({
      try: () => navigator.clipboard.writeText(email),
      catch: (cause) => cause,
    }).pipe(
      Effect.andThen(Effect.sync(() => announce("Email copied to clipboard"))),
      Effect.as(EmailMessage.SucceededCopyEmail()),
      Effect.catch(() =>
        Effect.sync(() => announce("Email could not be copied")).pipe(
          Effect.as(EmailMessage.FailedCopyEmail()),
        ),
      ),
    ),
  );
}

/** Ends the copied or failed state a second after it shows. */
export class WaitBeforeIdle extends Command.Service<WaitBeforeIdle>()("email/WaitBeforeIdle", {
  success: EmailMessage,
  mode: "switch",
}) {
  static readonly layer = this.toLayer(() =>
    Effect.sleep("1 seconds").pipe(Effect.as(EmailMessage.CompletedWaitBeforeIdle())),
  );
}

/** The sidebar's email address: a button that copies it and says what happened. */
export const EmailNoDeps = Html.component({
  name: "Email",
  model: Schema.Struct({
    state: Schema.Literals(["idle", "copied", "failed"]),
  }),
  message: EmailMessage,
}).make({
  init: () => ({ state: "idle" }),
  update: {
    ClickedCopy: ($) => $.run(CopyEmail.make()),
    SucceededCopyEmail: ($) => $.evolve({ state: "copied" }).run(WaitBeforeIdle.make()),
    FailedCopyEmail: ($) => $.evolve({ state: "failed" }).run(WaitBeforeIdle.make()),
    CompletedWaitBeforeIdle: ($) => $.evolve({ state: "idle" }),
  },
  view: (h, model) =>
    h.button
      .class(
        x(
          ui.reset,
          ui.text,
          ui.quiet,
          ui.respond,
          ui.focusRing,
          styles.email,
          model.state === "failed" && styles.failed,
        ),
      )
      .attrs({ type: "button", "aria-label": `Copy ${email}`, "data-email": email })
      .on("click", EmailMessage.ClickedCopy())
      .children(
        h.span
          .class(x(styles.label))
          .attr("data-nosnippet", "")
          .children(
            model.state === "idle" ? email : model.state === "copied" ? "Copied" : "Copy failed",
          ),
      ),
});

/** The component the shell uses: it provides its own Commands. */
export const Email = EmailNoDeps.pipe(
  Component.provide(CopyEmail.layer),
  Component.provide(WaitBeforeIdle.layer),
);

const styles = stylex.create({
  email: {
    display: "inline-grid",
    whiteSpace: "nowrap",
    flexShrink: 0,
    // Keep neighboring links still while the copy result replaces the address.
    content: { default: null, "::before": "attr(data-email)" },
    gridArea: { default: null, "::before": "1 / 1" },
    visibility: { default: null, "::before": "hidden" },
    lineHeight: space.linkLineHeight,
    paddingBlock: `calc(${space.linkGap} / 2)`,
    marginBlock: `calc(${space.linkGap} / -2)`,
    // An address is lowercase: its @ keeps the default form, not the capitals' one.
    fontFeatureSettings: fontFeatures.prose,
  },
  label: { gridArea: "1 / 1" },
  failed: { color: colors.secondary },
});
