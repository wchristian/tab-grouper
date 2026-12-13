// Keeps a record of the last runs in chrome.storage.local: what each pass saw and planned, which
// changes failed, and whether the run finished. The options page shows it, so that a run can still be
// checked after Chrome has stopped the service worker and thrown away its console.

const keptRuns = 10;

export async function startRunLog() {
  const runs = await loadRuns();
  const run = { started: Date.now(), passes: [], failures: {} };
  runs.unshift(run);
  runs.splice(keptRuns);
  const save = () => chrome.storage.local.set({ runs });
  await save();
  return {
    pass(summary) {
      run.passes.push(summary);
      return save();
    },
    // Counts failures by message, with numbers such as tab ids replaced, so that the same failure
    // for many tabs makes one entry.
    failure(error) {
      const message = String(error?.message ?? error).replace(/\d+/g, "N");
      run.failures[message] = (run.failures[message] ?? 0) + 1;
      return save();
    },
    finish() {
      run.finished = Date.now();
      return save();
    },
  };
}

export async function loadRuns() {
  return (await chrome.storage.local.get({ runs: [] })).runs;
}
