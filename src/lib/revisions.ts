export interface JiraUser {
  displayName?: string;
  name?: string;
  avatarUrls?: Record<string, string>;
}

interface ChangelogItem {
  field: string;
  fieldtype?: string;
  fromString?: string | null;
  toString?: string | null;
}

export interface JiraIssue {
  key: string;
  fields: { description?: string | null; created: string; creator?: JiraUser; reporter?: JiraUser };
  changelog?: { histories: { id: string; author?: JiraUser; created: string; items: ChangelogItem[] }[] };
}

export interface Revision {
  n: number; // 0 = the description as it was at creation
  raw: string;
  author?: JiraUser;
  created: string;
}

// Jira sends "+0000" offsets; only the "+00:00" form is guaranteed to parse in every browser.
const iso = (d: string) => d.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');

const isDescription = (i: ChangelogItem) => i.field.toLowerCase() === 'description' && (i.fieldtype ?? 'jira') === 'jira';

/** Rebuilds every description revision from the changelog, oldest first. */
export function buildRevisions(issue: JiraIssue): Revision[] {
  const changes = (issue.changelog?.histories ?? [])
    .flatMap((h) => h.items.filter(isDescription).map((item) => ({ h, item })))
    .sort((a, b) => Date.parse(iso(a.h.created)) - Date.parse(iso(b.h.created)));

  const original: Revision = {
    n: 0,
    raw: changes.length ? (changes[0]!.item.fromString ?? '') : (issue.fields.description ?? ''),
    author: issue.fields.creator ?? issue.fields.reporter,
    created: iso(issue.fields.created),
  };
  return [
    original,
    ...changes.map(({ h, item }, i) => ({ n: i + 1, raw: item.toString ?? '', author: h.author, created: iso(h.created) })),
  ];
}

/** Description revisions are stored either as HTML (rich-text editors) or as wiki markup. */
export const isHtml = (raw: string) => /^\s*<[a-z][a-z0-9]*\b[^<>]*>/i.test(raw) && /<\/[a-z]|\/>/i.test(raw);
