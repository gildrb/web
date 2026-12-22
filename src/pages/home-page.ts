import { Head } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Schema } from "effect";
import * as stylex from "@stylexjs/stylex";
import { Portfolio } from "../components/portfolio.ts";
import { Email } from "../components/email.ts";
import { layoutStyles, Shell, Sidebar, Main, Name } from "../views/frame.ts";
import { Links } from "../views/links.ts";
import { about, origin, person, personSchema, profiles, shareFrame } from "../site.ts";
import { media, motion, space } from "../tokens.stylex.ts";
import { ui } from "../ui.ts";
import { slotStyles } from "../preview-frame.ts";
import { x } from "../x.ts";

const title = `${person.name} (${person.handle})`;

/** What search results and link previews show under the name. */
const description = person.about;

/** The homepage: the name, the introduction, the table of projects, the preview room. */
export const HomePage = Html.component({
  name: "HomePage",
  props: Schema.Struct({
    more: Schema.Number,
    /** A stamped site path, see `versioned`. */
    shareImage: Schema.String,
  }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  head: ({ props }) => [
    HtmlHead.htmlClass(x(layoutStyles.html)),
    HtmlHead.bodyClass(x(ui.sans, layoutStyles.body, layoutStyles.homeBody)),
    Head.title(title),
    HtmlHead.meta({ name: "description", content: description }),
    HtmlHead.meta({ name: "author", content: person.name }),
    HtmlHead.meta({
      name: "robots",
      content: "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1",
    }),
    HtmlHead.link({ rel: "canonical", href: `${origin}/` }),
    ...profiles.map(({ href }) => HtmlHead.link({ rel: "me", href })),
    HtmlHead.meta({ property: "og:type", content: "profile" }),
    HtmlHead.meta({ property: "og:url", content: `${origin}/` }),
    HtmlHead.meta({ property: "og:title", content: title }),
    HtmlHead.meta({ property: "og:description", content: description }),
    HtmlHead.meta({ property: "og:site_name", content: person.name }),
    HtmlHead.meta({ property: "og:image", content: `${origin}${props.shareImage}` }),
    HtmlHead.meta({ property: "og:image:width", content: String(shareFrame.width) }),
    HtmlHead.meta({ property: "og:image:height", content: String(shareFrame.height) }),
    HtmlHead.meta({ property: "og:image:alt", content: title }),
    HtmlHead.meta({ property: "profile:first_name", content: person.givenName }),
    HtmlHead.meta({ property: "profile:last_name", content: person.familyName }),
    HtmlHead.meta({ property: "profile:username", content: person.handle }),
    HtmlHead.meta({ name: "twitter:card", content: "summary_large_image" }),
    HtmlHead.jsonLd({ "@context": "https://schema.org", ...personSchema }),
  ],
  view: (h, _model) => {
    const { more } = h.props;
    return Shell(h, true, [
      Sidebar(h, true, { "aria-labelledby": "site-title" }).children(Name(h)),
      Main(h, true, [
        h.p.class(x(ui.text, homeStyles.summary)).children(
          `${about.role} at `,
          h.a
            .class(x(ui.outbound, ui.respond, ui.focusRing, homeStyles.employer))
            .attrs({ href: about.employer.href, rel: "noopener noreferrer" })
            .children(about.employer.label),
          h.span.class(x(homeStyles.interests)).children(`. ${about.interests}`),
        ),
        Links(h, "Home", Email(h, { key: "email" })),
        // Works the table does not lead to: archive-only ones and those of unlisted cases.
        Portfolio(h, more),
        h.div
          .class(x(slotStyles.height, homeStyles.slotFrame))
          .attrs({ "aria-hidden": "true", "data-slot-frame": "" }),
        h.div
          .class(x(homeStyles.previews))
          .attrs({ "aria-hidden": "true", "data-previews": "" })
          .children(h.div.attrs({ "data-preview-still": "" })),
      ]),
    ]);
  },
});

const styles = stylex.create({
  /** The introduction shares the name's desktop row and precedes navigation on phones. */
  summary: {
    maxWidth: space.contentColumn,
    gridColumn: { default: null, [media.desktop]: 2 },
    gridRow: { default: null, [media.desktop]: 1 },
    marginBottom: { default: space.groupGap, [media.mobile]: space.mobileGroupGap },
    textWrap: "balance",
  },
  employer: { color: "inherit" },
  interests: { display: { default: "inline", [media.desktop]: "none" } },
  /**
   * The room below the table, to the page's bottom inset (the layout's last row): the pictures
   * hang from its top, on the fields from the text's left edge (`preview.ts` sizes them). The
   * whole fades as a row does: in at once, out over `motion.response`.
   */
  previews: {
    display: { default: "none", [media.desktop]: "block" },
    gridColumn: 2,
    gridRow: 3,
    position: "relative",
    minHeight: 0,
    // Hidden pictures never extend the document; shown pictures can overshoot their entrance.
    overflow: { default: "clip", ":is([data-shown])": "visible" },
    pointerEvents: "none",
    opacity: { default: 0, ":is([data-shown])": 1 },
    transitionProperty: "opacity",
    transitionDuration: { default: motion.response, ":is([data-shown])": "0s" },
    transitionTimingFunction: motion.responseEasing,
  },
  /**
   * Fixed over the table's spacer, which `preview.ts` measures; clipped to the spacer's height as
   * it opens, so the picture is uncovered with Work's slide and never overlaps it.
   */
  slotFrame: {
    display: { default: "none", [media.desktop]: "block" },
    position: "fixed",
    overflow: "clip",
    pointerEvents: "none",
  },
});

const homeStyles = styles;
