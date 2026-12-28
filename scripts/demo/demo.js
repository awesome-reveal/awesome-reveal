import { cascade, reveal } from "@awesome-reveal/core";

// Each label shows the options that the call gets.
const code = (value) =>
  JSON.stringify(value, null, 1)
    .replace(/\s+/g, " ")
    .replace(/"(\w+)":/g, "$1:");

const hero = { from: { y: 170 } };
const rows = { from: "left", interval: 140 };
const entrances = {
  Left: "left",
  Bottom: "bottom",
  Right: "right",
  Scale: { scale: 0.6 },
  Blur: { blur: 12 },
  Rotate: { rotate: -12 },
};

const captions = [
  "",
  `reveal(".card", ${code(hero)})`,
  'reveal(".card", { from })',
  `cascade(".rows", ${code(rows)})`,
  "npm install @awesome-reveal/core",
  "",
];

const glass = document.querySelector(".glass");
const labels = captions.map((text) => {
  const label = document.createElement("code");
  label.textContent = text;
  glass.append(label);
  return label;
});

reveal(".icon", { ...hero, duration: 1000 });
cascade(".hero .copy", { interval: 120 });

for (const [title, from] of Object.entries(entrances)) {
  const card = document.createElement("article");
  card.innerHTML = `<h3>${title}</h3><code>from: ${code(from)}</code>`;
  document.querySelector(".grid").append(card);
  reveal(card, { from, threshold: 0.9, duration: 1400 });
}

reveal(".platform h2");
cascade(".rows", rows);
reveal(".outro h2", { from: { opacity: 0, y: 60 }, duration: 900 });
reveal(".outro p", { delay: 250 });

// The page stops at each section between the two empty ones, for a time in seconds.
const travel = 0.8;
const stops = [2.3, 2.2, 2, 1.7];
// One scroll goes from the last stop to the first one. The loop starts in its middle, on the empty section.
const wrap = 1.2;
export const duration =
  stops.reduce((sum, stop) => sum + stop, 0) + (stops.length - 1) * travel + wrap;

const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

function position(time) {
  if (time < wrap / 2) return 2 * ease(0.5 + time / wrap) - 1;
  time -= wrap / 2;
  for (const [index, stop] of stops.entries()) {
    const section = index + 1;
    if (time < stop) return section;
    time -= stop;
    if (section === stops.length) return section + 2 * ease(time / wrap);
    if (time < travel) return section + ease(time / travel);
    time -= travel;
  }
}

const frame = () => new Promise(requestAnimationFrame);
const started = new Map();

// Shows the page at a time, in seconds. Call it with increasing times, because the entrances play once.
export async function seek(time) {
  const section = position(time);
  scrollTo(0, section * innerHeight);
  labels.forEach((label, index) => {
    label.style.opacity = Math.max(0, 1 - 2.5 * Math.abs(section - index));
  });

  // The observer reports after a frame, and core plays the entrance then.
  await frame();
  await frame();
  await frame();
  for (const animation of document.getAnimations()) {
    if (animation.playState !== "running") continue;
    animation.pause();
    started.set(animation, time);
  }
  for (const [animation, start] of started) {
    const elapsed = (time - start) * 1000;
    if (elapsed < animation.effect.getComputedTiming().endTime) {
      animation.currentTime = elapsed;
    } else {
      animation.finish();
      started.delete(animation);
    }
  }
  await frame();
}
