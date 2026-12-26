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

/** The same as plain text, for search results and the feed. */
export const aboutText = site.about.replace(/<.+?>/g, "").replaceAll("&nbsp;", " ");
