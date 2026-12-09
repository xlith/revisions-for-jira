// Fictional issue used by the demo page and store screenshots. Names and content are made up.
import type { JiraIssue, JiraUser } from '../src/lib/revisions';

const avatar = (initials: string, bg: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="24" fill="${bg}"/><text x="24" y="30" font-family="-apple-system,Segoe UI,sans-serif" font-size="18" font-weight="600" fill="#fff" text-anchor="middle">${initials}</text></svg>`,
  )}`;
const user = (displayName: string, initials: string, bg: string): JiraUser => ({ displayName, avatarUrls: { '48x48': avatar(initials, bg) } });

export const priya = user('Priya Natarajan', 'PN', '#6E5DC6');
export const tom = user('Tom Becker', 'TB', '#1F845A');
export const lena = user('Lena Hoffmann', 'LH', '#C25100');

const v0 = `h2. Overview
Let returning customers save a card at checkout so they don't have to type it again.

h2. Scope
* Save card checkbox on the payment step
* Show saved cards on the next visit`;

const v1 = `${v0}

h2. Acceptance criteria
# Card is only saved when the customer ticks the box
# Saved cards show brand and last four digits
# Customers can remove a saved card from their account page`;

const v2 = `h2. Overview
Returning customers can pick a previously saved card at checkout instead of entering it again. Cards are stored by our payment provider, never on our servers.

h2. Scope
* Save card checkbox on the payment step
* Saved cards list on the payment step, newest first
* Remove card action on the account page

h2. Acceptance criteria
# Card is only saved when the customer ticks the box
# Saved cards show brand, last four digits and expiry date
# Customers can remove a saved card from their account page
# Expired cards are hidden at checkout`;

// The rich-text editor stored the next edit as HTML: same words, different format.
const v3 = `<h2>Overview</h2>
<p>Returning customers can pick a previously saved card at checkout instead of entering it again. Cards are stored by our payment provider, never on our servers.</p>
<h2>Scope</h2>
<ul><li>Save card checkbox on the payment step</li><li>Saved cards list on the payment step, newest first</li><li>Remove card action on the account page</li></ul>
<h2>Acceptance criteria</h2>
<ol><li>Card is only saved when the customer ticks the box</li><li>Saved cards show brand, last four digits and expiry date</li><li>Customers can remove a saved card from their account page</li><li>Expired cards are hidden at checkout</li></ol>`;

const v4 = `<h2>Overview</h2>
<p>Returning customers can pick a previously saved card at checkout instead of entering it again. Cards are tokenised and stored by our payment provider, never on our servers. See the <a href="https://example.com/payments/tokenisation-v2">tokenisation guide</a>.</p>
<h2>Scope</h2>
<ul><li>Save card checkbox on the payment step, unticked by default</li><li>Saved cards list on the payment step, most recently used first</li><li>Remove card action on the account page</li></ul>
<h2>Acceptance criteria</h2>
<ol><li>Card is only saved when the customer ticks the box</li><li>Saved cards show brand, last four digits and expiry date</li><li>Customers can remove a saved card from their account page</li><li>Expired cards are hidden at checkout</li><li>Saving a card requires 3-D Secure authentication</li></ol>
<h2>Out of scope</h2>
<p>Bank accounts and wallets. Tracked separately.</p>`;

const day = (d: number, h = 10) => new Date(Date.UTC(2026, 10, d, h, 24)).toISOString().replace('Z', '+0000');
const change = (id: string, author: JiraUser, created: string, from: string, to: string) => ({
  id,
  author,
  created,
  items: [{ field: 'description', fieldtype: 'jira', fromString: from, toString: to }],
});

export const issue: JiraIssue = {
  key: 'PAY-142',
  fields: { description: v4, created: day(3, 9), creator: priya },
  changelog: {
    histories: [
      change('1', priya, day(3, 15), v0, v1),
      change('2', tom, day(10), v1, v2),
      change('3', tom, day(17), v2, v3),
      change('4', lena, day(28), v3, v4),
    ],
  },
};
