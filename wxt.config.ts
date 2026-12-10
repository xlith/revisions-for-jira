import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: ({ browser }) => ({
    name: 'Revisions for Jira',
    description: 'Collapsible sidebar and visual description history for self-hosted Jira (Data Center & Server).',
    permissions: ['storage', 'scripting', 'activeTab'],
    // Sites are granted one at a time from the toolbar popup; nothing is accessed without that.
    optional_host_permissions: ['*://*/*'],
    action: { default_title: 'Revisions for Jira' },
    browser_specific_settings: browser !== 'firefox' ? undefined : {
      gecko: {
        id: 'revisions-for-jira@xlith.github.io',
        strict_min_version: '140.0', // data_collection_permissions needs 140
        data_collection_permissions: { required: ['none'] },
      },
      gecko_android: { strict_min_version: '142.0' },
    },
  }),
  zip: {
    includeSources: ['src', 'public', 'assets', 'package.json', 'package-lock.json', 'tsconfig.json', 'wxt.config.ts', 'README.md', 'PRIVACY.md', 'LICENSE'],
    excludeSources: ['assets/opera-raw/**', 'assets/*.html'], // store artwork, not needed to build
  },
});
