import { diffArrays, diffLines, diffWordsWithSpace } from 'diff';
import { escapeHtml } from './sanitize';

type Mark = 'ins' | 'del';

/** A diffable unit. `pre` holds whitespace and layout-only tags that sit before it but never count as a change. */
interface Tok {
  kind: 'open' | 'close' | 'void' | 'text';
  key: string;
  name: string;
  attrs: string;
  text: string;
  pre: Tok[];
}

const VOID = new Set(['br', 'hr', 'img', 'wbr']);
// Wrapper elements whose presence differs between editors/renderers but not in what a reader sees.
const TRANSPARENT = new Set(['div', 'span', 'tbody', 'thead', 'colgroup', 'col', 'font']);
const WORD = /\s+|https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]]|[\p{L}\p{N}_'’-]+|[^\s\p{L}\p{N}_]/gu;

function attrsOf(el: Element): string {
  return Array.from(el.attributes, (a) => ` ${a.name}="${escapeHtml(a.value)}"`).join('');
}

export function tokenize(html: string): Tok[] {
  const root = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
  const flat: Omit<Tok, 'pre'>[] = [];
  const tok = (kind: Tok['kind'], key: string, name = '', attrs = '', text = '') =>
    flat.push({ kind, key, name, attrs, text });

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      for (const [piece] of (node.textContent ?? '').matchAll(WORD)) {
        if (/^\s+$/.test(piece)) tok('text', ' ', '', '', ' ');
        else tok('text', piece, '', '', piece);
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const name = el.tagName.toLowerCase();
    // Links and images are compared by target too, so a changed URL shows up as a change.
    const target = el.getAttribute('href') ?? el.getAttribute('src') ?? '';
    if (VOID.has(name)) return void tok('void', `<${name} ${target}>`, name, attrsOf(el));
    tok('open', `<${name} ${target}>`, name, attrsOf(el));
    el.childNodes.forEach(walk);
    tok('close', `</${name}>`, name);
  };
  root.childNodes.forEach(walk);

  // Fold whitespace and transparent tags into the next real token.
  const out: Tok[] = [];
  let pre: Tok[] = [];
  for (const t of flat) {
    const full = { ...t, pre: [] as Tok[] };
    if (t.key === ' ' || TRANSPARENT.has(t.name)) pre.push(full);
    else {
      full.pre = pre;
      pre = [];
      out.push(full);
    }
  }
  out.push({ kind: 'text', key: '\u0000end', name: '', attrs: '', text: '', pre });
  return out;
}

class Out {
  s = '';
  private mark: Mark | null = null;
  private close() {
    if (this.mark) this.s += `</${this.mark}>`;
    this.mark = null;
  }
  private raw(t: Tok, mark: Mark | null) {
    if (t.kind === 'text') {
      if (t.key === ' ') {
        if (this.mark !== mark) this.close(); // never highlight the leading space of a run
        this.s += ' ';
        return;
      }
      if (this.mark !== mark) {
        this.close();
        if (mark) this.s += `<${mark}>`;
        this.mark = mark;
      }
      this.s += escapeHtml(t.text);
      return;
    }
    this.close();
    const flag = mark && t.kind !== 'close' ? ` data-rfj="${mark}"` : '';
    this.s += t.kind === 'close' ? `</${t.name}>` : `<${t.name}${t.attrs}${flag}>`;
  }
  emit(t: Tok, mark: Mark | null, textOnly = false, dropSpace = false) {
    for (const p of t.pre) {
      if (dropSpace && p.key === ' ') continue;
      if (!textOnly || p.kind === 'text') this.raw(p, p.kind === 'text' ? mark : null);
    }
    if (!textOnly || t.kind === 'text') this.raw(t, mark);
  }
  done() {
    this.close();
    return this.s;
  }
}

export interface DiffResult {
  inline: string;
  left: string;
  right: string;
  added: number;
  removed: number;
  /** True when no words changed, only markup (e.g. HTML ↔ wiki conversion). */
  formattingOnly: boolean;
  changed: boolean;
}

const isText = (t: Tok) => t.kind === 'text' && t.key !== '\u0000end';
const isWord = (t: Tok) => isText(t) && /[\p{L}\p{N}]/u.test(t.key); // punctuation changes count, but not as words

/** Rewrites read better as whole phrases: absorb tiny unchanged gaps ("to", "the", ",") between two changes. */
const MAX_GAP_WORDS = 2;
const MAX_GAP_CHARS = 12;

type Op = { kind: 'eq' | 'del' | 'ins'; count: number };
type Group = { kind: 'eq'; count: number } | { kind: 'chg'; del: number; ins: number };

function plan(a: Tok[], b: Tok[]): { groups: Group[]; added: number; removed: number; textChanged: boolean; tagsChanged: boolean } {
  const ops: Op[] = diffArrays(a.map((t) => t.key), b.map((t) => t.key)).map((p) => ({
    kind: p.added ? 'ins' : p.removed ? 'del' : 'eq',
    count: p.count,
  }));
  let added = 0, removed = 0, textChanged = false, tagsChanged = false;
  let i = 0, j = 0;
  const words: number[] = []; // word tokens per op
  const gapText: boolean[] = []; // eq op made only of short text
  ops.forEach((op, k) => {
    const run = op.kind === 'del' ? a.slice(i, i + op.count) : b.slice(j, j + op.count);
    words[k] = run.filter(isWord).length;
    if (op.kind === 'eq')
      gapText[k] = run.every(isText) && run.filter(isWord).reduce((n, t) => n + t.key.length, 0) <= MAX_GAP_CHARS;
    else
      for (const t of run) {
        if (isWord(t)) op.kind === 'del' ? removed++ : added++;
        if (isText(t)) textChanged = true;
        else tagsChanged = true;
      }
    if (op.kind !== 'ins') i += op.count;
    if (op.kind !== 'del') j += op.count;
  });
  // Words changed in the change ops directly before/after op k (a del and an ins can sit side by side).
  const side = (k: number, dir: -1 | 1) => {
    let n = 0;
    for (let x = k + dir; ops[x] && ops[x]!.kind !== 'eq'; x += dir) n = Math.max(n, words[x]!);
    return n;
  };
  // Only merge when the changes around a gap are bigger than the gap: rewrites merge, typo fixes stay precise.
  const gapOk = ops.map((op, k) => {
    if (op.kind !== 'eq' || !gapText[k] || words[k]! > MAX_GAP_WORDS) return false;
    const before = side(k, -1), after = side(k, 1);
    return before > words[k]! && after > words[k]!;
  });
  const groups: Group[] = [];
  ops.forEach((op, k) => {
    if (op.kind === 'eq' && !gapOk[k]) return void groups.push({ kind: 'eq', count: op.count });
    let g = groups[groups.length - 1];
    if (g?.kind !== 'chg') groups.push((g = { kind: 'chg', del: 0, ins: 0 }));
    if (op.kind !== 'ins') g.del += op.count;
    if (op.kind !== 'del') g.ins += op.count;
  });
  return { groups, added, removed, textChanged, tagsChanged };
}

/** Outlines only matter where markup changed but no text did (a new link target, a heading level). */
function pruneMarks(html: string): string {
  if (!html.includes('data-rfj')) return html;
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
  for (const el of Array.from(body.querySelectorAll('[data-rfj]'))) if (el.querySelector('ins, del')) el.removeAttribute('data-rfj');
  return body.innerHTML;
}

/** Word-level diff of two sanitized HTML documents, keeping their formatting. */
export function diffHtml(oldHtml: string, newHtml: string): DiffResult {
  const a = tokenize(oldHtml);
  const b = tokenize(newHtml);
  const { groups, added, removed, textChanged, tagsChanged } = plan(a, b);
  const inline = new Out();
  const left = new Out();
  const right = new Out();
  let i = 0;
  let j = 0;
  for (const g of groups) {
    if (g.kind === 'eq') {
      for (let k = 0; k < g.count; k++) {
        left.emit(a[i++]!, null);
        const t = b[j++]!;
        right.emit(t, null);
        inline.emit(t, null);
      }
      continue;
    }
    for (let k = 0; k < g.del; k++) {
      const t = a[i++]!;
      left.emit(t, 'del');
      inline.emit(t, 'del', true); // inline keeps the new document's structure
    }
    for (let k = 0; k < g.ins; k++) {
      const t = b[j++]!;
      right.emit(t, 'ins');
      inline.emit(t, 'ins', false, k === 0 && g.del > 0); // old and new words both carry their leading space
    }
  }
  return {
    inline: pruneMarks(inline.done()),
    left: pruneMarks(left.done()),
    right: pruneMarks(right.done()),
    added,
    removed,
    formattingOnly: !textChanged && (tagsChanged || oldHtml !== newHtml),
    changed: textChanged || tagsChanged,
  };
}

const norm = (s: string) => s.replace(/\r\n?/g, '\n').replace(/\n?$/, '\n'); // same EOF so the last line compares
const line = (cls: string, html: string) => `<div class="ln${cls ? ` ln-${cls}` : ''}">${html || '&#8203;'}</div>`;

/** Words of a changed line pair; skipped when the lines share too little for word marks to help. */
function wordPair(o: string, n: string): [string, string] {
  const parts = diffWordsWithSpace(o, n);
  const common = parts.filter((p) => !p.added && !p.removed).reduce((k, p) => k + p.value.trim().length, 0);
  if (common < 0.3 * Math.max(o.length, n.length)) return [escapeHtml(o), escapeHtml(n)];
  const side = (skip: 'added' | 'removed', tag: 'del' | 'ins') =>
    parts.filter((p) => !p[skip]).map((p) => (p.added || p.removed ? `<${tag}>${escapeHtml(p.value)}</${tag}>` : escapeHtml(p.value))).join('');
  return [side('added', 'del'), side('removed', 'ins')];
}

/** GitHub-style source diff: changed lines tinted, changed words marked inside them. */
export function diffSource(oldRaw: string, newRaw: string): { inline: string; left: string; right: string } {
  const parts = diffLines(norm(oldRaw), norm(newRaw));
  const lines = (v: string) => v.replace(/\n$/, '').split('\n');
  let inline = '', left = '', right = '';
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k]!;
    if (!p.added && !p.removed) {
      for (const l of lines(p.value)) { const h = line('', escapeHtml(l)); inline += h; left += h; right += h; }
      continue;
    }
    // A removal followed by an addition is one hunk; pair its lines up.
    const olds = p.removed ? lines(p.value) : [];
    const next = parts[k + 1];
    const news = p.added ? lines(p.value) : next?.added ? (k++, lines(next.value)) : [];
    const rows = Array.from({ length: Math.max(olds.length, news.length) }, (_, r) => {
      const o = olds[r], n = news[r];
      return o !== undefined && n !== undefined ? wordPair(o, n) : [o === undefined ? undefined : escapeHtml(o), n === undefined ? undefined : escapeHtml(n)];
    });
    for (const [o] of rows) if (o !== undefined) inline += line('del', o);
    for (const [, n] of rows) if (n !== undefined) inline += line('ins', n);
    for (const [o, n] of rows) {
      left += o === undefined ? line('empty', '') : line('del', o);
      right += n === undefined ? line('empty', '') : line('ins', n);
    }
  }
  return { inline, left, right };
}
