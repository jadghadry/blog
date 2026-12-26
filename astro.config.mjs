// @ts-check
import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import { codeFrame, extras } from "./src/markdown.ts";
import { site } from "./src/site.ts";

export default defineConfig({
  site: site.url,
  integrations: [sitemap()],
  // Downloaded when the site is built, then served from here. Readers never contact Google.
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Funnel Display",
      cssVariable: "--font-text",
      weights: ["400 600"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "DM Mono",
      cssVariable: "--font-mono",
      weights: ["400", "500"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "monospace"],
    },
    // Only for Perigee.
    {
      provider: fontProviders.google(),
      name: "IM Fell Double Pica",
      cssVariable: "--font-fell",
      weights: ["400"],
      styles: ["italic"],
      subsets: ["latin"],
      fallbacks: ["Hoefler Text", "Baskerville", "Palatino", "Georgia", "serif"],
    },
    {
      provider: fontProviders.google(),
      name: "IM Fell Double Pica SC",
      cssVariable: "--font-fell-caps",
      weights: ["400"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Hoefler Text", "Baskerville", "Palatino", "Georgia", "serif"],
    },
  ],
  // Phones download a phone-sized version of each image.
  image: { layout: "constrained" },
  markdown: {
    processor: satteri({ hastPlugins: [extras] }),
    // Code colours are set in src/styles/global.css.
    shikiConfig: { theme: "css-variables", transformers: [codeFrame] },
  },
  build: { inlineStylesheets: "always" },
  devToolbar: { enabled: false },
});
