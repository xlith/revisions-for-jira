<p align="center">
  <img src="public/icon/128.png" width="96" height="96" alt="" />
</p>

<h1 align="center">Revisions for Jira</h1>

<p align="center">
  See exactly how an issue's description changed, and get the sidebar out of the way.<br />
  For <b>self-hosted Jira (Data Center &amp; Server)</b>.
</p>

<p align="center">
  <img src="docs/screenshots/1-compare.png" alt="Comparing two description revisions side by side" width="880" />
</p>

## Features

### Description History tab
A new tab in the issue's **Activity** section, next to *History*, that turns the changelog into a readable timeline.

- **Every update as a visual diff.** Click any revision to see what that edit changed: added words in green,
  removed words in red, with headings, lists, links and code kept intact.
- **Compare any two revisions.** Tick two entries in the timeline (or use *From / To*) to diff them directly.
- **Inline or side by side.** Rendered text or raw source. Fold unchanged blocks to focus on what moved.
- **Rewrites read as rewrites.** A rewritten sentence shows as one removal and one insertion, not word confetti.
  Small typo fixes stay word-precise.
- **Formatting-only edits are labelled**, for example when a rich-text editor converted wiki markup to HTML.

<p align="center">
  <img src="docs/screenshots/2-inline.png" alt="Inline diff of a single update" width="880" />
</p>

### Collapsible sidebar
Press <kbd>]</kbd> or click the handle on the right edge to hide the People / Dates / Agile sidebar and give the
issue the full width. New issue pages open the way you last left it.

<p align="center">
  <img src="docs/screenshots/5-collapsed.png" alt="Issue with the right sidebar collapsed" width="880" />
</p>

<details>
<summary>More screenshots</summary>

<img src="docs/screenshots/3-formatting.png" alt="An update that only changed formatting" width="880" />
<img src="docs/screenshots/4-source.png" alt="Side-by-side source diff" width="880" />
</details>

## Install

| Browser | |
|---|---|
| Firefox | [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/revisions-for-jira/) |
| Chrome / Edge / Opera | Coming soon |
| Safari | Coming soon |

Then open any Jira issue, click the **Revisions for Jira** toolbar button and choose **Enable on this site**.

<img src="docs/screenshots/popup.png" alt="Toolbar popup" width="332" />

## Privacy

- The extension runs **only on sites you enable**. Your browser asks for permission once per site.
- It reads the issue's changelog from your own Jira, using the session you're already logged in with, and asks your
  Jira to render wiki markup. **Nothing is sent anywhere else.** No analytics, no tracking, no remote code.
- The only things stored are your preferences (sidebar state, diff view), kept in your browser.

Full policy: [PRIVACY.md](PRIVACY.md).

## Compatibility

Jira Data Center and Server, using the standard issue view (`/browse/KEY-123`).
Jira Cloud (`*.atlassian.net`) is **not** supported: its issue page and APIs are entirely different.

## Development

Requirements: Node.js 20+ and npm.

```sh
npm ci
npm run dev           # Firefox with live reload
npm run demo          # the demo page (a fake Jira issue running the real UI), no Jira needed
npm test              # unit tests
npm run typecheck
npm run build         # → .output/firefox-mv3/
npm run zip:firefox   # → extension + sources zips for addons.mozilla.org
npm run screenshots   # regenerate docs/ and store/ screenshots from the demo (needs Google Chrome)
```

### For addons.mozilla.org reviewers

Build from the sources zip with `npm ci && npm run build`; the output in `.output/firefox-mv3/` matches the
submitted package. Bundling is done by WXT (Vite). Nothing is obfuscated. The remaining `innerHTML` linter warnings
come from the bundled Preact and DOMPurify libraries. All revision HTML is sanitized with DOMPurify before display.

## License

[GPL-3.0-or-later](LICENSE). Not affiliated with or endorsed by Atlassian. Jira is a trademark of Atlassian.
