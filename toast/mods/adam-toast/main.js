// ADAM: Herdr's in-window toast is replaced by a Windows notification (win-toast.ps1 in mods/adam-status), so a
// notification looks the same wherever you are and follows Windows' Do Not Disturb. This mod is the layout's "toast":
// it hands each notification to Windows and closes itself at once.
import { View, div } from "gpui-kit";
import { props, closeOverlay, appHome, exec, setShared, shared, checking, agents, spaces, window, focused } from "herdr";

// A notification is one Windows toast, made by win-toast.ps1 and then gone: nothing stays running. Pressing it opens
// an adam-herdr: link that toast-go.ps1 answers (Herdr comes forward and goes to the agent). Herdr plays its own sound.
const WIN_TOAST = () => `${appHome()}/mods/adam-status/win-toast.ps1`;
function launchLink({ go, pane, action }) {
  const enc = encodeURIComponent;
  if (go) return `adam-herdr://go?space=${enc(go.space ?? "")}&tab=${enc(go.tab ?? "")}&pane=${enc(go.pane ?? "")}`;
  if (action?.name) return `adam-herdr://do?name=${enc(action.name)}&args=${enc(JSON.stringify(action.args ?? {}))}`;
  if (pane) return `adam-herdr://go?pane=${enc(pane)}`;
  return "adam-herdr://go";
}
function windowsToast({ title, body, detail, pane, icon, tint, go, action }) {
  const args = ["-STA", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", WIN_TOAST(), "-Title", String(title ?? "Herdr")];
  if (body) args.push("-Body", String(body));
  if (detail) args.push("-Detail", String(detail));
  if (icon) args.push("-Icon", String(icon));
  if (tint) args.push("-Tint");
  args.push("-Launch", launchLink({ go, pane, action }), "-Tag", String(go?.pane ?? pane ?? title ?? "herdr"));
  exec("powershell.exe", args, { timeout: 20000 }).catch(() => {});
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
    const agent = agentOf(p);
    const icon = agent?.program?.icon ?? p.icon;
    // Working in that very terminal with Herdr in front: only Herdr's sound, no notification.
    const w = window();
    if (agent && w?.visible !== false && w?.active !== false && (agent.focused || focused()?.pane === agent.pane)) return;
    const iconPath = icon ? (/^([a-z]:|\/)/i.test(icon) ? icon : `${appHome()}/${icon}`).split("\\").join("/") : "";
    setShared("adam.bridge-toast-at", Date.now());
    // For an agent: its name and space, and what happened (Herdr's own title). Anything else keeps its own words.
    windowsToast({
      title: agent ? sessionName(agent) || String(p.title) : String(p.title),
      body: agent ? (spaces().find((x) => x.id === agent.space)?.name ?? "") : String(p.body ?? "").split("\n", 1)[0],
      detail: agent ? String(p.title ?? "") : "",
      icon: iconPath,
      tint: Boolean(agent?.program?.tint),
      go: agent ? { space: agent.space, tab: agent.tab, pane: agent.pane } : null,
      action: !agent && p.action?.name ? { name: p.action.name, args: p.action.args ?? {} } : null,
    });
  }
  render() {
    return div().size_full();
  }
}
