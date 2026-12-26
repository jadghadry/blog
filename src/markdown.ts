import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import type { ShikiConfig } from "astro";
import { targetFor } from "./site.ts";

type HtmlPlugin = NonNullable<SatteriProcessorOptions["hastPlugins"]>[number];
type CodePlugin = NonNullable<ShikiConfig["transformers"]>[number];

const text = (value: string) => ({ type: "text" as const, value });
const tag = <Child>(tagName: string, properties: Record<string, string>, children: Child[]) => ({
  type: "element" as const,
  tagName,
  properties,
  children,
});

/** What a post can use on top of normal Markdown. The README shows how to write each one. */
export const extras: HtmlPlugin = {
  name: "extras",
  element: [
    {
      // A picture on its own line. Its title becomes a caption.
      filter: ["p"],
      visit(paragraph, page) {
        const [image, ...others] = paragraph.children;
        if (image?.type !== "element" || image.tagName !== "img" || others.length > 0) return;

        page.setField(paragraph, "tagName", "figure");
        if (!image.properties.title) return;
        page.appendChild(paragraph, tag("figcaption", {}, [text(String(image.properties.title))]));
        page.setProperty(image, "title", null);
      },
    },
    {
      filter: ["blockquote"],
      visit(quote, page) {
        const parts = quote.children.filter((child) => child.type === "element");
        const start = parts[0]?.children[0];
        const end = parts.at(-1)!;

        // A note: the first line is its label, such as [!NOTE].
        const label = start?.type === "text" && /^\[!(.+?)\]\s*/.exec(start.value);
        if (label) {
          page.setField(quote, "tagName", "aside");
          page.prependChild(quote, tag("p", { class: "label" }, [text(label[1])]));
          page.setField(start, "value", start.value.slice(label[0].length));
          if (start.value === label[0].trim() && parts[0].children.length === 1) page.removeNode(parts[0]);
          return;
        }

        // A credit: the last paragraph starts with a dash.
        const credit = end.children[0];
        if (parts.length > 1 && credit?.type === "text" && /^[–—]/.test(credit.value)) {
          page.wrapNode(quote, tag("figure", { class: "quote" }, [tag("figcaption", {}, [...end.children])]));
          page.removeNode(end);
        }
      },
    },
    {
      // A wide table scrolls by itself instead of stretching the page.
      filter: ["table"],
      visit(table, page) {
        page.wrapNode(table, tag("div", { class: "table", tabindex: "0" }, []));
      },
    },
    {
      // A link to another site opens in a new tab.
      filter: ["a"],
      visit(link, page) {
        const target = targetFor(String(link.properties.href));
        if (target) page.setProperty(link, "target", target);
      },
    },
  ],
};

/** Frames a code block. The frame shows the file name, from title="…", or the language. */
export const codeFrame: CodePlugin = {
  name: "code-frame",
  root(root) {
    const file = /title="(.+?)"/.exec(this.options.meta?.__raw ?? "")?.[1];
    const language = this.options.lang.replace("plaintext", "text").toUpperCase();
    const caption = tag("figcaption", {}, [text(file ?? language)]);
    root.children = [tag("figure", { class: "code" }, [caption, ...root.children.filter((child) => child.type === "element")])];
  },
};
