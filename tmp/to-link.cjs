// Converts plain <a> tags to next/link <Link> in the public pages that only link
// to internal routes. Every href in these files starts with "/", so no external
// anchors are affected. Aborts (non-zero exit) if the counts look wrong.
const fs = require('fs');
const path = require('path');

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('usage: node tmp/to-link.cjs <file...>');
  process.exit(2);
}

let failed = false;

for (const rel of files) {
  const abs = path.resolve(rel);
  const original = fs.readFileSync(abs, 'utf8');
  const openCount = (original.match(/<a\s/g) || []).length;
  const closeCount = (original.match(/<\/a>/g) || []).length;
  if (openCount !== closeCount || openCount === 0) {
    console.error(`SKIP ${rel}: <a>=${openCount} </a>=${closeCount}`);
    failed = true;
    continue;
  }

  // Any href that is not internal would break with next/link.
  const external = [...original.matchAll(/<a\s+href=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
    .map((m) => m[1] ?? m[2] ?? '')
    .filter((href) => !href.startsWith('/') && !href.startsWith('${'));
  if (external.length > 0) {
    console.error(`SKIP ${rel}: non-internal href(s) ${JSON.stringify(external)}`);
    failed = true;
    continue;
  }

  let next = original.replace(/<a\s/g, '<Link ').replace(/<\/a>/g, '</Link>');

  if (!/from 'next\/link'/.test(next)) {
    // Insert the import right after the React import line.
    next = next.replace(/^(import React[^\n]*\n)/m, "$1import Link from 'next/link';\n");
    if (!/from 'next\/link'/.test(next)) {
      console.error(`SKIP ${rel}: could not add the next/link import`);
      failed = true;
      continue;
    }
  }

  fs.writeFileSync(abs, next);
  console.log(`OK ${rel}: converted ${openCount} anchor(s)`);
}

process.exit(failed ? 1 : 0);
