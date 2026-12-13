// The user's settings: the sites, each with the name and color of its tab group and the domains whose
// tabs go into it, and the names of other groups to keep instead of dissolving them.

export function loadSettings() {
  return chrome.storage.sync.get({ sites: [], keptGroups: [] });
}

export function saveSettings(settings) {
  return chrome.storage.sync.set(settings);
}

export function isOnSite(tab, site) {
  const host = URL.parse(tabUrl(tab))?.hostname ?? "";
  return site.domains.some(domain => host === domain || host.endsWith("." + domain));
}

// Falls back to the address the tab is loading, because a tab that hasn't loaded yet has an empty url.
export function tabUrl(tab) {
  return tab.url || tab.pendingUrl || "";
}
