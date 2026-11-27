// Tidies the `<Link` tags produced by to-link.cjs: the tag name and its href end
// up on the same line with a long run of padding spaces. This puts href back on
// its own line, indented one level deeper than the tag.
const fs = require('fs');
const path = require('path');

for (const rel of process.argv.slice(2)) {
  const abs = path.resolve(rel);
  const source = fs.readFileSync(abs, 'utf8');
  let changed = 0;
  const next = source
    .split(/\r?\n/)
    .map((line) => {
      const match = line.match(/^(\s*)<Link[ \t]+href=/);
      if (!match) return line;
      changed += 1;
      return line.replace(/^(\s*)<Link[ \t]+/, `$1<Link\n$1  `);
    })
    .join('\n');
  fs.writeFileSync(abs, next);
  console.log(`${changed} tag(s) tidied in ${rel}`);
}
