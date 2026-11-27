const fs = require('fs');
const path = require('path');

function normalize(value) {
  return value.replace(/\r\n/g, '\n');
}

/**
 * Replaces the region that starts at `startAnchor` (inclusive) and ends at the
 * first `endAnchor` that follows it (inclusive). Anchors must be ASCII-only:
 * Bengali text in the existing file is not stable enough to match byte-for-byte.
 */
function replaceRange(relPath, label, startAnchor, endAnchor, newText) {
  const file = path.join(__dirname, '..', relPath);
  const raw = fs.readFileSync(file, 'utf8');
  const crlf = raw.includes('\r\n');
  let text = normalize(raw);

  const start = text.indexOf(startAnchor);
  if (start < 0) {
    console.error(`MISS [${label}] start anchor not found`);
    process.exitCode = 1;
    return;
  }
  const end = text.indexOf(endAnchor, start);
  if (end < 0) {
    console.error(`MISS [${label}] end anchor not found`);
    process.exitCode = 1;
    return;
  }
  const stop = end + endAnchor.length;
  text = text.slice(0, start) + normalize(newText) + text.slice(stop);
  fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
  console.log(`OK   [${label}]`);
}

/**
 * Regex variant for regions whose ASCII anchors are not unique enough for
 * replaceRange. The pattern must match the whole region (use [\s\S]*? between
 * anchors) and must not be global.
 */
function replaceRegex(relPath, label, pattern, newText) {
  const file = path.join(__dirname, '..', relPath);
  const raw = fs.readFileSync(file, 'utf8');
  const crlf = raw.includes('\r\n');
  let text = normalize(raw);

  if (!pattern.test(text)) {
    console.error(`MISS [${label}] pattern not found`);
    process.exitCode = 1;
    return;
  }
  text = text.replace(pattern, () => normalize(newText));
  fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
  console.log(`OK   [${label}]`);
}

module.exports = { replaceRange, replaceRegex, normalize };
