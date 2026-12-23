import { Marked, type Tokens } from "marked";
import sanitizeHtml from "sanitize-html";

/** Article and legal text. Output is sanitized even though only admins write it. */
export function renderMarkdown(src: string, link: (href: string) => string) {
  const headings: { id: string; text: string }[] = [];
  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const text = sanitizeHtml(html, { allowedTags: [] });
        const id = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (depth === 2) headings.push({ id, text });
        return `<h${Math.max(2, depth)} id="${id}">${html}</h${Math.max(2, depth)}>`;
      },
      link({ href, tokens }) {
        const url = href.startsWith("@") ? link(href) : href;
        const ext = /^https?:\/\//.test(url);
        return `<a href="${url.replace(/"/g, "&quot;")}"${ext ? ' rel="noopener"' : ""}>${this.parser.parseInline(tokens)}</a>`;
      },
      table(token) {
        const cell = (c: Tokens.TableCell, tag: string) => `<${tag}${tag === "th" ? ' scope="col"' : ""}${c.align ? ` class="${c.align}"` : ""}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        return `<div class="table-wrap" tabindex="0"><table><thead><tr>${token.header.map((c) => cell(c, "th")).join("")}</tr></thead><tbody>${token.rows.map((r) => `<tr>${r.map((c) => cell(c, "td")).join("")}</tr>`).join("")}</tbody></table></div>`;
      },
      // Checklists are printed as plain lists: a disabled checkbox helps nobody.
      checkbox: () => "",
    },
  });
  const html = sanitizeHtml(md.parse(src, { async: false }), {
    allowedTags: ["h2", "h3", "h4", "p", "a", "strong", "em", "ul", "ol", "li", "blockquote", "code", "pre", "hr", "br", "table", "thead", "tbody", "tr", "th", "td", "div", "img"],
    allowedAttributes: { a: ["href", "rel"], h2: ["id"], h3: ["id"], h4: ["id"], th: ["scope", "class"], td: ["class"], div: ["class", "tabindex"], img: ["src", "alt", "width", "height", "loading"] },
    allowedClasses: { div: ["table-wrap"], th: ["left", "right", "center"], td: ["left", "right", "center"] },
    allowedSchemes: ["https", "mailto"],
  });
  return { html, headings, minutes: Math.max(1, Math.round(src.split(/\s+/).length / 210)) };
}
