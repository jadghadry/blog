# Blog

A small personal blog for projects and posts, built with [Astro](https://astro.build).

## Make it yours

Edit `src/site.ts`: your name, the handle at the top and bottom of every page, the hello on the front page and the words under it, and your web address.

## Write something

Add a Markdown file to `src/content/posts/` or `src/content/projects/`. The file name becomes the address.

```md
---
title: My first project
description: One sentence, shown under the title.
date: 2026-12-25
cover: ./my-first-project.png
coverAlt: What the picture shows
---

Write here.
```

- **Projects** can have a `cover`: a landscape picture at least 1,600 pixels wide. Its edges are cropped to fit, so keep the subject near the middle. The newest project is shown largest.
- A project that needs no page of its own, such as a game, is a `.yaml` file with the same lines and a `link` to where it is. See `perigee.yaml`.
- **Posts** only need a title, a description and a date.

Headings (`##` and `###`) become the contents beside the text on laptops. Keep pictures next to the post. Phones get a smaller version automatically. Links to other sites open in a new tab by themselves.

All of Markdown works. These are worth knowing:

````md
![What it shows](./photo.jpg "A caption under the picture")

> Something worth quoting.
>
> — Who said it

> [!NOTE]
> Something on the side. Any word works in place of NOTE.

```js title="tide.js"
const level = 1;
```

- [x] Something done
- [ ] Something to do

A sentence with a footnote.[^1]

[^1]: The footnote.
````

## Perigee

The game is `src/perigee/`: plain JavaScript, no packages. Its page is `src/pages/projects/perigee.astro`, and its two fonts are in `astro.config.mjs`. None of it loads on the blog's other pages.

| File                                                | What's in it                                                     |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| `riddles/`                                          | The ten riddles, one file each                                   |
| `title.js`, `how.js`, `observatory.js`, `finale.js` | The other four scenes                                            |
| `game.js`                                           | What happens when, from the first tap to the ending              |
| `clock.js`                                          | When to draw: often while things move, never when nobody's there |
| `ui.js`, `hands.js`                                 | Words and buttons, then mouse, touch and keyboard                |
| `signs.js`                                          | The two dozen signs that answers are made of                     |
| `stage.js`, `pen.js`, `press.js`                    | The things in a picture, how they're drawn, and the printed look |
| `sound.js`                                          | Every sound                                                      |
| `layout.js`                                         | Where things go on each size of screen                           |

## Run it

| Command                   | What it does                                                            |
| ------------------------- | ----------------------------------------------------------------------- |
| `pnpm install`            | Installs the packages                                                   |
| `pnpm dev`                | Runs the blog at http://localhost:4321                                  |
| `pnpm dev --host --force` | Also opens it to your phone on the same Wi-Fi, replacing a running copy |
| `pnpm astro dev stop`     | Stops it if it's running in the background                              |
| `pnpm build`              | Builds the finished site into `dist/`                                   |

## Count visits

Vercel does it, without cookies. The numbers are in the project's Analytics tab on vercel.com. Every page needs `<Analytics />` at its end: the blog's pages get it from `src/layouts/Base.astro`, and the game's page has its own.

## Change the look

Colours, type sizes and spacing are set once, at the top of `src/styles/global.css`. To try another accent, change `--accent` there for light and dark.

The blog's font, DM Mono, is set in `astro.config.mjs`.
