# Store listing text

Paste-ready fields for each store. Screenshots: `store/screenshots/*.png` (1280×800), in numeric order.

## addons.mozilla.org

**Name:** Revisions for Jira

**Summary** (max 250 chars):

> Visual history of every Jira issue description change: see each edit as a diff, compare any two revisions, and collapse the issue sidebar. For self-hosted Jira (Data Center & Server).

**Categories:** Productivity (add Other if a second one is required)

**Tags:** jira, diff, history, productivity, atlassian

**Description:**

```
See exactly how an issue's description changed, and get the sidebar out of the way.

<b>Description History tab</b>
A new tab in the issue's Activity section turns the changelog into a readable timeline:
• Every update as a visual diff: added words in green, removed in red, formatting kept intact
• Compare any two revisions: tick two entries or pick From / To
• Inline or side by side, rendered or raw source, with unchanged blocks folded away
• Rewrites read as rewrites, not word confetti. Typo fixes stay precise.
• Formatting-only edits (e.g. wiki markup converted to HTML) are labelled as such

<b>Collapsible sidebar</b>
Press ] or click the handle on the right edge to hide the People / Dates / Agile sidebar and give the issue the full width.

<b>Private by design</b>
Runs only on Jira sites you enable from the toolbar button. It reads the changelog from your own Jira using your existing login. Nothing is sent anywhere else: no analytics, no tracking.

<b>Compatibility</b>
Self-hosted Jira (Data Center & Server), standard issue view. Jira Cloud (*.atlassian.net) is not supported.

Open source (GPL-3.0): https://github.com/xlith/revisions-for-jira
Not affiliated with or endorsed by Atlassian. Jira is a trademark of Atlassian.
```

**Homepage:** https://github.com/xlith/revisions-for-jira
**Support site:** https://github.com/xlith/revisions-for-jira/issues
**License:** GNU General Public License v3.0 (or later)
**Privacy policy:** not required (no data collection; `data_collection_permissions: none` is declared). Optional
text if asked: *"Revisions for Jira does not collect, transmit or store any personal data. It only communicates
with the Jira sites you enable, using your existing session, and stores your display preferences locally."*

**Notes to reviewer:**

```
Build: npm ci && npm run build (output: .output/firefox-mv3/). Bundler: WXT/Vite, no obfuscation.
Host access is optional and requested per site from the popup ("Enable on this site"); the content script is
registered at runtime only for granted origins.
Network: only same-origin requests to the user's Jira (REST changelog + wiki renderer).
Remaining innerHTML warnings come from bundled Preact/DOMPurify; all revision HTML is sanitized with DOMPurify.
To test without a Jira server: npm run demo (fake issue page running the same code).
```

## Chrome Web Store / Opera add-ons

Same name, summary and description. Additional fields:

**Single purpose:** Show the description change history of Jira Data Center issues as visual diffs, and let users
collapse the issue sidebar.

**Permission justifications:**
- `storage`: remembers the sidebar state and diff view preferences.
- `scripting`: registers the content script only on the Jira sites the user enabled.
- `activeTab`: reads the current tab's address in the popup to offer "Enable on this site".
- Optional host permissions: requested per Jira site when the user clicks "Enable on this site"; used to run on
  that site's issue pages and read the issue changelog with the user's session.

**Remote code:** No. **Data usage:** collects no user data (tick none of the categories).
