/** Everything about you that the site shows. */
export const site = {
  name: "Jad Ghadry",
  /** At the top and bottom of every page. */
  handle: "jadghadry",
  url: "https://jadghadry.com",
  hello: "Hi, I’m Jad.",
  /** Under the hello on the front page, and in search results. An &nbsp; keeps two words on one line. */
  about:
    'Co-founder & CTO of <a href="https://augment.lu" target="_blank">Augment</a>. I&nbsp;create software that makes buildings think. This is where I&nbsp;share my projects, ideas, and random thoughts.',
};

/** The site a link leads to, without "www." An email address or a phone number has none. */
const siteOf = (href: string) => URL.parse(href, site.url)?.host.replace(/^www\./, "");

/** Other sites open in a new tab, and so does Perigee. The blog's own pages stay in the same one. */
export function targetFor(href: string) {
  const other = siteOf(href);
  return (other && other !== siteOf("/")) || href.includes("/projects/perigee") ? "_blank" : undefined;
}

/** The same as plain text, for search results and the feed. */
export const aboutText = site.about.replace(/<.+?>/g, "").replaceAll("&nbsp;", " ");
