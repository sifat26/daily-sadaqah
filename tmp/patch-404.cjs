// Adds an explicit NOT_FOUND code to any 404 response that still returns only a
// message. Line based so it never depends on the (Bengali) message text.
const fs = require('fs');
const path = require('path');

for (const rel of process.argv.slice(2)) {
  const abs = path.resolve(rel);
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  let changed = 0;
  const next = lines.map((line) => {
    if (!line.includes('status: 404')) return line;
    if (!line.includes('error: { message:')) return line;
    if (line.includes("code: 'NOT_FOUND'")) return line;
    changed += 1;
    return line.replace('error: { message:', "error: { code: 'NOT_FOUND', message:");
  });
  fs.writeFileSync(abs, next.join('\n'));
  console.log(`${changed} 404 response(s) tagged NOT_FOUND in ${rel}`);
}
