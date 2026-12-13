// Shows progress on the toolbar button: the icon fills up like a pie chart, the badge shows the time
// left, and the tooltip shows the counts and when it should be done.

const iconSize = 32;

export function showIdle() {
  chrome.action.setBadgeText({ text: "" });
  chrome.action.setTitle({ title: "Group tabs" });
  return chrome.action.setIcon({ imageData: { [iconSize]: drawIcon(1) } });
}

export function startProgress(total) {
  const started = Date.now();
  let done = 0;
  chrome.action.setBadgeBackgroundColor({ color: "#1a73e8" });
  const progress = {
    addWork(count) {
      total += count;
    },
    advance(count) {
      done += count;
      const left = done ? (Date.now() - started) / done * (total - done) : undefined;
      const timeText = left === undefined ? "" : `, about ${formatDuration(left)} left, done around ${clockTime(Date.now() + left)}`;
      return Promise.all([
        chrome.action.setIcon({ imageData: { [iconSize]: drawIcon(total ? done / total : 0) } }),
        chrome.action.setBadgeText({ text: left === undefined ? "…" : formatShort(left) }),
        chrome.action.setTitle({ title: `Grouping tabs: ${done} of ${total} steps${timeText}` }),
      ]);
    },
  };
  progress.advance(0);
  return progress;
}

function drawIcon(fraction) {
  const context = new OffscreenCanvas(iconSize, iconSize).getContext("2d");
  const center = iconSize / 2, radius = iconSize / 2 - 1, top = -Math.PI / 2;
  context.fillStyle = "#c4c7c5";
  context.beginPath();
  context.arc(center, center, radius, 0, 2 * Math.PI);
  context.fill();
  context.fillStyle = "#1a73e8";
  context.beginPath();
  context.moveTo(center, center);
  context.arc(center, center, radius, top, top + fraction * 2 * Math.PI);
  context.closePath();
  context.fill();
  return context.getImageData(0, 0, iconSize, iconSize);
}

function formatShort(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.ceil(seconds / 60)}m`;
}

export function formatDuration(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

function clockTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
}
