// Prints every anchor/href line in the given files so the internal ones can be
// converted to next/link by hand (files with tel:/mailto: links stay as <a>).
const fs = require('fs');
const path = require('path');

for (const rel of process.argv.slice(2)) {
  const abs = path.resolve(rel);
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  console.log(`== ${rel}`);
  lines.forEach((line, index) => {
    if (/<a\b|<\/a>|href=/.test(line)) console.log(`${index + 1}|${line.trim()}`);
  });
}
