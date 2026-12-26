import { type CollectionEntry, getCollection } from "astro:content";

type Collection = "posts" | "projects";

/** Every entry in a collection, newest first. */
export async function getEntries<C extends Collection>(collection: C): Promise<CollectionEntry<C>[]> {
  const entries = await getCollection(collection);
  return entries.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Where a project without a page of its own leads. */
const elsewhere = (entry: CollectionEntry<Collection>) =>
  entry.collection === "projects" ? entry.data.link : undefined;

/** One page per entry, each with the newest others to read next. */
export async function getEntryPaths<C extends Collection>(collection: C, others: number) {
  const entries = await getEntries(collection);
  return entries
    .filter((entry) => !elsewhere(entry))
    .map((entry) => ({
      params: { id: entry.id },
      props: { entry, more: entries.filter((other) => other !== entry).slice(0, others) },
    }));
}

export const entryUrl = (entry: CollectionEntry<Collection>) =>
  elsewhere(entry) ?? `/${entry.collection}/${entry.id}/`;

/** Lets the browser grow a project's tile into the cover on its page. */
export const coverTransition = (project: CollectionEntry<"projects">) =>
  `view-transition-name: cover-${project.id.replaceAll("/", "-")}`;

/** How wide covers are shown, so that each screen downloads a picture of about the right size. */
export const coverSizes = {
  full: "(min-width: 1200px) 1122px, 100vw",
  lead: "(min-width: 1200px) 740px, (min-width: 768px) 66vw, 100vw",
  small: "(min-width: 1200px) 357px, (min-width: 768px) 33vw, 50vw",
};
