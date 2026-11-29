// Builds pomodoro/mods/adam-pomodoro/ring/ring-<0..100>.svg (the Pomodoro ring with that much of the
// phase still to go; it empties clockwise) and ring-track.svg. A mod can only draw an svg from a
// file, so the panel picks the frame that matches the time left.
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "pomodoro", "mods", "adam-pomodoro", "ring");
fs.mkdirSync(dir, { recursive: true });
const head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round">';
fs.writeFileSync(path.join(dir, "ring-track.svg"), `${head}<circle cx="50" cy="50" r="44"/></svg>\n`);
for (let left = 0; left <= 100; left++) {
  const start = -90 + (100 - left) * 3.6; // the arc starts where the elapsed part ends
  const C = 2 * Math.PI * 44; // the real circumference: renderers ignore pathLength
  const len = (C * left) / 100;
  const body = left === 0 ? "" : `<circle cx="50" cy="50" r="44" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" transform="rotate(${start.toFixed(1)} 50 50)"/>`;
  fs.writeFileSync(path.join(dir, `ring-${left}.svg`), `${head}${body}</svg>\n`);
}
console.log("ring frames written");
