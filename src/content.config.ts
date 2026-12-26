import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const files = (folder: string, type = "md") => glob({ base: `./src/content/${folder}`, pattern: `**/*.${type}` });

const entry = z.object({
  title: z.string(),
  description: z.string(),
  date: z.coerce.date(),
});

export const collections = {
  posts: defineCollection({ loader: files("posts"), schema: entry }),
  projects: defineCollection({
    loader: files("projects", "{md,yaml}"),
    schema: ({ image }) =>
      entry.extend({
        /** A landscape picture. Its edges are cropped, so keep the subject near the middle. */
        cover: image().optional(),
        coverAlt: z.string().default(""),
        /** Where the project leads if it has no page of its own, as in perigee.yaml. */
        link: z.string().optional(),
      }),
  }),
};
