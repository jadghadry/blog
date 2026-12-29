## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)

## This project

- English only. No translations or i18n.
- Phone-first. On the blog's own pages, the only JavaScript marks the current section in the contents, copies code and counts visits. Add more only when a feature needs it.
- Phones don't show the contents.
- Minimal means few parts, each one designed: consistent, clear, lean and clean. It does not mean bare.
- Black, white and grey with one accent. The projects' pictures bring the rest of the colour.
- No logo and no icon. The header says `jadghadry`. The footer says `© jadghadry` and has one link, RSS. It is a little taller than the header, and taller still on tablets and laptops.
- The header stays at the top of the window, except with very large text or in a tiny window. A thin grey line appears under it when the page starts to move. The contents, and any heading you jump to, stop below it: `--clear` in `src/styles/global.css` is that distance.
- After changing styles, check the built site too, not only the dev server. The build rewrites the CSS, and that can break it. Safari 17 is worth a look as well.
- Everything is in one font, DM Mono. Titles are in its medium weight.
- A title gets one thin grey line under it, with the same space above and below, and nothing else: no separators between sections, no accent.
- On an entry's page, the date, the title and the description are equally far apart.
- Dates always have the year.
- A section spans the full width: the title, the line, then the list. No second column. If there is a page with all of them, the title is the link to it and has an orange arrow beside it. No "View all".
- An empty list and the page for wrong links show `src/components/Empty.astro`: a simple drawing, a title and a few words in the middle of the screen.
- Every one of these pages has its own drawing: a head for the posts, a hand for the projects, a foot for wrong links. They are one set, so a new one has the same parts: one part of the body in outline with nothing inside it, a tangled thread, and the orange cursor where the thread stops.
- Pictures stay still under the mouse; only the title gets its underline. When one grew, its fine dots flickered, and Firefox scrolled the page to make up for it.
- Links to other sites open in a new tab, and so does Perigee. All other links stay in the same one. `targetFor` in `src/site.ts` decides.
- Words on the site sound like Jad talking to a friend. No slogans, and no lines that explain the page, such as "Things I've built, newest first."
- The scrollbar is slim and square, with no background, and nothing on the page moves when it appears.
- Colours and type sizes are set once, at the top of `src/styles/global.css`. Reuse them.
- Text keeps a contrast of at least 4.5:1 in light and dark, and every tap target is at least 44px tall.
- Perigee has no page about it: its tile opens the game. A project like that is a `.yaml` file with a `link`.

## Perigee, the game

- It is `src/perigee/` and `src/pages/projects/perigee.astro`. It has its own styles, colours and fonts, and none of it may load on the blog's other pages.
- Everything is drawn and played by code: no pictures, no sound files, no packages.
- Its answers are signs, and nine of them stand in a ring round a moon. Keep it that way: no letters, no 3 × 3 pad, no torn sheet and no trees.
- In a wide window, a riddle's ring of signs is on the left and its picture on the right. In a tall one, the ring is below.
- Everything that can be moved must visibly do something. Nothing is there only to distract.
- Every riddle needs a real puzzle: a rule that shows itself when one plays, and from there every step follows by thinking. Neither moving things at random nor a lazy habit, such as always taking the nearest, may show the answer.
- The first time somebody pulls the moon near, "how to play" is written on it. After that, a small link on the title brings it back. Its words are in `perigee.astro`, and `how.js` draws the three pictures beside them. They show how one plays, and nothing that helps with a riddle.
- In the observatory, the ten things are about equally bright, and none of them covers another.
- The signs round the moon are mixed, so that their places give nothing away. Only in level VIII the places are the puzzle: it returns the signs itself, as `nine`, in the order of its stars.
- In level IV a plain line shows how far the years have gone. No marks on it: they would tell when the planets meet.
- In level IX arrows lead out of the observatory and into the harbour of the boat. Draw nothing between the two, and nobody who walks there: the sand that falls dry says enough.
- Every riddle is dealt at random. After changing one, or anything they share, play many deals: find the answer in the picture and the ring, never in `code`. Then check the hints up to the last one, touch, keyboard, and screens from 320px to 1920px.
- It must be light on battery, so it only draws when there is something new to see. If something changes without a mouse or a key, call `wake()`. If a scene moves by itself, give it `moves`. If a change doesn't show in where its things are, set `L.fresh`.
- What never changes in a riddle goes into its `ground`, which is drawn once and then copied. After changing how something is drawn, measure it in Safari and Firefox too: what is cheap in Chrome can be slow there.
