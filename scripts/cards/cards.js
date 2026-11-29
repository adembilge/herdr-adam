// Builds one 1672x941 card per mod: name and features on the left, the screenshot on the right.
//   node scripts/cards/cards.js            writes every card to its place in the repository (preview.png of each folder)
//   node scripts/cards/cards.js <folder>   writes them all into <folder> instead, named after the card
// The screenshots are in scripts/cards/raw (taken from a demo window with made-up data; see README.md here).
// Needs Microsoft Edge (or set EDGE to a Chromium-based browser): it renders each card's HTML to a PNG.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const REPO = path.join(__dirname, "..", "..");
const RAW = path.join(__dirname, "raw");
const HTML = path.join(os.tmpdir(), "adam-cards");
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : null;
const EDGE = [process.env.EDGE, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => p && fs.existsSync(p));
if (!EDGE) throw new Error("No Edge or Chrome found. Set the EDGE environment variable to a browser's path.");
// card -> where it goes in the repository
const DEST = {
  hero: ["layout/preview.png", "docs/hero.png"], chrome: ["chrome/preview.png"], menu: ["menu/preview.png"], pane: ["pane/preview.png"],
  prompt: ["prompt/preview.png"], toast: ["toast/preview.png"], claude: ["claude/preview.png"], settings: ["settings/preview.png"],
  sidebar: ["sidebar/preview.png"], tabs: ["tabs/preview.png"], status: ["status/preview.png"], git: ["git/preview.png"], files: ["files/preview.png"],
  notes: ["notes/preview.png"], pomodoro: ["pomodoro/preview.png"], sessions: ["sessions/preview.png"], spotify: ["spotify/preview.png"],
  lichess: ["lichess/preview.png"], portal: ["ports/preview.png"], monitor: ["monitor/preview.png"], "claude-manager": ["claude-manager/preview.png"],
  themes: ["themes/preview.png"], "theme-editor": ["theme-editor/preview.png"],
};
fs.mkdirSync(HTML, { recursive: true });
if (OUT) fs.mkdirSync(OUT, { recursive: true });

