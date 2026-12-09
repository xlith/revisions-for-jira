import type { ContentScriptContext } from 'wxt/utils/content-script-context';

const STORE_KEY = 'sidebarCollapsed';
const FADE_MS = 160;
const SIDEBAR = '#viewissuesidebar';
const html = document.documentElement;

function chevron() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 16 16', width: '16', height: '16', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const [k, v] of Object.entries({ d: 'M6 3.5 10.5 8 6 12.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
    path.setAttribute(k, v);
  svg.append(path);
  return svg;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function initSidebar(ctx: ContentScriptContext) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rfj-sidebar-toggle';
  btn.append(chevron());
  document.body.append(btn);
  ctx.onInvalidated(() => {
    btn.remove();
    html.classList.remove('rfj-sb-collapsed', 'rfj-sb-hiding');
  });

  let collapsed = false;
  let timer = 0;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const apply = (value: boolean, animate: boolean) => {
    collapsed = value;
    clearTimeout(timer);
    const label = value ? 'Expand sidebar' : 'Collapse sidebar';
    btn.setAttribute('aria-label', label);
    btn.title = `${label}  ( ] )`;
    btn.setAttribute('aria-expanded', String(!value));
    btn.classList.toggle('is-collapsed', value);
    if (!animate || reduced()) {
      html.classList.toggle('rfj-sb-collapsed', value);
      html.classList.remove('rfj-sb-hiding');
    } else if (value) {
      html.classList.add('rfj-sb-hiding'); // fade out, then take it out of the layout
      timer = window.setTimeout(() => html.classList.add('rfj-sb-collapsed'), FADE_MS);
    } else {
      html.classList.remove('rfj-sb-collapsed');
      requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('rfj-sb-hiding')));
    }
  };

  const toggle = () => {
    apply(!collapsed, true);
    browser.storage.local.set({ [STORE_KEY]: collapsed });
  };

  btn.addEventListener('click', toggle);
  ctx.addEventListener(document, 'keydown', (e) => {
    if (e.key !== ']' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (!document.querySelector(SIDEBAR)) return;
    e.preventDefault();
    toggle();
  });

  // Jira re-renders the issue on edits; only show the toggle while there's a sidebar to toggle.
  const syncPresence = () => (btn.hidden = !document.querySelector(SIDEBAR));
  syncPresence();
  const mo = new MutationObserver(syncPresence);
  mo.observe(document.body, { childList: true, subtree: true });
  ctx.onInvalidated(() => mo.disconnect());

  // The last choice seeds newly opened pages; tabs already open keep their own state.
  browser.storage.local.get(STORE_KEY).then((s) => apply(Boolean(s[STORE_KEY]), false));
}
