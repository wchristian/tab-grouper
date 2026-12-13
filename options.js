// Options page: the sites whose tabs get a group of their own, with suggestions for more taken from
// the domains that have several tabs open, and the names of other groups to keep.

import { loadSettings, saveSettings, isOnSite } from "./settings.js";
import { getDomain, getDomainWithoutSuffix } from "./lib/tldts.esm.min.js";

const colors = ["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"];
const settings = await loadSettings();
const { sites, keptGroups } = settings;
document.getElementById("add").onclick = () => addSite();
document.getElementById("keep-form").onsubmit = event => {
  event.preventDefault();
  const input = event.target.elements.name;
  keepGroup(input.value.trim());
  input.value = "";
};
await render();

async function render() {
  document.getElementById("sites").replaceChildren(...sites.map(siteRow));
  document.getElementById("no-sites").hidden = sites.length > 0;
  const suggestions = await suggestDomains();
  document.getElementById("suggestions").replaceChildren(...suggestions.map(([domain, count]) =>
    element("li", {}, `${domain}, ${count} tabs `, button("Add", () => addSite(domain)))));
  document.getElementById("no-suggestions").hidden = suggestions.length > 0;

  document.getElementById("kept").replaceChildren(...keptGroups.map((name, index) =>
    element("li", {}, `${name} `, button("Remove", async () => {
      keptGroups.splice(index, 1);
      await saveSettings(settings);
      await render();
    }))));
  document.getElementById("no-kept").hidden = keptGroups.length > 0;
  const others = await otherGroups();
  document.getElementById("other-groups").replaceChildren(...others.map(([name, count]) =>
    element("li", {}, `${name}, ${count} tabs `, button("Keep", () => keepGroup(name)))));
  document.getElementById("no-other-groups").hidden = others.length > 0;
}

function siteRow(site, index) {
  const name = element("input", { value: site.name, onchange: () => renameSite(site, name) });
  const domains = element("input", { name: "domains", value: site.domains.join(", "), onchange: async () => {
    site.domains = domains.value.split(/[\s,]+/).filter(Boolean);
    await saveSettings(settings);
    await render();
  } });
  const color = element("select", { onchange: () => { site.color = color.value; saveSettings(settings) } },
    ...colors.map(value => element("option", { value, textContent: value, selected: value === site.color })));
  const remove = button("Remove", async () => {
    sites.splice(index, 1);
    await saveSettings(settings);
    await render();
  });
  return element("tr", {}, ...[name, domains, color, remove].map(cell => element("td", {}, cell)));
}

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function button(textContent, onclick) {
  return element("button", { type: "button", textContent, onclick });
}

// Renames the site's existing groups too, so that the next click on the toolbar button finds them.
async function renameSite(site, input) {
  const oldName = site.name;
  site.name = input.value = input.value.trim() || oldName;
  await saveSettings(settings);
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
  await saveSettings(settings);
  await render();
}

async function otherGroups() {
  const counts = new Map();
  for (const group of await chrome.tabGroups.query({})) {
    if (!group.title || keptGroups.includes(group.title) || sites.some(site => site.name === group.title)) continue;
    const tabCount = (await chrome.tabs.query({ groupId: group.id })).length;
    counts.set(group.title, (counts.get(group.title) ?? 0) + tabCount);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}

async function keepGroup(name) {
  if (!name || keptGroups.includes(name)) return;
  keptGroups.push(name);
  await saveSettings(settings);
  await render();
}