// name, title, tagline, features, images [{ file, cap }], hue
const CARDS = [
  ["hero", "ADAM", "A workspace for coding agents, built on Herdr.", ["Claude Code, Cursor and a terminal side by side", "Spaces and agents at a glance", "GitHub, files, notes and a timer", "Settings for every single mod"], [{ file: "hero.png" }], 265],
  ["settings", "ADAM Settings", "Every setting of every mod, in one window.", ["A tab for each mod", "Search across all settings", "Reset a row or a whole tab", "Saved as you change them"], [{ file: "adam-settings.png" }], 262],
  ["sidebar", "Sidebar", "Spaces and agents at a glance.", ["Spaces coloured by pull request state", "The task each agent is working on", "Rename, logo and colour from a right-click", "Collapses to a slim rail"], [{ file: "adam-sidebar.png", cap: 2.3 }], 220],
  ["tabs", "Tabs", "A tab bar that wraps and remembers.", ["Draggable tabs on more than one line", "A toolbar for panels with a menu", "Tabs named after the agent session", "A keep-awake switch"], [{ file: "adam-tabs-left.png", cap: 2.2 }, { file: "adam-tabs-right.png", cap: 2.2 }], 200],
  ["status", "Status bar", "Know what your agent is doing.", ["Model, effort and context window", "A prompt cache countdown", "The 5-hour usage limit", "A counter of working agents", "A Spotify mini player"], [{ file: "adam-status-left.png", cap: 2.3 }, { file: "adam-status-right.png", cap: 2.3 }], 285],
  ["git", "GitHub", "Git and GitHub in a single panel.", ["Changes, branches and a history graph", "Pull requests, CI runs and issues", "A diff window with hunk staging", "Notifications when CI or a review lands"], [{ file: "adam-git.png", cap: 1.5, cropH: 470 }], 150],
  ["files", "Files", "Browse the project, hand files to agents.", ["A Git-aware file tree", "Markdown and PDF viewer", "Send a file's path to an agent", "Open in your editor"], [{ file: "adam-files.png", cap: 1.5, cropH: 300 }], 175],
  ["notes", "Notes", "One Markdown note for every space.", ["Edit with colour or preview", "Tick the checkboxes", "Send a selection to an agent", "Plain .md files on disk"], [{ file: "adam-notes.png", cap: 1.5, cropH: 650 }], 30],
  ["pomodoro", "Pomodoro", "Focus rounds that quiet the noise.", ["Lengths you choose", "Break ideas and daily stats", "Mutes sounds while you focus", "Runs while the panel is closed"], [{ file: "adam-pomodoro.png", cap: 1.5, cropH: 500 }], 10],
  ["sessions", "Sessions", "Pick up any earlier agent session.", ["Claude Code and Cursor together", "Search by title", "Rename a session for real", "Resumes in a new tab"], [{ file: "adam-sessions.png", cap: 1.5, cropH: 560 }], 20],
  ["spotify", "Spotify", "Control Spotify from the sidebar.", ["Now playing, playlists, devices", "A mini player in the status bar", "Works with the app on any device", "Spotify Premium required"], [{ file: "adam-spotify.png", cap: 1.5, cropH: 560 }], 140],
  ["lichess", "Lichess", "Puzzles and games without leaving Herdr.", ["The puzzle of the day", "Play rated games or the computer", "Notifications when it is your move", "Lichess TV"], [{ file: "adam-lichess.png", cap: 1.5, cropH: 540 }], 95],
  ["portal", "Ports", "See what listens. Stop what should not.", ["TCP and UDP, grouped by process", "Favourite ports and URLs", "Open in the browser, copy values", "End the owning process"], [{ file: "adam-portal.png" }], 235],
  ["monitor", "System monitor", "CPU, memory, GPU and disk.", ["Live activity graphs", "One click from the status bar", "Choose how often it samples"], [{ file: "adam-monitor.png", cap: 2.4 }], 190],
  ["claude-manager", "Claude Manager", "Switch Claude Code's parts on and off.", ["Skills, commands and agents", "MCP servers, hooks and plugins", "Written the way Claude Code reads them", "Save sets as profiles"], [{ file: "adam-claude-manager.png" }], 15],
  ["themes", "Themes", "Change the whole look in one click.", ["System, dark or light", "Colour strips as previews", "Presets and your own themes"], [{ file: "adam-themes.png", cap: 1.6 }], 310],
  ["theme-editor", "Theme editor", "Make a theme that feels like yours.", ["Every colour is editable", "Start from any existing theme", "A live preview before you save"], [{ file: "adam-theme-editor.png" }], 330],
  ["chrome", "Brand row", "The top and bottom of the sidebar.", ["Search and the sidebar toggle", "The ADAM and Herdr buttons", "Slims down to a rail"], [{ file: "adam-chrome-top.png", cap: 2.6 }, { file: "adam-chrome-foot.png", cap: 2.6 }], 205],
  ["menu", "Menus", "Right-click menus for spaces and agents.", ["Rename, logo and colour", "New and open worktree", "New conversation: Claude, Cursor, Antigravity", "Send a note to an agent"], [{ file: "adam-menu.png", cap: 2.4 }], 245],
  ["pane", "Pane header", "Know which agent is in which pane.", ["The program icon and the agent name", "A ring while it works", "Needs you when it is blocked"], [{ file: "adam-pane-claude.png", cap: 1.4 }, { file: "adam-pane-cursor.png", cap: 1.4 }], 18],
  ["prompt", "Prompt", "One small dialog for every rename.", ["Enter saves, Esc cancels", "Used by spaces and tabs"], [{ file: "adam-prompt.png", cap: 2.6 }], 300],
  ["toast", "Notifications", "A real Windows notification for every agent.", ["Follows Do Not Disturb", "Click to jump to that agent", "Nothing keeps running"], [{ file: "adam-toast.png", cap: 2.4 }], 215],
  ["claude", "Claude cards", "What is inside the status bar chips.", ["Context window, cached and new tokens", "How long the prompt cache stays warm", "The 5-hour and weekly limits", "A button to the Claude Manager"], [{ file: "adam-claude-context.png", cap: 1.7 }, { file: "adam-claude-cache.png", cap: 1.7 }, { file: "adam-claude-usage.png", cap: 1.7 }], 12],
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const url = (f) => "file:///" + path.join(RAW, f).replace(/\\/g, "/");

for (const [name, title, tagline, features, images, hue] of CARDS) {
  const HERO = name === "hero";
  const imgs = images.map((im, i) => `<div class="f" data-crop="${im.cropH ?? 0}" data-cap="${im.cap ?? 1}"><img src="${url(im.file)}"></div>`).join("");
  const html = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
html,body{width:1672px;height:941px;overflow:hidden}
body{font-family:"Segoe UI Variable Display","Segoe UI",Inter,Arial,sans-serif;color:#fff;
 background:radial-gradient(ellipse 900px 700px at 8% 12%,hsla(${hue},55%,34%,.60),transparent 60%),
 radial-gradient(ellipse 1100px 800px at 100% 100%,hsla(${(hue + 40) % 360},55%,30%,.50),transparent 60%),#0a0b10;display:flex;align-items:center}
.left{width:${HERO ? 540 : 640}px;padding-left:80px;flex:none}
h1{font-size:${title.length > 12 ? 64 : 84}px;line-height:1.05;font-weight:700;letter-spacing:-.03em}
p.t{margin-top:22px;font-size:31px;line-height:1.3;color:rgba(255,255,255,.62);font-weight:400}
ul{margin-top:34px;list-style:none;padding:0}
li{font-size:24px;color:rgba(255,255,255,.82);padding:7px 0 7px 30px;position:relative}
li:before{content:"";position:absolute;left:0;top:19px;width:9px;height:9px;border-radius:50%;background:hsl(${hue},70%,68%)}
.right{flex:1;height:941px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding-right:${HERO ? 30 : 70}px;padding-left:10px}
.f{border-radius:16px;border:1px solid rgba(255,255,255,.2);box-shadow:0 30px 80px rgba(0,0,0,.55);overflow:hidden;position:relative;flex:none}img{display:block;position:absolute;left:0;top:0}
</style><body><div class="left"><h1>${esc(title)}</h1><p class="t">${esc(tagline)}</p><ul>${features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>
<div class="right" id="r">${imgs}</div>
<script>
const frames=[...document.querySelectorAll(".f")];
let left=frames.length;
function fit(){ const maxW=${HERO ? 1010 : 930}, maxH=(800-26*(frames.length-1))/frames.length;
 for(const f of frames){const e=f.firstChild,cap=+f.dataset.cap,crop=+f.dataset.crop||e.naturalHeight; const s=Math.min(maxW/e.naturalWidth,maxH/crop,cap);
  e.style.width=Math.round(e.naturalWidth*s)+"px"; e.style.height=Math.round(e.naturalHeight*s)+"px";
  f.style.width=Math.round(e.naturalWidth*s)+"px"; f.style.height=Math.round(crop*s)+"px";}}
frames.forEach(f=>{const e=f.firstChild; e.complete?(--left||fit()):e.addEventListener("load",()=>{--left||fit()})});
</script></body>`;
  const file = path.join(HTML, `${name}.html`);
  fs.writeFileSync(file, html);
  const out = path.join(HTML, `${name}.png`);
  execFileSync(EDGE, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1672,941", "--virtual-time-budget=3000", `--screenshot=${out}`, "file:///" + file.replace(/\\/g, "/")], { stdio: "ignore" });
  if (!fs.existsSync(out)) { console.log(name, "MISSING"); continue; }
  const targets = OUT ? [path.join(OUT, `${name}.png`)] : (DEST[name] || []).map((p) => path.join(REPO, p));
  for (const t of targets) fs.copyFileSync(out, t);
  console.log(name, "->", targets.map((t) => path.relative(REPO, t)).join(", "));
}




