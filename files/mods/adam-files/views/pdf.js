// ADAM: PDFs in the viewer, on Windows with nothing to install.
//   Page  Windows' own PDF renderer (Windows.Data.Pdf, through Windows PowerShell) draws a page to
//         a PNG; the viewer shows it one page at a time with ‹ ›, a page count and zoom. Each run
//         renders the asked-for page and the next two. PNGs are named for the file, its modification
//         time and the width (an edited PDF renders anew); PNGs older than three days are deleted.
//   Text  The page's text, selectable, from the bundled pdf.js (pdf-text.mjs, run with node), in
//         Herdr's own TextView. A picture can't be selected; this is the page's real text.
import { div, image } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { appHome, exec, theme, window } from "herdr";
import { psQuote } from "../files/shell.js";
import { TEXT, IconButton, Message, TextButton } from "./ui.js";

// A hidden folder, like the image cache: saving a visible file in a mod's folder reloads the mod.
const PDF_DIR = "mods/adam-files/.pdf";
const RENDER_WIDTH = 1100; // pixels across: sharp when zoomed in the panel
const AHEAD = 2;
const ZOOMS = [0.75, 1, 1.25, 1.5, 2, 3];

const SCRIPT = String.raw`& { param($file,$dir,$page,$width,$ahead)
$ErrorActionPreference='Stop'
try {
$file=$file.Replace('/',[string][char]92);$dir=$dir.Replace('/',[string][char]92)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null=[Windows.Data.Pdf.PdfDocument,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$m=[System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1}
$op=$m|Where-Object{$_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'}|Select-Object -First 1
$act=$m|Where-Object{$_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'}|Select-Object -First 1
function Wait-Op($o,$t){$k=$op.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait();$k.Result}
$sf=Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($file)) ([Windows.Storage.StorageFile])
$doc=Wait-Op ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($sf)) ([Windows.Data.Pdf.PdfDocument])
$count=[int]$doc.PageCount
New-Item -ItemType Directory -Force $dir|Out-Null
$item=Get-Item -LiteralPath $file
$sha=[Security.Cryptography.SHA1]::Create()
$key=([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($item.FullName+'|'+$item.LastWriteTimeUtc.Ticks+'|'+$width)))).Replace('-','').Substring(0,16)
$pages=[ordered]@{}
$from=[Math]::Min([Math]::Max(1,[int]$page),$count)
$to=[Math]::Min($count,$from+[int]$ahead)
for($n=$from;$n -le $to;$n++){
  $name="$key-$n.png";$out=Join-Path $dir $name
  $p=$doc.GetPage($n-1)
  $ratio=$p.Size.Height/$p.Size.Width
  if(-not (Test-Path $out)){
    $ras=New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    $o=New-Object Windows.Data.Pdf.PdfPageRenderOptions;$o.DestinationWidth=[uint32]$width
    $k=$act.Invoke($null,@($p.RenderToStreamAsync($ras,$o)));$k.Wait()
    $ras.Seek(0)
    $in=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($ras)
    $fs=[IO.File]::Create($out);$in.CopyTo($fs);$fs.Close();$in.Close();$ras.Dispose()
  }
  $pages["$n"]=@{file=$name;ratio=$ratio}
  $p.Dispose()
}
Get-ChildItem $dir -Filter *.png|Where-Object{$_.LastWriteTime -lt (Get-Date).AddDays(-3)}|Remove-Item -ErrorAction SilentlyContinue
@{count=$count;pages=$pages}|ConvertTo-Json -Compress -Depth 4
} catch { @{error=$_.Exception.Message}|ConvertTo-Json -Compress } }`;

