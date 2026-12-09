// Runs the real content-script code against a fake Jira page. No extension APIs, no network.
import pageCss from '../src/entrypoints/jira.content/page.css?inline';
import { initSidebar } from '../src/entrypoints/jira.content/sidebar';
import { initHistoryTab } from '../src/entrypoints/jira.content/tab';
import { issue } from './fixture';
import { renderWikiForDemo } from './wiki';

const q = new URLSearchParams(location.search);
const store: Record<string, unknown> = {
  sidebarCollapsed: q.has('collapsed'),
  viewPrefs: { layout: q.get('layout') ?? 'inline', mode: q.get('mode') ?? 'rendered', fold: q.has('fold') },
};
(globalThis as any).browser = {
  storage: { local: { get: async (k: string) => ({ [k]: store[k] }), set: async (o: object) => Object.assign(store, o) } },
};
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if (url.includes('/rest/api/2/issue/')) return new Response(JSON.stringify(issue));
  if (url.includes('/rest/api/1.0/render')) return new Response(renderWikiForDemo(JSON.parse(String(init?.body)).unrenderedMarkup));
  return new Response('', { status: 404 });
};
history.replaceState(null, '', `/browse/PAY-142${location.search}`);

if (q.has('compact')) document.body.classList.add('compact'); // activity near the top for screenshots
document.getElementById('description-val')!.innerHTML = issue.fields.description ?? '';
const style = document.createElement('style');
style.textContent = pageCss;
document.head.append(style);

const ctx = { onInvalidated() {}, addEventListener: (t: EventTarget, e: string, f: EventListener, o?: AddEventListenerOptions) => t.addEventListener(e, f, o) };
initSidebar(ctx as any);
initHistoryTab(ctx as any, 'PAY-142');

// ?tab&rev=3 or ?tab&compare=1,4 drive the UI for screenshots.
if (q.has('tab')) {
  document.querySelector<HTMLAnchorElement>('.rfj-tab a')!.click();
  const root = document.querySelector('.rfj-history-host')!.shadowRoot!;
  const ready = setInterval(() => {
    if (!root.querySelector('.rev')) return;
    clearInterval(ready);
    const pick = (n: string) => root.querySelector<HTMLInputElement>(`input[aria-label="Select ${n === '0' ? 'Original' : `Rev ${n}`} for comparison"]`)!;
    const open = (n: string) => pick(n).closest('li')!.querySelector<HTMLButtonElement>('.rev-main')!.click();
    const [from, to] = q.get('compare')?.split(',') ?? [];
    if (q.get('rev')) open(q.get('rev')!);
    if (from && to) { open(to); setTimeout(() => pick(from).click(), 50); }
    document.documentElement.dataset.ready = '1';
  }, 20);
}
