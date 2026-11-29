// ADAM: Claude Code statusLine command. Claude pipes a JSON of the session (model, effort,
// context) to stdin on every update; this keeps the latest per Herdr terminal, where the
// status bar mod reads it. It prints nothing, so Claude's own status line stays empty.
const fs = require("fs");
const path = require("path");
const os = require("os");

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  try {
    const terminal = process.env.HC_TERMINAL_ID;
    if (!terminal) return;
    const data = JSON.parse(raw);
    const dir = path.join(os.homedir(), ".config", "herdr-app", "data", "adam-claude");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${terminal}.json`);
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ ...data, _at: Date.now() }));
    fs.renameSync(tmp, file);
  } catch {}
});
