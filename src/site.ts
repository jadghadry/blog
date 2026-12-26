/** Everything about you that the site shows. */
export const site = {
  name: "Jade Ghadry",
  /** At the top and bottom of every page. */
  handle: "jadghadry",
  url: "https://jadghadry.com",
  hello: "Hi, I’m Jade.",
  /** Under the hello on the front page, and in search results. */
  about:
    'Senior full-stack software engineer. Co-founder & CTO of <a href="https://augment.lu">Augment</a>. This is where I share my projects, ideas, and random thoughts.',
};

/** The same words without the link, for search results and the feed. */
export const aboutText = site.about.replace(/<.+?>/g, "");
