import { h, render } from 'preact';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { App } from '@/ui/App';
import uiCss from '@/ui/ui.css?inline';
import { loadRevisions } from '@/lib/jira';

const TABS = '#issue-tabs';
const PANEL = '#issue_actions_container, .issuePanelContainer';
const ACTIVE = ['active-tab', 'active'];

/** Adds a "Description History" tab to Jira's Activity tabs and swaps its content in and out. */
export function initHistoryTab(ctx: ContentScriptContext, issueKey: string) {
  const host = document.createElement('div');
  host.className = 'rfj-history-host';
  host.hidden = true;
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = uiCss;
  const mount = document.createElement('div');
  mount.className = 'rfj-app';
  root.append(style, mount);

  let active = false;
  let previousActive: Element | null = null;
  let count: number | null = null;
  let generation = 0;

  const li = document.createElement('li');
  li.className = 'menu-item rfj-tab';
  li.dataset.id = 'rfj-description-history';
  const a = document.createElement('a');
  a.href = '#';
  a.setAttribute('role', 'tab');
  li.append(a);

  const paintTab = () => {
    const text = active ? document.createElement('strong') : document.createTextNode('');
    text.textContent = 'Description History';
    a.replaceChildren(text);
    if (count) {
      const badge = document.createElement('span');
      badge.className = 'rfj-tab-count';
      badge.textContent = String(count);
      a.append(badge);
    }
    a.setAttribute('aria-selected', String(active));
  };
  paintTab();

  const panel = () => document.querySelector<HTMLElement>(PANEL);

  const activate = () => {
    const tabs = document.querySelector(TABS);
    const p = panel();
    if (!tabs || !p) return;
    previousActive = tabs.querySelector('li.active-tab, li.active');
    previousActive?.classList.remove(...ACTIVE);
    li.classList.add(...ACTIVE);
    if (host.previousElementSibling !== p) p.after(host);
    p.style.display = 'none';
    host.hidden = false;
    active = true;
    paintTab();
    show();
  };

  const deactivate = () => {
    if (!active) return;
    active = false;
    li.classList.remove(...ACTIVE);
    previousActive?.classList.add(...ACTIVE); // Jira moves it if a different tab was clicked
    host.hidden = true;
    const p = panel();
    if (p) p.style.display = '';
    paintTab();
  };

  /** Fetches fresh on every open so edits made since page load show up. */
  const show = () => {
    const gen = ++generation;
    render(h(App, { key: gen, issueKey, load: () => loadRevisions(issueKey), onCount: (n: number) => gen === generation && setCount(n) }), mount);
  };

  const setCount = (n: number) => {
    count = n;
    paintTab();
  };

  a.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!active) activate();
  });
  // Any other activity tab hands the panel back to Jira.
  ctx.addEventListener(document, 'click', (e) => {
    const t = (e.target as Element | null)?.closest?.(`${TABS} a`);
    if (t && !li.contains(t)) deactivate();
  }, { capture: true });

  // Jira re-renders the activity module (tab switches, edits); put the tab back if it disappears.
  const ensure = () => {
    const tabs = document.querySelector(TABS);
    if (!tabs || tabs.contains(li)) return;
    const history = tabs.querySelector('#changehistory-tabpanel, [data-id="changehistory-tabpanel"]')?.closest('li');
    if (history) history.after(li);
    else tabs.append(li);
    if (active) deactivate();
  };
  ensure();
  const mo = new MutationObserver(ensure);
  mo.observe(document.body, { childList: true, subtree: true });

  ctx.onInvalidated(() => {
    mo.disconnect();
    deactivate();
    render(null, mount);
    li.remove();
    host.remove();
  });

  loadRevisions(issueKey)
    .then((revs) => setCount(revs.length - 1))
    .catch(() => {}); // the tab shows the error when opened
}
