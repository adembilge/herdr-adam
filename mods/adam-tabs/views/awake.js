// ADAM keep-awake: a toolbar button ("awake" action) that stops the computer from sleeping and the
// screen from turning off, while it is on. awake.ps1 holds Windows awake; this starts it, starts it
// again every few minutes (exec has a time limit), and stops it with a file. State: shared("adam.awake").
import { exec, appHome, shared, setShared, checking } from "herdr";

const DIR = () => `${appHome()}/data/adam-awake`.split("\\").join("/");
const SCRIPT = () => `${appHome()}/mods/adam-tabs/awake.ps1`.split("\\").join("/");

export const awakeMethods = {
  // The button was pressed.
  toggleAwake(cx) {
    if (checking()) return;
    if (shared("adam.awake") === true) {
      setShared("adam.awake", false);
      this.awakeLoop = false;
      // The stop file ends the holder within a second.
      exec("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `New-Item -ItemType File -Force '${DIR()}/stop' | Out-Null`]).catch(() => {});
      return;
    }
    setShared("adam.awake", true);
    this.awakeLoop = true;
    cx.spawn(async (cx) => {
      while (this.awakeLoop && shared("adam.awake") === true) {
        await exec("pwsh", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-File", SCRIPT(), "-Dir", DIR(), "-Seconds", "540"], { timeout: 600000 }).catch(() => null);
        // The holder ended: Herdr quit (so this never runs again), or the time ran out and it goes on.
      }
    });
  },
};
