import type { View } from "@effect/ui";
import type { Html } from "@effect/ui/html";
import { contacts, profiles, signature, type Link } from "../site.ts";
import { media, space } from "../tokens.stylex.ts";
import { ui, untranslated } from "../ui.ts";
import * as stylex from "@stylexjs/stylex";
import { x, type Style } from "../x.ts";

/** Where the links stand: an inner page's sidebar or beside the homepage table. */
type Place = "Page" | "Home";

/** Keep the final two profiles together when a phone row wraps. */
const leadingProfiles = profiles.slice(0, -2);
const trailingProfiles = profiles.slice(-2);

/** Contact, then profile links, with the desktop signature below. */
export const Links = <M>(h: Html.H<M>, place: Place, email: View.Content<M>) => {
  const link = (item: Link, me: boolean) =>
    h.a
      .class(x(ui.quiet, ui.respond, ui.focusRing, ui.navTarget, styles.link))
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
      h.p
        .class(x(ui.label, styles.label))
        .children(h.span.attr("data-nosnippet", "").children("Contact")),
      h.div
        .class(x(styles.groupLinks))
        .children(email, ...contacts.map((item) => link(item, false))),
      h.p
        .class(x(ui.label, styles.label, styles.sectionStart))
        .children(h.span.attr("data-nosnippet", "").children("Links")),
      h.div
        .class(x(styles.groupLinks))
        .children(
          ...leadingProfiles.map((item) => link(item, true)),
          h.div
            .class(x(styles.groupLinks, styles.profilePair))
            .children(...trailingProfiles.map((item) => link(item, true))),
        ),
      h.p
        .class(x(ui.label, styles.label, styles.sectionStart, styles.sidebarSignature))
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
  /** Phones: one section gap after the page's content; the signature follows. */
  page: {
    order: { default: null, [media.mobile]: 6 },
    marginTop: { default: null, [media.mobile]: space.mobileGroupGap },
  },
  home: {
    // Desktop: beside the table, so Projects stands on Contact's line.
    gridColumn: { default: null, [media.desktop]: 1 },
    gridRow: { default: null, [media.desktop]: 2 },
    alignSelf: { default: null, [media.desktop]: "start" },
    marginBottom: { default: null, [media.mobile]: space.mobileGroupGap },
  },
  /** Phones wrap; wide touch screens stack with the same nonoverlapping target pitch. */
  groupLinks: {
    display: { default: "contents", [media.mobile]: "flex", [media.coarse]: "flex" },
    flexDirection: { default: "column", [media.mobile]: "row" },
    flexWrap: "wrap",
    alignItems: "baseline",
    minWidth: 0,
    columnGap: space.tableGap,
    rowGap: {
      default: space.linkGap,
      [media.coarse]: `max(0px, calc(${space.touchTarget} - ${space.linkLineHeight}))`,
    },
  },
  /** The pair can wrap internally when enlarged text outgrows the full row. */
  profilePair: {
    width: "max-content",
    maxWidth: "100%",
  },
  label: { width: "fit-content" },
  /** Desktop keeps its label pitch; phones include the list gap in one section gap. */
  sectionStart: {
    marginTop: {
      default: space.sidebarBaselinePitch,
      [media.mobile]: `calc(${space.mobileGroupGap} - ${space.linkGap})`,
    },
  },
  sidebarSignature: {
    display: { default: "block", [media.mobile]: "none" },
    whiteSpace: "nowrap",
  },
  link: {
    whiteSpace: { default: null, [media.mobile]: "nowrap" },
    flexShrink: { default: null, [media.mobile]: 0 },
  },
});

const styles = linksStyles;
