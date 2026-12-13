// The sites the user has set up, each with the name and color of its tab group and the domains
// whose tabs go into it.

export async function loadSites() {
  return (await chrome.storage.sync.get({ sites: [] })).sites;
}

export function saveSites(sites) {
  return chrome.storage.sync.set({ sites });
}

export function isOnSite(url, site) {
  const host = URL.parse(url ?? "")?.hostname ?? "";
  return site.domains.some(domain => host === domain || host.endsWith("." + domain));
}
