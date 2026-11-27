// One-off patch helper: applies exact text edits with line-ending normalisation.
// Usage: node tmp/patch.cjs
const fs = require('fs');
const path = require('path');

function normalize(value) {
  return value.replace(/\r\n/g, '\n');
}

function patch(relPath, edits) {
  const file = path.join(__dirname, '..', relPath);
  const raw = fs.readFileSync(file, 'utf8');
  const crlf = raw.includes('\r\n');
  let text = normalize(raw);
  let failed = 0;
  for (const [label, oldRaw, newRaw] of edits) {
    const oldText = normalize(oldRaw);
    const newText = normalize(newRaw);
    if (!text.includes(oldText)) {
      console.error(`MISS [${label}]`);
      failed += 1;
      continue;
    }
    text = text.replace(oldText, newText);
    console.log(`OK   [${label}]`);
  }
  fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
  if (failed > 0) process.exitCode = 1;
}

module.exports = { patch };
