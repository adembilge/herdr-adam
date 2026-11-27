// node keep-theme.js <previous layout file> <layout file>: puts the previous root "theme" (what
// the person picked with the theme menu) into the freshly copied layout.
const fs = require("fs");
try {
  const old = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  if (!old.theme) process.exit(0);
  const next = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  next.theme = old.theme;
  fs.writeFileSync(process.argv[3], JSON.stringify(next, null, 2) + "\n");
} catch {}
