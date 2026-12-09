// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildRevisions, isHtml, type JiraIssue } from './revisions';
import { diffHtml, diffSource } from './htmldiff';
import { sanitize } from './sanitize';

const issue = (histories: NonNullable<JiraIssue['changelog']>['histories'], description = 'current'): JiraIssue => ({
  key: 'T-1',
  fields: { description, created: '2026-01-01T00:00:00.000+0000', creator: { displayName: 'Ana' } },
  changelog: { histories },
});

describe('buildRevisions', () => {
  it('rebuilds the original plus one revision per description change, oldest first', () => {
    const revs = buildRevisions(
      issue([
        { id: '2', created: '2026-01-03T00:00:00.000+0000', author: { displayName: 'B' }, items: [{ field: 'description', fieldtype: 'jira', fromString: 'v1', toString: 'v2' }] },
        { id: '1', created: '2026-01-02T00:00:00.000+0000', items: [{ field: 'description', fieldtype: 'jira', fromString: 'v0', toString: 'v1' }, { field: 'summary', toString: 'x' }] },
        { id: '3', created: '2026-01-04T00:00:00.000+0000', items: [{ field: 'Description', fieldtype: 'custom', toString: 'nope' }] },
      ]),
    );
    expect(revs.map((r) => [r.n, r.raw])).toEqual([[0, 'v0'], [1, 'v1'], [2, 'v2']]);
    expect(revs[0]!.author?.displayName).toBe('Ana');
    expect(revs[2]!.author?.displayName).toBe('B');
    expect(revs[2]!.created).toBe('2026-01-03T00:00:00.000+00:00');
  });

  it('falls back to the current description when it never changed', () => {
    expect(buildRevisions(issue([], 'only')).map((r) => r.raw)).toEqual(['only']);
  });

  it('treats a null original as empty', () => {
    const revs = buildRevisions(issue([{ id: '1', created: '2026-01-02T00:00:00.000+0000', items: [{ field: 'description', fromString: null, toString: 'new' }] }]));
    expect(revs[0]!.raw).toBe('');
  });
});

describe('isHtml', () => {
  it('tells stored HTML from wiki markup', () => {
    expect(isHtml('<h1 dir="auto">Hi</h1>')).toBe(true);
    expect(isHtml('h1. Hi\n\n*bold*')).toBe(false);
    expect(isHtml('<not a tag')).toBe(false);
  });
});

describe('sanitize', () => {
  it('strips scripts, handlers and named anchors, and opens links in a new tab', () => {
    const out = sanitize('<h1><a name="x"></a>T</h1><img src=x onerror=alert(1)><script>alert(1)</script><a href="https://e.com" style="c">l</a>');
    expect(out).not.toMatch(/script|onerror|name=|style=/);
    expect(out).toContain('<h1>T</h1>');
    expect(out).toContain('target="_blank"');
  });
});

describe('diffHtml', () => {
  it('marks added and removed words while keeping formatting', () => {
    const d = diffHtml('<p>The quick fox</p>', '<p>The <b>slow</b> fox jumps</p>');
    expect(d.inline).toBe('<p>The <del>quick</del><b><ins>slow</ins></b> fox <ins>jumps</ins></p>');
    expect(d.left).toBe('<p>The <del>quick</del> fox</p>');
    expect(d.right).toBe('<p>The <b><ins>slow</ins></b> fox <ins>jumps</ins></p>');
    expect([d.added, d.removed, d.formattingOnly]).toEqual([2, 1, false]);
  });

  it('counts a URL as one word and punctuation as a change but not a word', () => {
    const d = diffHtml('<p>See</p>', '<p>See https://x.com/a/b?c=1.</p>');
    expect([d.added, d.formattingOnly]).toEqual([1, false]);
    const p = diffHtml('<p>a b</p>', '<p>a, b</p>');
    expect([p.added, p.changed, p.formattingOnly]).toEqual([0, true, false]);
  });

  it('merges a rewritten sentence into one removal and one insertion', () => {
    const d = diffHtml('<p>List out everything that needs to change here</p>', '<p>Update all references to the old name across the code</p>');
    expect(d.inline).toBe('<p><del>List out everything that needs to change here</del><ins>Update all references to the old name across the code</ins></p>');
  });

  it('keeps small edits precise instead of merging them', () => {
    expect(diffHtml('<p>teh quick brwn fox</p>', '<p>the quick brown fox</p>').inline).toBe(
      '<p><del>teh</del><ins>the</ins> quick <del>brwn</del><ins>brown</ins> fox</p>',
    );
  });

  it('drops outlines on elements whose text changed, keeps them where only markup changed', () => {
    expect(diffHtml('<p>a</p>', '<p>a</p><ul><li>new item</li></ul>').inline).not.toContain('data-rfj');
    expect(diffHtml('<p><a href="https://a">x</a></p>', '<p><a href="https://b">x</a></p>').inline).toContain('data-rfj="ins"');
  });

  it('groups consecutive changed words into one highlight', () => {
    expect(diffHtml('<p>a</p>', '<p>a b c</p>').inline).toBe('<p>a <ins>b c</ins></p>');
  });

  it('calls HTML ↔ wiki-rendered whitespace and wrapper differences "formatting only"', () => {
    const d = diffHtml('<h1 dir="auto">Title</h1>\r\n\r\n<p dir="auto">Body text</p>', '<div><h1>Title</h1><p>Body\ntext</p></div>');
    expect(d.added + d.removed).toBe(0);
    expect(d.formattingOnly).toBe(true);
  });

  it('reports a changed link target', () => {
    const d = diffHtml('<p><a href="https://a">x</a></p>', '<p><a href="https://b">x</a></p>');
    expect(d.changed).toBe(true);
    expect(d.formattingOnly).toBe(true);
    expect(d.inline).toContain('data-rfj="ins"');
  });

  it('escapes text so diffed content can never inject markup', () => {
    expect(diffHtml('<p>&lt;b&gt;</p>', '<p>&lt;img src=x onerror=1&gt;</p>').inline).not.toMatch(/<img/);
  });
});

describe('diffSource', () => {
  it('tints changed lines and marks changed words inside them', () => {
    const d = diffSource('h1. Title A\r\nkeep', 'h1. Title B\nkeep\nadded');
    expect(d.inline).toBe(
      '<div class="ln ln-del">h1. Title <del>A</del></div><div class="ln ln-ins">h1. Title <ins>B</ins></div>' +
        '<div class="ln">keep</div><div class="ln ln-ins">added</div>',
    );
    expect(d.left).toContain('ln-empty'); // keeps the two sides aligned
    expect(d.left).not.toContain('<ins>');
    expect(d.right).not.toContain('<del>');
  });
});