const lastJson = (stdout) => {
  try { return JSON.parse(String(stdout ?? "").trim().split("\n").pop()); } catch { return null; }
};
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Paragraphs at the blank lines, line breaks kept, so a copy keeps the page's shape.
const textHtml = (text) =>
  text.split(/\n{2,}/).map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`).join("");

export const pdfMethods = {
  // Renders the page asked for (and the next ones) unless they are all here.
  readPdf(cx, force = false) {
    const file = this.file;
    if (!file) return;
    if (window()?.platform !== "windows") {
      this.pdf = { error: "PDF preview needs Windows." };
      return;
    }
    if (file.on) {
      this.pdf = { error: "PDFs on another machine can't be shown here." };
      return;
    }
    if (!this.pdf || this.pdf.path !== file.path || force) {
      this.pdf = { path: file.path, count: 0, page: 1, zoom: 1, mode: this.pdf?.path === file.path ? this.pdf.mode : "page", pages: {}, texts: {}, loading: true };
    }
    const pdf = this.pdf;
    const want = pdf.page;
    if (!force && [...Array(AHEAD + 1).keys()].every((i) => pdf.pages[want + i] || (pdf.count && want + i > pdf.count))) return;
    if (pdf.busy) return;
    pdf.busy = true;
    pdf.loading = !pdf.pages[want];
    cx.notify();
    const dir = `${appHome()}/${PDF_DIR}`.split("\\").join("/");
    const command = `${SCRIPT} ${psQuote(file.path)} ${psQuote(dir)} ${want} ${RENDER_WIDTH} ${AHEAD}`;
    cx.spawn(async (cx) => {
      const result = await exec("powershell.exe", ["-NoProfile", "-NoLogo", "-NonInteractive", "-Command", command], { timeout: 60000 }).catch(() => null);
      pdf.busy = false;
      if (this.pdf !== pdf) return;
      const data = lastJson(result?.stdout);
      pdf.loading = false;
      if (!data || data.error) {
        pdf.error = data?.error ? `This PDF can't be shown: ${data.error}` : "This PDF can't be shown.";
      } else {
        pdf.error = null;
        pdf.count = data.count;
        for (const [n, p] of Object.entries(data.pages)) pdf.pages[n] = { path: `${PDF_DIR}/${p.file}`, ratio: p.ratio };
      }
      cx.notify();
      // The page may have changed while this ran.
      if (this.pdf === pdf && pdf.page !== want) this.readPdf(cx);
    });
  },

  // The page's text, once per page: node runs pdf-text.mjs, which uses the bundled pdf.js.
  readPdfText(cx) {
    const pdf = this.pdf;
    const file = this.file;
    if (!pdf || !file || pdf.texts[pdf.page] !== undefined || pdf.reading === pdf.page) return;
    const page = pdf.page;
    pdf.reading = page;
    cx.spawn(async (cx) => {
      const script = `${appHome()}/mods/adam-files/pdf-text.mjs`.split("\\").join("/");
      const result = await exec("node", [script, file.path, String(page)], { timeout: 30000 }).catch(() => null);
      if (pdf.reading === page) pdf.reading = null;
      if (this.pdf !== pdf) return;
      const data = lastJson(result?.stdout);
      pdf.texts[page] = data?.error
        ? { error: data.error }
        : data ? { text: data.text } : { error: "Couldn't read the text. This needs node on your PATH." };
      cx.notify();
    });
  },

  pdfGo(cx, page) {
    const pdf = this.pdf;
    if (!pdf?.count) return;
    pdf.page = Math.max(1, Math.min(pdf.count, page));
    this.readPdf(cx);
    if (pdf.mode === "text") this.readPdfText(cx);
    cx.notify();
  },

  pdfZoom(cx, step) {
    const pdf = this.pdf;
    if (!pdf) return;
    const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(pdf.zoom) + step));
    pdf.zoom = ZOOMS[i];
    cx.notify();
  },

  pdfView() {
    const t = theme();
    const pdf = this.pdf;
    if (!pdf) return Message("Loading…");
    if (pdf.error && !pdf.count) return Message(pdf.error, true);
    const text = pdf.mode === "text";
    const entry = pdf.texts[pdf.page];
    const bar = h_flex()
      .id("pdf-bar")
      .h(30)
      .flex_none()
      .px(8)
      .gap(4)
      .items_center()
      .border_b(1)
      .border_color(t.border)
      .child(IconButton({ id: "pdf-prev", icon: "chevron-left", label: "Previous page", small: true, disabled: pdf.page <= 1, onClick: (cx) => this.pdfGo(cx, pdf.page - 1) }))
      .child(div().text_size(TEXT.small).text_color(t.muted).child(pdf.count ? `${pdf.page} / ${pdf.count}` : "…"))
      .child(IconButton({ id: "pdf-next", icon: "chevron-right", label: "Next page", small: true, disabled: !pdf.count || pdf.page >= pdf.count, onClick: (cx) => this.pdfGo(cx, pdf.page + 1) }))
      .child(div().w(6))
      .child(TextButton({ id: "pdf-mode-page", label: "Page", active: !text, onClick: (cx) => { pdf.mode = "page"; cx.notify(); } }))
      .child(TextButton({ id: "pdf-mode-text", label: "Text", active: text, onClick: (cx) => { pdf.mode = "text"; this.readPdfText(cx); cx.notify(); } }))
      .child(div().flex_1())
      .when(!text, (el) =>
        el
          .child(TextButton({ id: "pdf-zoom-out", label: "−", onClick: (cx) => this.pdfZoom(cx, -1), disabled: pdf.zoom <= ZOOMS[0] }))
          .child(div().w(34).text_center().text_size(TEXT.caption).text_color(t.dim).child(`${Math.round(pdf.zoom * 100)}%`))
          .child(TextButton({ id: "pdf-zoom-in", label: "+", onClick: (cx) => this.pdfZoom(cx, 1), disabled: pdf.zoom >= ZOOMS[ZOOMS.length - 1] })),
      )
      .when(text, (el) =>
        el.child(TextButton({ id: "pdf-copy", label: "Copy page", disabled: !entry?.text, onClick: (cx) => cx.write_to_clipboard(entry.text) })),
      )
      .child(IconButton({ id: "pdf-reload", icon: "refresh", label: "Reload", small: true, spinning: Boolean(pdf.busy), onClick: (cx) => { pdf.texts = {}; this.readPdf(cx, true); } }));

    const body = v_flex()
      .id("pdf-body")
      .flex_1()
      .min_h(0)
      .min_w(0)
      .overflow_y_scrollbar()
      .p(12)
      .on_size_change((size, cx) => {
        if (Math.abs((this.pdfWidth ?? 0) - size.width) > 1) {
          this.pdfWidth = size.width;
          cx.notify();
        }
      });
    if (text) {
      if (!entry) body.child(Message("Reading the text…"));
      else if (entry.error) body.child(Message(entry.error, true));
      else if (!entry.text) body.child(Message("This page has no text (a scan, or only pictures)."));
      else body.child(TextView.html(`pdf-text-${pdf.page}`, textHtml(entry.text)).text_size(TEXT.body).w_full().min_w(0).scrollable(false).selectable(true));
    } else {
      const page = pdf.pages[pdf.page];
      const width = Math.max(120, (this.pdfWidth ?? 340) - 24) * pdf.zoom;
      body.items_center();
      if (page) body.child(image(page.path).w(width).h(width * page.ratio).flex_none());
      else body.child(Message(pdf.loading ? "Rendering…" : pdf.error ?? "Loading…"));
    }
    return v_flex().flex_1().min_h(0).min_w(0).child(bar).child(body);
  },
};
