// On a click on the toolbar button: gathers each site's tabs from all windows into one group in the
// clicked window, merges other groups that share a name, and collapses the groups. Opens the options
// page instead while no sites are set up.

import { loadSites, isOnSite } from "./sites.js";

chrome.action.onClicked.addListener(async clickedTab => {
  const windowId = clickedTab.windowId;
  const sites = await loadSites();
  if (!sites.length) return chrome.runtime.openOptionsPage();
  const tabs = await chrome.tabs.query({ pinned: false, windowType: "normal" });
  for (const site of sites) {
    const siteTabIds = tabs.filter(tab => isOnSite(tab.url, site)).map(tab => tab.id);
    const groupId = await mergeGroups(site.name, siteTabIds, windowId);
    if (groupId === undefined) continue;
    await chrome.tabGroups.update(groupId, { title: site.name, color: site.color });
    await chrome.tabGroups.move(groupId, { windowId, index: -1 });
  }
  const siteNames = new Set(sites.map(site => site.name));
  const otherTitles = new Set((await chrome.tabGroups.query({})).map(group => group.title));
  for (const title of otherTitles) {
    if (title && !siteNames.has(title)) await mergeGroups(title, [], windowId);
  }
  // Switches back to the clicked tab, because a tab that was active in another window stays active
  // when it moves into this one.
  await chrome.tabs.update(clickedTab.id, { active: true });
  await collapseGroups();
});

// Puts the tabs of all groups with this title, and the given tabs, into one group: the group in the
// given window if there is one, otherwise any of them, otherwise a new one in that window.
// Returns its id, or undefined when there is nothing to group.
async function mergeGroups(title, tabIds, windowId) {
  // Filters by title here, because tabGroups.query treats its title as a pattern.
  const groups = (await chrome.tabGroups.query({})).filter(group => group.title === title);
  const target = groups.find(group => group.windowId === windowId) ?? groups[0];
  for (const group of groups) {
    if (group === target) continue;
    tabIds.push(...(await chrome.tabs.query({ groupId: group.id })).map(tab => tab.id));
  }
  if (!tabIds.length) return target?.id;
  return chrome.tabs.group(target ? { groupId: target.id, tabIds } : { tabIds, createProperties: { windowId } });
}

// Leaves the groups of active tabs open, because collapsing one makes Chrome switch to another tab,
// or open a new one when every tab of the window is grouped.
async function collapseGroups() {
  const activeGroupIds = new Set((await chrome.tabs.query({ active: true })).map(tab => tab.groupId));
  for (const group of await chrome.tabGroups.query({ collapsed: false })) {
    if (!activeGroupIds.has(group.id)) await chrome.tabGroups.update(group.id, { collapsed: true });
  }
}
