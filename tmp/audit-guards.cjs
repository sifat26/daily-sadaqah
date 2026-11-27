const fs = require('fs');
const src = fs.readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8');
const lines = src.split(/\r?\n/);
const marks = [];
lines.forEach((l, i) => {
  if (/^\s*if \(path(?: ===|\.startsWith\()'admin\//.test(l)) marks.push({ i, line: l.trim() });
});
marks.forEach((m, idx) => {
  const next = idx + 1 < marks.length ? marks[idx + 1].i : lines.length;
  const body = lines.slice(m.i, next).join('\n');
  const guard = /requirePermission|requireAnyPermission|getContentEditor/.test(body);
  console.log(`${guard ? 'GUARDED  ' : 'UNGUARDED'} line ${m.i + 1}: ${m.line}`);
});
