// ADAM: the text of one PDF page, for the viewer's Text mode (views/pdf.js runs it with node).
//   node pdf-text.mjs <file> <page>   ->   {"count":N,"page":n,"text":"..."}  or  {"error":"..."}
// Uses the bundled pdf.js (vendor/pdfjs). Lines are rebuilt from the text runs by their height on
// the page; a bigger jump leaves a blank line.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [file, pageArg] = process.argv.slice(2);
const say = (value) => { process.stdout.write(JSON.stringify(value) + "\n"); process.exit(0); };

try {
  const pdfjs = await import(pathToFileURL(join(here, "vendor/pdfjs/pdf.min.mjs")).href);
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(join(here, "vendor/pdfjs/pdf.worker.min.mjs")).href;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0, isEvalSupported: false }).promise;
  const number = Math.max(1, Math.min(doc.numPages, parseInt(pageArg, 10) || 1));
  const content = await (await doc.getPage(number)).getTextContent();
  const out = [];
  let line = "";
  let lastY = null;
  for (const item of content.items) {
    if (!("str" in item)) continue;
    const y = item.transform[5];
    const h = item.height || Math.abs(item.transform[3]) || 10;
    if (lastY !== null && Math.abs(y - lastY) > h * 0.5) {
      out.push(line.trimEnd());
      if (Math.abs(y - lastY) > h * 1.9) out.push("");
      line = "";
    }
    line += item.str;
    if (item.hasEOL) { out.push(line.trimEnd()); line = ""; lastY = null; continue; }
    lastY = y;
  }
  if (line) out.push(line.trimEnd());
  say({ count: doc.numPages, page: number, text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim() });
} catch (error) {
  say({ error: error?.name === "PasswordException" ? "This PDF is password protected." : String(error?.message ?? error) });
}
