import type { View } from "@effect/ui";
import type { Html } from "@effect/ui/html";
import { contacts, profiles, signature, type Link } from "../site.ts";
import { media, space } from "../tokens.stylex.ts";
import { ui, untranslated } from "../ui.ts";
import * as stylex from "@stylexjs/stylex";
import { x, type Style } from "../x.ts";

/** Where the links stand: an inner page's sidebar or beside the homepage table. */
type Place = "Page" | "Home";

/** Contact, then profile links. The homepage also keeps its signature here on phones. */
export const Links = <M>(h: Html.H<M>, place: Place, email: View.Content<M>) => {
  const link = (item: Link, me: boolean) =>
    h.a
      .class(x(ui.quiet, ui.respond, ui.focusRing, styles.link))
      .attrs({
        href: item.href,
        rel: me ? "me noopener noreferrer" : "noopener noreferrer",
        itemProp: me ? "sameAs" : undefined,
        ...untranslated,
      })
      .children(h.span.attr("data-nosnippet", "").children(item.label));
  return h.nav
    .class(x(ui.text, styles.links, placeStyle(place)))
    .attrs({
      "aria-label": "Public profiles and contact",
      "data-home-links": place === "Home" ? "" : undefined,
    })
    .children(
      h.div
        .class(x(styles.linkGroup))
        .children(
          h.p
            .class(x(ui.label, styles.label))
            .children(h.span.attr("data-nosnippet", "").children("Contact")),
          email,
          ...contacts.map((item) => link(item, false)),
        ),
      h.div
        .class(x(styles.linkGroup))
        .children(
          h.p
            .class(x(ui.label, styles.label, styles.profileLabel))
            .children(h.span.attr("data-nosnippet", "").children("Links")),
          ...profiles.map((item) => link(item, true)),
        ),
      h.p
        .class(
          x(
            ui.label,
            styles.label,
            styles.sidebarSignature,
            place === "Page" && styles.pageSignature,
          ),
        )
        .children(signature),
    );
};

function placeStyle(place: Place): Style {
  switch (place) {
    case "Page":
      return styles.page;
    case "Home":
      return styles.home;
    default: {
      const _: never = place;
      return _;
    }
  }
}

const linksStyles = stylex.create({
  links: {
    display: "flex",
    flexDirection: "column",
    rowGap: space.linkGap,
    gridColumn: { default: null, [media.mobile]: "1 / -1" },
  },
  /** Phones: after the page's content, one empty line below it; the signature follows. */
  page: {
    order: { default: null, [media.mobile]: 6 },
    marginTop: { default: null, [media.mobile]: space.groupGap },
  },
  home: {
    // Desktop: beside the table, so Projects stands on Contact's line.
    gridColumn: { default: null, [media.desktop]: 1 },
    gridRow: { default: null, [media.desktop]: 2 },
    alignSelf: { default: null, [media.desktop]: "start" },
    marginTop: { default: null, [media.mobile]: space.groupGap },
  },
  /** One regular list rhythm at every width, with Contact before Links. */
  linkGroup: { display: "contents" },
  label: { width: "fit-content" },
  profileLabel: { marginTop: space.sidebarBaselinePitch },
  /** Under the profile links, a label's pitch below. */
  sidebarSignature: {
    marginTop: space.sidebarBaselinePitch,
    whiteSpace: "nowrap",
  },
  pageSignature: { display: { default: "block", [media.mobile]: "none" } },
  link: {
    paddingBlock: `calc(${space.linkGap} / 2)`,
    marginBlock: `calc(${space.linkGap} / -2)`,
  },
});

const styles = linksStyles;
