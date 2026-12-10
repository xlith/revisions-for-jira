# Privacy Policy — Revisions for Jira

_Last updated: 10 December 2026_

Revisions for Jira is a browser extension that shows the description history of Jira issues as visual diffs and lets
you collapse the issue sidebar. This policy explains what it does with data. In short: **it collects nothing.**

## What the extension accesses

- **Only the Jira sites you enable.** The extension has no access to any website until you choose
  *Enable on this site* in its toolbar popup, and your browser asks you to confirm. You can revoke access at any time
  from the same popup or your browser's extension settings.
- **On those sites, only issue pages.** It reads the issue's changelog from that Jira's REST API and, for descriptions
  written in wiki markup, asks that same Jira to render them. These requests go directly from your browser to your Jira
  server, using the login session you already have.

## What it stores

Only your display preferences (whether the sidebar is collapsed and which diff view you prefer), kept in your browser's
extension storage on your device. Issue content is processed in memory to draw the diff and is not stored.

## What it does not do

- It does not send any data to the developer or to any third party.
- It has no analytics, telemetry, tracking, advertising or remote code.
- It does not sell, share or transfer data, and does not use it for any purpose other than the features above.

## Contact

Questions or concerns: open an issue at https://github.com/xlith/revisions-for-jira/issues.
