import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { renderRevisions, type RenderedRevision } from '@/lib/jira';
import { isHtml, type Revision, type JiraUser } from '@/lib/revisions';
import { diffHtml, diffSource } from '@/lib/htmldiff';

type Layout = 'inline' | 'split';
type Mode = 'rendered' | 'source';
interface Prefs { layout: Layout; mode: Mode; fold: boolean }
const PREFS_KEY = 'viewPrefs';
const DEFAULT_PREFS: Prefs = { layout: 'inline', mode: 'rendered', fold: false };

interface Props {
  issueKey: string;
  load: () => Promise<Revision[]>;
  onCount: (n: number) => void;
}

export function App({ issueKey, load, onCount }: Props) {
  const [revs, setRevs] = useState<RenderedRevision[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);

  useEffect(() => {
    browser.storage.local.get(PREFS_KEY).then((s) => s[PREFS_KEY] && setPrefs({ ...DEFAULT_PREFS, ...(s[PREFS_KEY] as Prefs) }));
  }, []);
  const setPref = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    browser.storage.local.set({ [PREFS_KEY]: next });
  };

  useEffect(() => {
    let live = true;
    setError(null);
    load()
      .then((r) => {
        onCount(r.length - 1);
        return renderRevisions(r, issueKey);
      })
      .then((r) => {
        if (!live) return;
        setRevs(r);
        setPicks([r.length - 1]);
      })
      .catch((e) => live && setError(String(e?.message ?? e)));
    return () => void (live = false);
  }, [attempt]);

  // Per-update stats, each revision against the one before it.
  const steps = useMemo(() => revs?.map((r, i) => (i ? diffHtml(revs[i - 1]!.html, r.html) : null)) ?? [], [revs]);

  if (error)
    return (
      <div class="state">
        <Icon name="warning" />
        <h3>Couldn't load the description history</h3>
        <p>{error}</p>
        <button class="btn" onClick={() => setAttempt(attempt + 1)}>Try again</button>
      </div>
    );
  if (!revs) return <Skeleton />;

  if (revs.length === 1)
    return (
      <div class="empty">
        <div class="state">
          <Icon name="history" />
          <h3>The description hasn't changed since the issue was created</h3>
          <p>Edits will appear here as a timeline you can compare.</p>
        </div>
        <Fold class="doc" html={revs[0]!.html} fold={false} />
      </div>
    );

  const compare = picks.length === 2;
  const to = Math.max(...picks);
  const from = compare ? Math.min(...picks) : Math.max(to - 1, 0);

  // Always a new array: a re-render resets any checkbox the browser toggled that state didn't accept.
  const toggleCheck = (n: number) =>
    setPicks((cur) =>
      cur.includes(n)
        ? cur.length > 1 ? cur.filter((p) => p !== n) : [...cur]
        : [...cur.slice(-1), n], // a third tick replaces the older pick
    );
  const setRange = (f: number, t: number) => setPicks(f === t ? [t] : [f, t]);

  return (
    <div class="layout">
      <aside class="timeline" aria-label="Description revisions">
        <div class="timeline-inner">
        <div class="timeline-head">
          <span>{revs.length - 1} {revs.length === 2 ? 'update' : 'updates'}</span>
          <span class="hint">Tick two to compare</span>
        </div>
        <ol>
          {[...revs].reverse().map((r) => {
            const step = steps[r.n];
            const selected = compare ? picks.includes(r.n) : r.n === to;
            const inRange = compare && r.n > from && r.n < to;
            return (
              <li class={`rev ${selected ? 'is-selected' : ''} ${inRange ? 'in-range' : ''} ${step?.formattingOnly ? 'is-muted' : ''}`} key={r.n}>
                <input
                  type="checkbox"
                  checked={compare && picks.includes(r.n)}
                  onChange={() => toggleCheck(r.n)}
                  aria-label={`Select ${label(r)} for comparison`}
                />
                <button class="rev-main" onClick={() => setPicks([r.n])} aria-current={selected ? 'true' : undefined}>
                  <Avatar user={r.author} />
                  <span class="rev-text">
                    <span class="rev-title">
                      <span class="who">{name(r.author)}</span>
                      <span class="rev-no">{label(r)}</span>
                    </span>
                    <span class="rev-meta">
                      <time dateTime={r.created} title={absolute(r.created)}>{relative(r.created)}</time>
                      {r.n === 0 ? <span class="lozenge">Original</span> : step?.formattingOnly ? (
                        <span class="lozenge">Formatting only</span>
                      ) : step && <Stats added={step.added} removed={step.removed} />}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        </div>
      </aside>

      <section class="viewer">
        <header class="toolbar">
          <div class="range">
            <RevSelect label="From" revs={revs} value={from} onChange={(f) => setRange(Math.min(f, to), Math.max(f, to))} />
            <Icon name="arrow" />
            <RevSelect label="To" revs={revs} value={to} onChange={(t) => setRange(Math.min(from, t), Math.max(from, t))} />
          </div>
          <div class="controls">
            <Segmented value={prefs.layout} onChange={(layout) => setPref({ layout })} options={[['inline', 'Inline'], ['split', 'Side by side']]} />
            <Segmented value={prefs.mode} onChange={(mode) => setPref({ mode })} options={[['rendered', 'Rendered'], ['source', 'Source']]} />
            <label class="switch">
              <input type="checkbox" role="switch" checked={prefs.fold} onChange={(e) => setPref({ fold: e.currentTarget.checked })} />
              <span class="track" aria-hidden="true" />
              Hide unchanged
            </label>
          </div>
        </header>
        <Diff key={`${from}-${to}`} a={revs[from]!} b={revs[to]!} prefs={prefs} single={!compare} />
      </section>
    </div>
  );
}

function Diff({ a, b, prefs, single }: { a: RenderedRevision; b: RenderedRevision; prefs: Prefs; single: boolean }) {
  const html = useMemo(() => diffHtml(a.html, b.html), [a, b]);
  // Wiki vs HTML sources share almost no text, so a source diff between them is noise.
  const mixed = isHtml(a.raw) !== isHtml(b.raw);
  const source = useMemo(() => {
    if (prefs.mode !== 'source') return null;
    if (!mixed) return diffSource(a.raw, b.raw);
    return { inline: '', left: diffSource(a.raw, a.raw).inline, right: diffSource(b.raw, b.raw).inline };
  }, [a, b, prefs.mode]);
  const out = source ?? html;
  const kind = prefs.mode === 'source' ? 'src' : 'doc';
  const layout = source && mixed ? 'split' : prefs.layout;
  const format = (r: Revision) => (isHtml(r.raw) ? 'HTML' : 'wiki markup');

  if (a === b)
    return (
      <div class="diff">
        <Caption rev={b} single>
          <span class="lozenge">Original</span>
        </Caption>
        <Fold class={kind} html={prefs.mode === 'source' ? diffSource(b.raw, b.raw).inline : b.html} fold={false} />
      </div>
    );

  return (
    <div class="diff">
      <Caption rev={b} from={single ? undefined : a} single={single}>
        {html.formattingOnly ? <span class="lozenge">Formatting only</span> : <Stats added={html.added} removed={html.removed} words />}
      </Caption>
      {source && mixed && (
        <p class="notice">
          <Icon name="info" /> {label(a)} is stored as {format(a)} and {label(b)} as {format(b)}, so a source diff isn't meaningful. Use <b>Rendered</b> to see what changed.
        </p>
      )}
      {!source && html.formattingOnly && (
        <p class="notice">
          <Icon name="info" />
          {mixed
            ? <>No words changed. This update converted the description from {format(a)} to {format(b)}.</>
            : <>No words changed in this update, only formatting or markup. Switch to <b>Source</b> to see exactly what changed.</>}
        </p>
      )}
      {layout === 'inline' ? (
        <Fold class={kind} html={out.inline} fold={prefs.fold} />
      ) : (
        <div class="split">
          <div class="pane">
            <div class="pane-head del-head">{label(a)} · {name(a.author)}</div>
            <Fold class={kind} html={out.left} fold={prefs.fold} />
          </div>
          <div class="pane">
            <div class="pane-head ins-head">{label(b)} · {name(b.author)}</div>
            <Fold class={kind} html={out.right} fold={prefs.fold} />
          </div>
        </div>
      )}
    </div>
  );
}

function Caption({ rev, from, single, children }: { rev: RenderedRevision; from?: RenderedRevision; single: boolean; children: preact.ComponentChildren }) {
  return (
    <div class="caption">
      <Avatar user={rev.author} size={32} />
      <div>
        <div class="caption-title">
          {single ? (
            <>
              <b>{name(rev.author)}</b> {rev.n === 0 ? 'created the description' : 'updated the description'}
            </>
          ) : (
            <>
              Comparing <b>{label(from!)}</b> → <b>{label(rev)}</b>
            </>
          )}
        </div>
        <div class="caption-meta">
          <time dateTime={rev.created} title={absolute(rev.created)}>{absolute(rev.created)}</time>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Renders trusted (sanitized + diffed) HTML and optionally folds runs of unchanged blocks. */
function Fold({ html, fold, class: cls }: { html: string; fold: boolean; class: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    // Parse rather than assign innerHTML: same result, and the content is already sanitized and escaped.
    const parsed = new DOMParser().parseFromString(`<body>${html || '<p class="none">No description</p>'}</body>`, 'text/html').body;
    el.replaceChildren(...Array.from(parsed.childNodes));
    if (!fold) return;
    const blocks = Array.from(el.children) as HTMLElement[];
    const changed = blocks.map((b) => b.matches('[data-rfj], .ln-ins, .ln-del, .ln-empty') || !!b.querySelector('ins, del, [data-rfj]'));
    if (!changed.some(Boolean)) return;
    const keep = changed.map((c, i) => c || changed[i - 1] || changed[i + 1]); // one block of context
    for (let i = 0; i < blocks.length; ) {
      if (keep[i]) { i++; continue; }
      const run: HTMLElement[] = [];
      while (i < blocks.length && !keep[i]) run.push(blocks[i++]!);
      const btn = document.createElement('button');
      btn.className = 'fold';
      btn.textContent = `Show ${run.length} unchanged ${cls === 'src' ? (run.length === 1 ? 'line' : 'lines') : run.length === 1 ? 'block' : 'blocks'}`;
      run.forEach((b) => (b.hidden = true));
      btn.onclick = () => { run.forEach((b) => (b.hidden = false)); btn.remove(); };
      run[0]!.before(btn);
    }
  }, [html, fold]);
  return <div ref={ref} class={`content ${cls}`} />;
}

function RevSelect({ label: text, revs, value, onChange }: { label: string; revs: RenderedRevision[]; value: number; onChange: (n: number) => void }) {
  return (
    <label class="select">
      <span>{text}</span>
      <select value={value} onChange={(e) => onChange(Number(e.currentTarget.value))}>
        {revs.map((r) => (
          <option value={r.n} key={r.n}>
            {label(r)} · {name(r.author)} · {short(r.created)}
          </option>
        ))}
      </select>
    </label>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div class="segmented" role="group">
      {options.map(([v, text]) => (
        <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

function Stats({ added, removed, words }: { added: number; removed: number; words?: boolean }) {
  return (
    <span class="stats" title={`${added} added, ${removed} removed`}>
      <span class="add">+{added}</span>
      <span class="rem">−{removed}</span>
      {words && <span class="unit">words</span>}
    </span>
  );
}

function Avatar({ user, size = 24 }: { user?: JiraUser; size?: number }) {
  const src = user?.avatarUrls?.['48x48'] ?? user?.avatarUrls?.['24x24'];
  const initials = name(user).split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return src ? (
    <img class="avatar" src={src} alt="" width={size} height={size} />
  ) : (
    <span class="avatar" style={{ width: size, height: size }}>{initials}</span>
  );
}

const ICONS = {
  arrow: 'M3 8h9.5M9 4.5 12.5 8 9 11.5',
  info: 'M8 7.25v4M8 4.75v.01M14.25 8A6.25 6.25 0 1 1 1.75 8a6.25 6.25 0 0 1 12.5 0Z',
  warning: 'M8 6v3M8 11.25v.01M6.9 2.1 1.4 11.9A1.25 1.25 0 0 0 2.5 13.75h11a1.25 1.25 0 0 0 1.1-1.85L9.1 2.1a1.25 1.25 0 0 0-2.2 0Z',
  history: 'M2.25 8a5.75 5.75 0 1 0 1.7-4.1M2 2.5v3h3M8 5v3l2 1.5',
};
function Icon({ name: n }: { name: keyof typeof ICONS }) {
  return (
    <svg class={`icon icon-${n}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d={ICONS[n]} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

function Skeleton() {
  return (
    <div class="layout" aria-busy="true" aria-label="Loading description history">
      <aside class="timeline">
        {[0, 1, 2, 3].map((i) => (
          <div class="sk-row" key={i}><span class="sk sk-avatar" /><span class="sk-lines"><span class="sk" /><span class="sk short" /></span></div>
        ))}
      </aside>
      <section class="viewer">
        <div class="sk" style={{ height: 32 }} />
        {[90, 75, 82, 60].map((w) => <div class="sk" key={w} style={{ width: `${w}%` }} />)}
      </section>
    </div>
  );
}

const name = (u?: JiraUser) => u?.displayName ?? u?.name ?? 'Unknown';
const label = (r: Revision) => (r.n === 0 ? 'Original' : `Rev ${r.n}`);
const absolute = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });
const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
function relative(iso: string) {
  const s = (Date.parse(iso) - Date.now()) / 1000;
  for (const [unit, sec] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]] as const)
    if (Math.abs(s) >= sec) return rtf.format(Math.round(s / sec), unit);
  return 'just now';
}
