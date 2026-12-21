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
            .class(x(ui.label, styles.label, styles.reflowCell))
            .children(h.span.attr("data-nosnippet", "").children("Contact")),
          h.div
            .class(x(styles.groupLinks, styles.reflowCell))
            .children(email, ...contacts.map((item) => link(item, false))),
        ),
      h.div
        .class(x(styles.linkGroup))
        .children(
          h.p
            .class(x(ui.label, styles.label, styles.profileLabel, styles.reflowCell))
            .children(h.span.attr("data-nosnippet", "").children("Links")),
          h.div
            .class(x(styles.groupLinks, styles.reflowCell))
            .children(...profiles.map((item) => link(item, true))),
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
    display: { default: "flex", [media.mobile]: "grid" },
    flexDirection: "column",
    rowGap: space.linkGap,
    gridColumn: { default: null, [media.mobile]: "1 / -1" },
    gridTemplateColumns: { default: null, [media.mobile]: "max-content minmax(0, 1fr)" },
    columnGap: { default: null, [media.mobile]: space.tableGap },
    alignItems: { default: null, [media.mobile]: "start" },
    containerType: { default: null, [media.mobile]: "inline-size" },
    containerName: { default: null, [media.mobile]: "footer-links" },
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
    // Archive's bottom padding already contributes one unit to the phone section gap.
    marginTop: {
      default: null,
      [media.mobile]: `calc(${space.mobileGroupGap} - ${space.unit})`,
    },
  },
  /** One regular list rhythm at every width, with Contact before Links. */
  linkGroup: { display: "contents" },
  /** Phones pair each label with wrapping links; desktop keeps the original single column. */
  groupLinks: {
    display: { default: "contents", [media.mobile]: "flex" },
    flexWrap: "wrap",
    alignItems: "baseline",
    minWidth: 0,
    columnGap: space.tableGap,
    rowGap: space.linkGap,
  },
  /** Enlarged text gets the full row before an unbroken control outgrows its label rail. */
  reflowCell: {
    gridColumn: {
      default: null,
      "@container footer-links (max-width: 18em)": "1 / -1",
    },
  },
  label: { width: "fit-content" },
  profileLabel: { marginTop: { default: space.sidebarBaselinePitch, [media.mobile]: 0 } },
  /** Desktop keeps its label pitch; phones include the list gap in one section gap. */
  sidebarSignature: {
    marginTop: {
      default: space.sidebarBaselinePitch,
      [media.mobile]: `calc(${space.mobileGroupGap} - ${space.linkGap})`,
    },
    whiteSpace: "nowrap",
    gridColumn: { default: null, [media.mobile]: "1 / -1" },
  },
  pageSignature: { display: { default: "block", [media.mobile]: "none" } },
  link: {
    minWidth: space.linkLineHeight,
    paddingBlock: `calc(${space.linkGap} / 2)`,
    marginBlock: `calc(${space.linkGap} / -2)`,
    whiteSpace: { default: null, [media.mobile]: "nowrap" },
    flexShrink: { default: null, [media.mobile]: 0 },
  },
});

const styles = linksStyles;
