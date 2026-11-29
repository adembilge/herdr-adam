// ADAM: Herdr's in-window toast is replaced by the same small window the app shows when it is out of
// focus (mods/adam-status/toast-host.ps1), so a notification looks the same wherever you are. This
// mod is the layout's "toast": it hands each notification to that window and closes itself at once.
import { View, div } from "gpui-kit";
import { props, closeOverlay, theme, appHome, exec, readTextFile, writeTextFile, setShared, shared, checking, agents, spaces, window, focused } from "herdr";

const TOAST_DIR = () => `${appHome()}/data/adam-toast`;
// A theme color as #rrggbb: one with an alpha (#rrggbbaa) is blended over `under`, not just cut,
// since cutting a see-through border gives a solid light line.
const hex = (c, under = "#1e1e2e") => {
  const s = String(c ?? "");
  if (s.length !== 9) return s.slice(0, 7);
  const a = parseInt(s.slice(7, 9), 16) / 255;
  const mix = (i) => Math.round(parseInt(s.slice(i, i + 2), 16) * a + parseInt(under.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, "0");
  return `#${mix(1)}${mix(3)}${mix(5)}`;
};
const DOT = { error: "blocked", warning: "working", success: "done", info: "accent" };
let hostAsked = 0;

async function ensureHost() {
  const alive = Number(await readTextFile(`${TOAST_DIR()}/alive`).catch(() => null)) || 0;
  if (Date.now() - alive < 4000 || Date.now() - hostAsked < 8000) return;
  hostAsked = Date.now();
  exec("pwsh", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-File", `${appHome()}/mods/adam-status/toast-host.ps1`], { timeout: 600000 }).catch(() => {});
}

// The session's name, as the sidebar shows it: its rename, else its title, else its tab's name.
const sessionName = (a) => {
  const info = (shared("adam.sessions") ?? {})[a.address];
  return info?.name || info?.title || a.tab_name || "";
};

// The agent a notification is about: the one its action points at, else the one it names.
function agentOf(p) {
  const list = agents();
  const ids = Object.values(p.action?.args ?? {}).map(String);
  const byAction = list.find((a) => ids.some((v) => v && [a.pane, a.tab, a.space, a.address].includes(v)));
  if (byAction) return byAction;
  const text = `${p.title ?? ""} ${p.body ?? ""}`.toLowerCase();
  const named = list.filter((a) => [a.tab_name, a.pane_name, a.title].some((n) => n && text.includes(String(n).toLowerCase())));
  return named.length === 1 ? named[0] : null;
}

export default class AdamToast extends View {
  init() {
    const p = props() ?? {};
    if (checking()) return;
    if (p.overlay) closeOverlay(p.overlay);
    if (!p.title) return;
    // The outside toast already shown for this event (the window was away): not twice.
    if (Date.now() - (Number(shared("adam.outside-toast-at")) || 0) < 3000) return;
    const t = theme();
    const agent = agentOf(p);
    const icon = agent?.program?.icon ?? p.icon;
    // Working in that very terminal with Herdr in front: only Herdr's sound, no toast.
    const w = window();
    if (agent && w?.visible !== false && w?.active !== false && (agent.focused || focused()?.pane === agent.pane)) return;
    const iconPath = icon ? (/^([a-z]:|\/)/i.test(icon) ? icon : `${appHome()}/${icon}`).split("\\").join("/") : "";
    setShared("adam.bridge-toast-at", Date.now());
    ensureHost();
    // For an agent: its name and space, no "Finished". Anything else keeps its own words.
    const request = {
      title: agent ? sessionName(agent) || String(p.title) : String(p.title),
      body: agent ? (spaces().find((x) => x.id === agent.space)?.name ?? "") : String(p.body ?? "").split("\n", 1)[0],
      dot: hex(t[DOT[p.level] ?? "accent"]), bg: hex(t.popover),
      border: hex(t.border, hex(t.popover)), fg: hex(t.foreground, hex(t.popover)), muted: hex(t.muted, hex(t.popover)), pane: "", icon: iconPath, tint: Boolean(agent?.program?.tint),
      go: agent ? { space: agent.space, tab: agent.tab, pane: agent.pane } : null,
      action: !agent && p.action?.name ? { name: p.action.name, args: p.action.args ?? {} } : null,
      seconds: p.timeout ? Math.max(3, Math.round(Number(p.timeout) / 1000) || 7) : 7,
    };
    // For finding out what Herdr sends (kept small): the last notification's props.
    writeTextFile(`${TOAST_DIR()}/last-props.txt`, JSON.stringify({ p: { ...p, overlay: undefined }, matched: agent?.address ?? null }), null).catch(() => {});
    writeTextFile(`${TOAST_DIR()}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`, JSON.stringify(request), null).catch(() => {});
  }
  render() {
    return div().size_full();
  }
}
