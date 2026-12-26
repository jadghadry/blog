import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { entryUrl, getEntries } from "../entries";
import { aboutText, site } from "../site";

export async function GET({ site: url }: APIContext) {
  const entries = [...(await getEntries("posts")), ...(await getEntries("projects"))];

  return rss({
    title: site.name,
    description: aboutText,
    site: url!,
    items: entries
      .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
      .map((entry) => ({
        title: entry.data.title,
        description: entry.data.description,
        pubDate: entry.data.date,
        link: entryUrl(entry),
      })),
  });
}
