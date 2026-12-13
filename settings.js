// The user's settings: the sites, each with the name and color of its tab group and the domains whose
// tabs go into it, and the names of other groups to keep instead of dissolving them.

export function loadSettings() {
  return chrome.storage.sync.get({ sites: [], keptGroups: [] });
}

export function saveSettings(settings) {
  return chrome.storage.sync.set(settings);
}

export function isOnSite(url, site) {
  const host = URL.parse(url ?? "")?.hostname ?? "";
  return site.domains.some(domain => host === domain || host.endsWith("." + domain));
}
