// ADAM Tabs: a tab bar with draggable tabs that wrap onto more lines, and a
// toolbar for panels with a ⋮ menu. A popup menu is another copy of this mod.
// The class is built from separate files:
//   views/panel-memory.js  which panel each space had open
//   views/arrangement.js   which toolbar actions show, saved per layout
//   views/drags.js         dragging tabs and toolbar actions
//   views/tab-bar.js       the bar: tabs, +, toolbar, ⋮
//   views/menu.js          the ⋮ menu and toolbar action buttons
//   actions/names.js       tabs named after what runs in them
// actions/ holds the logic with no drawing, views/ui.js the shared look.
import { View } from "gpui-kit";
import { shared, setShared, nextCommand, props, notify, spaces, openOverlay, focused, exec, checking } from "herdr";
import { loadSettings } from "./settings.js";
import { buttons, execute } from "./actions/engine.js";
import { panelMemoryMethods } from "./views/panel-memory.js";
import { arrangementMethods } from "./views/arrangement.js";
import { dragMethods, DRAG_KEY, DRAG_TIMEOUT_MS } from "./views/drags.js";
import { tabBarMethods } from "./views/tab-bar.js";
import { menuMethods } from "./views/menu.js";
import { awakeMethods } from "./views/awake.js";
import { nameMethods } from "./actions/names.js";

// Preferences a person may change in the installed mod.json under `settings`.
const DEFAULT_SETTINGS = { tabs: { max_width: 150, drag_delay: "400ms", auto_name: true }, menu: { width: 240 } };

const DEFAULTS = {
  rememberPanels: { container: "panel", stack: "panel-body" },
  buttons: [
    {
      id: "files",
      label: "Files",
      icon: "file",
      when: { node: "files" },
      action: { type: "panel", container: "panel", stack: "panel-body", target: "files" },
    },
    {
      id: "changes",
      label: "Changes",
      icon: "changes",
      when: { node: "changes" },
      action: { type: "panel", container: "panel", stack: "panel-body", target: "changes" },
    },
  ],
};

class Tabs extends View {
  // ── Configuration, lifecycle, and command dispatch ────────────────────────

  config() {
    return { ...DEFAULTS, ...props() };
  }

  init(_props, cx) {
    this.settings = DEFAULT_SETTINGS;
    cx.spawn(async (cx) => {
      const { settings, problems } = await loadSettings("adam-tabs", DEFAULT_SETTINGS);
      this.settings = settings;
      this.settingsReady = true;
      for (const problem of problems) console.warn(`adam-tabs mod.json settings: ${problem}`);
      cx.notify();
    });
    // ADAM Settings keeps its values in shared("adam.cfg"): read them again when they change.
    let cfgSeen = JSON.stringify(shared("adam.cfg")?.["adam-tabs"] ?? null);
    cx.timer.every(1500, (cx) => {
      const now = JSON.stringify(shared("adam.cfg")?.["adam-tabs"] ?? null);
      if (now === cfgSeen) return;
      cfgSeen = now;
      loadSettings("adam-tabs", DEFAULT_SETTINGS).then(({ settings }) => { this.settings = settings; cx.notify(); });
    });
    // ADAM: a small number on the Changes icon (changed files).
    this.changeCount = 0;
    if (this.config().mode !== "overflow" && !checking()) {
      const refresh = async () => {
        const cwd = focused()?.cwd;
        if (!cwd) return;
        const r = await exec("git", ["status", "--porcelain"], { cwd, timeout: 8000 }).catch(() => null);
        const n = r && r.code === 0 ? r.stdout.split("\n").filter(Boolean).length : 0;
        if (n !== this.changeCount) { this.changeCount = n; cx.notify(); }
      };
      refresh();
      cx.timer.every(4000, () => refresh());
    }
    this.tabDrag = null;
    this.swipe = { acc: 0, steps: 0, at: 0, last: 0 };
    this.panels = {};
    try {
      const saved = JSON.parse(localStorage.getItem("panels") ?? "{}");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) this.panels = saved;
    } catch {
      /* Ignore malformed saved preferences. */
    }
    if (this.config().mode !== "overflow") {
      // Synchronization can issue layout commands, so it must not run in render.
      this.syncPanel();
      cx.timer.every(300, () => {
        this.syncPanel();
        this.nameTabs();
        const drag = shared(DRAG_KEY);
        if (drag?.scope === this.toolbarScope() && Date.now() - drag.at > DRAG_TIMEOUT_MS)
          setShared(DRAG_KEY, null);
      });
      cx.spawn(async (cx) => {
        for (;;) this.command(await nextCommand());
      });
    }
  }

  entries() {
    return buttons(this.config());
  }

  command(command) {
    if (command === "overflow") return this.openActions(this.toolbar().overflow);
    if (command === "rename-tab" || command === "rename-space") {
      const space = spaces().find((s) => s.active);
      const tab = (space?.tabs ?? []).find((x) => x.active);
      const [mod, id, name] = command === "rename-tab" ? ["tab.rename", tab?.id, tab?.name] : ["space.rename", space?.id, space?.name];
      if (id) openOverlay({ mod: "adam-prompt", kind: "dialog", width: 420, height: 190, props: { title: "Rename", value: name ?? "", command: { name: mod, args: { id } } } });
      return;
    }
    if (!command.startsWith("button:")) return;
    const entry = this.entries().find((button) => button.id === command.slice(7));
    if (entry) this.act(entry.action);
  }

  act(action, cx) {
    try {
      if (action?.type === "awake") return this.toggleAwake(cx);
      execute(action);
    } catch (error) {
      notify({ title: "ADAM Tabs", body: String(error.message ?? error), level: "error" });
    }
  }
}

Object.assign(
  Tabs.prototype,
  panelMemoryMethods,
  arrangementMethods,
  dragMethods,
  tabBarMethods,
  menuMethods,
  nameMethods,
  awakeMethods,
);

export default Tabs;
