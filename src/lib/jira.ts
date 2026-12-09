import { buildRevisions, isHtml, type JiraIssue, type Revision } from './revisions';
import { sanitize, escapeHtml } from './sanitize';

export interface RenderedRevision extends Revision {
  html: string;
}

declare const cloneInto: ((obj: unknown, target: unknown) => unknown) | undefined;

/**
 * Requests as the page itself, so the user's Jira session and XSRF origin apply.
 * Firefox content-script fetch runs as the extension; `content.fetch` runs as the page.
 */
async function pageFetch(url: string, init?: RequestInit): Promise<string> {
  const page = (globalThis as { content?: { fetch: typeof fetch } }).content;
  const res =
    page?.fetch && typeof cloneInto === 'function'
      ? await page.fetch(url, init && (cloneInto(init, page) as RequestInit))
      : await fetch(url, { credentials: 'same-origin', ...init });
  if (!res.ok) throw new Error(`Jira answered ${res.status} for ${new URL(url).pathname}`);
  return res.text(); // parse in our own compartment, not the page's
}

const base = () =>
  location.origin + (document.querySelector<HTMLMetaElement>('meta[name="ajs-context-path"]')?.content ?? '');

// shortcut: relies on expand=changelog returning the full history (true on Jira DC); page it if an instance caps it.
export async function loadRevisions(issueKey: string): Promise<Revision[]> {
  const fields = 'description,created,creator,reporter';
  const json = await pageFetch(`${base()}/rest/api/2/issue/${encodeURIComponent(issueKey)}?expand=changelog&fields=${fields}`, {
    headers: { Accept: 'application/json' },
  });
  return buildRevisions(JSON.parse(json) as JiraIssue);
}

/** Wiki markup goes through Jira's own renderer (the editor "preview" endpoint); HTML is used as stored. */
async function renderWiki(markup: string, issueKey: string): Promise<string> {
  try {
    return await pageFetch(`${base()}/rest/api/1.0/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' },
      body: JSON.stringify({ rendererType: 'atlassian-wiki-renderer', unrenderedMarkup: markup, issueKey }),
    });
  } catch (e) {
    console.warn('[Revisions for Jira] wiki render failed, showing source', e);
    return `<pre>${escapeHtml(markup)}</pre>`;
  }
}

export async function renderRevisions(revs: Revision[], issueKey: string): Promise<RenderedRevision[]> {
  const cache = new Map<string, Promise<string>>();
  const render = (raw: string) => {
    if (!raw.trim()) return Promise.resolve('');
    if (isHtml(raw)) return Promise.resolve(raw);
    if (!cache.has(raw)) cache.set(raw, renderWiki(raw, issueKey));
    return cache.get(raw)!;
  };
  return Promise.all(revs.map(async (r) => ({ ...r, html: sanitize(await render(r.raw)) })));
}
