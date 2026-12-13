# Tab Grouper

A Chrome extension. A click on its toolbar button:

- gathers the tabs of each site you've set up from all windows into one group per site in the current window, at its end,
- merges groups you keep that have the same name, into the one in the current window where there is one,
- dissolves all other groups, unnamed ones included, so that their tabs become loose tabs where they are,
- collapses all groups, except those that hold a window's active tab.

## Closed Groups

Reopen closed site groups before clicking. Chrome hides closed groups from extensions (those closed with "Close group", which it keeps as saved groups), so a click starts a second group with a site's name next to the closed one, and Chrome then shows both. Reopened first, the closed group gets merged with the rest of the site's tabs.

A click leaves other closed groups and their tabs alone, too. Once reopened, it's handled like any other group, so a group whose name is neither a site's nor kept gets dissolved; add its name to the kept groups first if it should stay.

## Details

Pinned tabs stay where they are. Tabs move a few at a time, with pauses in between, so that Chrome stays responsive. Meanwhile the button's icon fills up as a pie chart, its badge shows the time left, and its tooltip shows the counts and the expected finish. A second click while it runs does nothing. After its changes, a click checks the tabs again and handles what is still out of place, up to three passes, which catches tabs that Chrome was still restoring when the click started. The options page lists the last ten runs: what each pass saw and changed, which changes failed, and whether the run finished.

Sites are set up in the extension's options, which the first click opens. Each site has a group name, a color, and domains, which include their subdomains. The options page suggests domains that have at least two tabs open. Renaming a site there also renames its existing groups. The groups to keep are set up there by name, too, and the page lists the other groups that are open, each with a button to keep it.

## Installing

1. Open `chrome://extensions` and turn on "Developer mode".
2. Click "Load unpacked" and choose this folder.
3. Pin the extension to the toolbar. A keyboard shortcut can be set at `chrome://extensions/shortcuts`.

## Bundled code

`lib/tldts.esm.min.js` is [tldts](https://github.com/remusao/tldts) 7.6.8 (MIT, see `lib/tldts.LICENSE`), the single-file ES module build from its npm package. The suggestions use it to find a host's registrable domain, such as `bbc.co.uk` for `news.bbc.co.uk`.
