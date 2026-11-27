// Dumps a numbered slice of a file to another file (inline node -e with CRLF
// quoting is fragile on this terminal).
const fs = require('fs');
const [src, from, to, out] = process.argv.slice(2);
const lines = fs.readFileSync(src, 'utf8').split(/\r?\n/);
const start = Number(from);
const end = Number(to) || lines.length;
const body = lines
  .slice(start - 1, end)
  .map((text, index) => `${start + index}|${text}`)
  .join('\n');
fs.writeFileSync(out, `${body}\n`);
console.log(`wrote ${out} (${start}-${end} of ${src})`);
