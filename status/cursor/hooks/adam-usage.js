// ADAM: Cursor's afterAgentResponse hook. Cursor gives it the model and the token counts of the
// reply on stdin; this keeps the latest per Herdr terminal (with running totals for the chat) in
// ~/.config/herdr-app/data/adam-cursor/<terminal>.json, where the status bar reads it. It prints
// nothing and always exits 0.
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
    const d = JSON.parse(raw);
    const dir = path.join(os.homedir(), ".config", "herdr-app", "data", "adam-cursor");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${terminal}.json`);
    let prev = {};
    try { prev = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* first reply */ }
    const same = prev.conversation_id === d.conversation_id;
    const n = (x) => Number(x) || 0;
    const out = {
      conversation_id: d.conversation_id,
      model: d.model,
      input_tokens: n(d.input_tokens),
      output_tokens: n(d.output_tokens),
      cache_read_tokens: n(d.cache_read_tokens),
      cache_write_tokens: n(d.cache_write_tokens),
      total_input: (same ? n(prev.total_input) : 0) + n(d.input_tokens) + n(d.cache_write_tokens),
      total_output: (same ? n(prev.total_output) : 0) + n(d.output_tokens),
      _at: Date.now(),
    };
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(out));
    fs.renameSync(tmp, file);
  } catch { /* never break Cursor */ }
});
