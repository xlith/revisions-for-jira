import pageCss from './page.css?inline';
import { initSidebar } from './sidebar';
import { initHistoryTab } from './tab';

export default defineContentScript({
  matches: [], // registered at runtime by the background, per enabled site
  registration: 'runtime',
  main(ctx) {
    const isJira = document.querySelector('meta[name="application-name"][content="JIRA" i], meta[name="ajs-version-number"]');
    const key = location.pathname.match(/\/browse\/([A-Z][A-Z0-9_]*-\d+)/i)?.[1]?.toUpperCase();
    if (!isJira || !key) return;

    const style = document.createElement('style');
    style.textContent = pageCss;
    document.head.append(style);
    ctx.onInvalidated(() => style.remove());

    initSidebar(ctx);
    initHistoryTab(ctx, key);
  },
});
