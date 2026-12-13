// On a click on the toolbar button: gathers each site's tabs from all windows into one group in the
// clicked window, merges the kept groups that share a name, dissolves all other groups, and collapses
// the groups. Opens the options page instead while no sites are set up.
//
// Changes only a few tabs per call and pauses between calls, showing its progress on the button,
// because moving hundreds of tabs in one call freezes Chrome until it is done.

import { loadSettings, isOnSite } from "./settings.js";
import { showIdle, startProgress } from "./progress.js";

const tabsPerStep = 5;
// Keeps this flag in a variable, not in chrome.storage.session, because it has to end with the run:
// if Chrome stops the service worker halfway, a stored flag would block every later click.
let running = false;

showIdle();

chrome.action.onClicked.addListener(async clickedTab => {
  if (running) return;
  running = true;
  try {
    const settings = await loadSettings();
    if (!settings.sites.length) return chrome.runtime.openOptionsPage();
    await groupTabs(settings, clickedTab);
  } finally {
    running = false;
    await showIdle();
  }
});

async function groupTabs(settings, clickedTab) {
  const windowId = clickedTab.windowId;
  const jobs = await planJobs(settings, windowId);
  const progress = startProgress(jobs.reduce((sum, job) => sum + job.tabIds.length, 0));
  for (const job of jobs) await runJob(job, windowId, progress);
  // Switches back to the clicked tab, because a tab that was active in another window stays active
  // when it moves into this one.
  await paced(() => chrome.tabs.update(clickedTab.id, { active: true }));
  await collapseGroups(progress);
}

// Lists, for each site and for each kept name that several groups share, the group to gather into and
// the tabs that aren't in it yet, and for each other name the tabs to take out of their groups.
// A site's group is always the one in the clicked window, so that its tabs move there a few at a time
// instead of the whole group in one call.
async function planJobs({ sites, keptGroups }, windowId) {
  const tabs = await chrome.tabs.query({ pinned: false, windowType: "normal" });
  // Filters by title here, because tabGroups.query treats its title as a pattern.
  const groups = await chrome.tabGroups.query({});
  const groupsTitled = title => groups.filter(group => group.title === title);
  // Gives each tab to the first job it belongs to, so that a site tab in a group whose name several
  // groups share doesn't move into the site's group and then back.
  const claimed = new Set();
  const tabIdsOutside = (target, belongs) => {
    const ownTabs = tabs.filter(tab => !claimed.has(tab.id) && belongs(tab));
    for (const tab of ownTabs) claimed.add(tab.id);
    return ownTabs.filter(tab => tab.groupId !== target?.id).map(tab => tab.id);
  };

  const jobs = sites.map(site => {
    const siteGroups = groupsTitled(site.name);
    const target = siteGroups.find(group => group.windowId === windowId);
    const belongs = tab => isOnSite(tab.url, site) || siteGroups.some(group => group.id === tab.groupId);
    return { title: site.name, color: site.color, toEnd: true, target, tabIds: tabIdsOutside(target, belongs) };
  });
  const siteNames = new Set(sites.map(site => site.name));
  const keptNames = new Set(keptGroups);
  for (const title of new Set(groups.map(group => group.title))) {
    if (siteNames.has(title)) continue;
    const sameGroups = groupsTitled(title);
    const belongs = tab => sameGroups.some(group => group.id === tab.groupId);
    if (!keptNames.has(title)) {
      jobs.push({ dissolve: true, tabIds: tabIdsOutside(undefined, belongs) });
    } else if (sameGroups.length > 1) {
      const target = sameGroups.find(group => group.windowId === windowId) ?? sameGroups[0];
      jobs.push({ title, color: target.color, target, tabIds: tabIdsOutside(target, belongs) });
    }
  }
  return jobs;
}

async function runJob(job, windowId, progress) {
  let groupId = job.target?.id;
  const addToGroup = tabIds =>
    chrome.tabs.group(groupId === undefined ? { tabIds, createProperties: { windowId } } : { groupId, tabIds });
  // Starts a new group when the one being gathered into was closed or ungrouped during the run.
  const gather = async tabIds => {
    try {
      groupId = await addToGroup(tabIds);
    } catch (error) {
      if (groupId === undefined || await groupExists(groupId)) throw error;
      groupId = undefined;
      groupId = await addToGroup(tabIds);
    }
  };
  const change = job.dissolve ? tabIds => chrome.tabs.ungroup(tabIds) : gather;
  for (let start = 0; start < job.tabIds.length; start += tabsPerStep) {
    const tabIds = job.tabIds.slice(start, start + tabsPerStep);
    await paced(() => changeTabs(tabIds, change));
    await progress.advance(tabIds.length);
  }
  if (job.dissolve || groupId === undefined) return;
  await paced(() => chrome.tabGroups.update(groupId, { title: job.title, color: job.color }));
  if (job.toEnd) await paced(() => chrome.tabGroups.move(groupId, { windowId, index: -1 }));
}

async function groupExists(groupId) {
  try {
    await chrome.tabGroups.get(groupId);
    return true;
  } catch {
    return false;
  }
}

// Logs a failed change instead of ending the run, because a tab or group can be closed by the user
// after the plan was made.
//
// Pauses after each change for twice as long as it took, at least 100 ms, so that Chrome gets time
// to redraw and handle input between changes. The pause stays below 5 s, because Chrome stops the
// service worker after 30 s without an extension API call, which would end the run halfway.
async function paced(change) {
  const start = performance.now();
  try {
    await change();
  } catch (error) {
    console.warn("Could not make a change:", error);
  }
  const took = performance.now() - start;
  await new Promise(resolve => setTimeout(resolve, Math.min(5000, Math.max(100, 2 * took))));
}

// Retries one tab at a time when a call fails, because a single tab that was closed after the plan
// was made fails the whole call.
async function changeTabs(tabIds, change) {
  try {
    await change(tabIds);
  } catch {
    for (const tabId of tabIds) {
      try {
        await change([tabId]);
      } catch (error) {
        console.warn(`Could not change tab ${tabId}:`, error);
      }
    }
  }
}

// Leaves the groups of active tabs open, because collapsing one makes Chrome switch to another tab,
// or open a new one when every tab of the window is grouped.
async function collapseGroups(progress) {
  const activeGroupIds = new Set((await chrome.tabs.query({ active: true })).map(tab => tab.groupId));
  const groups = (await chrome.tabGroups.query({ collapsed: false })).filter(group => !activeGroupIds.has(group.id));
  progress.addWork(groups.length);
  for (const group of groups) {
    await paced(() => chrome.tabGroups.update(group.id, { collapsed: true }));
    await progress.advance(1);
  }
}
