import { Extension, getHTMLFromFragment, Node } from "@tiptap/react";
import { Plugin } from "@tiptap/pm/state";

import { mentionHref, mentionIdOf } from "@/lib/mentions";

/**
 * A mentioned admin as a token in the text. It is written as a link to `#staff-{id}`,
 * markup the backend sanitiser keeps (it drops `data-*` attributes).
 */
export const Mention = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
      id: {
        default: null,
        rendered: false,
        parseHTML: (element) => mentionIdOf(element.getAttribute("href")),
      },
      label: {
        default: "",
        rendered: false,
        parseHTML: (element) => (element.textContent ?? "").replace(/^@/, ""),
      },
    };
  },

  parseHTML() {
    // Ahead of the link mark, which reads every other `a[href]`.
    return [
      {
        tag: "a[href]",
        priority: 100,
        getAttrs: (element) => (mentionIdOf(element.getAttribute("href")) === null ? false : null),
      },
    ];
  },

  renderHTML({ node }) {
    return ["a", { href: mentionHref(node.attrs.id as number), class: "mention" }, `@${node.attrs.label as string}`];
  },

  renderText({ node }) {
    return `@${node.attrs.label as string}`;
  },
});

/**
 * Refuses typing or pasting that would make the HTML longer than `limit`: the API counts
 * the characters of the HTML, not of the text.
 */
export const HtmlLimit = Extension.create<{ limit: number }>({
  name: "htmlLimit",

  addOptions() {
    return { limit: Number.POSITIVE_INFINITY };
  },

  addProseMirrorPlugins() {
    const { limit } = this.options;
    return [
      new Plugin({
        filterTransaction: (transaction, state) => {
          // Shrinking is always allowed, and so is a value set from outside.
          if (!transaction.docChanged || transaction.getMeta("preventUpdate")) return true;
          if (transaction.doc.content.size <= state.doc.content.size) return true;
          return getHTMLFromFragment(transaction.doc.content, state.schema).length <= limit;
        },
      }),
    ];
  },
});
