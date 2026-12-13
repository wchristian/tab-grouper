// Shows progress on the toolbar button: the icon's three bars fill up with color, the badge shows the
// time left, and the tooltip shows the counts and when it should be done.

// The icon: three bars in tab group colors. While idle they sit aligned next to two chevrons pointing
// at each other, the usual sign for compacting a list. During a run they are staggered, like groups
// still being sorted, and fill up with color. Positions and widths are fractions of the icon's size.
const bars = [
  { left: 0.06, width: 0.62, color: "#1a73e8" },
  { left: 0.32, width: 0.62, color: "#d93025" },
  { left: 0.16, width: 0.52, color: "#188038" },
];
const idleBar = { left: 0.04, width: 0.56 };
const emptyBarColor = "#c4c7c5";
const chevronColor = "#80868b";

export function showIdle() {
  chrome.action.setBadgeText({ text: "" });
  chrome.action.setTitle({ title: "Group tabs" });
  return chrome.action.setIcon({ imageData: iconImages(null) });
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
        chrome.action.setIcon({ imageData: iconImages(total ? done / total : 0) }),
        chrome.action.setBadgeText({ text: left === undefined ? "…" : formatShort(left) }),
        chrome.action.setTitle({ title: `Grouping tabs: ${done} of ${total} steps${timeText}` }),
      ]);
    },
  };
  progress.advance(0);
  return progress;
}

// Draws the icon for both sizes Chrome uses, so that it stays sharp on normal and high-density screens.
function iconImages(fraction) {
  return Object.fromEntries([16, 32].map(size => [size, drawIcon(fraction, size)]));
}

function drawIcon(fraction, size) {
  const context = new OffscreenCanvas(size, size).getContext("2d");
  // Rounds to whole pixels, so that the bars' edges don't blur at 16 pixels.
  const height = Math.round(size / 4), gap = (size - 3 * height) / 4;
  const idle = fraction === null;
  if (idle) {
    fraction = 1;
    drawChevrons(context, size);
  }
  bars.forEach((bar, index) => {
    const top = Math.round(gap + index * (height + gap));
    const { left: x, width: w } = idle ? idleBar : bar;
    const left = Math.round(x * size), width = Math.round(w * size);
    context.fillStyle = emptyBarColor;
    fillPill(context, left, top, width, height);
    context.save();
    context.beginPath();
    context.rect(left, top, width * fraction, height);
    context.clip();
    context.fillStyle = bar.color;
    fillPill(context, left, top, width, height);
    context.restore();
  });
  return context.getImageData(0, 0, size, size);
}

function drawChevrons(context, size) {
  const left = 0.68 * size, middle = 0.83 * size, right = 0.98 * size;
  context.strokeStyle = chevronColor;
  context.lineWidth = Math.max(1.5, size / 10);
  context.lineCap = context.lineJoin = "round";
  context.beginPath();
  context.moveTo(left, 0.14 * size);
  context.lineTo(middle, 0.36 * size);
  context.lineTo(right, 0.14 * size);
  context.moveTo(left, 0.86 * size);
  context.lineTo(middle, 0.64 * size);
  context.lineTo(right, 0.86 * size);
  context.stroke();
}

function fillPill(context, left, top, width, height) {
  context.beginPath();
  context.roundRect(left, top, width, height, height / 2);
  context.fill();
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
