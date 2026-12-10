import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './style.css';

type State = { kind: 'loading' } | { kind: 'unsupported' } | { kind: 'site'; origin: string; enabled: boolean };

function Popup() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const refresh = async () => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url ? new URL(tab.url) : null;
    if (!url || !/^https?:$/.test(url.protocol)) return setState({ kind: 'unsupported' });
    const enabled = await browser.permissions.contains({ origins: [`${url.origin}/*`] });
    setState({ kind: 'site', origin: url.origin, enabled });
  };
  useEffect(() => void refresh(), []);

  const toggle = async (origin: string, enabled: boolean) => {
    const origins = [`${origin}/*`];
    // The background reloads matching tabs once the permission lands.
    if (enabled) await browser.permissions.remove({ origins });
    else await browser.permissions.request({ origins });
    if (enabled) {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) browser.tabs.reload(tab.id);
    }
    refresh();
  };

  return (
    <main>
      <header>
        <img src="/icon/96.png" alt="" width={28} height={28} />
        <div>
          <h1>Revisions for Jira</h1>
          <p class="sub">Sidebar collapse · description history</p>
        </div>
      </header>
      {state.kind === 'loading' && <p class="muted">Checking this site…</p>}
      {state.kind === 'unsupported' && <p class="muted">Open a Jira issue page to enable the extension there.</p>}
      {state.kind === 'site' && (
        <section>
          <div class="site">
            <span class={`dot ${state.enabled ? 'on' : ''}`} />
            <span class="origin" title={state.origin}>{new URL(state.origin).host}</span>
            <span class={`lozenge ${state.enabled ? 'on' : ''}`}>{state.enabled ? 'Enabled' : 'Off'}</span>
          </div>
          <button class={state.enabled ? 'subtle' : 'primary'} onClick={() => toggle(state.origin, state.enabled)}>
            {state.enabled ? 'Disable on this site' : 'Enable on this site'}
          </button>
          <p class="muted small">
            {state.enabled
              ? 'Active on issue pages of this site only.'
              : 'Your browser will ask once for access to this site. Nothing else is accessed or sent anywhere.'}
          </p>
        </section>
      )}
      <footer>
        <kbd>]</kbd> toggles the issue sidebar
      </footer>
    </main>
  );
}

render(<Popup />, document.getElementById('app')!);
