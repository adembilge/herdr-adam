// ADAM Spotify: the player. Spotify Soloist is Spotify's own headless Connect client: it shows up as a
// device called "Herdr" and plays through this computer's speakers, with no Spotify window. It needs a
// Soloist API key, saved once with `soloist.exe setup-api-key` (the key stays in Soloist's own data folder),
// and a pairing (pick "Herdr" once in any Spotify app on the same network). Builds expire after 90 days.
import { exec, appHome } from "herdr";
import * as fs from "fs/promises";

export const DEVICE_NAME = "Herdr";
const DOWNLOAD = "https://soloist-builds.spotifycdn.com/soloist_release_windows_x86_64.zip";
const LIFETIME_DAYS = 90;
const dir = () => `${appHome()}/data/adam-spotify/soloist`;
const exe = () => `${dir()}/soloist.exe`;
const psQuote = (s) => `'${String(s).split("'").join("''")}'`;

export const installed = () => fs.exists(exe()).catch(() => false);

export async function running() {
  const r = await exec("tasklist", ["/FI", "IMAGENAME eq soloist.exe", "/FO", "CSV", "/NH"]).catch(() => null);
  return /soloist\.exe/i.test(r?.stdout ?? "");
}

// Starts it hidden. Output goes to run.log in its folder.
export async function start() {
  await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command",
    `Start-Process -WindowStyle Hidden -FilePath ${psQuote(exe())} -ArgumentList '--device-name',${psQuote(DEVICE_NAME)} `
    + `-RedirectStandardOutput ${psQuote(`${dir()}/run.log`)} -RedirectStandardError ${psQuote(`${dir()}/run.err`)}`]);
}

// Stops Soloist if it is running (the player takes a few seconds to come back when it is needed again).
export async function stopIfRunning() {
  if (await installed() && await running()) await stop();
}

export const stop = () => exec("taskkill", ["/F", "/IM", "soloist.exe"]).catch(() => {});

// Days until this build stops working (negative once it has), from the build date in --version.
export async function daysLeft() {
  const r = await exec(exe(), ["--version"], { timeout: 10000 }).catch(() => null);
  const m = /\((\d{4})(\d{2})(\d{2})\)/.exec(r?.stdout ?? "");
  if (!m) return null;
  const built = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return LIFETIME_DAYS - Math.floor((Date.now() - built) / 86400000);
}

// Downloads the newest build from Spotify's site over the old one. Only call it while Soloist isn't running.
export async function install() {
  await fs.mkdir(dir(), { recursive: true });
  const zip = `${dir()}/soloist.zip`;
  let r = await exec("curl.exe", ["-sSL", "-o", zip, DOWNLOAD], { timeout: 180000 });
  if (r.code !== 0) throw new Error(`Couldn't download Soloist: ${(r.stderr || "").trim()}`);
  await stop();
  r = await exec("tar.exe", ["-xf", zip, "-C", dir()], { timeout: 60000 });
  await fs.unlink(zip).catch(() => {});
  if (r.code !== 0) throw new Error(`Couldn't unpack Soloist: ${(r.stderr || "").trim()}`);
}
