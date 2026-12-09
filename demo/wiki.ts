// shortcut: a tiny wiki-markup renderer (headings, lists, paragraphs) standing in for Jira's; demo only.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function renderWikiForDemo(markup: string): string {
  return markup
    .split(/\n{2,}/)
    .map((block) =>
      block.split('\n').reduce((out, ln) => {
        const h = ln.match(/^h([1-6])\.\s+(.*)/);
        if (h) return `${out}<h${h[1]}>${esc(h[2]!)}</h${h[1]}>`;
        const li = ln.match(/^([*#])\s+(.*)/);
        if (li) {
          const tag = li[1] === '*' ? 'ul' : 'ol';
          const item = `<li>${esc(li[2]!)}</li>`;
          return out.endsWith(`</${tag}>`) ? out.slice(0, -5) + item + `</${tag}>` : `${out}<${tag}>${item}</${tag}>`;
        }
        return `${out}<p>${esc(ln)}</p>`;
      }, ''),
    )
    .join('\n');
}
