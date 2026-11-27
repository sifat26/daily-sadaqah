// Second pass for the to-link/format-link split: when href and className ended
// up on the same line, put className on its own line at the same indent.
const fs = require('fs');
const path = require('path');

for (const rel of process.argv.slice(2)) {
  const abs = path.resolve(rel);
  const source = fs.readFileSync(abs, 'utf8');
  let changed = 0;
  const next = source.replace(
    /^(\s*)(href=(?:"[^"]*"|\{[^}]*\})) (className="[^"]*">)$/gm,
    (_m, indent, href, rest) => {
      changed += 1;
      return `${indent}${href}\n${indent}${rest}`;
    }
  );
  fs.writeFileSync(abs, next);
  console.log(`${changed} attribute line(s) split in ${rel}`);
}
