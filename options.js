// Options page: the sites whose tabs get a group of their own, and suggestions for more, taken from
// the domains that have several tabs open.

import { loadSites, saveSites, isOnSite } from "./sites.js";
import { getDomain, getDomainWithoutSuffix } from "./lib/tldts.esm.min.js";

const colors = ["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"];
const sites = await loadSites();
document.getElementById("add").onclick = () => addSite();
await render();

async function render() {
  document.getElementById("sites").replaceChildren(...sites.map(siteRow));
  document.getElementById("no-sites").hidden = sites.length > 0;
  const suggestions = await suggestDomains();
  document.getElementById("suggestions").replaceChildren(...suggestions.map(([domain, count]) =>
    element("li", {}, `${domain}, ${count} tabs `,
      element("button", { type: "button", textContent: "Add", onclick: () => addSite(domain) }))));
  document.getElementById("no-suggestions").hidden = suggestions.length > 0;
}

function siteRow(site, index) {
  const name = element("input", { value: site.name, onchange: () => renameSite(site, name) });
  const domains = element("input", { name: "domains", value: site.domains.join(", "), onchange: async () => {
    site.domains = domains.value.split(/[\s,]+/).filter(Boolean);
    await saveSites(sites);
    await render();
  } });
  const color = element("select", { onchange: () => { site.color = color.value; saveSites(sites) } },
    ...colors.map(value => element("option", { value, textContent: value, selected: value === site.color })));
  const remove = element("button", { type: "button", textContent: "Remove", onclick: async () => {
    sites.splice(index, 1);
    await saveSites(sites);
    await render();
  } });
  return element("tr", {}, ...[name, domains, color, remove].map(cell => element("td", {}, cell)));
}

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

// Renames the site's existing groups too, so that the next click on the toolbar button finds them.
async function renameSite(site, input) {
  const oldName = site.name;
  site.name = input.value = input.value.trim() || oldName;
  await saveSites(sites);
  for (const group of await chrome.tabGroups.query({})) {
    if (group.title === oldName) await chrome.tabGroups.update(group.id, { title: site.name });
  }
}

async function suggestDomains() {
  const counts = new Map();
  for (const tab of await chrome.tabs.query({})) {
    const url = URL.parse(tab.url ?? "");
    if (!url || !/^https?:$/.test(url.protocol) || sites.some(site => isOnSite(tab.url, site))) continue;
    const domain = getDomain(url.hostname) ?? url.hostname;
    counts.set(domain, (counts.get(domain) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]);
}

async function addSite(domain) {
  const baseName = domain ? getDomainWithoutSuffix(domain) || domain : "New site";
  sites.push({
    name: baseName[0].toUpperCase() + baseName.slice(1),
    domains: domain ? [domain] : [],
    color: colors.find(color => !sites.some(site => site.color === color)) ?? colors[sites.length % colors.length],
  });
  await saveSites(sites);
  await render();
}
