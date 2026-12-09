const SCRIPT_ID = 'jira';

/** Registers the content script on exactly the sites the user enabled from the popup. */
async function sync() {
  const { origins = [] } = await browser.permissions.getAll();
  const matches = origins.filter((o) => o !== '*://*/*' && o !== '<all_urls>');
  const registered = await browser.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (registered.length) await browser.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  if (matches.length)
    await browser.scripting.registerContentScripts([
      { id: SCRIPT_ID, matches, js: ['content-scripts/jira.js'], runAt: 'document_idle' },
    ]);
}

// Serialised: permission events and startup can fire together and would race on the same script id.
let queue = Promise.resolve();
const resync = () => (queue = queue.then(sync).catch((e) => console.error('[Revisions for Jira]', e)));

async function reloadTabs(origins: string[] = []) {
  for (const tab of await browser.tabs.query({ url: origins })) if (tab.id) browser.tabs.reload(tab.id);
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(resync);
  browser.runtime.onStartup.addListener(resync);
  // The popup may close while Firefox shows the permission prompt, so finish the job here.
  browser.permissions.onAdded.addListener(async (p) => {
    await resync();
    await reloadTabs(p.origins);
  });
  browser.permissions.onRemoved.addListener(resync);
  resync();
});
